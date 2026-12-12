'use strict'
const {fs,path,tools,check}=require('../core/paths.cjs'),{spawn}=require('node:child_process')
const data=path.join(process.env.LOCALAPPDATA,'LocalStudio','ai'),models=path.join(data,'models'),py=path.join(data,'.venv','Scripts','python.exe'),ollama=path.join(process.env.LOCALAPPDATA,'Programs','Ollama','ollama.exe')
const os=require('os'),homeModels=path.join(os.homedir(),'.ollama','models')
const exists=f=>{try{return fs.statSync(f).size>0}catch{return false}}
const portfolioModels=[
 {id:'qwen3:4b-instruct',label:'Qwen3 4B Instruct'},
 {id:'qwen3:14b',label:'Qwen3 14B'}
]
function installedOllama(model,tag){
 try{const b=JSON.parse(fs.readFileSync(path.join(homeModels,'manifests','registry.ollama.ai','library',model,tag)));return [b.config,...b.layers].every(x=>exists(path.join(homeModels,'blobs',x.digest.replace(':','-'))))}catch{return false}
}
const file=(n,k)=>exists(path.join(models,n,k))
function status(){
 const runtime=exists(py),q=exists(ollama)&&installedOllama('qwen3','4b-instruct'),gem=exists(ollama)&&installedOllama('gemma3','4b'),piper=file('piper-ko','ko/ko_KR/kss/medium/ko_KR-kss-medium.onnx'),w=file('whisper-small','model.bin')
 const ssd=['unet/diffusion_pytorch_model.fp16.safetensors','vae/diffusion_pytorch_model.fp16.safetensors','text_encoder/model.fp16.safetensors','text_encoder_2/model.fp16.safetensors'].every(k=>file('ssd-1b',k))
 const vid=file('animatediff-v1-5-2','diffusion_pytorch_model.fp16.safetensors')&&['unet/diffusion_pytorch_model.fp16.safetensors','text_encoder/model.fp16.safetensors','vae/diffusion_pytorch_model.fp16.safetensors'].every(k=>file('sd15-video-base',k))
 const mus=file('musicgen-small','model.safetensors'),entry=(v,detail)=>({ready:runtime&&v,detail:(runtime&&v?'':'미설치 또는 준비 중 · ')+detail})
 return {local:true,portfolioModels:portfolioModels.map(({id,label})=>({id,label,ready:runtime&&exists(ollama)&&installedOllama(...id.split(':'))})),features:{text:entry(q,'Qwen3 4B · 로컬 한국어 글쓰기'),story:entry(q,'Qwen3 4B · 구조화된 장면과 대본'),vision:entry(gem,'Gemma 3 4B · 이미지와 문구 분석'),tts:entry(piper,'Piper · 한국어 KSS 음성'),transcribe:entry(w,'Whisper small · 한국어 음성에서 타임코드 자막 추출'),image:entry(ssd,'SSD-1B · 텍스트 또는 참조 이미지에서 생성'),video:entry(vid,'AnimateDiff · 8 fps, 1~4초 생성'),music:entry(mus,'MusicGen small · 1~20초, 비상업용 CC BY-NC 4.0')}}
}
const active=new Set()
async function run(action,input,ctx){
 ctx.signal.throwIfAborted()
 const state=status(),st=state.features[action]
 if(action==='text'&&(input.model!==undefined||input.structured===true)){
  const selected=state.portfolioModels.find(item=>item.id===input.model)
  check(selected,'사용 가능한 포트폴리오 모델을 선택하세요.')
  if(input.structured===true&&input.schema!==undefined)check(input.schema&&typeof input.schema==='object'&&!Array.isArray(input.schema),'구조화 출력 스키마를 확인하세요.')
  check(selected.ready,selected.label+' 모델이 이 PC에 준비되지 않았습니다. 설치된 모델을 선택하세요.')
 }else check(st?.ready,st?.detail||'지원하지 않는 AI 작업입니다.')
 check(!active.size,'로컬 모델이 사용 중입니다.')
 const env={...process.env,HF_HUB_OFFLINE:'1',HF_HUB_DISABLE_TELEMETRY:'1',TRANSFORMERS_OFFLINE:'1',DIFFUSERS_OFFLINE:'1',HF_HOME:path.join(data,'huggingface'),OLLAMA_NO_CLOUD:'1',HF_HUB_DISABLE_IMPLICIT_TOKEN:'1',PYTHONUTF8:'1',PYTHONIOENCODING:'utf-8',PYTHONDONTWRITEBYTECODE:'1',NO_PROXY:'127.0.0.1,localhost',HTTP_PROXY:'',HTTPS_PROXY:'',ALL_PROXY:'',DO_NOT_TRACK:'1',TOKENIZERS_PARALLELISM:'false'}
 const child=spawn(py,['-u',path.join(__dirname,'worker.py')],{cwd:ctx.dir,env,windowsHide:true,stdio:['pipe','pipe','pipe']});let lines='',err='',result,failure
 const event=(kind,pid,status,exe,parent)=>ctx.resource?.({kind,pid,status,executable:exe,parent,time:new Date().toISOString()})
 event('AI Python',child.pid,'started',py,process.pid)
 const abort=()=>{try{fs.writeFileSync(path.join(ctx.dir,'cancel.request'),'cancel')}catch{}ctx.progress(0,'작업을 정상 종료하는 중입니다.')}
 ctx.signal.addEventListener('abort',abort,{once:true});if(ctx.signal.aborted)abort();child.stderr.setEncoding('utf8');child.stderr.on('data',s=>{err=(err+s).slice(-2000)})
 child.stdout.setEncoding('utf8');child.stdout.on('data',s=>{lines+=s;let i;while((i=lines.indexOf('\n'))>=0){const line=lines.slice(0,i);lines=lines.slice(i+1);if(!line.startsWith('LS_EVENT '))continue;try{const m=JSON.parse(line.slice(9));if(m.type==='progress')ctx.progress(m.percent,m.message);if(m.type==='result')result=m.value;if(m.type==='error')failure=m.message;if(m.type==='resource')event(m.kind||m.kind_name,m.pid,m.status,m.exe,m.parent)}catch{}}})
 child.stdin.on('error',()=>{});child.stdin.end(JSON.stringify({action,input,dir:ctx.dir,ollama,homeModels,toolDir:tools}))
 const done=new Promise((ok,no)=>{child.once('error',no);child.once('close',code=>{if(code===0&&result)ok(result);else no(Error(failure||('로컬 모델 실패 · '+err.slice(-400))))})});active.add(done)
 try{const out=await done;ctx.signal.throwIfAborted();return out}
 catch(error){ctx.signal.throwIfAborted();throw error}
 finally{active.delete(done);ctx.signal.removeEventListener('abort',abort);event('AI Python',child.pid,'closed',py,process.pid)}
}
module.exports={status,run,close:()=>Promise.allSettled([...active])}
