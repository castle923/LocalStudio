'use strict'
;(()=>{
 const draw=window.StudioScene.draw.bind(window.StudioScene)
 window.StudioScene.draw=async(root,s,t,assets,w,h)=>{
  await draw(root,s,t,assets,w,h)
  if(s.brandLogo){let logo=root.querySelector('.ls-brand-logo');if(!logo){logo=document.createElement('img');logo.className='ls-brand-logo';logo.alt='브랜드 로고';logo.style.cssText='position:absolute;right:4%;top:5%;width:12%;max-height:15%;object-fit:contain;z-index:3';root.append(logo)}const src=assets(s.brandLogo);if(logo.getAttribute('src')!==src){logo.src=src;try{await logo.decode()}catch{}}}
 }
})()
