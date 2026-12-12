'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const base = path.join(process.env.LOCALAPPDATA, 'LocalStudio', 'public-checks')
fs.mkdirSync(base, { recursive: true })
const scratch = fs.mkdtempSync(path.join(base, 'portfolio-designs-'))
process.env.LOCALSTUDIO_DATA = scratch
const { studio, dep } = require('../core/paths.cjs')
const { parse } = require(path.join(studio, 'open-design', 'node_modules', '.pnpm', 'node_modules', 'postcss'))
const { listDesigns, getDesign } = require('../core/portfolio-designs.cjs')
const { documentFor } = require('../core/portfolio-assets.cjs')

const channels = value => value.startsWith('#') ? value.slice(1).match(/../g).map(hex => Number.parseInt(hex, 16)) :
  value.match(/[\d.]+/g).slice(0,3).map(Number)
function luminance(value) {
  return channels(value).map(c => c / 255)
    .reduce((sum, c, i) => sum + [.2126,.7152,.0722][i] * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), 0)
}
function cr(a,b) {
  const x = luminance(a), y = luminance(b)
  return (Math.max(x,y) + .05) / (Math.min(x,y) + .05)
}
function rule(sheet, selector, props) {
  const screen = sheet.nodes.find(x => x.name === 'media' && x.params === 'screen')
  const found = screen.nodes.find(x => x.type === 'rule' && x.selector === selector)
  assert.ok(found, selector)
  return Object.fromEntries(props.map(key => [key, found.nodes.find(d => d.prop === key)?.value]))
}
function project() {
  return { name:'', role:'AI 엔지니어 포트폴리오', intro:'장비의 상태를 파악하고 작업 흐름을 연결합니다.',
    projects:[{ title:'무기명 한국어 포트폴리오의 긴 작품 제목', summary:'웹과 로봇의 상태를 연결하는 로컬 테스트 프로젝트입니다.',
      features:['공개 화면에는 입력한 내용만 들어갑니다.'], languages:['TypeScript','Python'], contribution:'알림과 상태를 정리했습니다.',
      url:'https://github.com/example/robot' }, { title:'검사 UI', summary:'긴 텍스트가 작은 화면을 넘지 않도록 확인합니다.' }] }
}
async function main() {
  const entries = await listDesigns()
  assert.equal(entries.length, 152)
  assert.equal(new Set(entries.map(x=>x.id)).size, 152)
  assert.ok(entries.every(x => Object.keys(x).sort().join(',') === 'accent,background,foreground,id,name'))
  for (const id of ['../airbnb','airbnb/foo','Airbnb','_schema','unknown-template','',null]) await assert.rejects(getDesign(id))
  const styles = new Map(), samples = new Map()
  for (const entry of entries) {
    const style = await getDesign(entry.id)
    assert.deepEqual({ ...style, css:undefined }, { ...entry, css:undefined })
    assert.match(style.css, /@media screen/)
    assert.match(style.css, /@media print/)
    assert.match(style.css, /@media screen and \(max-width:700px\)/)
    assert.match(style.css, /:focus-visible/)
    assert.doesNotMatch(style.css, /https?:|url\s*\(|@import|@font-face|<|\\|expression\s*\(/i)
    assert.match(style.background+style.foreground+style.accent, /^(?:#[\da-f]{6}){3}$/)
    const rules = parse(style.css)
    const colors = rule(rules,'html body',['background','color','font'])
    assert.equal(colors.color,entry.foreground)
    assert.equal(colors.background,entry.background)
    assert.match(colors.font, /Malgun Gothic/)
    const card = rule(rules,'.project',['background','border-radius','padding','border-top','box-shadow'])
    const link = rule(rules,'a,a:visited',['color'])
    const cta = rule(rules,'.hero .primary,.hero .primary:visited',['background','color'])
    assert.ok(cr(colors.color,colors.background)>=4.5)
    assert.ok(cr(colors.color,card.background)>=4.5)
    assert.ok(cr(link.color,card.background)>=4.5)
    assert.ok(cr(link.color,colors.background)>=4.5)
    assert.ok(cr(cta.color,cta.background)>=4.5)
    const typographic = rule(rules,'.hero h1,.section-head h2,.project h3',['font-family','letter-spacing','line-height'])
    const arrangement = [...Object.values(rule(rules,'main.wrap,footer.wrap',['width'])),
      ...Object.values(rule(rules,'.hero',['grid-template-columns','gap','padding'])), ...Object.values(typographic), ...Object.values(card).slice(1)].join('|')
    const current = styles.get(entry.accent)||new Set()
    current.add(arrangement)
    styles.set(entry.accent,current)
    samples.set(style.id,style)
  }
  assert.ok([...styles.values()].some(x=>x.size>=2), 'at least one shared accent has distinct source typography and layout')
  assert.equal(samples.get('tom-modern').background,'#fafafa')
  assert.equal(samples.get('cloudflare-kumo').background,'#fbfbfb')
  assert.match(samples.get('airbnb').css,/width:min\(1280px/)
  assert.match(samples.get('stripe').css,/width:min\(1080px/)
  assert.match(samples.get('cafe').css, /border-inline-start:4px solid #5d4432/)
  assert.notEqual(samples.get('artistic').css, samples.get('cafe').css)
  assert.match(samples.get('refined').css, /"Playfair Display","Georgia","Batang"/)
  assert.equal(new Set([...samples.values()].map(d=>d.css)).size, 152, 'all installed systems have their own portfolio stylesheet')
  let browser, owner
  try {
    browser = await dep('puppeteer-core').launch({headless:true,
      executablePath:path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'),
      args:['--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']})
    owner = browser.process().pid
    const browserInfo = browser.process()
    console.log('browser', owner, browserInfo.spawnfile, 'parent',process.pid,'start',new Date().toISOString())
    const page = await browser.newPage()
    await page.setRequestInterception(true)
    const outside = []
    page.on('request', req=>{ outside.push(req.url()); req.abort().catch(()=>{}) })
    const used = new Set()
    for (const style of samples.values()) {
      const html = await documentFor({assets: []}, {...project(), designId: style.id})
      assert.ok(html.includes('data-design="'+style.id+'"'))
      await page.emulateMediaType('screen')
      await page.setViewport({width:1280,height:800})
      await page.setContent(html)
      const desktop = await page.evaluate(() => ({
        background:getComputedStyle(document.body).backgroundColor,
        font:getComputedStyle(document.body).fontFamily,
        width:document.querySelector('.wrap').clientWidth,
        radius:getComputedStyle(document.querySelector('.cover,.project')).borderRadius,
        rule:getComputedStyle(document.querySelector('.hero')).paddingTop,
        sectionRule:getComputedStyle(document.querySelector('.section-head h2')).borderInlineStartColor,
      }))
      assert.match(desktop.font,/Malgun Gothic/)
      used.add(JSON.stringify(desktop))
      await page.focus('a.skip')
      const focus = await page.$eval('a.skip',a=>[getComputedStyle(a).outlineStyle,getComputedStyle(a).outlineWidth])
      assert.deepEqual(focus,['solid','3px'])
      await page.setViewport({width:320,height:730})
      const mobile = await page.evaluate(() => ({
        width:document.documentElement.scrollWidth, hero:getComputedStyle(document.querySelector('.hero')).display,
        details:getComputedStyle(document.querySelector('.details')).gridTemplateColumns.split(' ').length,
        heading:document.querySelector('h1').textContent,
      }))
      assert.equal(mobile.width,320)
      assert.equal(mobile.hero,'block')
      assert.equal(mobile.details,1)
      assert.equal(mobile.heading,'포트폴리오')
      await page.emulateMediaType('print')
      const printed = await page.evaluate(() => ({
        paper:getComputedStyle(document.body).backgroundColor, colors:getComputedStyle(document.body).color,
        primary:getComputedStyle(document.querySelector('.primary')).display, work:getComputedStyle(document.querySelector('.details')).display,
      }))
      assert.equal(printed.paper,'rgb(255, 255, 255)')
      assert.equal(printed.primary,'none')
      assert.equal(printed.work,'block')
      assert.ok(cr(printed.colors,'#ffffff')>=4.5)
    }
    assert.ok(used.size > 100, 'computed styles should retain the source design differences')
    assert.deepEqual(outside,[])
    const pdf = Buffer.from(await page.pdf({preferCSSPageSize:true}))
    assert.equal(pdf.toString('ascii',0,4),'%PDF')
    console.log('PASS 152 CSS·대비·입력 검증, 152개 브라우저 화면·인쇄·320px·키보드, 실제 PDF, 원격 요청 0, 고유 화면 '+used.size)
  } finally {
    if (browser) await browser.close()
    if (owner) {
      let active = true
      try { process.kill(owner,0) } catch (err) { if (err.code === 'ESRCH') active = false; else throw err }
      assert.equal(active,false,'검사 전용 Chrome은 종료돼야 합니다.')
    }
  }
}
main().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>{
  if (path.dirname(scratch)===base && path.basename(scratch).startsWith('portfolio-designs-')) fs.rmSync(scratch,{recursive:true,force:true})
})
