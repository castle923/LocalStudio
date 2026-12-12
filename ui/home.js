'use strict'

// Visual review followed Unslop by Damir Sokolovsky, CC BY 4.0.
function renderHome(items, actions) {
 const root = document.querySelector('#home')
 const element = (tag, name, text) => E(tag, name ? 'home-' + name : '', text)
 const button = (label, action, glyph, style = '') => {
  const control = element('button', 'button' + (style ? ' home-' + style : ''))
  control.type = 'button'
  if (glyph) control.append(icon(glyph))
  control.append(element('span', 'button-label', label))
  control.onclick = run(() => action())
  return control
 }
 const page = element('div', 'page')
 const mast = element('div', 'mast')
 const wordmark = element('div', 'wordmark')
 const mark = element('img', 'logo')
 mark.src = 'logo.svg'
 mark.alt = ''
 wordmark.append(mark, element('span', 'brand', 'LocalStudio'))
 mast.append(wordmark, button('도움말', actions.help, 'circle-help', 'text-button'))

 const hero = element('section', 'hero')
 const copy = element('div', 'hero-copy')
 const title = element('h1', 'headline', 'GitHub 작업을\n하나의 포트폴리오로')
 const intro = element('p', 'intro', '공개 저장소를 골라 작업 과정과 근거를 정리하고, 제출용 HTML과 PDF로 내보내세요.')
 const commands = element('div', 'commands')
 const start = button('GitHub 포트폴리오 만들기', actions.newPortfolio, 'plus', 'primary')
 start.id = 'start-portfolio'
 commands.append(start, button('예시 보기', actions.example, '', 'text-button'))
 copy.append(title, intro, commands)
 const artwork = element('figure', 'art')
 artwork.innerHTML = `
  <svg viewBox="0 0 580 342" aria-hidden="true" focusable="false" fill="none">
   <defs>
    <pattern id="home-paper-grid" width="24" height="24" patternUnits="userSpaceOnUse">
     <path d="M0 24V0H24" stroke="#3d4940" stroke-width="1"/>
    </pattern>
   </defs>
   <path fill="#202823" d="M0 0h580v342H0z"/>
   <path fill="url(#home-paper-grid)" d="M0 0h580v342H0z"/>
   <path d="M12 50h23m-11-11v23m514 224h22m-11-11v22M55 286h22m-11-11v22" stroke="#849a7a"/>
   <path d="M42 306h494" stroke="#667b62" stroke-dasharray="2 6"/>
   <g transform="translate(340 39) rotate(8)">
    <path d="M5 10h166v236H5z" fill="#111814" opacity=".42"/>
    <rect width="166" height="236" fill="#e3e9d8"/>
    <path d="M16 23h47m53 0h32M16 31h134" stroke="#314837" stroke-width="2"/>
    <path d="M16 46h134v68H16z" fill="#a1b499"/>
    <path d="m23 100 38-32 27 21 27-30 24 40" stroke="#3a5744" stroke-width="2"/>
    <path d="M16 133h48m-48 10h124m-124 10h114m-114 10h88M16 185h48m-48 12h120m-120 10h105" stroke="#566c55" stroke-width="2"/>
   </g>
   <g transform="translate(59 57) rotate(-5)">
    <rect x="3" y="9" width="330" height="217" rx="10" fill="#111814" opacity=".55"/>
    <rect width="330" height="217" rx="10" fill="#edf0e4"/>
    <path d="M0 25h330" stroke="#a7b6a4"/>
    <circle cx="14" cy="13" r="2.5" fill="#4c6650"/><circle cx="23" cy="13" r="2.5" fill="#879b80"/><circle cx="32" cy="13" r="2.5" fill="#a7b6a4"/>
    <path d="M280 13h31" stroke="#728a6c" stroke-width="2"/>
    <rect x="13" y="36" width="304" height="106" rx="3" fill="#172e25"/>
    <path d="M29 60h58m-58 18h82m-82 11h73m-73 21h43" stroke="#becfb7" stroke-width="3"/>
    <path d="m174 92 63-34 64 32-63 34zm18-5 44-23 44 22-44 24zm-4 18 50 25 50-27" stroke="#8cb985"/>
    <path d="m217 83 20-10 20 10-20 10z" fill="#cbf292"/>
    <path d="M13 159h87v41H13zM109 159h87v41h-87zM205 159h111v41H205z" fill="#d7e2cf"/>
    <path d="M23 173h38m-38 8h61m35-8h30m-30 8h61m35-8h44m-44 8h82" stroke="#5a7455" stroke-width="2"/>
   </g>
  </svg>`
 artwork.append(element('figcaption', 'caption', '제출물 구성 예시 · HTML과 PDF'))
 hero.append(copy, artwork)

 const recent = element('section', 'section')
 recent.setAttribute('aria-labelledby', 'home-recent-heading')
 const recentHead = element('div', 'section-head')
 const recentTitle = element('h2', 'section-title', '최근 프로젝트')
 recentTitle.id = 'home-recent-heading'
 recentHead.append(recentTitle, button('모든 프로젝트', actions.projects, 'folder-open', 'text-button'))
 recent.append(recentHead)
 const projects = items.slice(0, 5)
 if (projects.length) {
  const list = element('ul', 'projects')
  const dateFormat = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric' })
  for (const project of projects) {
   const portfolio = project.kind === 'portfolio' || Object.hasOwn(project, 'portfolioCount')
   const mixed = !portfolio && project.hasPortfolio === true
   const name = project.name || '이름 없는 프로젝트'
   const record = element('li', 'project')
   const glyph = element('span', 'project-icon')
   glyph.append(icon(portfolio ? 'file-text' : 'clapperboard'))
   const identity = element('div', 'project-info')
   const projectName = element('span', 'project-name', name)
   projectName.title = name
   const detail = element('span', 'project-detail', portfolio ? '포트폴리오' : mixed ? '영상 · 포트폴리오' : '영상 · 모션')
   if (project.example === true) detail.append(' · 예제')
   if (project.updated && Number.isFinite(Date.parse(project.updated))) {
    const time = element('time', 'date', dateFormat.format(new Date(project.updated)))
    time.dateTime = project.updated
    detail.append(' · ', time)
   }
   identity.append(projectName, detail)
   const links = element('div', 'project-actions')
   const open = (mode, label) => {
    const control = button(label, () => actions.open(project.id, mode), 'arrow-up-right', 'outline')
    control.setAttribute('aria-label', name + ' ' + label)
    control.dataset.open = project.id
    control.dataset.mode = mode
    links.append(control)
   }
   open(portfolio ? 'portfolio' : 'video', mixed ? '영상 편집' : '이어서 편집')
   if (mixed) open('portfolio', '포트폴리오')
   record.append(glyph, identity, links)
   list.append(record)
  }
  recent.append(list)
 } else {
  const empty = element('div', 'empty')
  const emptyIcon = element('span', 'project-icon')
  emptyIcon.append(icon('folder-open'))
  empty.append(emptyIcon, element('p', 'empty-copy', '저장한 프로젝트가 여기에 표시됩니다.'))
  recent.append(empty)
 }

 const tools = element('section', 'section')
 tools.setAttribute('aria-labelledby', 'home-tools-heading')
 const toolsHeading = element('h2', 'section-title', '다른 작업 시작')
 toolsHeading.id = 'home-tools-heading'
 const choices = element('div', 'choices')
 for (const [label, description, glyph, action] of [
  ['영상·모션 편집', '타임라인에서 장면과 움직임 편집', 'film', actions.newVideo],
  ['디자인 둘러보기', 'Open Design 스타일과 원본 예시 살펴보기', 'layout-grid', actions.designs],
  ['ZIP 열기', '내보낸 프로젝트를 불러와 이어서 편집', 'upload', actions.importZip]
 ]) {
  const control = button(label, action, glyph, 'choice')
  control.append(element('span', 'choice-detail', description), icon('arrow-up-right'))
  choices.append(control)
 }
 tools.append(toolsHeading, choices)
 const content = element('div', 'content')
 content.append(recent, tools)
 page.append(mast, hero, content)
 root.replaceChildren(page)
}
