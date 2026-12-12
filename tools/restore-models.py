from pathlib import Path
import os, shutil
os.environ['HF_HUB_DISABLE_TELEMETRY']='1'
os.environ['HF_HUB_DISABLE_IMPLICIT_TOKEN']='1'
from huggingface_hub import snapshot_download

ROOT = Path(__import__('os').environ['LOCALAPPDATA']) / 'LocalStudio' / 'ai'
MODELS = ROOT / 'models'
MODELS.mkdir(parents=True, exist_ok=True)
REPOS = [
    ('piper-ko', 'rhasspy/piper-voices', 'b955d4c0b44d917ff51af8cd5710545f874ccc54', [
        'ko/ko_KR/kss/medium/ko_KR-kss-medium.onnx',
        'ko/ko_KR/kss/medium/ko_KR-kss-medium.onnx.json',
        'ko/ko_KR/kss/medium/MODEL_CARD',
    ]),
    ('whisper-small', 'Systran/faster-whisper-small', '536b0662742c02347bc0e980a01041f333bce120', None),
    ('ssd-1b', 'segmind/SSD-1B', '60987f37e94cd59c36b1cba832b9f97b57395a10', [
        'model_index.json', 'scheduler/scheduler_config.json',
        'text_encoder/config.json', 'text_encoder/model.fp16.safetensors',
        'text_encoder_2/config.json', 'text_encoder_2/model.fp16.safetensors',
        'tokenizer/*', 'tokenizer_2/*', 'unet/config.json',
        'unet/diffusion_pytorch_model.fp16.safetensors', 'vae/config.json',
        'vae/diffusion_pytorch_model.fp16.safetensors',
        'README.md', 'LICENSE*',
    ]),
    ('sd15-video-base', 'stable-diffusion-v1-5/stable-diffusion-v1-5', '451f4fe16113bff5a5d2269ed5ad43b0592e9a14', [
        'feature_extractor/preprocessor_config.json', 'model_index.json',
        'scheduler/scheduler_config.json', 'text_encoder/config.json',
        'text_encoder/model.fp16.safetensors', 'tokenizer/*',
        'unet/config.json', 'unet/diffusion_pytorch_model.fp16.safetensors',
        'vae/config.json', 'vae/diffusion_pytorch_model.fp16.safetensors',
        'safety_checker/config.json', 'safety_checker/model.fp16.safetensors',
        'README.md', 'LICENSE*',
    ]),
    ('animatediff-v1-5-2', 'guoyww/animatediff-motion-adapter-v1-5-2', '6167b88ffe39b4441fdf2113e77b99a6f56b7906', [
        'config.json', 'diffusion_pytorch_model.fp16.safetensors', 'README.md',
    ]),
    ('musicgen-small', 'facebook/musicgen-small', '4c8334b02c6ec4e8664a91979669a501ec497792', [
        'config.json', 'generation_config.json', 'model.safetensors',
        'compression_state_dict.bin', 'preprocessor_config.json', 'tokenizer*',
        'README.md', 'LICENSE*',
    ]),
]
for name, repo, rev, patterns in REPOS:
    if shutil.disk_usage(ROOT).free < 48*1024**3: raise SystemExit('Keep 40 GiB free and allow the next model download.')
    used=sum(f.stat().st_size for f in ROOT.rglob('*') if f.is_file())
    if used > 61*1024**3: raise SystemExit('Local AI storage budget reached.')
    dest = MODELS / name
    print(f'DOWNLOAD {name} repo={repo} revision={rev}', flush=True)
    snapshot_download(repo_id=repo, revision=rev, local_dir=dest,
                      allow_patterns=patterns, max_workers=4, token=False)
    print(f'COMPLETE {name} dir={dest}', flush=True)
