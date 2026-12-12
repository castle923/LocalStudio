'use strict'
const {withPortfolioPage} = require('./showcase-pdf.cjs')
const {contrast} = require('./portfolio-designs.cjs')

// Inspect the same offline document that the editor uses. Never run model-provided code.
async function inspect(html,ctx) {
  return withPortfolioPage(ctx,'portfolio theme review',async page=>{
    const errors=[],screens=[]
    page.on('pageerror',()=>errors.push('화면 스크립트 오류가 발생했습니다.'))
    page.on('request',request=>{if(!/^(about|data):/.test(request.url()))errors.push('외부 요청이 발생했습니다.')})
    await page.setViewport({width:1366,height:850})
    await page.setContent(html,{waitUntil:'load',timeout:20000})
    for(const width of [1366,360]) {
      ctx.signal.throwIfAborted()
      if(width===360)await page.setViewport({width,height:800})
      const screen=await page.evaluate(async()=>{
        await document.fonts.ready
        const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms))
        await wait(150)
        const canvas=document.querySelector('#sea')
        const button=document.querySelector('#hero-motion')
        const playing=()=>document.body.classList.contains('moving')
        const initial=playing()
        const rgbs=(s)=>s.match(/[\d.]+/g).slice(0,3).map(Number)
        const heading=document.querySelector('.hero h1'),primary=document.querySelector('.hero .primary')
        const ink=rgbs(getComputedStyle(heading).color),page=rgbs(getComputedStyle(document.body).backgroundColor)
        const bg=rgbs(getComputedStyle(primary).backgroundColor),label=rgbs(getComputedStyle(primary).color)
        const overflow=Math.max(0,document.documentElement.scrollWidth-innerWidth,
          ...[...document.querySelectorAll('.hero h1,.hero p,.hero .actions,.hero .actions a')].map(el=>el.scrollWidth-el.clientWidth))
        if(!canvas || !button || button.hidden || !canvas.width || !canvas.height) return {ink,page,bg,label,overflow,active:false,stable:false}
        if(!playing())button.click()
        const sample=document.createElement('canvas')
        sample.width=210;sample.height=128
        const ctx=sample.getContext('2d',{willReadFrequently:true})
        function pixels(){
          ctx.drawImage(canvas,0,0,sample.width,sample.height)
          return ctx.getImageData(0,0,sample.width,sample.height).data
        }
        const changes=(a,b)=>a.reduce((n,v,i)=>n+(Math.abs(v-b[i])>2?1:0),0)
        await wait(90)
        const a=pixels()
        await wait(420)
        const changed=changes(a,pixels())
        button.click()
        await wait(60)
        const b=pixels()
        await wait(130)
        const stable=!playing() && changes(b,pixels())===0
        if(initial)button.click()
        return {ink,page,bg,label,overflow,active:changed>8,changed,stable}
      })
      const ratio=Math.min(contrast(screen.ink,screen.page),contrast(screen.label,screen.bg))
      if(screen.overflow>1)errors.push(width+'px에서 글자가 넘칩니다. 제목과 소개를 줄여 주세요.')
      if(ratio<4.5)errors.push('배경과 글자의 명암 차이를 높여 주세요.')
      if(!screen.active||!screen.stable)errors.push('도형이 잘 보이도록 색 대비, 중심 위치, 크기와 속도를 조정하세요.')
      screens.push({width,overflow:screen.overflow,contrast:Number(ratio.toFixed(2)),moving:screen.active,changes:screen.changed,paused:screen.stable})
    }
    return {screens,errors:[...new Set(errors)]}
  })
}
module.exports={inspect}
