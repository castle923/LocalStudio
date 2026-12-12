'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {root}=require('../core/paths.cjs')
const {normalizeTheme,compileTheme}=require('../core/portfolio-theme.cjs')
const {normalize}=require('../core/portfolio.cjs')
const {documentFor}=require('../core/portfolio-assets.cjs')
const {create}=require('../core/theme-job.cjs')
const {inspect}=require('../core/theme-check.cjs')
const ledger={pid:process.pid,parent:process.ppid,exe:process.execPath,time:new Date().toISOString(),resources:[],mode:'scripted responses; real renderer and Chromium'}
const ctx={signal:new AbortController().signal,progress(){},resource:e=>ledger.resources.push(e)}
const sample={name:'파장',styleName:'Linear',styleId:'linear-app',layout:'grid',motif:'wave',seed:8432,
  background:'#102e31',foreground:'#f7f7f9',accent:'#66d4e7',secondary:'#cf7cd0',speed:1.5,density:54,
  layers:[{x:58,y:37,size:68,tilt:-25,count:12}]}
const project={assets:[]},portfolio={presentation:'showcase',designId:'linear-app',email:'unused@example.com',
  projects:[{title:'파도 기록실',summary:'파도 높이를 5초마다 기록하는 오프라인 프로토타입입니다.',contribution:'비공개 기여',result:'입력 전용 성과'}]}
const model='qwen3:14b',request={model,portfolio,brief:'파란색 물결'}
const original=JSON.stringify(request)
const valid={...sample,headline:'파도 기록실',intro:'파도 높이를 5초마다 기록하는 오프라인 프로토타입입니다.'}
const status=()=>({portfolioModels:[{id:model,ready:true}]})
async function main(){
  assert.deepEqual(require('../core/theme-job.cjs').specifiedColors('배경 #f9f3e6 글자색 #1E2432, 강조색: #62d8c6 보조 #abc'),{background:'#f9f3e6',foreground:'#1e2432',accent:'#62d8c6'})
  assert.deepEqual(normalize({...portfolio,aiTheme:sample}).aiTheme,sample)
  assert.equal(normalize(portfolio).aiTheme,undefined)
  for(const change of [{background:'#f1f8k'}, {accent:'red;display:none'}, {layers:[null]}, {layers:[]},
    {layers:Array(4).fill(sample.layers[0])}, {motif:'<svg onload=x>'},{speed:Infinity},{density:3},{seed:2.4},{layout:'css'},{styleId:'../abc'}]){
    assert.throws(()=>normalizeTheme({...sample,...change}),/테마/)
  }
  const compiled=compileTheme({...sample,code:'unsafe',style:'bad',script:'bad'})
  assert.ok(!JSON.stringify(compiled).includes('unsafe'))
  for (const choice of [undefined,'qwen3:32b'])await assert.rejects(create(project,{...request,model:choice},ctx,{status}),/모델/)
  const bads=['{}',JSON.stringify({...valid,intro:'오프라인 프로토타입을 6초마다 구현했습니다.'}),
    JSON.stringify({...valid,intro:'오프라인 프로토타입에 파도 높이를 5초마다 오른쪽에 배치하고 있습니다.'})]
  for(const bad of bads) {
    let calls=0
    await assert.rejects(create(project,request,ctx,{status,run:async()=>{calls++;return {text:bad}}}),/검사를 통과/)
    assert.equal(calls,2)
  }
  let calls=0
  const result=await create(project,request,ctx,{status,run:async(action,input)=>{
    assert.equal(action,'text');assert.equal(input.model,model)
    assert.ok(input.structured && input.schema.properties.motif.enum[0]==='wave')
    assert.doesNotMatch(input.prompt,/unused@example.com|비공개 기여|입력 전용 성과/)
    if(calls++)assert.match(input.prompt,/검사 결과/)
    return {text:JSON.stringify(calls===1?{...valid,intro:'오프라인 프로토타입으로 파도의 높이를 확인합니다.'}:valid)}
  }})
  assert.equal(result.review.attempts,2)
  assert.equal(result.theme.motif,'wave')
  ledger.review=result.review
  assert.equal(JSON.stringify(request),original)
  const html=await documentFor(project,{...portfolio,aiTheme:sample,oceanMotion:'pause'})
  assert.ok(html.includes('data-composition="wave"')&&html.includes('data-design="linear-app"'))
  assert.equal((html.match(/<script>/g)||[]).length,1)
  const controller=new AbortController()
  controller.abort()
  await assert.rejects(create(project,request,{...ctx,signal:controller.signal},{status}),{name:'AbortError'})
  const broken=await inspect(html.replace('id="sea"','id="missing"'),ctx)
  assert.ok(broken.errors.length)
  const document=await documentFor(project,{...portfolio,presentation:'document',aiTheme:sample})
  assert.ok(!document.includes('data-composition='))
  assert.ok(ledger.resources.every(e=>e.status!=='started'||ledger.resources.some(c=>c.status==='closed'&&c.pid===e.pid)))
  ledger.passed=true;console.log('AI theme validation, Korean source checks, repair, browser failure, fallback and cancellation passed')
}
main().catch(e=>{ledger.error=e.stack;console.error(e.stack);process.exitCode=1}).finally(()=>{
  const out=path.join(root,'evidence/ai-theme')
  fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'validation.json'),JSON.stringify(ledger,null,2))
})
