from __future__ import annotations

import os
import re
import subprocess
import threading
import tempfile
import time
import uuid
import wave
from pathlib import Path
from typing import Any

import httpx
import soundfile as sf
import torch
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field


DATA = Path(os.environ["LOCALAPPDATA"]) / "LocalStudio" / "ai"
MODELS = DATA / "models"
OUT = DATA / "outputs"
OUT.mkdir(parents=True, exist_ok=True)
OLLAMA_URL = "http://127.0.0.1:11435"
LOCAL_MODEL = "qwen3:4b-instruct"
app = FastAPI(title="LocalStudio AI", version="1.0", docs_url="/docs", redoc_url=None)
GPU_LOCK = threading.Lock()
LOAD_LOCK = threading.Lock()
_pipelines: dict[str, Any] = {}
MODEL_FILES = {
    "piper-ko": "ko/ko_KR/kss/medium/ko_KR-kss-medium.onnx",
    "whisper-small": "model.bin",
    "ssd-1b": "unet/diffusion_pytorch_model.fp16.safetensors",
    "sd15-video-base": "unet/diffusion_pytorch_model.fp16.safetensors",
    "animatediff-v1-5-2": "diffusion_pytorch_model.fp16.safetensors",
    "musicgen-small": "model.safetensors",
}


@app.middleware("http")
async def loopback_only(request: Request, call_next):
    if request.client is None or request.client.host not in {"127.0.0.1", "::1"}:
        raise HTTPException(status_code=403, detail="Loopback clients only")
    host = request.headers.get("host", "").split(":", 1)[0].strip("[]").lower()
    if host not in {"127.0.0.1", "localhost", "::1"}:
        raise HTTPException(status_code=403, detail="Loopback Host only")
    return await call_next(request)


def _file(name: str, suffix: str) -> Path:
    return OUT / f"{name}-{uuid.uuid4().hex[:10]}{suffix}"


def _local_dir(name: str) -> Path:
    path = MODELS / name
    if not path.exists():
        raise HTTPException(503, f"Model is not installed: {name}")
    return path


def _get_pipeline(name: str):
    with LOAD_LOCK:
        if name in _pipelines:
            return _pipelines[name]
        if not torch.cuda.is_available():
            raise HTTPException(503, "CUDA GPU is unavailable")
        from diffusers import AnimateDiffPipeline, MotionAdapter, StableDiffusionXLPipeline

        if name == "image":
            pipeline = StableDiffusionXLPipeline.from_pretrained(
                str(_local_dir("ssd-1b")),
                variant="fp16",
                torch_dtype=torch.float16,
                local_files_only=True,
                use_safetensors=True,
            )
            pipeline.enable_model_cpu_offload()
        elif name == "video":
            adapter = MotionAdapter.from_pretrained(
                str(_local_dir("animatediff-v1-5-2")), variant="fp16",
                torch_dtype=torch.float16, local_files_only=True, use_safetensors=True,
            )
            pipeline = AnimateDiffPipeline.from_pretrained(
                str(_local_dir("sd15-video-base")), motion_adapter=adapter,
                variant="fp16", torch_dtype=torch.float16, local_files_only=True,
                use_safetensors=True, safety_checker=None, requires_safety_checker=False,
            )
            pipeline.enable_model_cpu_offload()
        else:
            raise ValueError(name)
        _pipelines[name] = pipeline
        return pipeline


@app.get("/health")
def health():
    installed = {name: (MODELS / name / file).is_file() for name, file in MODEL_FILES.items()}
    ollama = False
    models: list[str] = []
    try:
        data = httpx.get(f"{OLLAMA_URL}/api/tags", timeout=2).json()
        models = [item["name"] for item in data.get("models", [])]
        ollama = LOCAL_MODEL in models
    except (httpx.HTTPError, ValueError):
        pass
    return {"ok": True, "bind": "127.0.0.1", "cuda": torch.cuda.is_available(),
            "models": installed, "ollama_local_model": ollama, "ollama_models": models}


