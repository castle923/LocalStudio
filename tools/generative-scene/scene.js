/* LocalStudio generative scene · Canvas 2D with Three.js and GSAP. */
import { Vector3, Euler, Quaternion, PerspectiveCamera } from 'three'
import { gsap } from 'gsap/gsap-core.js'
const createSea = (canvas, options = {}) => {
  const context = canvas.getContext('2d', {alpha: false})
  if (!context) throw new Error('Canvas 2D is unavailable')
  let input
  try { input = JSON.parse(canvas.dataset.composition || '{}') } catch { input = {} }
  const finite = (value, fallback, min, max) => Number.isFinite(Number(value)) ? Math.max(min, Math.min(max, Number(value))) : fallback
  const color = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value.toLowerCase() : fallback
  const model = {
    motif: ['orbit','wave','bloom'].includes(input.motif) ? input.motif : 'orbit',
    background: color(input.background, '#0b1b28'), foreground: color(input.foreground, '#ebfffb'),
    accent: color(input.accent, '#67e6d4'), secondary: color(input.secondary, '#769ee9'),
    speed: finite(input.speed, 1, .3, 2), density: Math.round(finite(input.density, 60, 24, 120)),
    seed: Math.round(finite(input.seed, 42, 1, 9999)),
    layers: (Array.isArray(input.layers) && input.layers.length ? input.layers.slice(0, 3) : [{}]).map(layer => ({
      x: finite(layer?.x, 55, 0, 100), y: finite(layer?.y, 45, 0, 100),
      size: finite(layer?.size, 64, 10, 100), tilt: finite(layer?.tilt, 25, -90, 90),
      count: Math.round(finite(layer?.count, 12, 3, 32))
    }))
  }
  const alpha = (hex, a) => 'rgba(' + parseInt(hex.slice(1,3),16) + ',' + parseInt(hex.slice(3,5),16) + ',' + parseInt(hex.slice(5,7),16) + ',' + Math.max(0, Math.min(1, a)) + ')'
  const light = (hex) => (.2126*parseInt(hex.slice(1,3),16)+.7152*parseInt(hex.slice(3,5),16)+.0722*parseInt(hex.slice(5,7),16)) > 150
  const white = light(model.background)
  const ink = white ? .8 : 1
  const target = options.input || canvas
  let width = 1, height = 1, ratio = 1, frame = 0, elapsed = 0, previous = 0, painted = 0, stopped = false
  let paused = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  let scene = 'home', turn = 0, nextTurn = 0, pointerX = 0, pointerY = 0, burst = 0
  const camera=new PerspectiveCamera(32,1,.1,20),vector=new Vector3(),rotation=new Euler(),quaternion=new Quaternion()
  camera.position.z=3.5;camera.updateMatrixWorld()
  const projected={x:0,y:0,z:0},clock={value:0},transitionValue={value:0}
  const clockLine=gsap.timeline({paused:true,repeat:-1,yoyo:true}).to(clock,{value:40,duration:40,ease:'none',lazy:false})
  const transition=gsap.fromTo(transitionValue,{value:0},{value:1,duration:.8,ease:'sine.inOut',paused:true,immediateRender:false,lazy:false})
  let transitionFrom=0,transitionTime=.8
  gsap.ticker.sleep()
  const rnd = n => {
    let x = Math.sin((n + 1) * 127.1 + model.seed * 311.7) * 43758.5453
    return x - Math.floor(x)
  }
  const tau = Math.PI * 2
  function glow(x, y, radius, tint, strength) {
    const gradient = context.createRadialGradient(x,y,0,x,y,Math.max(1,radius))
    gradient.addColorStop(0, alpha(tint,strength));gradient.addColorStop(.36,alpha(tint,strength*.25));gradient.addColorStop(1,alpha(tint,0))
    context.fillStyle=gradient;context.fillRect(x-radius,y-radius,radius*2,radius*2)
  }
  function stroke(tint, opacity, size = 1) {
    context.strokeStyle=alpha(tint,opacity*ink);context.lineWidth=size;context.lineCap='round';context.lineJoin='round'
  }
  function circle(x,y,r,tint,opacity) {
    context.beginPath();context.arc(x,y,Math.max(.1,r),0,tau);context.fillStyle=alpha(tint,opacity*ink);context.fill()
  }
  function project(x,y,z,cx,cy,radius) {
    vector.set(x,y,z).applyQuaternion(quaternion);projected.z=vector.z;vector.project(camera)
    projected.x=cx+vector.x*radius;projected.y=cy+vector.y*radius
    return projected
  }
  function orbit(layer,x,y,r,t,phase) {
    const tilt=layer.tilt*Math.PI/180, spin=t*.22+phase
    glow(x,y,r*1.3,model.accent,white?.08:.15)
    const sphere=context.createRadialGradient(x-r*.2,y-r*.25,r*.01,x,y,r*.53)
    sphere.addColorStop(0,alpha(model.foreground,white?.30:.44));sphere.addColorStop(.25,alpha(model.accent,white?.22:.30));sphere.addColorStop(1,alpha(model.secondary,.015))
    context.fillStyle=sphere;context.beginPath();context.arc(x,y,r*.53,0,tau);context.fill()
    const rings=Math.max(3,Math.min(9,Math.round(layer.count/4)))
    for(let ring=0;ring<rings;ring++){
      const rx=.22+ring*.19+tilt*.35,ry=spin*.5+ring*.39,rz=tilt*.5+ring*.16
      rotation.set(rx,ry,rz,'ZYX');quaternion.setFromEuler(rotation)
      context.beginPath()
      for(let i=0;i<=96;i++){
        const a=tau*i/96+spin*.24, wave=.025*Math.sin(a*3+phase+spin)
        const p=project(Math.cos(a)*(1+wave),Math.sin(a)*(1+wave),0,x,y,r*(.66+ring*.045))
        if(i)context.lineTo(p.x,p.y);else context.moveTo(p.x,p.y)
      }
      stroke(ring%2?model.secondary:model.accent,.31+ring*.018,Math.max(.6,r*.003));context.stroke()
      const amount=Math.max(3,Math.min(14,Math.round(layer.count/2)))
      for(let j=0;j<amount;j++){
        const a=tau*(j/amount)+spin*(ring%2?.25:-.18),p=project(Math.cos(a),Math.sin(a),0,x,y,r*(.66+ring*.045))
        circle(p.x,p.y,Math.max(.8,r*(.007+.006*(p.z+1))),j%3?model.foreground:model.accent,.35+.38*(p.z+1)/2)
      }
    }
    circle(x-r*.12,y-r*.16,Math.max(2,r*.012),model.foreground,.8)
  }
  function waveY(u,f,r,t,phase) {
    const envelope=Math.pow(Math.max(0,1-u*u),.6)
    return (f-.5)*r*1.28+Math.sin(u*3.9+f*4.5-t*.6+phase)*envelope*r*.20+Math.cos(u*7.2-f*3.1+t*.23)*envelope*r*.045
  }
  function wave(layer,x,y,r,t,phase) {
    glow(x+r*.1,y-r*.1,r*1.4,model.secondary,white?.09:.16)
    const lines=Math.max(8,Math.min(28,layer.count)),count=116
    context.save();context.translate(x,y);context.rotate(layer.tilt*Math.PI/180*.32)
    for(let line=0;line<lines;line++){
      const f=line/(lines-1)
      context.beginPath()
      for(let i=0;i<=count;i++){
        const u=i/count*2-1
        if(i)context.lineTo(u*r*1.14,waveY(u,f,r,t,phase));else context.moveTo(u*r*1.14,waveY(u,f,r,t,phase))
      }
      stroke(line%3?model.accent:model.secondary,.22+.42*Math.sin(Math.PI*f),Math.max(.7,r*.003));context.stroke()
      if(line%3===0)for(let k=1;k<5;k++){
        const q=Math.floor(((k*.21+line*.038+t*.012)%1)*count),u=q/count*2-1
        circle(u*r*1.14,waveY(u,f,r,t,phase),Math.max(1,r*.007),model.foreground,.65)
      }
    }
    context.restore()
  }
  function bloom(layer,x,y,r,t,phase) {
    glow(x,y,r*1.35,model.secondary,white?.09:.18)
    const petals=Math.max(6,Math.min(32,layer.count)),tilt=layer.tilt*Math.PI/180
    context.save();context.translate(x,y);context.rotate(tilt*.35+t*.035+phase*.1)
    for(let tier=2;tier>=0;tier--){
      const length=r*(.48+tier*.16),spread=.10+tier*.025
      for(let i=0;i<petals;i++){
        const angle=tau*i/petals+(tier%2?Math.PI/petals:0)+t*.035*(tier-1),pulse=1+.025*Math.sin(t*.45+i*.6)
        context.save();context.rotate(angle);context.scale(1,.72+.12*Math.cos(tilt))
        context.beginPath();context.moveTo(0,0)
        context.bezierCurveTo(length*.18,-length*spread,length*.75,-length*(spread+.12),length*pulse,0)
        context.bezierCurveTo(length*.75,length*(spread+.12),length*.18,length*spread,0,0)
        context.fillStyle=alpha(tier%2?model.accent:model.secondary,white?.07:.095);context.fill();stroke(tier%2?model.accent:model.foreground,.18+tier*.04,Math.max(.6,r*.0025));context.stroke()
        context.restore()
      }
    }
    for(let ring=0;ring<4;ring++){context.beginPath();context.ellipse(0,0,r*(.10+ring*.045),r*(.075+ring*.032),0,0,tau);stroke(model.accent,.48-ring*.07,Math.max(.7,r*.003));context.stroke()}
    glow(0,0,r*.24,model.foreground,white?.18:.32);circle(0,0,Math.max(2,r*.018),model.foreground,.9)
    context.restore()
  }
  function draw() {
    context.setTransform(ratio,0,0,ratio,0,0)
    context.fillStyle=model.background;context.fillRect(0,0,width,height)
    const mobile=width<760, start=mobile?width*.45:width*.51, area=width-start
    const luminance=white?.12:.14
    glow(start+area*.58,height*.43,Math.max(area,height)*.58,model.accent,luminance)
    const quantity=Math.min(model.density,mobile?38:(navigator.hardwareConcurrency||4)<=4?55:120)
    for(let i=0;i<quantity;i++){
      const x=start+area*rnd(i*3),y=height*(.08+.80*rnd(i*3+1)),r=.35+rnd(i*3+2)*1.55
      circle(x,y,r,i%3?model.foreground:model.secondary,(white?.15:.22)+rnd(i+53)*.25)
    }
    const transition=turn
    model.layers.forEach((layer,i)=>{
      const x=start+area*layer.x/100+pointerX*area*.025, y=height*(mobile?.20:.12)+height*(mobile?.50:.60)*layer.y/100+pointerY*height*.018
      const r=Math.max(16,Math.min(area*(mobile?.75:.55),height*.42)*layer.size/65)*(i?0.7:1)
      const t=clock.value,phase=i*1.9+model.seed*.013+transition
      context.save();context.globalAlpha=Math.max(.45,1-i*.2)
      if(model.motif==='wave')wave(layer,x,y,r,t,phase)
      else if(model.motif==='bloom')bloom(layer,x,y,r,t,phase)
      else orbit(layer,x,y,r,t,phase)
      context.restore()
    })
    if(burst>0){glow(start+area*.52,height*.4,area*.3,model.foreground,burst*.1)}
    // Keep the writing area legible even for large layers at the left edge.
    const fade=context.createLinearGradient(0,0,start+area*.24,0)
    fade.addColorStop(0,model.background);fade.addColorStop(start/(start+area*.24)*.86,model.background);fade.addColorStop(1,alpha(model.background,0))
    context.fillStyle=fade;context.fillRect(0,0,start+area*.24,height)
  }
  function animate(now) {
    frame=0
    if(stopped||paused||document.hidden)return
    if(!painted||now-painted>=33){
      const delta=previous?Math.min(.05,(now-previous)/1000):0
      previous=now;elapsed+=delta;burst=Math.max(0,burst-delta)
      // shortcut: GSAP 3.14.2 render() is version-pinned, revalidate on upgrade.
      clockLine.render(elapsed*model.speed,true,true)
      if(transitionTime<.8){transitionTime=Math.min(.8,transitionTime+delta);transition.render(transitionTime,true,true);turn=transitionFrom+(nextTurn-transitionFrom)*transitionValue.value}
      draw();painted=now
    }
    frame=requestAnimationFrame(animate)
  }
  function request() {
    if(!frame&&!stopped&&!paused&&!document.hidden){previous=0;frame=requestAnimationFrame(animate)}
  }
  function pause(value) {
    paused=!!value
    if(paused){cancelAnimationFrame(frame);frame=0;previous=0;painted=0}else request()
  }
  function resize() {
    const box=canvas.getBoundingClientRect()
    width=Math.max(1,box.width||window.innerWidth);height=Math.max(1,box.height||window.innerHeight)
    ratio=Math.min(window.devicePixelRatio||1,width<760?1:1.5)
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
    draw()
  }
  function switchTo(value,instant) {
    scene=String(value||'home')
    transitionFrom=turn
    nextTurn=scene==='home'?0:[...scene].reduce((a,c)=>a+c.charCodeAt(0),0)%17*.24
    if(instant||paused){transitionTime=.8;turn=nextTurn;draw()}else{transitionTime=0;transition.render(0,true,true);request()}
  }
  function splash() {if(paused)return;burst=1;draw();if(typeof options.onSplash==='function')options.onSplash()}
  function move(event) {
    if(paused)return
    const box=canvas.getBoundingClientRect()
    pointerX=Math.max(-1,Math.min(1,(event.clientX-box.left)/Math.max(1,box.width)*2-1))
    pointerY=Math.max(-1,Math.min(1,(event.clientY-box.top)/Math.max(1,box.height)*2-1))
  }
  function leave(){if(!paused){pointerX=0;pointerY=0}}
  function click(event) {
    if(paused)return
    if(event.target instanceof Element && event.target.closest('a,button,input,textarea,select'))return
    const box=canvas.getBoundingClientRect(),mobile=width<760,start=mobile?width*.45:width*.51,area=width-start
    const px=event.clientX-box.left,py=event.clientY-box.top
    const index=model.layers.findIndex((layer,i)=>{
      const x=start+area*layer.x/100+pointerX*area*.025,y=height*(mobile?.20:.12)+height*(mobile?.50:.60)*layer.y/100+pointerY*height*.018
      const radius=Math.max(16,Math.min(area*(mobile?.75:.55),height*.42)*layer.size/65)*(i?.7:1)
      return px>=start&&Math.hypot(px-x,py-y)<radius*.8
    })
    if(index>=0){burst=1;if(typeof options.onHit==='function')options.onHit(scene,index)}
  }
  function visibility(){if(document.hidden){cancelAnimationFrame(frame);frame=0;previous=0}else request()}
  window.addEventListener('resize',resize)
  document.addEventListener('visibilitychange',visibility)
  target.addEventListener('pointermove',move,{passive:true})
  target.addEventListener('pointerleave',leave,{passive:true})
  target.addEventListener('click',click)
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null
  observer?.observe(canvas)
  resize();request()
  return {mode:'canvas',pause,switchTo,splash,action:index=>options.onHit?.(scene,index??0),
    destroy(){stopped=true;cancelAnimationFrame(frame);frame=0;clockLine.kill();transition.kill();gsap.ticker.sleep();observer?.disconnect();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);target.removeEventListener('pointermove',move);target.removeEventListener('pointerleave',leave);target.removeEventListener('click',click)}}
}
export { createSea }
