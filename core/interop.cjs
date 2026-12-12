'use strict'
const {path,studio,fs,dep,file,uuid}=require('./paths.cjs'),{esc}=require('./project.cjs')
const cp=require('node:child_process'),{promisify}=require('node:util'),exec=promisify(cp.execFile)
const checkEntry=n=>require('./import.cjs').zipName(n)
async function projectArchive(p,projectDir,out,ctx){
 const zip=new (dep('jszip'))(),gsap=path.join(studio,'openmotion','library','components','showcase','aurora','vendor','gsap-3.14.2','dist','gsap.min.js')
 zip.file('gsap.min.js',fs.readFileSync(gsap));zip.file('localstudio.json',JSON.stringify(p,null,2))
 const duration=p.scenes.reduce((n,s)=>n+s.duration,0),q=esc;let start=0,per='',script=''
 for(const [i,original] of p.scenes.entries()){
  let s=original,a=p.assets.find(a=>a.file===s.media)
  if(s.artSource||s.nativeRecipe||s.layers?.length||s.grade||s.brandLogo){
   if(!ctx.baseUrl||!ctx.dir)throw Error('원본 모션 장면 변환에는 실행 중인 편집기가 필요합니다.')
   const name='baked-'+i+'.mp4',dest=path.join(ctx.dir,name),slice={...p,scenes:[s],captions:[],audio:[]}
   await require('../render/index.cjs').publish(slice,projectDir,'mp4',dest,ctx)
   zip.file('assets/'+name,fs.createReadStream(dest));a={file:name,type:'video/mp4'};s={...s,media:name,title:'',eyebrow:'',body:'',html:'',caption:'',layout:'poster',fit:'cover',motion:'none'}
  }
  const key='clip'+i,media=a?(a.type.startsWith('video/')?'<video muted playsinline':'<img alt=""')+' id="media'+i+'" class="clip media '+q(s.layout)+'" data-start="'+start+'" data-duration="'+s.duration+'" data-track-index="2" src="assets/'+file(a.file)+'" style="object-fit:'+s.fit+'">'+(a.type.startsWith('video/')?'</video>':''):''
  const sub=p.captions?.filter(c=>c.start<start+s.duration&&c.end>start)||[]
  per+='<div id="back'+i+'" class="clip" data-start="'+start+'" data-duration="'+s.duration+'" data-track-index="1" style="background:'+s.bg+'"></div>'+media+'<div data-composition-id="'+key+'" data-width="'+p.width+'" data-height="'+p.height+'" id="'+key+'" class="clip '+q(s.layout)+'" data-start="'+start+'" data-duration="'+s.duration+'" data-track-index="3" style="color:'+s.fg+'"><div class="copy"><small style="color:'+s.accent+'">'+q(s.eyebrow)+'</small><h1>'+q(s.title)+'</h1><p>'+q(s.body)+'</p>'+s.html+'</div><aside>'+q(s.caption)+'</aside>'+sub.map((c,n)=>'<aside id="sub'+i+'_'+n+'">'+q(c.text)+'</aside>').join('')+'</div>'
  // HyperFrames controls clip visibility using data-start and data-duration.
  if(s.motion!=='none')script+='tl.from("#'+key+' .copy",{opacity:0,y:'+(s.motion==='rise'?48:0)+',x:'+(s.motion==='slide'?-55:0)+',scale:'+(s.motion==='zoom'?.86:1)+',duration:'+Math.min(.8,s.duration/2)+'},'+(start+s.delay)+');'
  sub.forEach((c,n)=>{script+='tl.set("#sub'+i+'_'+n+'",{autoAlpha:0},0);tl.set("#sub'+i+'_'+n+'",{autoAlpha:1},'+Math.max(start,c.start)+');tl.set("#sub'+i+'_'+n+'",{autoAlpha:0},'+Math.min(start+s.duration,c.end)+');'})
  start+=s.duration
 }
 for(const a of p.assets)zip.file('assets/'+file(a.file),fs.createReadStream(path.join(projectDir,'assets',a.file)))
 const tracks=p.audio.map((a,i)=>'<audio id="audio'+i+'" src="assets/'+file(a.file)+'" data-start="'+a.start+'" data-duration="'+a.duration+'" data-media-start="'+a.offset+'" data-volume="'+a.volume+'" data-track-index="'+(i+4)+'"></audio>').join('')
 zip.file('index.html','<!doctype html><html lang="ko"><meta charset="utf-8"><title>'+q(p.name)+'</title><style>*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif}#main{position:relative;width:'+p.width+'px;height:'+p.height+'px;overflow:hidden}.clip{position:absolute;inset:0;display:flex;align-items:center;padding:7%}.clip.center{justify-content:center;text-align:center}.copy{position:relative;z-index:1}.split .copy{max-width:48%}.media{position:absolute;inset:0;width:100%;height:100%}.media.clip{padding:0}.media.split{left:0;width:49%}.split .copy{margin-left:50%}h1{font-size:'+Math.round(p.height*.075)+'px;margin:.28em 0}p{font-size:'+Math.round(p.height*.035)+'px;white-space:pre-wrap}small,aside{font-size:'+Math.round(p.height*.026)+'px}aside{position:absolute;bottom:5%;left:5%;right:5%;text-align:center}</style><script src="gsap.min.js"></script><div id="main" data-composition-id="main" data-start="0" data-width="'+p.width+'" data-height="'+p.height+'" data-duration="'+duration+'" data-fps="'+p.fps+'">'+per+tracks+'</div><script>const tl=gsap.timeline({paused:true});'+script+'window.__timelines={main:tl};tl.time(0);</script></html>')
 const words=[];for(const c of p.captions||[]){const terms=String(c.text).trim().split(/\s+/).filter(Boolean);const step=(c.end-c.start)/terms.length;terms.forEach((text,i)=>words.push({text:text.replace(/[<>]/g,''),start:c.start+i*step,end:c.start+(i+1)*step}))}
 if(words.length){const om=require('./openmotion-caption.cjs');const model=om.buildCaptionModel(words,{width:p.width,height:p.height,duration,wordsPerGroup:5});zip.file('compositions/captions.html',om.generateCaptionHtml(model))}
 zip.file('README.txt','LocalStudio 개인용 프로젝트입니다. index.html은 HyperFrames 구성이며 localstudio.json은 원본 재편집용입니다. GSAP의 라이선스 고지는 gsap.min.js에 보존되어 있습니다. 미디어 공개 시 각 자료의 권리를 확인하세요.')
 if(ctx.compositionDir){fs.mkdirSync(ctx.compositionDir,{recursive:true});for(const e of Object.values(zip.files)){if(e.dir)continue;checkEntry(e.name);const dest=path.join(ctx.compositionDir,e.name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,await e.async('nodebuffer'),{flag:'wx'})}return}
 await require('node:stream/promises').pipeline(zip.generateNodeStream({streamFiles:true}),fs.createWriteStream(out,{flags:'wx'}),{signal:ctx.signal})
}
async function analyze(p,k,ctx){
 const a=p.assets.find(x=>x.file===k&&x.type.startsWith('video/'));if(!a)throw Error('영상 파일을 선택하세요.')
 const {tools,dir}=require('./paths.cjs'),ff=path.join(tools,'bin','ffmpeg.exe'),probe=path.join(tools,'bin','ffprobe.exe'),input=path.join(dir(p.id),'assets',file(k))
 const opts={signal:ctx.signal,cwd:ctx.dir,windowsHide:true,timeout:120000,maxBuffer:5*1024**2}
 const {stdout}=await exec(probe,['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',input],opts)
 const seconds=Math.min(120,Number(stdout));if(!Number.isFinite(seconds)||seconds<.2)throw Error('영상 길이를 확인하지 못했습니다.')
 ctx.progress(8,'앞부분 최대 120초의 컷을 찾는 중')
 const {stderr}=await exec(ff,['-hide_banner','-nostdin','-t',String(seconds),'-i',input,'-an','-vf',"fps=4,scale=160:-2,select='gt(scene,0.22)',showinfo",'-f','null','-'],opts)
 const cuts=[0];for(const m of stderr.matchAll(/pts_time:([0-9.]+)/g)){const x=Number(m[1]);if(x-cuts.at(-1)>=.6&&seconds-x>=.45&&cuts.length<24)cuts.push(x)}
 if(cuts.length===1&&seconds>7)for(let x=5;x<seconds-1&&cuts.length<24;x+=5)cuts.push(x)
 return {scenes:cuts.map((x,i)=>({id:uuid(),title:'',body:'',eyebrow:'',media:k,mediaOffset:x,duration:+((cuts[i+1]??seconds)-x).toFixed(3),layout:'poster',motion:'none',fit:'contain'})),seconds}
}
module.exports={projectArchive,analyze}
