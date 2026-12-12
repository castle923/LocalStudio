'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs'), os = require('node:os'), path = require('node:path')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'ls-check-showcase-'))
process.env.LOCALSTUDIO_DATA = tmp
const {dep,studio,root} = require('../core/paths.cjs')
const {normalize} = require('../core/portfolio.cjs')
const {documentFor,publishPortfolio} = require('../core/portfolio-assets.cjs')
const {listDesigns} = require('../core/portfolio-designs.cjs')
const {listTemplates} = require('../core/portfolio-templates.cjs')
const report = {pid:process.pid,parent:process.ppid,exe:process.execPath,tmp,time:new Date().toISOString(),resources:[]}
const ctx = {signal:new AbortController().signal,resource:entry=>report.resources.push(entry),progress(){}}
const names = ['관찰 일지','지도와 버스','기록을 찾아서','어제와 오늘','나의 실험']
const projects = names.map((title,i)=>({title,url:'https://github.com/example/repo'+i,category:i%2?'지도':'기록',
  featured:i===1,goal:'모바일에서 기록을 검토합니다.',approach:'입력에 따라 목록을 정렬합니다.',validation:'합성 자료로 확인했습니다.',
  languages:['TypeScript', 'HTML'],summary:i===0?'</script><script>alert(1)</script>':'장면을 빠르게 검색할 수 있습니다.'}))
