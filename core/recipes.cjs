'use strict'
const {studio,path,check}=require('./paths.cjs'),{execFile}=require('node:child_process'),{promisify}=require('node:util'),{createHash}=require('node:crypto')
const {contentMotion}=require('./timeline-motion.cjs')
const git=promisify(execFile),repo=path.join(studio,'motion-anything'),revision='2b780435564058d5bddf2f06e69122a3ac9c0a4c',cache=new Map()
function startClock(queryForMotion, analytic) {
 let now=0, serial=0, nextFrame=0, seed=0x4f726269;
 const frames=new Map(), timers=new Map(), resizes=new Set(), animationStarts=new WeakMap();
 const media=window.matchMedia.bind(window);
 const wallTimer=window.setTimeout.bind(window), wallNow=performance.now.bind(performance);
 window.matchMedia=query=>media(queryForMotion(String(query)));
 window.requestAnimationFrame=fn=>{frames.set(++serial,fn);return serial};
 window.cancelAnimationFrame=id=>frames.delete(id);
 // The pinned canvas helpers only need to observe the size of their containers.
 // Check these sizes before drawing; a native callback could clear a painted canvas.
 window.ResizeObserver=class{
  constructor(callback){this.callback=callback;this.targets=new Map()}
  observe(target){this.targets.set(target,null);resizes.add(this)}
  unobserve(target){this.targets.delete(target);if(!this.targets.size)resizes.delete(this)}
  disconnect(){this.targets.clear();resizes.delete(this)}
  flush(){
   const entries=[];
   for(const [target,previous] of this.targets){
    const contentRect=target.getBoundingClientRect();
    if(previous?.width===contentRect.width&&previous.height===contentRect.height)continue;
    this.targets.set(target,contentRect);
    entries.push({target,contentRect});
   }
   if(entries.length)this.callback(entries,this);
  }
 };
 Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
 const epoch=Date.now();
 Date.now=()=>epoch+Math.floor(now);
 Object.defineProperty(performance,'now',{value:()=>now});
 function schedule(fn,delay,args,repeat){
  if(typeof fn!=='function')return 0;
  const step=Math.max(4,Number(delay)||0);
  timers.set(++serial,{fn,args,due:now+step,repeat,step});
  return serial;
 }
 window.setTimeout=(fn,delay,...args)=>schedule(fn,delay,args,false);
 window.setInterval=(fn,delay,...args)=>schedule(fn,delay,args,true);
 window.clearTimeout=window.clearInterval=id=>timers.delete(id);
 function css(origin,time){
  for(const animation of document.getAnimations()){
   if(!animationStarts.has(animation))animationStarts.set(animation,origin);
   animation.pause();
   animation.currentTime=Math.max(0,time-animationStarts.get(animation));
  }
 }
 function runFrames(ms){
  now=ms;
  for(const resize of resizes)resize.flush();
  const pending=[...frames.values()];
  frames.clear();
  for(const fn of pending)fn(ms);
 }
 // Keep a fixed simulation cadence so frame history is identical for playback and seeks.
 // Long seeks advance physics more coarsely after the initial 12 seconds.
 function step(t){return t<12000?1000/60:t<60000?1000/12:500}
 function nextBoundary(t){
  const start=t<12000?0:t<60000?12000:60000;
  const period=step(t);
  return start+(Math.floor((t-start+.000001)/period)+1)*period;
 }
 function advance(dest){
  for(;;){
   const upcoming=[...timers].reduce((hit,job)=>!hit||job[1].due<hit[1].due?job:hit,null);
   const due=upcoming?.[1].due??Infinity;
   const frameAt=frames.size&&!analytic?nextFrame:Infinity;
   if(Math.min(due,frameAt)>dest+.000001)break;
   if(due<=frameAt){
    const [id,job]=upcoming;
    now=due;
    if(!frames.size&&nextFrame<due)nextFrame=nextBoundary(due);
    if(job.repeat)job.due+=job.step;else timers.delete(id);
    css(due,due);
    job.fn(...job.args);
    css(due,due);
   }else{
    runFrames(frameAt);
    nextFrame+=step(frameAt);
   }
  }
  if(analytic&&frames.size)runFrames(dest);
  if(nextFrame<=dest){
   // No queued frame callback before this time, so there was nothing to simulate.
   nextFrame=nextBoundary(dest);
  }
  now=dest;
  css(dest,dest);
  document.body.getBoundingClientRect();
 }
 const ready=new Promise(resolve=>window.addEventListener('load',resolve,{once:true}));
 async function viewportReady(width,height){
  if(!(width>0&&height>0))return;
  const until=wallNow()+900;
  while(Math.abs(window.innerWidth-width)>1||Math.abs(window.innerHeight-height)>1){
   if(wallNow()>until)throw Error('모션 프레임 크기가 준비되지 않았습니다.');
   await new Promise(resolve=>wallTimer(resolve,16));
  }
 }
 let last=-1;
 window.addEventListener('message',async event=>{
  if(event.source!==parent||event.data?.kind!=='ls-clock')return;
  const {time,seq,width,height}=event.data;
  const dest=Math.max(0,Math.min(Number(time)||0,3600))*1000;
  await ready;
  let error='';
  try{
   const first=last===-1;
   if(first){await viewportReady(width,height);css(0,0)}
   if(dest!==last){advance(dest);last=dest}
  }catch(e){error=String(e.message||e).slice(0,150)}
  parent.postMessage({kind:'ls-frame',seq,error},'*');
 });
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
async function source(file){
 check(/^recipes\/[\w./-]+\.(html|css|js)$/i.test(file)&&!file.split('/').includes('..'),'원본 경로 오류')
 const {stdout}=await git('git',['-C',repo,'show',revision+':'+file],{encoding:'utf8',windowsHide:true,maxBuffer:1024*1024,timeout:7000});return stdout.replaceAll('\r\n','\n')
}
const attr=(raw,key)=>new RegExp('(?:^|\\s)'+key+'\\s*=\\s*["\\x27]([^"\\x27]+)["\\x27]','i').exec(raw)?.[1]
async function build(item){
 check(item.kind==='motion'&&['Apache-2.0','MIT','Hippocratic-2.1'].includes(item.license),'이 원본은 참고 자료로 보관합니다.')
 const src=item.origin.path;check(/^recipes\/[\w-]+\/[\w-]+\/recipe\.motion\.yaml$/.test(src));const folder=path.posix.dirname(src)
 const resolve=r=>{check(/^[\w./-]+$/.test(r)&&!r.startsWith('/'),'외부 자료가 필요한 원본입니다.');return path.posix.normalize(folder+'/'+r)}
 const orbit=path.posix.basename(folder)==='fx-orbit-ring'
 const bridge='('+startClock.toString()+')('+contentMotion.toString()+','+orbit+');'
 let html=await source(folder+'/preview.html');const scripts=[bridge]
 async function replacements(regex,fn){const hits=[...html.matchAll(regex)];for(const m of hits){const v=await fn(m);html=html.replace(m[0],()=>v)}}
 await replacements(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi,async m=>{const src=attr(m[1],'src'),s=src?await source(resolve(src)):m[2];scripts.push(s);return '<script>'+s.replace(/<\/script/gi,'<\\/script')+'</script>'})
 // Transform the inline blocks before adding the linked stylesheets.
 html=html.replace(/<style\b([^>]*)>([\s\S]*?)<\/style\s*>/gi,(_,attrs,css)=>'<style'+attrs+'>'+contentMotion(css)+'</style>')
 await replacements(/<link\b([^>]*)>/gi,async m=>{const href=attr(m[1],'href');if(!href||attr(m[1],'rel')!=='stylesheet')return '';const css=contentMotion(await source(resolve(href)));return '<style>'+css.replace(/<\/style/gi,'')+'</style>'})
 html=html.replace(/<meta\b[^>]*http-equiv[^>]*>/gi,'').replace(/<base\b[^>]*>/gi,'').replace(/<head\b[^>]*>/i,m=>m+'<script>'+bridge+'</script>'+(orbit?'<style>button.replay{display:none!important}</style>':''))
 const hashes=scripts.map(s=>"'sha256-"+createHash('sha256').update(s.replace(/<\/script/gi,'<\\/script')).digest('base64')+"'").join(' ')
 return {html,csp:"sandbox allow-scripts; default-src 'none'; script-src "+hashes+"; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'"}
}
async function recipe(id){if(cache.has(id))return cache.get(id);const item=await require('../catalog/index.cjs').describe(id),p=await build(item);if(cache.size>=24)cache.delete(cache.keys().next().value);cache.set(id,p);return p}
module.exports={recipe}
