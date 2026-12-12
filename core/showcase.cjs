'use strict'

const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const {createHash} = require('node:crypto')
const {fontCSS} = require('./showcase-font.cjs')
const {esc} = require('./project.cjs')

const read = (name, format = 'utf8') => readFileSync(join(__dirname, 'showcase', name), format)
const runtime = read('player.js').replace(/\r\n/g, '\n')
const seaRuntime = read('sea.min.js').replace(/\r\n/g, '\n') + runtime
const hash = code => "'sha256-" + createHash('sha256').update(code).digest('base64') + "'"
const plainHash = hash(runtime), seaHash = hash(seaRuntime)
const generatedRuntime = read('generative.js').replace(/\r\n/g, '\n') + '\n;' + runtime
const generatedHash = hash(generatedRuntime)
const scriptHash = [plainHash,seaHash,generatedHash].join(' ')
const styles = read('player.css')
const ocean = 'data:image/webp;base64,' + read('ocean.webp', 'base64')
const icons = new Map([...read('../../ui/icons.svg').matchAll(/<symbol id="([^"]+)"[^>]*>(.*?)<\/symbol>/gs)].map(match => [match[1], match[2]]))
const iconLicense = read('../../licenses/lucide.txt')
function icon(name) {
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" aria-hidden="true">${icons.get(name)}</svg>`
}
function link(href, label, className = '') {
  if (!href) return ''
  return `<a href="${esc(href)}" class="${className}" rel="noopener noreferrer" target="_blank">${esc(label)}${icon('arrow-up-right')}</a>`
}

function categoryOf(item) {
  if (item.category) return item.category
  const source = [item.title, item.summary, ...item.languages].join(' ')
  const categories = [
    [/로봇|시뮬레|robot|simulation|simulator|gazebo/i,'로보틱스·시뮬레이션'],
    [/컴퓨터 비전|객체 감지|computer vision|opencv|yolo/i,'컴퓨터 비전'],
    [/인공지능|머신러닝|에이전트|\b(?:ai|llm|ml|agent|pytorch|tensorflow)\b/i,'AI·머신러닝'],
    [/android|swift|flutter|ios\b|모바일/i,'모바일'],
    [/데이터|sql\b|pandas|analyt|data\b/i,'데이터'],
    [/javascript|typescript|html|웹 |react|vue|css/i,'웹 개발']
  ]
  return categories.find(([pattern]) => pattern.test(source))?.[1] || item.languages[0]?.slice(0,64) || '프로젝트'
}

function projectMarkup(item, index, group, featured, images, composition) {
  const pictures = []
  if (item.cover) pictures.push({file:item.cover, alt:item.coverAlt || item.title})
  pictures.push(...item.gallery)
  const preview = pictures.length ? images[pictures[0].file] : composition ? require('./portfolio-theme.cjs').cover(composition,index) : require('./showcase-art.cjs').artwork(item,index)
  const label = item.title || item.url.split('/').filter(Boolean).pop() || '프로젝트 ' + (index + 1)
  const tags = item.languages.map(tag => '<li>' + esc(tag) + '</li>').join('')
  const section = (title, text) => text ? `<section><h4>${title}</h4><p>${esc(text)}</p></section>` : ''
  const summaries = [
    section('설계 목표', item.goal), section('구현 방식', item.approach),
    item.features.length ? '<section><h4>주요 기능</h4><ul>' + item.features.map(f => '<li>' + esc(f) + '</li>').join('') + '</ul></section>' : '',
    section('검증 범위', item.validation), section('담당 역할', item.role), section('개인 기여', item.contribution),
    section('성과', item.result), section('배운 점', item.learning)
  ].join('')
  const gallery = pictures.slice(1).map(({file,alt}) =>
    `<figure><img loading="lazy" src="${images[file]}" alt="${esc(alt || label)}"><figcaption>${esc(alt)}</figcaption></figure>`).join('')
  return `<article class="project" id="work-${index + 1}" data-group="${group}" data-featured="${featured}">
    <div class="picture"><img src="${preview}" alt="${esc(pictures[0]?.alt || '')}" ${featured ? '' : 'loading="lazy"'}></div>
    <div class="copy"><h3><a href="#work-${index+1}">${esc(label)}${icon('arrow-up-right')}</a></h3>
    ${item.summary ? '<p class="summary">' + esc(item.summary) + '</p>' : ''}
    ${tags ? '<ul class="tags">' + tags + '</ul>' : ''}</div>
    <div class="case">${gallery}${summaries}
    <nav class="evidence" aria-label="작품 근거">${link(item.url,'저장소 보기','primary')}${link(item.readmeUrl,'README')}${link(item.evidenceUrl,'근거 확인')}</nav></div>
  </article>`
}
function headline(text) {
  const parts = text.split(/\s+&\s+/)
  if (parts.length === 2) return esc(parts[0]) + ' <em>&amp;</em><br>' + esc(parts[1])
  return esc(text)
}

function showcase(data, images, design, template, pdf) {
  const {projects} = data
  const generated = data.aiTheme && require('./portfolio-theme.cjs').compileTheme(data.aiTheme)
  const animated = !!generated || !design
  const script = generated ? generatedRuntime : design ? runtime : seaRuntime
  const scriptPolicy = generated ? generatedHash : design ? plainHash : seaHash
  const owners = new Set(projects.map(p => p.url ? new URL(p.url).pathname.split('/')[1] : ''))
  const owner = owners.size === 1 ? [...owners][0] : ''
  const name = data.name || owner || 'Portfolio'
  const profile = owner ? 'https://github.com/' + owner : ''
  const groups = [...new Set(projects.map(categoryOf))]
  const explicit = projects.some(item => item.featured)
  const featured = projects.map((item,i) => explicit ? item.featured : i < 3)
  const first = projects[featured.indexOf(true)]
  const focus = categoryOf(first)
  const focused = groups.length > 1 && projects.every((p,i) => !featured[i] || categoryOf(p) === focus)
  const destination = projects.length === 1 ? 'work-1' : focused ? 'category-'+groups.indexOf(focus) : 'all'
  const action = projects.length === 1 ? '작품 보기' : focused ? focus + ' 보기' : '전체 프로젝트'
  const heading = data.headline || data.role || (projects.length === 1 ? first.title : data.name || 'Selected Projects') || 'Portfolio'
  let intro = data.intro
  if (!intro && !data.headline && projects.length === 1 && first.summary) {
    const sentence = new Intl.Segmenter('ko',{granularity:'sentence'}).segment(first.summary).containing(0).segment.trim()
    if (sentence.length <= 160) intro = sentence
  }
  if (!intro && !data.headline && !data.role && projects.length > 1) intro = groups.slice(0,3).join('  /  ')
  const cards = projects.map((item,i) => projectMarkup(item,i,groups.indexOf(categoryOf(item)),featured[i],images,generated?.composition)).join('')
  const navItem = (key, glyph, title, count) => `<a class="route" href="#${key}" aria-label="${esc(title)}">${icon(glyph)}<span>${esc(title)}</span>${count ? '<small>'+count+'</small>' : ''}</a>`
  const symbols = ['layers-3','sparkles','panels-top-left','scan-line','notebook-pen','folder-open']
  const menu = groups.map((group,i) => navItem('category-'+i, symbols[i % symbols.length],group, projects.filter(p => categoryOf(p) === group).length)).join('')
  const pdfLink = pdf ? `<a class="pdf" download="portfolio.pdf" href="data:application/pdf;base64,${pdf.toString('base64')}">${icon('download')}<span>포트폴리오 PDF</span></a>` : ''
  const layout = template?.layout || generated?.layout
  const attrs = (generated ? ' data-composition="'+generated.composition.motif+'"' : '') + (design ? ` data-design="${esc(design.id)}"` : '') + (layout ? ' data-layout="'+esc(layout)+'"' : '') + (template ? ' data-template="'+esc(template.id)+'"' : '')
  const palette = ['민트','하늘','라벤더','살구'].map((name,i) => `<button class="tint" aria-label="${name}" data-tint="${i}" aria-pressed="${i===0}"></button>`).join('')
  const backdrop = generated ? '<div class="ocean" data-playback="'+esc(data.oceanMotion || 'system')+'" aria-hidden="true"><canvas id="sea" data-composition="'+esc(JSON.stringify(generated.composition))+'"></canvas></div>' : design ? '' : `<div class="ocean" data-playback="${esc(data.oceanMotion || 'system')}" aria-hidden="true"><img src="${ocean}" alt=""><canvas id="sea"></canvas></div>`
  const hero = `<header class="hero"><div class="overline">${esc(data.headline && data.role ? data.role : 'Developer Portfolio')}</div>
      <h1 class="${heading.length > 32 ? 'long' : ''}">${headline(heading)}</h1>
      ${intro ? '<p class="intro">'+esc(intro)+'</p>' : ''}
      <div class="actions">
        <a class="primary" href="#${destination}">${esc(action)}${icon('chevron-right')}</a>
        ${link(profile || first.url,'GitHub','ghost')}${data.email ? '<a class="ghost" href="mailto:'+esc(data.email)+'">이메일'+icon('arrow-up-right')+'</a>' : ''}
        ${!animated ? '' : '<button id="hero-motion" class="interactive" hidden>'+icon('play')+icon('pause')+'<span>배경 재생</span></button>'}
      </div></header>`
  return `<!doctype html><html lang="ko" data-presentation="showcase"${attrs}><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${scriptPolicy}; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">
    <title>${esc(name)} · ${esc(heading)}</title><style>${fontCSS()}\n${styles}\n${design?.css || ''}${generated ? generated.css + read('composition.css') : ''}</style></head>
  <body>${backdrop}<a class="skip" href="#content">작품으로 건너뛰기</a>
  <div class="bar interactive"><button id="menu" aria-label="메뉴 열기" aria-expanded="false" aria-controls="rail">${icon('layout-grid')}</button><a href="#home">${esc(name)}</a><button id="find" aria-label="검색">${icon('search')}</button></div>
  <button class="shade interactive" aria-label="메뉴 닫기" hidden></button>
  <nav id="rail" aria-label="포트폴리오 메뉴">
    <button class="interactive" id="collapse" aria-label="메뉴 접기">${icon('chevron-left')}</button>
    <a class="brand" href="#home" aria-label="${esc(name)} 홈"><i></i><span><b>${esc(name)}</b><small>Developer Portfolio</small></span></a>
    <button id="search" class="interactive" aria-label="프로젝트 검색">${icon('search')}<span>프로젝트 검색</span><kbd>/</kbd></button>
    <div class="routes interactive">${navItem('home','panels-top-left','홈')}${navItem('all','layout-grid','전체 프로젝트',projects.length)}
      <h2>카테고리</h2>${menu}</div>
    <footer>${pdfLink}${link(profile,'GitHub 프로필','profile')}
      ${!animated ? '' : '<div class="controls interactive">' + (generated ? '' : palette) + '<button id="motion" aria-label="배경 일시 정지">'+icon('pause')+icon('play')+'</button></div>'}</footer>
  </nav>
  <main id="content" tabindex="-1"><div class="wrap">${hero}
    <div class="archive" hidden><div><div class="overline">Project Archive</div><h1></h1><p></p><div class="browse-help">옆 카드를 선택하거나 좌우로 넘겨 보세요.<br>가운데 카드를 누르면 상세 내용이 열립니다.</div></div>
      <div class="carousel"><div class="reel"></div><div class="step"><button class="prev" aria-label="이전 작품">${icon('chevron-left')}</button><button class="open"></button><button class="next" aria-label="다음 작품">${icon('chevron-right')}</button></div></div>
    </div>
    <div class="section-heading"><h2>프로젝트</h2><a class="interactive" href="#all">전체 보기${icon('chevron-right')}</a></div>
    <div class="deck">${cards}</div>
  </div></main>
  <dialog id="detail" aria-labelledby="projectTitle"><header><b></b><button class="close" aria-label="상세 닫기">${icon('x')}</button></header><div class="story"></div><footer><span></span><button class="forward">다음 프로젝트 ${icon('chevron-right')}</button></footer></dialog>
  <dialog id="palette" aria-label="프로젝트 검색"><header>${icon('search')}<input id="query" type="search" placeholder="프로젝트명 또는 기술 검색" aria-label="프로젝트명 또는 기술 검색" autocomplete="off"><button class="close" aria-label="검색 닫기">${icon('x')}</button></header><div id="results"></div></dialog>
  <script>${script}</script><!--${iconLicense.replaceAll('--','—')}--></body></html>`
}
module.exports = {showcase, scriptHash, categoryOf}
