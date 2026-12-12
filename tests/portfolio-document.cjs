'use strict'
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path')
const { normalize, render } = require('../core/portfolio.cjs')
const puppeteer = require(path.join(process.env.USERPROFILE, '.codex', 'tooling', 'design-studio', 'openmotion', 'node_modules', 'puppeteer-core'))
const output = path.join(process.env.LOCALAPPDATA, 'LocalStudio', 'public-checks', 'portfolio-document-' + Date.now())
fs.mkdirSync(output, { recursive: true })
const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='
const portfolio = { name: '김테스트', role: '소프트웨어 개발', intro: '직접 만든 작업을 소개합니다.', email: 'test@example.com', theme: 'paper',
  projects: [{ title: '로봇 <script>alert(1)</script>', summary: '실제 확인한 기능입니다.', url: 'https://github.com/example/robot',
    features: ['주행 기능', '로컬 미리보기'], languages: ['Python', 'ROS 2'], contribution: '사용자가 입력한 기여만 표시',
    evidenceUrl: 'https://example.com/evidence', readmeUrl: 'https://github.com/example/robot/blob/main/README.md',
    cover: 'screen.png', coverAlt: '로봇 화면' }, { title: '두 번째 작업', summary: '기능 설명' }] }
const html = render(portfolio, { 'screen.png': image })
assert.equal(normalize({}).projects.length, 0)
assert.throws(() => render({}), /프로젝트/)
assert.throws(() => normalize({ projects: [{ url: 'https://github.com.evil.test/a/b' }] }), /GitHub/)
assert.throws(() => normalize({ projects: [{ url: 'javascript:alert(1)' }] }), /HTTPS/)
assert.throws(() => normalize({ projects: [{ evidenceUrl: 'https://user:secret@example.com/' }] }), /HTTPS/)
assert.throws(() => normalize({ email: 'test@example.com?subject=x\nBcc:evil@example.com' }), /이메일/)
assert.throws(() => normalize({ email: 'test@example.com?bcc=evil@example.com' }), /이메일/)
assert.throws(() => normalize({ projects: [{ cover: '../x.png' }] }), /표지/)
assert.throws(() => render(portfolio, { 'screen.png': 'data:image/svg+xml;base64,PHN2Zy8+' }), /표지/)
assert.throws(() => normalize({ projects: new Array(41).fill({}) }), /40/)
assert.ok(html.includes('&lt;script&gt;'))
assert.ok(!html.includes('<script>'))
assert.ok(html.includes('개인 기여'))
assert.ok(!html.includes('<h4>담당 역할</h4>'))
assert.ok(!html.includes('<h4>결과</h4>'))
assert.ok(!render({ projects: [{ title: '단일' }] }).includes('mailto:'))
fs.writeFileSync(path.join(output, 'portfolio.html'), html)

;(async () => {
  let browser
  try {
    browser = await puppeteer.launch({ executablePath: path.join(process.env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      headless: true, args: ['--disable-background-networking', '--disable-sync', '--disable-component-update', '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'] })
    console.log('RESOURCE', JSON.stringify({ pid: browser.process().pid, parent: process.pid, executable: browser.process().spawnfile, started: new Date().toISOString(), output }))
    const page = await browser.newPage(), external = []
    await page.setRequestInterception(true)
    page.on('request', request => {
      if (/^(about|data|blob):/.test(request.url())) request.continue()
      else { external.push(request.url()); request.abort() }
    })
    await page.setViewport({ width: 1280, height: 800 })
    await page.setContent(html, { waitUntil: 'load' })
    assert.equal(await page.$eval('h1', e => e.textContent), '김테스트')
    assert.equal(await page.$eval('.cover img', e => e.naturalWidth), 1)
    assert.equal(await page.$$eval('script', es => es.length), 0)
    assert.equal(await page.$eval('.project h3', e => e.textContent), '로봇 <script>alert(1)</script>')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    await page.screenshot({ path: path.join(output, 'desktop.png') })
    await page.setViewport({ width: 390, height: 844 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    await page.screenshot({ path: path.join(output, 'mobile.png'), fullPage: true })
    await page.emulateMediaType('print')
    const pdf = await page.pdf({ format: 'A4', printBackground: true })
    assert.ok(pdf.length > 1000)
    fs.writeFileSync(path.join(output, 'portfolio.pdf'), pdf)
    await page.emulateMediaType('screen')
    await page.setContent(render({ ...portfolio, theme: 'ink' }, { 'screen.png': image }), { waitUntil: 'load' })
    assert.equal(await page.$eval('html', element => element.dataset.theme), 'ink')
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(25, 35, 32)')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    assert.deepEqual(external, [])
    console.log('PASS', JSON.stringify({ output, desktop: true, mobile: true, print: true, offlineRequests: external.length, escaping: true }))
  } finally { if (browser) await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
