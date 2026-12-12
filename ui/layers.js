'use strict'
;(()=>{
 const native=window.StudioScene.draw.bind(window.StudioScene)
 const num=(x,defaultValue)=>Number.isFinite(Number(x))?Number(x):defaultValue
 async function wait(el,kind,ready){if(ready())return;await new Promise((ok,no)=>{let timer;function done(e){clearTimeout(timer);el.removeEventListener(kind,done);el.removeEventListener('error',done);if(e?.type==='error'||e===false)no(Error('레이어 미디어를 열 수 없습니다.'));else ok()}el.addEventListener(kind,done);el.addEventListener('error',done);timer=setTimeout(()=>done(false),5500);if(ready())done()})}
 window.StudioScene.draw=async(root,s,t,asset,w,h)=>{
  await native(root,s,t,asset,w,h)
  root.querySelectorAll(':scope > .ls-extra-layer').forEach(el=>el.remove())
  const grade=s.grade||{},filter='brightness('+num(grade.brightness,1)+') contrast('+num(grade.contrast,1)+') saturate('+num(grade.saturation,1)+')'
  root.style.filter=filter
  for(const l of s.layers||[]){if(t<l.start||t>l.start+l.duration||l.visible===false)continue
   const el=document.createElement('div');el.className='ls-extra-layer';const age=t-l.start,opacity=num(l.opacity,1)*Math.min(1,(age+.015)/(num(l.fade,0)||.001))
   el.style.cssText='position:absolute;display:flex;align-items:center;justify-content:center;white-space:pre-wrap;overflow:hidden;pointer-events:none;box-sizing:border-box'
   Object.assign(el.style,{left:l.x+'%',top:l.y+'%',width:l.w+'%',height:l.h+'%',opacity:String(opacity),transform:'rotate('+num(l.rotation,0)+'deg)',borderRadius:l.kind==='ellipse'?'50%':num(l.radius,0)+'px',mixBlendMode:['screen','multiply','overlay','normal'].includes(l.blend)?l.blend:'normal',background:['rect','ellipse'].includes(l.kind)?l.color:'transparent'})
   if(l.kind==='text'){el.textContent=l.text;Object.assign(el.style,{color:l.color,font:'700 '+Math.max(4,root.clientHeight*l.size/100)+'px/1.1 "Malgun Gothic", sans-serif',textAlign:'center'})}
   if(l.kind==='image'||l.kind==='video'){
    const im=document.createElement(l.kind==='image'?'img':'video');im.style.cssText='width:100%;height:100%;object-fit:'+ (l.fit==='contain'?'contain':'cover');im.src=asset(l.file);im.alt='';im.muted=true;im.playsInline=true;el.append(im);root.append(el)
    if(l.kind==='image')await im.decode();else{await wait(im,'loadeddata',()=>im.readyState>=2);const target=Math.max(0,Math.min(Number.isFinite(im.duration)?im.duration-.001:age,age+num(l.offset,0)));if(Math.abs(im.currentTime-target)>.02){im.currentTime=target;await wait(im,'seeked',()=>!im.seeking)}}}
   else root.append(el)
  }
 }
})()
