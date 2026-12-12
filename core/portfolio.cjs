'use strict'

function text(value, limit, label) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string' || value.length > limit) throw new Error(label + '의 형식이나 길이를 확인해 주세요.')
  return value.trim()
}
function https(value, label, github = false) {
  const raw = text(value, 2048, label)
  if (!raw) return ''
  let url
  try { url = new URL(raw) } catch { throw new Error(label + ' 주소를 확인해 주세요.') }
  if (url.protocol !== 'https:' || url.username || url.password || (github && (url.hostname.toLowerCase() !== 'github.com' || url.port || url.search || url.hash || !/^\/[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_.-]+\/?$/.test(url.pathname)))) {
    throw new Error(label + '에는 안전한 HTTPS' + (github ? ' GitHub 저장소' : '') + ' 주소를 입력해 주세요.')
  }
  return url.href
}
function list(value, label, max, limit) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value) || value.length > max) throw new Error(label + ' 목록을 확인해 주세요.')
  return value.map(item => text(item, limit, label)).filter(Boolean)
}
function imageFile(raw, label = '표지 이미지') {
  const filename = text(raw, 150, label + ' 파일')
  if (filename && (!/^[a-z0-9][a-z0-9_.-]*\.(png|jpe?g|webp|gif|avif)$/i.test(filename) || filename.includes('..'))) {
    throw new Error(label + ' 파일 이름을 확인해 주세요.')
  }
  return filename
}
function normalize(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('포트폴리오 입력을 확인해 주세요.')
  const designId = text(value.designId, 110, 'Open Design 스타일')
  if (designId && !/^[a-z0-9][a-z0-9_-]*$/.test(designId)) throw new Error('Open Design 스타일 ID를 확인해 주세요.')
  const templateId = text(value.templateId, 110, 'Open Design 템플릿')
  if (templateId && !/^[a-z0-9][a-z0-9_-]*$/.test(templateId)) throw new Error('Open Design 템플릿 ID를 확인해 주세요.')
  const presentation = value.presentation ?? (value.projects?.length ? 'document' : 'showcase')
  if (!['document', 'showcase'].includes(presentation)) throw new Error('포트폴리오 표시 형식을 확인하세요.')
  const oceanMotion = value.oceanMotion ?? 'system'
  if (!['system','play','pause'].includes(oceanMotion)) throw new Error('심해 배경 재생 방식을 확인해 주세요.')
  const aiTheme = value.aiTheme == null ? null : require('./portfolio-theme.cjs').normalizeTheme(value.aiTheme)
  const pdfScope = value.pdfScope ?? 'all'
  if (!['all','focus'].includes(pdfScope)) throw new Error('PDF에 담을 프로젝트 범위를 확인해 주세요.')
  const headline = text(value.headline, 160, '대표 제목')
  const theme = value.theme || 'paper'
  if (!['paper', 'ink'].includes(theme)) throw new Error('포트폴리오 테마를 확인해 주세요.')
  const email = text(value.email, 254, '이메일')
  if (email && !/^[a-z0-9.!_+\-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) throw new Error('이메일 주소를 확인해 주세요.')
  if (value.projects !== undefined && (!Array.isArray(value.projects) || value.projects.length > 40)) throw new Error('프로젝트 목록은 40개까지 입력할 수 있습니다.')
  const projects = (value.projects || []).map((project, index) => {
    if (!project || typeof project !== 'object' || Array.isArray(project)) throw new Error('프로젝트 ' + (index + 1) + '을 확인해 주세요.')
    const cover = imageFile(project.cover)
    const entries = project.gallery ?? []
    if (!Array.isArray(entries) || entries.length > 3) throw new Error('작품별 추가 화면은 최대 3장입니다.')
    const gallery = entries.map(item => {
      const file = imageFile(item?.file, '추가 이미지')
      if (!file) throw new Error('추가 화면의 이미지 파일을 확인하세요.')
      return {file, alt: text(item.alt, 500, '화면 설명')}
    })
    return {
      url: https(project.url, '저장소', true), title: text(project.title, 160, '작품 제목'),
      summary: text(project.summary, 3000, '작품 설명'), features: list(project.features, '주요 기능', 20, 500),
      languages: list(project.languages, '기술', 30, 100), role: text(project.role, 250, '담당 역할'),
      contribution: text(project.contribution, 3000, '기여 내용'), result: text(project.result, 3000, '결과'), learning: text(project.learning, 3000, '배운 점'),
      evidenceUrl: https(project.evidenceUrl, '근거'), readmeUrl: https(project.readmeUrl, 'README'),
      cover, coverAlt: text(project.coverAlt, 500, '표지 설명'),
      category: text(project.category, 64, '분야'), featured: project.featured === true,
      goal: text(project.goal, 3000, '설계 목표'), approach: text(project.approach, 3000, '구현 방식'),
      validation: text(project.validation, 3000, '검증 범위'), gallery
    }
  })
  return { name: text(value.name, 160, '이름'), role: text(value.role, 250, '소개 직무'),
    intro: text(value.intro, 3000, '소개'), email, theme, headline, presentation, pdfScope, oceanMotion, ...(aiTheme ? {aiTheme} : {}), ...(designId ? { designId } : {}), ...(templateId ? { templateId } : {}), projects }
}

const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
const paragraph = (label, value) => value ? '<div class="detail"><h4>' + label + '</h4><p>' + esc(value) + '</p></div>' : ''
const anchor = (url, label) => url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>' : ''
function render(value, images = {}, design = null, template = null) {
  const portfolio = normalize(value)
  if (portfolio.designId && design?.id !== portfolio.designId) throw new Error('선택한 Open Design 스타일을 불러오지 못했습니다.')
  if (portfolio.templateId && template?.id !== portfolio.templateId) throw new Error('선택한 Open Design 템플릿을 불러오지 못했습니다.')
  if (!portfolio.projects.length) throw new Error('출력하려면 프로젝트를 하나 이상 추가해 주세요.')
  if (!images || typeof images !== 'object' || Array.isArray(images)) throw new Error('표지 이미지 정보를 확인해 주세요.')
  const cards = portfolio.projects.map((project, index) => {
    const pictures = project.cover ? [{ file: project.cover, alt: project.coverAlt || project.title || '프로젝트 화면' }, ...project.gallery] : project.gallery
    const image = pictures.map(({file, alt}) => {
      const data = Object.hasOwn(images, file) ? images[file] : ''
      if (typeof data !== 'string' || data.length > 24 * 1024 * 1024 || !/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/]+={0,2}$/i.test(data)) throw new Error('표지 이미지를 찾을 수 없거나 형식이 올바르지 않습니다.')
      return '<figure class="cover"><img src="' + esc(data) + '" alt="' + esc(alt) + '"></figure>'
    }).join('')
    const features = project.features.length ? '<div class="detail"><h4>주요 기능</h4><ul>' + project.features.map(item => '<li>' + esc(item) + '</li>').join('') + '</ul></div>' : ''
    const languages = project.languages.length ? '<div class="skills"><h4>사용 기술</h4><ul>' + project.languages.map(item => '<li>' + esc(item) + '</li>').join('') + '</ul></div>' : ''
    const links = [anchor(project.url, 'GitHub 저장소'), anchor(project.readmeUrl, 'README'), anchor(project.evidenceUrl, '근거 확인')].filter(Boolean).join('')
    return '<article id="work-' + (index + 1) + '" class="project"><div class="project-top"><h3>' + esc(project.title || '프로젝트') + '</h3></div>' +
      (project.summary ? '<p class="summary">' + esc(project.summary) + '</p>' : '') + image + languages +
      '<div class="details">' + paragraph('설계 목표', project.goal) + paragraph('구현 방식', project.approach) + features + paragraph('검증 범위', project.validation) + paragraph('담당 역할', project.role) + paragraph('개인 기여', project.contribution) + paragraph('성과', project.result) + paragraph('배운 점', project.learning) + '</div>' +
      (links ? '<nav class="links" aria-label="프로젝트 근거">' + links + '</nav>' : '') + '</article>'
  }).join('')
  const contents = portfolio.projects.length > 1 ? '<nav class="work-nav" aria-label="작품 바로가기">' +
    portfolio.projects.slice(0, 4).map((item,i) => '<a href="#work-' + (i+1) + '">' + esc(item.title || '프로젝트 '+(i+1)) + '</a>').join('') + '</nav>' : ''
  const title = portfolio.name ? portfolio.name + ' 포트폴리오' : '포트폴리오'
  return '<!doctype html>\n<html lang="ko" data-theme="' + portfolio.theme + '"' + (design ? ' data-design="' + esc(design.id) + '"' : '') + (template ? ' data-template="' + esc(template.id) + '" data-layout="' + esc(template.layout) + '"' : '') + '><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="프로젝트와 작업 근거를 정리한 포트폴리오"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>' + esc(title) + '</title><style>\n' + css + (design ? '\n' + designVariables(design) + '\n' + design.css : '') + (template ? '\n' + templateCss : '') + '\n</style></head><body>' +
    '<a class="skip" href="#work">작품으로 건너뛰기</a><main class="wrap"><header class="hero"><div class="hero-main"><h1>' + esc(portfolio.name || '포트폴리오') + '</h1>' +
    (portfolio.role || portfolio.intro ? '<p class="intro">' + (portfolio.role ? '<span class="role">' + esc(portfolio.role) + '</span>' : '') + (portfolio.role && portfolio.intro ? '<br>' : '') + esc(portfolio.intro) + '</p>' : '') +
    '<a class="primary" href="#work">작품 보기</a></div><div class="hero-side">' + contents + (portfolio.email ? '<a class="contact" href="mailto:' + esc(portfolio.email) + '">' + esc(portfolio.email) + '</a>' : '') +
    '</div></header><section id="work" class="work"><div class="section-head"><h2>프로젝트</h2></div>' + cards +
    '</section></main><footer class="wrap footer">' + esc(portfolio.name || '포트폴리오') + '</footer></body></html>'
}
const css = `/* Hallmark · editorial · portfolio · local evidence · no external assets */
/* Hallmark critique · P4 H5 E4 S4 R5 V4 · source-first portfolio, restrained presentation */
:root{--page:#f4f1e9;--surface:#fffdf8;--ink:#202927;--muted:#53605c;--line:#a6b1a7;--accent:#315647;--accent-ink:#fff;--focus:#a94522;--font:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;--display:Georgia,"Malgun Gothic",serif}
[data-theme="ink"]{--page:#192320;--surface:#222f2a;--ink:#f4f3e9;--muted:#d0dbd2;--line:#73897e;--accent:#c7e0bc;--accent-ink:#17221b;--focus:#f0b189}
*{box-sizing:border-box}html,body{margin:0;overflow-x:clip}html{scroll-behavior:smooth}body{background:var(--page);color:var(--ink);font-family:var(--font);line-height:1.65;word-break:keep-all;overflow-wrap:anywhere}a{color:inherit;text-underline-offset:.2em}a:active{opacity:.72}a:focus-visible{outline:3px solid var(--focus);outline-offset:4px}h1,h2,h3{font-family:var(--display);text-wrap:balance;overflow-wrap:break-word;min-width:0}h1,h2,h3,h4,p,figure{margin:0}.wrap{width:min(100% - 3rem,1180px);margin-inline:auto}.skip{position:absolute;top:1rem;left:1rem;transform:translateY(-200%);z-index:10;background:var(--surface);padding:.5rem}.skip:focus-visible{transform:translateY(0)}.hero{min-height:clamp(18rem,43svh,28rem);display:flex;align-items:flex-end;justify-content:space-between;gap:3rem;padding:4rem 0 3rem;border-bottom:1px solid var(--line)}.hero-main{max-width:780px;min-width:0}.hero-side{display:grid;gap:1.5rem;min-width:0}.work-nav{display:grid;border-top:1px solid var(--line);min-width:min(16rem,30vw)}.work-nav a{padding:.55rem 0;border-bottom:1px solid var(--line);text-decoration:none;font-weight:650;overflow-wrap:anywhere;word-break:normal}.work-nav a:hover{text-decoration:underline}.contact,.intro,.summary{overflow-wrap:anywhere}.hero h1{font-size:clamp(2.65rem,6vw,5.3rem);line-height:1.04;letter-spacing:-.045em}.role{font-size:clamp(1.05rem,2vw,1.4rem);color:var(--accent);margin-top:1.1rem}.intro{max-width:49rem;font-size:clamp(1.05rem,1.8vw,1.3rem);margin-top:1.4rem;white-space:pre-line}.primary{display:inline-block;margin-top:2rem;background:var(--accent);color:var(--accent-ink);padding:.8rem 1.4rem;text-decoration:none;font-weight:700}.contact{align-self:flex-end;overflow-wrap:anywhere}.work{padding:3rem 0 2rem}.section-head{display:flex;align-items:baseline;justify-content:space-between;gap:1rem;padding-bottom:2rem}.section-head h2{font-size:clamp(2rem,4vw,3.5rem);line-height:1.15}.section-head p{color:var(--muted)}.project{border-top:1px solid var(--line);padding:2.5rem 0 3rem}.project-top{display:block}.ordinal{color:var(--muted);font-size:.9rem}.project h3{font-size:clamp(1.8rem,3.6vw,3.2rem);line-height:1.15}.summary{font-size:1.08rem;max-width:68ch;margin:1.4rem 0 0;white-space:pre-line}.cover{margin:2rem 0 0;background:var(--surface)}.cover img{display:block;width:100%;height:auto;max-height:620px;object-fit:contain}.skills,.details,.links{margin-left:0}.skills{margin-top:2rem}.skills h4,.detail h4{font-size:.88rem;color:var(--muted);margin-bottom:.5rem}.skills ul{display:flex;flex-wrap:wrap;gap:.5rem;list-style:none;margin:0;padding:0}.skills li{border:1px solid var(--line);padding:.2rem .7rem;font-size:.88rem}.details{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2rem;margin-top:2.2rem}.detail p,.detail li{white-space:pre-line;overflow-wrap:anywhere}.detail ul{margin:0;padding-left:1.3rem}.links{display:flex;flex-wrap:wrap;gap:1.5rem;margin-top:2rem;font-weight:700}.footer{border-top:1px solid var(--line);padding:2rem 0 3rem;color:var(--muted);font-size:.9rem}
@media(max-width:700px){.wrap{width:calc(100% - 2rem)}.hero{min-height:0;padding:3.5rem 0 2.5rem;display:block}.hero-side{margin-top:2rem}.work-nav{min-width:0}.contact{display:inline-block}.section-head{display:block}.section-head p{margin-top:.5rem}.project-top{grid-template-columns:2rem minmax(0,1fr)}.summary,.cover,.skills,.details,.links{margin-left:0}.details{grid-template-columns:minmax(0,1fr);gap:1.5rem}}
@media print{html[data-theme]{--page:#fff;--surface:#fff;--ink:#18221f;--muted:#3d4a44;--line:#9ba69f;--accent:#254438;scroll-behavior:auto}.project h3,.project h4{break-after:avoid}.details{display:block}.detail+.detail{margin-top:1em}.cover{break-inside:avoid}body{background:var(--surface);color:var(--ink);font-size:10pt}.wrap{width:100%;max-width:none}.hero{min-height:0;padding:0 0 12mm}.hero h1{font-size:32pt}.hero .contact{color:var(--ink)}.primary,.skip,.work-nav{display:none}.work{padding:12mm 0 0}.project{padding:8mm 0}.cover img{max-height:85mm}.footer{padding:6mm 0}@page{size:A4;margin:16mm}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`
function designVariables(design) {
  return '@media screen{html[data-design]{--page:'+design.background+';--ink:'+design.foreground+';--accent:'+design.accent+';--muted:color-mix(in srgb,var(--ink) 80%,var(--page));--line:color-mix(in srgb,var(--ink) 32%,var(--page));}}'
}

