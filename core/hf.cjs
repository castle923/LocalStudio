'use strict'
const {path,fs,check,tools,studio,root}=require('./paths.cjs'),{spawn}=require('node:child_process')
async function render(p,d,fmt,out,ctx){
 check(['hf-mp4','hf-webm','hf-mov'].includes(fmt));check([24,25,30,50,60].includes(p.fps),'원본 엔진 출력은 24·25·30·50·60 fps를 지원합니다. 프로젝트 설정을 확인하세요.')
 check(!p.scenes.some(s=>s.artSource||s.nativeRecipe||s.layers?.length||s.grade||s.brandLogo),'이 원본 엔진 구성은 기본 장면을 지원합니다. HTML·모션 원본을 포함한 프로젝트는 MP4나 GIF를 선택하세요.')
 const work=path.join(ctx.dir,'composition'),zip=path.join(ctx.dir,'source.zip'),om=path.join(studio,'openmotion')
 await require('./interop.cjs').projectArchive(p,d,zip,{...ctx,compositionDir:work})
 const bin=path.join(tools,'bin'),chrome=path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe')
 const {pathToFileURL}=require('node:url')
 const env={...process.env,HYPERFRAMES_NO_TELEMETRY:'1',HYPERFRAMES_PREVIEW_HOST:'127.0.0.1',HYPERFRAMES_BROWSER_PATH:chrome,HYPERFRAMES_FFMPEG_PATH:path.join(bin,'ffmpeg.exe'),HYPERFRAMES_FFPROBE_PATH:path.join(bin,'ffprobe.exe'),HYPERFRAMES_CACHE_DIR:path.join(ctx.dir,'cache'),HF_HUB_OFFLINE:'1',npm_config_offline:'true',NODE_DISABLE_COMPILE_CACHE:'1',DO_NOT_TRACK:'1',NODE_OPTIONS:'--require "'+path.join(root,'core','offline-child.cjs').replaceAll('\\','/')+'" --import='+pathToFileURL(path.join(om,'shared','hyperframes-capture-fix.mjs')).href}
 ctx.progress(8,'원본 HyperFrames 엔진 준비')
 const worker=spawn(process.execPath,[path.join(om,'node_modules','hyperframes','bin','hyperframes.mjs'),'render',work,'--format',fmt.slice(3),'--fps',String(p.fps),'--quality','standard','--workers','1','-o',out],{env,cwd:work,windowsHide:true,stdio:['ignore','pipe','pipe']})
 ctx.resource?.({kind:'hyperframes',pid:worker.pid,executable:process.execPath,parent:process.pid,status:'started',time:new Date().toISOString()})
 let log='';const chunk=c=>{const s=c.toString();log=(log+s).slice(-4000);const m=s.match(/(\d+)%/);if(m)ctx.progress(Math.min(98,Math.max(10,+m[1])),'HyperFrames 렌더 중')}
 worker.stdout.on('data',chunk);worker.stderr.on('data',chunk)
 // Do not interrupt a CLI with active browser workers. Cancellation drains its local process tree first.
 const cancelling=()=>ctx.progress(0,'원본 엔진을 종료하는 중입니다. 현재 렌더 종료 후 결과를 폐기합니다.')
 ctx.signal.addEventListener('abort',cancelling,{once:true})
 try{const code=await new Promise((ok,no)=>{worker.once('error',no);worker.once('close',ok)});ctx.signal.throwIfAborted();check(code===0,'HyperFrames 원본 출력 실패 · '+log.replace(/\x1b\[[0-9;]*m/g,'').slice(-400));check(fs.statSync(out).size>0)}
 finally{ctx.signal.removeEventListener('abort',cancelling);ctx.resource?.({kind:'hyperframes',pid:worker.pid,status:'closed',time:new Date().toISOString()})}
}
module.exports={render}