class ChatRequest(BaseModel):
    messages: list[dict[str, str]] = Field(min_length=1, max_length=50)
    temperature: float = Field(default=0.7, ge=0, le=2)
    max_tokens: int = Field(default=512, ge=1, le=4096)


@app.post("/v1/chat/completions")
def chat(payload: ChatRequest):
    try:
        resp = httpx.post(f"{OLLAMA_URL}/api/chat", json={
            "model": LOCAL_MODEL, "messages": payload.messages, "stream": False,
            "options": {"temperature": payload.temperature, "num_predict": payload.max_tokens},
        }, timeout=300)
        resp.raise_for_status()
        data = resp.json()
    except httpx.HTTPError as exc:
        raise HTTPException(503, f"Local Ollama unavailable: {exc}") from exc
    return {"id": f"chatcmpl-{uuid.uuid4().hex}", "object": "chat.completion",
            "created": int(time.time()), "model": LOCAL_MODEL,
            "choices": [{"index": 0, "message": data["message"],
                         "finish_reason": "stop"}],
            "usage": {"prompt_tokens": data.get("prompt_eval_count", 0),
                      "completion_tokens": data.get("eval_count", 0)}}


class SpeechRequest(BaseModel):
    input: str = Field(min_length=1, max_length=5000)


@app.post("/v1/audio/speech")
def speech(payload: SpeechRequest):
    from piper import PiperVoice

    model = _local_dir("piper-ko") / "ko" / "ko_KR" / "kss" / "medium" / "ko_KR-kss-medium.onnx"
    config = model.with_suffix(".onnx.json")
    target = _file("speech", ".wav")
    voice = PiperVoice.load(str(model), config_path=str(config))
    with wave.open(str(target), "wb") as wav_file:
        voice.synthesize_wav(payload.input, wav_file)
    return {"model": "piper-ko-KR-kss-medium", "url": f"/files/{target.name}"}


@app.post("/v1/audio/transcriptions")
async def transcription(file: UploadFile = File(...), language: str = "ko"):
    from faster_whisper import WhisperModel

    data = await file.read(100 * 1024 * 1024 + 1)
    if len(data) > 100 * 1024 * 1024:
        raise HTTPException(413, "Audio file exceeds 100 MiB")
    src = _file("audio-input", Path(file.filename or "audio.wav").suffix or ".wav")
    src.write_bytes(data)
    try:
        with LOAD_LOCK:
            model = _pipelines.get("whisper")
            if model is None:
                model = WhisperModel(str(_local_dir("whisper-small")), device="cpu", compute_type="int8")
                _pipelines["whisper"] = model
        segments, info = model.transcribe(str(src), language=language, vad_filter=True)
        text = "".join(segment.text for segment in segments).strip()
        return {"text": text, "language": info.language, "duration": info.duration,
                "model": "faster-whisper-small"}
    finally:
        src.unlink(missing_ok=True)


class ImageRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)
    seed: int | None = None
    width: int = Field(default=1024, ge=512, le=1024)
    height: int = Field(default=1024, ge=512, le=1024)


@app.post("/v1/images/generations")
def image_generation(payload: ImageRequest):
    with GPU_LOCK:
        pipe = _get_pipeline("image")
        generator = torch.Generator(device="cuda").manual_seed(payload.seed) if payload.seed is not None else None
        result = pipe(payload.prompt, width=payload.width, height=payload.height,
                      num_inference_steps=20, guidance_scale=5.0, generator=generator)
        target = _file("image", ".png")
        result.images[0].save(target)
        del result
        torch.cuda.empty_cache()
    return {"model": "segmind/SSD-1B", "url": f"/files/{target.name}",
            "seed": payload.seed}


class VideoRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)
    seed: int = 0
    frames: int = Field(default=16, ge=8, le=32)
    steps: int = Field(default=8, ge=4, le=25)


@app.post("/v1/videos/generations")
def video_generation(payload: VideoRequest):
    with GPU_LOCK:
        pipe = _get_pipeline("video")
        try:
            result = pipe(prompt=payload.prompt, num_frames=payload.frames,
                          num_inference_steps=payload.steps,
                          generator=torch.Generator(device="cuda").manual_seed(payload.seed))
            target = _file("video", ".mp4")
            from PIL import Image

            temp_root = DATA / "tmp"
            temp_root.mkdir(parents=True, exist_ok=True)
            ffmpeg = Path.home() / ".codex" / "tooling" / "bin" / "ffmpeg.exe"
            if not ffmpeg.is_file():
                raise HTTPException(503, f"FFmpeg is unavailable: {ffmpeg}")
            with tempfile.TemporaryDirectory(prefix="lsai-video-", dir=temp_root) as temp_dir:
                frame_dir = Path(temp_dir)
                for i, frame in enumerate(result.frames[0]):
                    image = frame if isinstance(frame, Image.Image) else Image.fromarray(frame)
                    image.save(frame_dir / f"frame_{i:05d}.png")
                subprocess.run([
                    str(ffmpeg), "-hide_banner", "-loglevel", "error", "-y",
                    "-framerate", "8", "-i", str(frame_dir / "frame_%05d.png"),
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                    str(target),
                ], check=True, capture_output=True, text=True)
            return {"model": "guoyww/animatediff-motion-adapter-v1-5-2 + Stable Diffusion 1.5",
                    "url": f"/files/{target.name}", "frames": payload.frames, "seed": payload.seed}
        finally:
            _pipelines.pop("video", None)
            torch.cuda.empty_cache()
    return {"model": "guoyww/animatediff-motion-adapter-v1-5-2 + Stable Diffusion 1.5",
            "url": f"/files/{target.name}",
            "frames": payload.frames, "seed": payload.seed}


class MusicRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=500)
    seconds: int = Field(default=4, ge=1, le=20)
    seed: int | None = None


@app.post("/v1/audio/music")
def music_generation(payload: MusicRequest):
    from transformers import AutoProcessor, MusicgenForConditionalGeneration

    with GPU_LOCK:
        model_dir = _local_dir("musicgen-small")
        with LOAD_LOCK:
            processor, model = _pipelines.get("musicgen", (None, None))
            if model is None:
                processor = AutoProcessor.from_pretrained(str(model_dir), local_files_only=True)
                model = MusicgenForConditionalGeneration.from_pretrained(
                    str(model_dir), torch_dtype=torch.float16, local_files_only=True,
                    use_safetensors=True,
                ).to("cuda")
                _pipelines["musicgen"] = (processor, model)
        inputs = processor(text=[payload.prompt], padding=True, return_tensors="pt").to("cuda")
        if payload.seed is not None:
            torch.manual_seed(payload.seed)
            torch.cuda.manual_seed_all(payload.seed)
        try:
            audio = model.generate(**inputs, max_new_tokens=payload.seconds * 50, do_sample=True)
            samples = audio[0].float().cpu().numpy()
            target = _file("music", ".wav")
            sf.write(target, samples.T, model.config.audio_encoder.sampling_rate)
            return {"model": "facebook/musicgen-small", "url": f"/files/{target.name}",
                    "license": "CC-BY-NC-4.0"}
        finally:
            _pipelines.pop("musicgen", None)
            torch.cuda.empty_cache()


@app.get("/files/{filename}")
def file_get(filename: str):
    if not re.fullmatch(r"[\w.-]{1,100}", filename):
        raise HTTPException(404, "File not found")
    path = (OUT / filename).resolve()
    if path.parent != OUT.resolve() or not path.is_file():
        raise HTTPException(404, "File not found")
    return FileResponse(path)