const templateCss = `
@media screen {
  [data-layout] .hero-main,[data-layout] .project{min-width:0}
  [data-layout="sequence"] .work{counter-reset:project}
  [data-layout="sequence"] .project{counter-increment:project;border-inline-start:.22rem solid var(--accent);padding-inline-start:clamp(.9rem,3vw,2.5rem)}
  [data-layout="sequence"] .project-top::before{content:counter(project,decimal-leading-zero);display:block;font-size:.9em;color:var(--muted);font-variant-numeric:tabular-nums}
  [data-layout="display"] .hero{display:block;text-align:center}
  [data-layout="display"] .hero .intro{margin-inline:auto}
  [data-layout="display"] .hero-side{margin:1rem auto 0;max-width:36rem}
  [data-layout="display"] .project h3{font-size:clamp(2rem,5vw,4.6rem)}
  [data-layout="editorial"] .work{max-width:82ch;margin-inline:auto}
  [data-layout="editorial"] .summary{font-size:1.15em;line-height:1.75}
  [data-layout="split"] .project{border-inline-start:3px solid var(--line);padding-inline-start:clamp(.75rem,3vw,2.5rem)}
  [data-layout="grid"] .project{padding:clamp(.85rem,2vw,1.75rem);border:1px solid var(--line)}
}
@media screen and (min-width:800px){
  [data-layout="grid"] .work{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.5rem}
  [data-layout="grid"] .section-head{grid-column:1/-1}
  [data-layout="grid"] .details{grid-template-columns:minmax(0,1fr)}
  [data-layout="split"] .project{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);column-gap:2rem}
  [data-layout="split"] .project>:not(.project-top){grid-column:2}
}
`
module.exports = { normalize, render }