const draft = {presentation:'showcase',headline:'웹 개발 & 지도',pdfScope:'focus',projects}
const project = {assets:[],portfolio:draft}
async function main() {
  assert.equal(normalize({projects}).presentation,'document')
  assert.equal(normalize().presentation,'showcase')
  assert.throws(()=>normalize({...draft,pdfScope:'bad'}))
  assert.throws(()=>normalize({projects:[{gallery:[{file:'../x.png'}]}]}))
  assert.throws(()=>normalize({projects:[{gallery:Array(4).fill({file:'file.png'})}]}))
  await assert.rejects(documentFor(project,{projects:[{gallery:[{file:'missing.jpg'}]}]}),/이미지/)
  const doc = await documentFor(project,{projects})
  assert.ok(doc.includes(projects[0].validation) && !doc.includes('<script>'))
  const single = await documentFor(project,{presentation:'showcase', projects:[{...projects[0],summary:'첫 문장입니다. ' + '아주 긴 다음 문장 '.repeat(40)}]})
  assert.ok(single.includes('<p class="intro">첫 문장입니다.</p>'))
  const buf = await publishPortfolio(project,true,ctx)
  const z = new (dep('adm-zip'))(buf)
  assert.deepEqual(z.getEntries().map(e=>e.entryName).sort(),['index.html','portfolio.pdf'])
  const html = z.readAsText('index.html'), pdf = z.readFile('portfolio.pdf')
  assert.ok(html.includes('data:application/pdf;base64,'+pdf.toString('base64')))
  const {PDFDocument,PDFName} = require(path.join(studio,'open-design','node_modules','.pnpm','node_modules','pdf-lib'))
  const printed = await PDFDocument.load(pdf)
  assert.equal(printed.getPageCount(),2)
  const refs = printed.getPages().flatMap(page => page.node.Annots().asArray().map(ref =>
    printed.context.lookup(ref).lookup(PDFName.of('A'))?.lookup(PDFName.of('URI'))?.decodeText()))
  for(const [i,item] of projects.entries())assert.equal(refs.includes(item.url),i%2===1,item.title)
  assert.equal((html.match(/<script>/g)||[]).length,1)
  assert.ok(!html.includes('담당 역할')&&!html.includes('<h4>성과</h4>'))
  const browser=await dep('puppeteer-core').launch({headless:true,executablePath:path.join(process.env.ProgramFiles,'Google/Chrome/Application/chrome.exe'),args:['--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']})
  const proc = browser.process()
  report.resources.push({pid:proc.pid,exe:proc.spawnfile,time:new Date().toISOString(),parent:process.pid})
  try {
    const p=await browser.newPage(),errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')})
    await p.setOfflineMode(true)
    await p.setViewport({width:1350,height:880})
    await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
    const file=path.join(tmp,'preview.html')
    const load=async source=>{
      fs.writeFileSync(file,source)
      await p.goto(require('node:url').pathToFileURL(file).href,{waitUntil:'load'})
      await p.evaluate(()=>document.fonts.ready)
    }
    await load(single)
    assert.ok(await p.$eval('.project',e=>e.offsetWidth===e.parentElement.clientWidth))
    await load(html)
    assert.equal(await p.$$eval('.project:not([hidden])',xs=>xs.length),1)
    assert.equal(await p.$eval('.project:not([hidden]) h3',e=>e.textContent),names[1])
    await p.click('.project:not([hidden]) .picture')
    assert.equal(await p.$eval('#detail',e=>e.open),true)
    await p.keyboard.press('Escape')
    await p.click('#rail a[href="#all"]')
    await p.keyboard.press('/')
    await p.type('#query',names[4])
    await p.keyboard.press('Enter')
    assert.equal(await p.$eval('#detail',e=>e.open),true,'Enter must leave the detail dialog open')
    await p.evaluate(()=>window.dispatchEvent(new HashChangeEvent('hashchange')))
    assert.equal(await p.$eval('#detail',e=>e.open),true,'Delayed hashchange must not close a newly opened search result')
    assert.equal(await p.$eval('#projectTitle',e=>e.textContent),names[4])
    await p.keyboard.press('Escape')
    await p.click('#motion')
    assert.equal(await p.$eval('body',e=>e.classList.contains('moving')),true)
    await p.setJavaScriptEnabled(false)
    await load(html)
    assert.equal(await p.$$eval('.case',xs=>xs.filter(x=>x.offsetHeight>0).length),5)
    await p.setJavaScriptEnabled(true)
    const designs=await listDesigns(),templates=await listTemplates()
    assert.equal(designs.length,152)
    assert.equal(templates.length,115)
    const seen=new Set(),layouts=new Set()
    await p.setViewport({width:320,height:720})
    for(const [i,design] of designs.entries()){
      const templateId=templates[i]?.id
      await load(await documentFor(project,{...draft,designId:design.id,templateId}))
      const state=await p.evaluate(()=>{
        const card=document.querySelector('.project:not([hidden])'),css=getComputedStyle(card)
        return {id:document.documentElement.dataset.design,layout:document.documentElement.dataset.layout,template:document.documentElement.dataset.template,
          ready:document.body.classList.contains('ready'),img:card.querySelector('img').naturalWidth,over:document.documentElement.scrollWidth-innerWidth,
          style:[css.backgroundColor,css.color,css.borderRadius,css.fontFamily,css.getPropertyValue('--accent'),css.getPropertyValue('--tracking')].join('|')}
      })
      assert.equal(state.id,design.id)
      assert.equal(state.template,templateId)
      assert.ok(state.ready && state.img && state.over<=0,design.id+' '+JSON.stringify(state))
      seen.add(state.style)
      if(templateId)layouts.add(state.layout)
    }
    assert.ok(seen.size>100)
    assert.equal(layouts.size,5)
    assert.deepEqual(errors,[])
    Object.assign(report,{designs:designs.length,templates:templates.length,layouts:[...layouts],computed:seen.size,errors})
    console.log('PASS · 쇼케이스 탐색·검색·모션·무스크립트 본문, PDF 2/5 작품 선별, 320px 스타일',designs.length,'구성',templates.length,'화면 조합',seen.size)
  } finally {await browser.close()}
}
main().catch(e=>{report.error=e.message.slice(0,500);console.error(e.stack.slice(0,600));process.exitCode=1}).finally(()=>{
  if(path.dirname(tmp)===os.tmpdir()&&path.basename(tmp).startsWith('ls-check-showcase-'))fs.rmSync(tmp,{recursive:true,force:true})
  report.closed=!fs.existsSync(tmp)
  const dir=path.join(root,'evidence/showcase')
  fs.mkdirSync(dir,{recursive:true})
  fs.writeFileSync(path.join(dir,'integration-showcase.json'),JSON.stringify(report,null,2))
})
