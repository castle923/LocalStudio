'use strict'

const path = require('node:path')
const sentences = new Intl.Segmenter('ko', { granularity: 'sentence' })

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char])

function clip(value, limit) {
  const characters = Array.from(String(value || '').replace(/\s+/g, ' ').trim())
  return escape(characters.length > limit ? characters.slice(0, limit - 1).join('').trimEnd() + '…' : characters.join(''))
}

function excerpt(value, limit) {
  const text = String(value || '').replace(/\s+/g, ' ').trim()
  if (text.length <= limit) return escape(text)
  let result = ''
  for (const { segment } of sentences.segment(text)) {
    if (result.length + segment.trimEnd().length > limit) break
    result += segment
  }
  return escape(result.trim())
}

function link(url, label) {
  if (!url || !URL.canParse(url)) return ''
  const parsed = new URL(url)
  return parsed.protocol === 'https:' && !parsed.username && !parsed.password
    ? '<a href="' + escape(parsed.href) + '">' + label + ' ↗</a>'
    : ''
}

function contact(data) {
  const email = data.email
  if (email && /^[a-z0-9.!_+\-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) {
    return '<a class="contact cut" href="mailto:' + escape(email) + '">' + clip(email, 65) + ' ↗</a>'
  }
  const owner = data.projects.map(project => /^https:\/\/github\.com\/([a-z\d][a-z\d-]*)\//i.exec(project.url || '')?.[1])
    .find(name => name && name.toLowerCase() === data.name?.toLowerCase())
  return owner ? '<span class="profile">' + link('https://github.com/' + owner, 'github.com/' + owner) + '</span>'
    : data.name ? '<span class="author cut">' + clip(data.name, 50) + '</span>' : ''
}

const imagePattern = /^data:image\/(?:png|jpeg|webp|gif|avif);base64,([a-z0-9+/]+={0,2})$/i
const imageData = (images, file) => Object.hasOwn(images, file || '') && typeof images[file] === 'string' && imagePattern.exec(images[file])

function photo(images, file, alt) {
  if (!imageData(images, file)) return ''
  return '<figure><img src="' + images[file] + '" alt="' + escape(alt || '프로젝트 화면') + '"></figure>'
}

function firstGallery(project, images) {
  return (project.gallery || []).find(entry => entry.file !== project.cover && imageData(images, entry.file))
}

const diagram = '<svg class="mark" viewBox="0 0 180 92" aria-hidden="true" fill="none">' +
  '<path d="m11 62 59-35 100 25-62 33Z" stroke="#4c8e92"/>' +
  '<path d="m37 57 30-18 38 10-31 19Z m47-23 29-17 39 9-30 19Z m12 30 24-14 26 7-22 15Z" fill="#24616a" stroke="#7bc9bf"/>' +
  '<path d="m67 39 0 12 37 9M113 17v11l38 10M120 50v11l25 7M23 64l32 8 26-15m62-9 14-8M98 78l19-11" stroke="#3f8188"/>' +
  '<circle cx="54" cy="71" r="3" fill="#e7aa72"/><circle cx="142" cy="49" r="3" fill="#a5e6d8"/>' +
  '<circle cx="116" cy="67" r="2.6" fill="#e7aa72"/></svg>'

function visual(project, images, index, artwork) {
  return photo(images, project.cover, project.coverAlt || project.title) ||
    '<figure class="visual-art"><img src="' + escape(artwork(project, index)) + '" alt="프로젝트 구성 일러스트"><figcaption>프로젝트 구성 일러스트</figcaption></figure>'
}

function evidence(project) {
  return [link(project.url, 'GitHub'), link(project.evidenceUrl, '근거 문서'), link(project.readmeUrl, 'README')].filter(Boolean).join('')
}

function facts(project) {
  return [
    ['해결 과제', project.goal], ['담당 역할', project.role], ['접근 방법', project.approach],
    ['개인 기여', project.contribution], ['검증 방법', project.validation], ['성과', project.result],
    ['주요 기능', project.features?.slice(0, 2).filter(Boolean).join(' · ')], ['배운 점', project.learning]
  ].filter(([, value]) => value)
}

function feature(item, data, images, artwork) {
  const { project, index } = item
  const title = clip(project.title, 115) || '대표 프로젝트'
  const entry = firstGallery(project, images)
  const gallery = entry && photo(images, entry.file, entry.alt || project.title)
  const lead = excerpt(project.summary, 235) || clip(project.summary, 150)
  const information = facts(project).map(([label, value]) => [label, excerpt(value, gallery ? 170 : 145)])
    .filter(([, value]) => value).slice(0, gallery ? 4 : 5)
    .map(([label, value]) => '<div class="fact"><h3>' + label + '</h3><p>' + value + '</p></div>')
  const split = gallery && information.length > 1 ? Math.ceil(information.length / 2) : information.length
  const details = entries => entries.length ? '<div class="facts">' + entries.join('') + '</div>' : ''
  return '<header class="hero"><div class="top"><span>프로젝트 포트폴리오</span>' + contact(data) + '</div>' +
    '<div class="hero-content"><div><h1 class="cut">' + clip(data.headline || data.name || data.role || '프로젝트 포트폴리오', 115) + '</h1>' +
    (data.role && data.role !== data.headline ? '<p class="role cut">' + clip(data.role, 65) + '</p>' : '') +
    (data.intro ? '<p class="intro cut">' + clip(data.intro, 155) + '</p>' : '') +
    '</div>' + diagram + '</div></header><article class="featured"><div class="top"><p class="eyebrow cut">대표 프로젝트' +
    (project.category ? ' · ' + clip(project.category, 55) : '') + '</p><nav aria-label="대표 프로젝트 근거">' + evidence(project) + '</nav></div>' +
    '<h2 class="cut">' + title + '</h2>' + (lead ? '<p class="summary">' + lead + '</p>' : '') + tech(project) +
    '<div class="spread' + (gallery ? '' : ' single-visual') + '"><div class="spread-row">' +
    visual(project, images, index, artwork) + details(information.slice(0, split)) + '</div>' +
    (gallery ? '<div class="spread-row">' + gallery + (details(information.slice(split)) ||
      (entry.alt ? details(['<div class="fact"><p>' + (excerpt(entry.alt, 140) || clip(entry.alt, 90)) + '</p></div>']) : '')) + '</div>' : '') +
    '</div></article>'
}

function tech(project) {
  const technologies = (project.languages || []).slice(0, 6).filter(Boolean)
  return technologies.length ? '<p class="tech cut">' + clip(technologies.join(' / '), 128) + '</p>' : ''
}

function compact(item, images, artwork) {
  const { project, index } = item
  const overview = [project.summary, project.goal, project.features?.[0]].map(value => excerpt(value, 108)).find(Boolean)
  const proof = [
    ['검증', project.validation], ['역할', project.role], ['성과', project.result],
    ['접근', project.approach || project.contribution], ['과제', project.goal]
  ].map(([label, value]) => [label, excerpt(value, 102)]).filter(([, value]) => value && value !== overview).slice(0, 2)
  return '<article class="compact">' + visual(project, images, index, artwork) + '<div>' +
    '<p class="eyebrow cut">' + String(index + 1).padStart(2, '0') +
    (project.category ? ' · ' + clip(project.category, 58) : '') + '</p>' +
    '<h3 class="cut">' + (clip(project.title, 100) || '프로젝트') + '</h3>' + tech(project) +
    (overview ? '<p class="overview">' + overview + '</p>' : '') +
    proof.map(([label, value]) => '<p class="proof"><b>' + label + '</b> ' + value + '</p>').join('') +
    '<nav aria-label="프로젝트 근거">' + evidence(project) + '</nav></div></article>'
}

const stylesheet = `
@page{size:A4;margin:0}
*{box-sizing:border-box}
html,body{margin:0;background:#fff;color:#14343a;font:10pt/1.46 Inter,"Noto Sans KR Variable","Malgun Gothic",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1,h2,h3,p,figure{margin:0;min-width:0}
p{word-break:keep-all;overflow-wrap:anywhere}
a{color:#006557;font-weight:700;text-decoration:underline;text-underline-offset:.2em}
section.sheet{width:209.8mm;height:296.8mm;position:relative;overflow:hidden;break-after:page}
section.sheet:last-child{break-after:auto}
.hero,.continued-head{padding:8mm 14mm 7mm;background:#0b3038;color:#fff}
.hero{min-height:64mm}
.top{display:flex;justify-content:space-between;align-items:baseline;gap:4mm}
.hero .top,.continued-head .top{font-size:8pt;font-weight:700}
.hero .top{padding-bottom:4mm;border-bottom:1px solid #487075}
.contact,.author,.profile a{max-width:62%;color:#b8f1e2}
.hero-content{display:grid;grid-template-columns:minmax(0,1fr) 58mm;gap:4mm;align-items:center;margin-top:3mm}
.hero h1{font-size:27pt;line-height:1.12}
.mark{display:block;width:100%;max-height:33mm}
.role{font-size:9pt;color:#a5e6d8;font-weight:700;margin-top:2mm}
.intro{margin-top:2mm;color:#e7f1ee}
.featured,.other{margin:8mm 14mm 0}
.featured h2{font-size:23pt;line-height:1.12;margin:2mm 0}
.eyebrow,.tech{font-weight:700;color:#006557}
.eyebrow{font-size:8pt}
.tech{font-size:8.2pt;margin:1mm 0}
.summary{color:#3e5458;margin-top:2.5mm}
.cut{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden;overflow-wrap:anywhere}
.hero h1,.featured h2,.intro,.compact h3{-webkit-line-clamp:2}
nav{display:flex;gap:3mm;font-size:8pt;white-space:nowrap;flex:none}
nav:empty{display:none}
.spread{margin-top:6mm}
.spread-row{display:grid;grid-template-columns:minmax(0,1.18fr) minmax(0,1fr);gap:7mm;align-items:start}
.spread-row + .spread-row{margin-top:5mm;padding-top:5mm;border-top:1px solid #bad2cc}
figure{display:flex;flex-direction:column;justify-content:center;overflow:hidden;min-height:0}
figure img{display:block;width:100%;height:67mm;object-fit:contain}
.single-visual figure img{height:104mm}
.visual-art figcaption{padding:1.2mm 0;font-size:7pt;color:#355951}
.facts{display:grid;gap:4mm}
.fact h3{font-size:10pt;color:#006557}
.fact p{font-size:9.4pt;color:#354f54}
.continued-head h2{font-size:23pt;line-height:1.14;margin-top:3mm}
.other{display:grid;gap:0;margin-top:3mm}
.compact{display:grid;grid-template-columns:55mm minmax(0,1fr);gap:7mm;min-height:70mm;padding:6mm 0;border-bottom:1px solid #bad2cc;align-items:start}
.compact:last-child{border-bottom:0}
.compact figure img{height:auto;max-height:49mm;object-position:left top}
.compact h3{font-size:17pt;line-height:1.14;margin:1mm 0}
.overview,.proof{font-size:8.8pt;line-height:1.43;color:#354f54;margin:1.5mm 0}
.proof b{color:#006557}
.compact nav{margin-top:1.5mm}
footer{position:absolute;left:14mm;right:14mm;bottom:8mm;border-top:1px solid #bad2cc;padding-top:3mm;color:#315659;font-size:7.4pt;display:flex;justify-content:space-between;gap:4mm}
footer span:last-child{white-space:nowrap;font-weight:700}
`

async function printImages(project, items, images, signal) {
  const { dep } = require('./paths.cjs')
  const sharp = dep('sharp')
  const files = new Map(items.map(item => [item.project.cover, 580]))
  files.set(project.cover, 1000)
  const gallery = firstGallery(project, images)
  if (gallery) files.set(gallery.file, 1000)
  const result = Object.create(null)
  for (const [file, width] of files) {
    signal?.throwIfAborted()
    const source = imageData(images, file)
    if (!source) continue
    const encoded = await sharp(Buffer.from(source[1], 'base64'), { limitInputPixels: 48000000 })
      .resize({ width, height: 850, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' })
      .jpeg({ quality: 86, chromaSubsampling: '4:4:4' }).toBuffer()
    result[file] = 'data:image/jpeg;base64,' + encoded.toString('base64')
  }
  return result
}

async function documentHtml(data, images, signal) {
  if (!data.projects?.length) throw new Error('출력하려면 프로젝트를 하나 이상 추가해 주세요.')
  const composition = data.presentation==='showcase' && data.aiTheme && require('./portfolio-theme.cjs').compileTheme(data.aiTheme).composition
  const artwork = composition ? (_,index)=>require('./portfolio-theme.cjs').cover(composition,index) : require('./showcase-art.cjs').artwork
  const { fontCSS } = require('./showcase-font.cjs')
  const items = data.projects.map((project, index) => ({ project, index }))
  const featured = items.findIndex(item => item.project.featured === true)
  const first = items.splice(Math.max(0, featured), 1)[0]
  images = await printImages(first.project, items, images, signal)
  const total = 1 + Math.ceil(items.length / 3)
  const sheet = (content, page) => '<section class="sheet">' + content +
    '<footer><span>제출용 요약 · 전체 프로젝트 상세와 갤러리는 HTML 포트폴리오에서 확인할 수 있습니다.</span><span>' +
    String(page).padStart(2, '0') + ' / ' + String(total).padStart(2, '0') + '</span></footer></section>'
  let sections = sheet(feature(first, data, images, artwork), 1)
  for (let start = 0; start < items.length; start += 3) {
    const cards = items.slice(start, start + 3).map(item => compact(item, images, artwork)).join('')
    sections += sheet('<header class="continued-head"><div class="top"><span>프로젝트 포트폴리오</span>' + contact(data) + '</div>' +
      '<h2>주요 프로젝트와 검증 근거</h2></header><div class="other">' + cards + '</div>', start / 3 + 2)
  }
  return '<!doctype html><html lang="ko"><head><meta charset="utf-8">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; font-src data:; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
    '<title>' + clip(data.headline || data.name || '프로젝트 포트폴리오', 125) + '</title><style>' + await fontCSS() + stylesheet +
    '</style></head><body><main>' + sections + '</main></body></html>'
}

async function portfolioPdf(data, images = {}, ctx) {
  const signal = ctx?.signal
  signal?.throwIfAborted()
  const html = await documentHtml(data, images, signal)
  return withPortfolioPage(ctx, 'portfolio PDF renderer', async page => {
    await page.setContent(html, { waitUntil: 'load' })
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map(image => image.decode().catch(() => {})))
    })
    const bytes = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true })
    signal?.throwIfAborted()
    return Buffer.from(bytes)
  })
}

