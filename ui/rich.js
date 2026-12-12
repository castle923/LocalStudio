'use strict'
;(()=>{
 const base=window.StudioScene.draw.bind(window.StudioScene),state=new WeakMap()
 const number=(v,f)=>Number.isFinite(Number(v))?Number(v):f,clamp=v=>Math.max(0,Math.min(1,v)),ease=v=>v*v*(3-2*v)
 function keyframe(scene,time){
  const a=(Array.isArray(scene.keyframes)?scene.keyframes:[]).filter(k=>Number.isFinite(Number(k.time))).slice().sort((x,y)=>x.time-y.time)
  if(!a.length)return {}
  let l=a[0],r=a[a.length-1]
  for(let i=1;i<a.length;i++)if(time<=a[i].time){l=a[i-1];r=a[i];break}
  const p=clamp((time-number(l.time,0))/(number(r.time,0)-number(l.time,0)||1)),out={}
  for(const k of ['x','y','scale','opacity','rotation'])if(Number.isFinite(Number(l[k]))||Number.isFinite(Number(r[k]))){const x=number(l[k],k==='scale'||k==='opacity'?1:0);out[k]=x+(number(r[k],x)-x)*p}
  return out
 }
 function restore(s){
  for(const [el,props] of s.changed)for(const [name,old] of props){if(old.value)el.style.setProperty(name,old.value,old.priority);else el.style.removeProperty(name)}
  s.changed.clear()
 }
 function set(s,el,name,value){
  let props=s.changed.get(el);if(!props){props=new Map();s.changed.set(el,props)}
  if(!props.has(name))props.set(name,{value:el.style.getPropertyValue(name),priority:el.style.getPropertyPriority(name)})
  el.style.setProperty(name,value,'important')
 }
 function unfold(s,doc,height){
  const html=doc.documentElement,body=doc.body
  for(const el of [html,body]){set(s,el,'height','auto');set(s,el,'min-height','100%');set(s,el,'max-height','none');set(s,el,'overflow-y','visible')}
  set(s,html,'overflow-y','auto');set(s,html,'scroll-behavior','auto')
  for(const el of body.querySelectorAll('*')){
   const style=doc.defaultView.getComputedStyle(el)
   if(['hidden','clip','auto','scroll'].includes(style.overflowY)&&el.clientHeight>=height*.35&&el.scrollHeight>el.clientHeight+10){
    set(s,el,'overflow-y','visible');set(s,el,'height','auto');set(s,el,'max-height','none')
   }
  }
  return Math.max(0,doc.scrollingElement.scrollHeight-height)
 }
 window.StudioScene.draw=async(root,scene,time,assetUrl,width,height)=>{
  const art=scene.artifact;if(!art?.markup){state.delete(root);return base(root,scene,time,assetUrl,width,height)}
  const sw=Number(scene.artWidth)||1920,sh=Number(scene.artHeight)||1080,values=scene.artValues||[],encoded=JSON.stringify(values),old=state.get(root)
  let frame=old?.frame
  if(!frame||!root.contains(frame)||old.markup!==art.markup||old.css!==art.css){
   root.replaceChildren();frame=document.createElement('iframe');frame.title='격리된 디자인 미리보기';frame.setAttribute('sandbox','allow-same-origin');frame.tabIndex=-1
   frame.style.cssText='position:absolute;top:0;left:0;border:0;pointer-events:none;background:white;transform-origin:0 0'
   const ready=new Promise((ok,no)=>{const timeout=setTimeout(()=>no(Error('디자인을 여는 데 시간이 초과됐습니다.')),8000);frame.onload=()=>{clearTimeout(timeout);ok()}})
   // The frame disables scripts, forms, navigation links and remote resources. Only server-compiled markup enters it.
   const css=String(art.css||'').replace(/<\/style/gi,'')
   frame.srcdoc='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; script-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; img-src data:; font-src data:; base-uri &apos;none&apos;; form-action &apos;none&apos;"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;scrollbar-width:none}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none}*{box-sizing:border-box}'+css+'\n*{transition:none!important}</style></head><body>'+art.markup+'</body></html>'
   root.append(frame);await ready;state.set(root,{frame,markup:art.markup,css:art.css,encoded:null,changed:new Map()})
  }
  const doc=frame.contentDocument;if(!doc)return
  const current=state.get(root);restore(current)
  const seconds=Math.max(0,number(time,0)),duration=Math.max(.2,number(scene.duration,5)),delay=Math.max(0,number(scene.delay,0))
  frame.style.width=sw+'px';frame.style.height=sh+'px'
  if(current.encoded!==encoded){doc.querySelectorAll('[data-ls-text]').forEach(el=>{const i=+el.dataset.lsText;el.textContent=values[i]??art.texts?.[i]??''});current.encoded=encoded}
  doc.defaultView.scrollTo(0,0)
  doc.body.getBoundingClientRect()
  if(!current.animations)current.animations=doc.getAnimations()
  if(current.authored===undefined)current.authored=current.animations.some(a=>typeof a.animationName==='string')
  for(const a of current.animations){a.pause();a.currentTime=seconds*1000}
  let mode=['auto','tour','reveal','original'].includes(scene.webMotion)?scene.webMotion:'auto'
  if(mode==='auto')mode=current.authored?'original':scene.motion==='none'?'original':'tour'
  const progress=ease(clamp((seconds-delay)/Math.max(.3,duration*.85)))
  let maxScroll=0
  if(mode==='tour'){
   maxScroll=unfold(current,doc,sh)
   doc.defaultView.scrollTo(0,maxScroll*progress)
  }
  if(mode==='tour'||mode==='reveal'){
   const total=Math.max(sh,doc.scrollingElement.scrollHeight),motion=scene.motion||'rise'
   const targets=[...doc.body.querySelectorAll('h1,h2,h3,p,article,[class*="card" i]')].slice(0,100)
   targets.forEach((el,i)=>{
    const style=doc.defaultView.getComputedStyle(el),rect=el.getBoundingClientRect()
    if(style.display==='none'||style.visibility==='hidden'||!rect.width||!rect.height)return
    const offset=mode==='tour'?clamp((rect.top+doc.defaultView.scrollY)/total)*duration*.6:Math.min(i,8)*.12
    const p=ease(clamp((seconds-delay-offset)/.65))
    const original=style.transform==='none'?'':style.transform
    const movement=motion==='slide'?'translateX('+(-22*(1-p))+'px)':motion==='zoom'?'scale('+(0.94+.06*p)+')':'translateY('+(20*(1-p))+'px)'
    set(current,el,'transform',movement+' '+original);set(current,el,'opacity',String((.35+.65*p)*number(style.opacity,1)))
   })
  }
  const k=keyframe(scene,seconds),camera=mode==='tour'?1.02+progress*.05:1,scale=Math.max(.01,number(scene.scale,1)*number(k.scale,1))*camera
  const dx=(number(scene.x,0)+number(k.x,0))*root.clientWidth/100,dy=(number(scene.y,0)+number(k.y,0))*root.clientHeight/100
  frame.style.opacity=String(clamp(number(k.opacity,1)))
  frame.style.transform='translate('+(dx-(camera-1)*root.clientWidth/2)+'px,'+(dy-(camera-1)*root.clientHeight/2)+'px) scale('+(root.clientWidth/sw*scale)+','+(root.clientHeight/sh*scale)+') rotate('+number(k.rotation,0)+'deg)'
  let cap=root.querySelector('.ls-rich-cap');if(scene.caption){if(!cap){cap=document.createElement('div');cap.className='ls-rich-cap';cap.style.cssText='position:absolute;bottom:4%;left:12%;right:12%;text-align:center;background:#061016cf;color:white;border-radius:4px;padding:.5% 1%;font:600 1em Malgun Gothic,sans-serif';root.append(cap)}cap.textContent=scene.caption}else cap?.remove()
  await doc.fonts.ready
 }
})()
