"""One private, offline job. No HTTP listener for media and no cloud providers."""
import base64
import ctypes
import io
import json
import os
import queue
import signal
import socket
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path

def event(kind, **kw):
    print('LS_EVENT '+json.dumps({'type': kind, **kw}, ensure_ascii=True), flush=True)

job=json.load(sys.stdin)
dest=Path(job['dir']).resolve()
data=Path(os.environ['LOCALAPPDATA'])/'LocalStudio'/'ai'
models=data/'models'
action=job['action']
inp=job['input']
prompt=str(inp.get('prompt','')).strip()
source=Path(inp['file']) if inp.get('file') else None

def cancelled():
    if (dest/'cancel.request').exists():
        raise RuntimeError('작업을 취소했습니다.')

def local_network_only(name,args):
    if name=='socket.connect':
        addr=args[1]
        if isinstance(addr,tuple) and addr[0] not in ('localhost','127.0.0.1','::1'):
            raise PermissionError('외부 네트워크 연결을 허용하지 않습니다.')
    if name=='socket.getaddrinfo' and args[0] not in (None,'','localhost','127.0.0.1','::1'):
        raise PermissionError('외부 주소 조회를 허용하지 않습니다.')

sys.addaudithook(local_network_only)

def http_json(url, body=None, timeout=150):
    req=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,headers={'Content-Type':'application/json'})
    with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req,timeout=timeout) as r:
        return json.load(r)

def cancellable_chat(url, body):
    result=queue.Queue(maxsize=1)
    def request():
        try:
            result.put((http_json(url,body,timeout=300),None))
        except Exception as error:
            result.put((None,error))
    threading.Thread(target=request,daemon=True).start()
    while True:
        cancelled()
        try:
            value,error=result.get(timeout=.2)
        except queue.Empty:
            continue
        if error:raise error
        return value

def chat(translate=False):
    selected=inp.get('model') if action=='text' and not translate else None
    structured=action=='text' and not translate and inp.get('structured') is True
    schema=inp.get('schema') if structured else None
    if structured and 'schema' in inp and not isinstance(schema,dict):
        raise ValueError('구조화 출력 스키마를 확인하세요.')
    if (structured or selected is not None) and selected not in ('qwen3:4b-instruct','qwen3:14b'):
        raise ValueError('사용 가능한 포트폴리오 모델을 선택하세요.')
    model=selected or ('gemma3:4b' if action=='vision' else 'qwen3:4b-instruct')
    if os.name=='nt':
        buf=(ctypes.c_ulong*4)()
        if not ctypes.windll.kernel32.GetConsoleProcessList(buf,4):
            if not ctypes.windll.kernel32.AllocConsole():
                raise RuntimeError('전용 로컬 모델 제어 콘솔을 만들지 못했습니다.')
            hwnd=ctypes.windll.kernel32.GetConsoleWindow()
            if hwnd: ctypes.windll.user32.ShowWindow(hwnd,0)
    with socket.socket() as s:
        s.bind(('127.0.0.1',0));port=s.getsockname()[1]
    url='http://127.0.0.1:'+str(port)
    env={**os.environ,'OLLAMA_HOST':'127.0.0.1:'+str(port),'OLLAMA_MODELS':job['homeModels'],'OLLAMA_NO_CLOUD':'1','OLLAMA_KEEP_ALIVE':'0','OLLAMA_NUM_PARALLEL':'1'}
    with open(dest/'ollama.log','wb') as log:
        child=subprocess.Popen([job['ollama'],'serve'],env=env,stdout=log,stderr=log,creationflags=subprocess.CREATE_NEW_PROCESS_GROUP)
        event('resource',kind_name='Ollama',pid=child.pid,status='started',exe=job['ollama'],parent=os.getpid())
        try:
            for _ in range(120):
                cancelled()
                if child.poll() is not None:raise RuntimeError('로컬 모델 서버 시작 실패')
                try:
                    tags=http_json(url+'/api/tags',timeout=1).get('models',[])
                    if model not in [x['name'] for x in tags]:raise RuntimeError('기존 모델을 찾지 못했습니다. 자동 다운로드하지 않습니다.')
                    break
                except (OSError,ValueError):time.sleep(.2)
            else:raise RuntimeError('로컬 모델 서버 준비 시간 초과')
            system='You are a local design editor. Respond in Korean unless the user requests code. Never claim to use tools. Follow the requested output format.'
            if action=='story':system='Create a Korean storyboard. Output only JSON {"scenes":[{"eyebrow":"...","title":"...","body":"...","duration":5}]}, with 3 to 6 distinct scenes. Use natural Korean. No markdown.'
            if translate:system='Translate the following production prompt from Korean into natural English for a local media generation model. Preserve objects, movements, instruments and style. Return only the translation. Do not add explanations.'
            msg={'role':'user','content':prompt}
            if action=='vision':
                if not source:raise ValueError('분석할 이미지가 필요합니다.')
                from PIL import Image
                with Image.open(source) as im:
                    im.thumbnail((896,896)); f=io.BytesIO();im.convert('RGB').save(f,'JPEG',quality=85)
                msg['images']=[base64.b64encode(f.getvalue()).decode()]
            body={'model':model,'stream':False,'keep_alive':0,'messages':[{'role':'system','content':system},msg],'options':{'temperature':.5,'num_ctx':8192,'num_predict':300 if translate else (1700 if action!='vision' else 500)}}
            if action=='story' or structured:body['format']=schema if schema is not None else 'json'
            if selected:body['think']=False
            if structured:
                body['options'].update(temperature=.15,seed=31,num_predict=3000)
            event('progress',percent=22,message='PC의 '+model+' 추론 중')
            response=cancellable_chat(url+'/api/chat',body) if selected else http_json(url+'/api/chat',body,timeout=300)
            text=response['message']['content'].replace('<start_of_image>','').replace('<end_of_image>','').strip()
            if not text:raise ValueError('생성된 문구가 비어 있습니다.')
            if action=='story':
                v=json.loads(text)
                if not isinstance(v.get('scenes'),list) or not v['scenes']:raise ValueError('모델이 편집 가능한 장면을 반환하지 않았습니다.')
                return {'scenes':[{k:x[k] for k in ['eyebrow','title','body','duration'] if k in x} for x in v['scenes'][:16] if isinstance(x,dict)],'text':text,'model':model}
            if structured:
                try:
                    if not isinstance(json.loads(text),dict):raise ValueError()
                except ValueError:
                    raise ValueError('로컬 모델이 완전한 JSON 객체를 반환하지 않았습니다. 요청을 줄이거나 다시 시도하세요.')
                stats={k:response[k] for k in ('total_duration','load_duration','prompt_eval_count','prompt_eval_duration','eval_count','eval_duration','done_reason') if k in response}
                return {'text':text,'model':model,'stats':stats}
            return {'text':text,'model':model}
        finally:
            if child.poll() is None:
                child.send_signal(signal.CTRL_BREAK_EVENT)
                child.wait(timeout=30)
            event('resource',kind_name='Ollama',pid=child.pid,status='closed',exe=job['ollama'],parent=os.getpid())

