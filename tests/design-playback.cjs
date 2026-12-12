'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const root=path.join(__dirname,'..'),profile=path.join(process.env.LOCALAPPDATA,'LocalStudio','public-checks','design-playback-'+Date.now())
process.env.LOCALSTUDIO_DATA=profile
const {compile}=require('../core/artifact.cjs')
const puppeteer=require(path.join(process.env.USERPROFILE,'.codex','tooling','design-studio','openmotion','node_modules','puppeteer-core'))
const Zip=require(path.join(process.env.USERPROFILE,'.codex','tooling','design-studio','openmotion','node_modules','adm-zip'))
const zip=new Zip(path.join(root,'examples','사용 시연','따라하기 프로젝트.zip'))
const project=JSON.parse(zip.getEntry('localstudio.json').getData().toString())
const source=project.scenes.find(s=>s.title==='Airbnb').artSource.replace(/<style>\s*@keyframes titleMove[\s\S]*?<\/style>\s*$/i,'')
const artifact=compile(source)
const script=fs.readFileSync(path.join(root,'ui','rich.js'),'utf8')
const hash=buffer=>crypto.createHash('sha256').update(buffer).digest('hex')

;(async()=>{
 let browser
 try{
  browser=await puppeteer.launch({executablePath:path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'),headless:true,args:['--disable-background-networking','--disable-sync','--disable-component-update','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']})
  console.log('RESOURCE',JSON.stringify({pid:browser.process().pid,parent:process.pid,exe:browser.process().spawnfile,started:new Date().toISOString(),profile}))
  const page=await browser.newPage(),foreign=[]
  await page.setViewport({width:960,height:540})
  await page.setRequestInterception(true)
  page.on('request',r=>{if(/^(about|data|blob):/.test(r.url()))r.continue();else{foreign.push(r.url());r.abort()}})
  await page.setContent('<!doctype html><style>html,body{margin:0}#root{position:relative;width:960px;height:540px;overflow:hidden}</style><div id="root"></div>')
  await page.evaluate(()=>{window.StudioScene={draw:async()=>{}}})
  await page.addScriptTag({content:script})
  const scene={artifact,artWidth:1920,artHeight:1080,artValues:[],motion:'rise',duration:8}
  const draw=async(s,t)=>page.evaluate(async({s,t})=>window.StudioScene.draw(document.querySelector('#root'),s,t,()=>'',1920,1080),{s,t})
  const screenshot=async()=>hash(await page.screenshot())
  const metrics=()=>page.evaluate(()=>{const f=document.querySelector('iframe'),d=f.contentDocument,h=d.querySelector('h1');return {scroll:d.scrollingElement.scrollTop,height:d.scrollingElement.scrollHeight,style:h?.getAttribute('style'),rect:h?.getBoundingClientRect().toJSON(),f:f.style.transform}})
  await draw({...scene,webMotion:'auto'},0.2);const autoStart=await screenshot(),m1=await metrics()
  await draw({...scene,webMotion:'auto'},4);const autoEnd=await screenshot()
  assert.notEqual(autoStart,autoEnd,'실제 Airbnb 정적 디자인이 auto에서 움직여야 합니다.')
  await draw({...scene,webMotion:'auto'},0.2);assert.deepEqual(await metrics(),m1,'스크럽 시 같은 시각은 같은 위치여야 합니다.')
  await draw({...scene,motion:'none',webMotion:'auto'},0.2);const still=await metrics()
  await draw({...scene,motion:'none',webMotion:'auto'},4);assert.deepEqual(await metrics(),still,'정적 디자인에 없음 선택 시 정지해야 합니다.')
  const long=compile('<style>body{margin:0;overflow:hidden} .page{height:1080px;overflow:hidden}.hero{height:1000px;background:#ffb1a8}.below{height:1000px;background:#2a744f}</style><div class="page"><section class="hero"><h1>첫 장면</h1></section><section class="below"><h2>아래 내용</h2><p>마지막 내용</p></section></div>')
  const longScene={...scene,artifact:long,webMotion:'tour'}
  await draw(longScene,0);const tour0=await screenshot()
  await draw(longScene,7);const tour7=await screenshot()
  assert.notEqual(tour0,tour7,'긴 디자인은 아래 내용을 둘러봐야 합니다.')
  const scroll=await page.evaluate(()=>document.querySelector('iframe').contentDocument.scrollingElement.scrollTop)
  assert.ok(scroll>100,'원본 overflow:hidden에도 아래로 스크롤되어야 합니다.')
  const count=await page.evaluate(()=>document.querySelectorAll('#root iframe').length)
  assert.equal(count,1,'동일 장면 반복 시 iframe 중복을 방지해야 합니다.')
  await draw({...longScene,webMotion:'original'},0)
  assert.equal(await page.evaluate(()=>document.querySelector('iframe').contentDocument.scrollingElement.scrollTop),0,'원본 모드에서 이전 둘러보기 위치를 복원해야 합니다.')
  const short=compile('<style>body{background:#f0c}h1{color:white}</style><h1>짧은 디자인</h1><p>한 줄 설명</p>')
  const reveal={...scene,artifact:short,webMotion:'reveal'}
  await draw(reveal,0);const reveal0=await screenshot()
  await draw(reveal,2);assert.notEqual(await screenshot(),reveal0,'짧은 디자인도 제목이 나타나야 합니다.')
  const framed={...reveal,keyframes:[{time:0,x:0,scale:1},{time:2,x:10,scale:1.2}]}
  await draw(framed,0);const k0=await page.$eval('iframe',e=>e.style.transform)
  await draw(framed,1);const k1=await page.$eval('iframe',e=>e.style.transform)
  assert.notEqual(k0,k1,'장면 키프레임을 디자인에 반영해야 합니다.')
  const animated=compile('<style>body{background:#fff}@keyframes shift{from{transform:translateX(0)}to{transform:translateX(200px)}}h1{animation:shift 4s linear both}</style><h1>원본</h1>')
  const native={...scene,artifact:animated,webMotion:'original'}
  await draw(native,0);const a=await page.evaluate(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('h1')).transform)
  await draw(native,2);const b=await page.evaluate(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('h1')).transform)
  assert.notEqual(a,b,'원본 CSS 키프레임을 지정된 시간에 표시해야 합니다.')
  await draw({...native,webMotion:'auto'},2);const c=await page.evaluate(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('h1')).transform)
  assert.equal(c,b,'auto는 원본 애니메이션을 우선해야 합니다.')
  const nofill={...scene,webMotion:'auto',artifact:compile('<style>@keyframes slide{to{transform:translateX(100px)}}h1{animation:slide 1s linear}</style><h1>되감기</h1>')}
  await draw(nofill,.5);const atHalf=await page.evaluate(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('h1')).transform)
  await draw(nofill,2)
  await draw(nofill,.5);assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('h1')).transform),atHalf,'끝난 원본 애니메이션도 되감아야 합니다.')
  assert.equal(foreign.length,0,'외부 네트워크 요청이 없어야 합니다.')
  console.log('PASS Airbnb auto, none, long tour, short reveal, original CSS, deterministic scrub, sandbox')
 }finally{
  if(browser)await browser.close()
  for(const dir of ['jobs','projects','']){try{fs.rmdirSync(path.join(profile,dir))}catch(e){if(!['ENOENT','ENOTEMPTY'].includes(e.code))throw e}}
 }
})().catch(e=>{console.error(e);process.exitCode=1})
