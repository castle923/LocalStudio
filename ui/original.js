'use strict'
;(()=>{
 const base=window.StudioScene.draw.bind(window.StudioScene),states=new WeakMap();let sequence=0
 function loadFrame(root,id,width,height){
  root.replaceChildren()
  const frame=document.createElement('iframe')
  frame.setAttribute('sandbox','allow-scripts')
  frame.title='원본 모션 예제'
  frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:none'
  const ready=new Promise((ok,no)=>{
   const timer=setTimeout(()=>{frame.remove();no(Error('모션 원본 읽기 시간 초과'))},9000)
   frame.onload=()=>{clearTimeout(timer);ok()}
  })
  const pages=window.LocalStudioRecipePages
  if(Object.hasOwn(pages||{},id)) frame.srcdoc=pages[id]
  else frame.src='original?id='+encodeURIComponent(id)
  root.append(frame)
  return {id,frame,width,height,ready,time:-1}
 }
 function seek(state,time){
  const seq=++sequence
  return new Promise((ok,no)=>{
   const timer=setTimeout(()=>{window.removeEventListener('message',ack);no(Error('모션 원본이 준비되지 않았습니다.'))},4000)
   function ack(event){
    if(event.source!==state.frame.contentWindow||event.data?.kind!=='ls-frame'||event.data.seq!==seq)return
    clearTimeout(timer)
    window.removeEventListener('message',ack)
    if(event.data.error) no(Error(event.data.error)); else ok()
   }
   window.addEventListener('message',ack)
   state.frame.contentWindow.postMessage({kind:'ls-clock',time,seq,width:state.frame.clientWidth,height:state.frame.clientHeight},'*')
  })
 }
 function presentNewFrame(frame){
  frame.getBoundingClientRect()
  // shortcut: allow a new iframe surface to commit before a screenshot;
  // use an explicit compositor-ready signal if the host exposes one.
  return new Promise(resolve=>setTimeout(resolve,160))
 }
 window.StudioScene.draw=async(root,scene,time,assetUrl,width,height)=>{
  if(!scene.nativeRecipe){states.delete(root);return base(root,scene,time,assetUrl,width,height)}
  if(!location.pathname.includes('/s/')&&!Object.hasOwn(window.LocalStudioRecipePages||{},scene.nativeRecipe))return base(root,{...scene,nativeRecipe:null},time,assetUrl,width,height)
  time=Math.max(0,Math.min(Number(time)||0,3600))
  const previous=states.get(root)
  const execute=async()=>{
   let state=previous?.current
   const w=root.clientWidth,h=root.clientHeight
   if(!state||state.id!==scene.nativeRecipe||!root.contains(state.frame)||time<state.time||state.width!==w||state.height!==h){
    state=loadFrame(root,scene.nativeRecipe,w,h)
   }
   record.current=state
   await state.ready
   if(state.time===time)return
   const first=state.time===-1
   await seek(state,time)
   if(first)await presentNewFrame(state.frame)
   state.time=time
  }
  const record={current:null,tail:previous?previous.tail.catch(()=>{}).then(execute):Promise.resolve().then(execute)}
  states.set(root,record)
  try{await record.tail}catch(error){
   if(states.get(root)===record){states.delete(root);record.current?.frame.remove()}
   throw error
  }
 }
})()
