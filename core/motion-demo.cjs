'use strict'
const project = require('./project.cjs')
const library = require('./library.cjs')
const {videoSource} = require('./artifact.cjs')

const signal = `<style>
*{box-sizing:border-box}body{margin:0;background:#081e22;color:#e7f4e5;font-family:Arial,"Malgun Gothic",sans-serif}
main{height:1080px;width:1920px;position:relative;overflow:hidden;background:radial-gradient(ellipse at 77% 53%,#203d3e,#081e22 61%)}
header,footer{position:absolute;left:5%;right:5%;display:flex;justify-content:space-between;border-top:2px solid #75928b;padding-top:18px;font-size:23px;letter-spacing:4px}
header{top:7%}footer{bottom:7%;color:#b8cbc3}.copy{position:absolute;left:6%;top:30%;z-index:2}.copy small{font-size:28px;color:#c5f872}.copy h1{font-size:160px;letter-spacing:-11px;line-height:.87;margin:38px 0 30px;font-weight:750}.copy p{font-size:38px;margin:0;letter-spacing:-2px}.orb{position:absolute;width:800px;height:800px;top:13%;right:3%}
.ring{position:absolute;inset:9%;border:3px solid #7caa97;border-radius:50%;animation:spin 4.8s linear infinite}.ring:before{content:"";display:block;width:52px;height:52px;background:#d6ff79;border-radius:50%;margin:10% 10%;box-shadow:0 0 35px #a4ec65}
.inner{inset:22%;border:5px dashed #d3f891;animation:spin 8s linear infinite reverse}.inner:before{width:35px;height:35px;background:#ff9975}.inner2{inset:35%;border:8px dotted #749789;animation-duration:7s}.core{position:absolute;inset:46%;border-radius:50%;background:#ff9975;animation:beat 1.5s ease-in-out infinite alternate}
.bar{position:absolute;left:6%;bottom:17%;display:flex;gap:9px;height:43px;align-items:end}.bar i{background:#c4f08c;width:13px;height:100%;transform-origin:bottom;animation:beat .72s ease-in-out infinite alternate}
@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}@keyframes beat{from{transform:scale(.4)}to{transform:scale(1.1)}}
</style><main><header><b>LOCALSTUDIO</b><span>MOTION STUDIES　 /　 01</span></header>
<div class="copy"><small>●　LIVE SIGNAL</small><h1>Orbital<br>Signal.</h1><p>궤도를 따라 움직이는 빛</p></div>
<div class="orb"><div class="ring"></div><div class="ring inner"></div><div class="ring inner2"></div><div class="core"></div></div>
<div class="bar">` + Array.from({length:19}, (_,i) => '<i style="animation-delay:-'+(i*.17).toFixed(2)+'s"></i>').join('') +
`</div><footer><span>궤도 연구　 /　 모션 그래픽</span><span>SEQUENCE　01—03</span></footer></main>`

async function create() {
  const demo = project.fresh('움직이는 웹 · 모션 그래픽')
  demo.width = 1280
  demo.height = 720
  demo.fps = 24
  const airbnb = await library.describe('design:open-design:design-systems:airbnb:DESIGN.md')
  const source = videoSource(airbnb)
  if (!source) throw Error('예제에 필요한 Airbnb 디자인 파일을 찾을 수 없습니다.')
  demo.scenes = [
    project.scene({title:'궤도 신호',artSource:signal,webMotion:'original',duration:4}),
    project.scene({title:'Orbit Ring',nativeRecipe:'motion:motion-anything:recipes:slides:fx-orbit-ring:recipe.motion.yaml',duration:4,layers:[
      {kind:'text',text:'Orbit\nRing.',color:'#f2eeff',x:4,y:31,w:27,h:37,size:10,start:.15,fade:1.3},
      {kind:'text',text:'05　ORBITS\n44　LIGHTS',color:'#b6b0d9',x:76,y:35,w:20,h:25,size:3.1,start:.65,fade:1.25}
    ]}),
    project.scene({title:'Airbnb · 페이지 둘러보기',artSource:source,webMotion:'tour',duration:6})
  ]
  return project.save(demo,{create:true})
}
module.exports = {create}
