'use strict'
const id=new URLSearchParams(location.search).get('id')
window.drawFrame=async(p,t)=>{
 let start=0,s=p.scenes[p.scenes.length-1]
 for(const cand of p.scenes){s=cand;if(t<start+Number(cand.duration)-.000001||cand===p.scenes[p.scenes.length-1])break;start+=Number(cand.duration)}
 const sub=(p.captions||[]).find(c=>t>=c.start&&t<c.end)
 await window.StudioScene.draw(document.getElementById('frame'),sub?{...s,caption:sub.text}:s,Math.max(0,t-start),f=>'asset?id='+encodeURIComponent(id||p.id)+'&file='+encodeURIComponent(f),p.width,p.height)
 await document.fonts.ready;return true
}
