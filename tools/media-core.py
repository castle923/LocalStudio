"""Extract the three tested model pipelines from a LocalStudio development adapter."""
import ast
import sys
from pathlib import Path

source=Path(sys.argv[1]).read_text(encoding='utf-8-sig')
names={'_file','_local_dir','_get_pipeline','ImageRequest','image_generation','VideoRequest','video_generation','MusicRequest','music_generation'}
parts=[ast.get_source_segment(source,n) for n in ast.parse(source).body if getattr(n,'name',None) in names]
assert len(parts)==len(names)
prefix='''"""Offline inference functions used inside one private editor job."""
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

def HTTPException(status,detail):
    return RuntimeError(detail)
'''
f=Path(__file__).resolve().parents[1]/'ai'/'media.py'
content=prefix+'\n\n'+'\n\n'.join(parts)+'\n'
content=content.replace('def HTTPException(status,detail):', '''def check_cancel():
    if (OUT/"cancel.request").exists():raise RuntimeError("작업을 취소했습니다.")

def check_step(pipe,i,t,values):
    check_cancel()
    return values

def HTTPException(status,detail):''')
content=content.replace('guidance_scale=5.0, generator=generator)', 'guidance_scale=5.0, generator=generator, callback_on_step_end=check_step)')
content=content.replace('generator=torch.Generator(device="cuda").manual_seed(payload.seed))','generator=torch.Generator(device="cuda").manual_seed(payload.seed), callback_on_step_end=check_step)')
content=content.replace('do_sample=True)', 'do_sample=True, stopping_criteria=[lambda *a,**kw: (check_cancel() or False)])')
if not f.exists() or f.read_text(encoding='utf-8')!=content:f.write_text(content,encoding='utf-8')