async function withPortfolioPage(ctx, kind, run) {
  const signal = ctx?.signal
  signal?.throwIfAborted()
  const { dep } = require('./paths.cjs')
  const executablePath = path.join(process.env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe')
  const browser = await dep('puppeteer-core').launch({
    headless: true, executablePath,
    args: ['--disable-background-networking', '--disable-sync', '--disable-component-update', '--host-resolver-rules=MAP * ~NOTFOUND']
  })
  const child = browser.process()
  const record = { kind, pid: child.pid }
  let closing
  const close = () => closing ||= browser.close()
  const abort = () => { close().catch(() => {}) }
  signal?.addEventListener('abort', abort, { once: true })
  try {
    ctx?.resource?.({ ...record, parent: process.pid, executable: child.spawnfile, time: new Date().toISOString(), status: 'started' })
    signal?.throwIfAborted()
    const page = await browser.newPage()
    await page.setRequestInterception(true)
    page.on('request', request => (/^(?:about|data):/.test(request.url()) ? request.continue() : request.abort()).catch(() => {}))
    return await run(page)
  } catch (error) {
    signal?.throwIfAborted()
    throw error
  } finally {
    signal?.removeEventListener('abort', abort)
    await close()
    ctx?.resource?.({ ...record, time: new Date().toISOString(), status: 'closed' })
  }
}

module.exports = { portfolioPdf, withPortfolioPage }