def infer():
    global prompt
    cancelled()
    event('progress',percent=5,message='로컬 모델 준비 중')
    if action in ['text','story','vision']:return chat()
    if action=='tts':
        import wave
        from piper import PiperVoice
        model=models/'piper-ko'/'ko/ko_KR/kss/medium/ko_KR-kss-medium.onnx'
        engine=PiperVoice.load(str(model),config_path=str(model)+'.json')
        f=dest/'narration.wav'
        with wave.open(str(f),'wb') as out:engine.synthesize_wav(prompt[:5000],out)
        return {'file':str(f)}
    if action=='transcribe':
        from faster_whisper import WhisperModel
        if not source:raise ValueError('전사할 미디어가 필요합니다.')
        m=WhisperModel(str(models/'whisper-small'),device='cpu',compute_type='int8',local_files_only=True,cpu_threads=6)
        segments,info=m.transcribe(str(source),language='ko',vad_filter=True,beam_size=3)
        caps=[]
        for seg in segments:
            cancelled();caps.append({'start':seg.start,'end':seg.end,'text':seg.text.strip()})
        if not caps:raise ValueError('자막을 만들 수 있는 음성이 없습니다.')
        return {'text':' '.join(c['text'] for c in caps),'captions':caps}
    if any('가'<=c<='힣' for c in prompt):
        prompt=chat(translate=True)['text']
        cancelled()
    import media as api
    api.OUT=dest
    if action=='image' and source:
        from PIL import Image
        from diffusers import StableDiffusionXLImg2ImgPipeline
        pipe=StableDiffusionXLImg2ImgPipeline.from_pipe(api._get_pipeline('image'))
        with Image.open(source) as raw:
            im=raw.convert('RGB');im.thumbnail((768,768));im=im.resize((max(64,im.width//8*8),max(64,im.height//8*8)))
        result=pipe(prompt=prompt,image=im,strength=.55,guidance_scale=5,num_inference_steps=18,callback_on_step_end=api.check_step)
        f=dest/'variation.png';result.images[0].save(f);return {'file':str(f)}
    if action=='image':r=api.image_generation(api.ImageRequest(prompt=prompt[:2000],width=768,height=768))
    elif action=='video':r=api.video_generation(api.VideoRequest(prompt=prompt[:2000],frames=max(8,min(32,round(float(inp.get('duration',2))*8))),steps=8))
    elif action=='music':r=api.music_generation(api.MusicRequest(prompt=prompt[:500],seconds=max(1,min(20,int(inp.get('duration',4))))))
    else:raise ValueError('지원하지 않는 로컬 작업입니다.')
    f=dest/Path(r['url']).name
    if not f.is_file() or f.stat().st_size==0:raise ValueError('모델이 결과 파일을 만들지 못했습니다.')
    return {'file':str(f),'model':r.get('model')}

if __name__=='__main__':
    try:
        mutex=None
        if os.name=='nt':
            k=ctypes.WinDLL('kernel32',use_last_error=True)
            k.CreateMutexW.argtypes=[ctypes.c_void_p,ctypes.c_bool,ctypes.c_wchar_p];k.CreateMutexW.restype=ctypes.c_void_p
            mutex=k.CreateMutexW(None,True,'Local\\LocalStudioOfflineInferenceV1')
            err=ctypes.get_last_error()
            if not mutex:raise OSError(err,'로컬 모델 잠금을 만들지 못했습니다.')
            if err==183:
                k.CloseHandle(ctypes.c_void_p(mutex));raise RuntimeError('다른 LocalStudio 창에서 로컬 모델을 사용 중입니다.')
        try:
            if action!='transcribe' and not prompt:raise ValueError('지시 또는 대본을 입력하세요.')
            result=infer();cancelled();event('result',value=result)
        finally:
            if mutex:
                k.ReleaseMutex(ctypes.c_void_p(mutex));k.CloseHandle(ctypes.c_void_p(mutex))
    except Exception as exc:
        event('error',message=str(exc)[:850] or type(exc).__name__);sys.exit(1)
