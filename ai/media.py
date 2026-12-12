"""Offline inference functions used inside one private editor job."""
from __future__ import annotations
import os, subprocess, tempfile, threading, uuid
from pathlib import Path
from typing import Any
import soundfile as sf
import torch
from pydantic import BaseModel, Field

DATA=Path(os.environ["LOCALAPPDATA"])/"LocalStudio"/"ai"
MODELS=DATA/"models"
OUT=Path.cwd()
GPU_LOCK=threading.Lock()
LOAD_LOCK=threading.Lock()
_pipelines: dict[str,Any]={}

def check_cancel():
    if (OUT/"cancel.request").exists():raise RuntimeError("작업을 취소했습니다.")

def check_step(pipe,i,t,values):
    check_cancel()
    return values

def HTTPException(status,detail):
    return RuntimeError(detail)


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

class ImageRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)
    seed: int | None = None
    width: int = Field(default=1024, ge=512, le=1024)
    height: int = Field(default=1024, ge=512, le=1024)

def image_generation(payload: ImageRequest):
    with GPU_LOCK:
        pipe = _get_pipeline("image")
        generator = torch.Generator(device="cuda").manual_seed(payload.seed) if payload.seed is not None else None
        result = pipe(payload.prompt, width=payload.width, height=payload.height,
                      num_inference_steps=20, guidance_scale=5.0, generator=generator, callback_on_step_end=check_step)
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

def video_generation(payload: VideoRequest):
    with GPU_LOCK:
        pipe = _get_pipeline("video")
        try:
            result = pipe(prompt=payload.prompt, num_frames=payload.frames,
                          num_inference_steps=payload.steps,
                          generator=torch.Generator(device="cuda").manual_seed(payload.seed), callback_on_step_end=check_step)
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
            audio = model.generate(**inputs, max_new_tokens=payload.seconds * 50, do_sample=True, stopping_criteria=[lambda *a,**kw: (check_cancel() or False)])
            samples = audio[0].float().cpu().numpy()
            target = _file("music", ".wav")
            sf.write(target, samples.T, model.config.audio_encoder.sampling_rate)
            return {"model": "facebook/musicgen-small", "url": f"/files/{target.name}",
                    "license": "CC-BY-NC-4.0"}
        finally:
            _pipelines.pop("musicgen", None)
            torch.cuda.empty_cache()
