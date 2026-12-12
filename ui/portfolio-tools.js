'use strict'

async function portfolioKoreanDraft(item, signal, templateId = '', model = '', targetRole = '') {
  const owner = p.id
  const editor = document.querySelector('.portfolio-dialog')
  const current = () => !signal?.aborted && p?.id === owner && editor?.isConnected && $('#dialog').open
  const ticket = await api('api/portfolio-korean', {id: owner, title: item.title, summary: item.summary, features: item.features, templateId, ...(targetRole ? {targetRole} : {}), ...(model ? {model} : {})})
  while (current()) {
    const state = await api('api/job?id=' + encodeURIComponent(ticket.id))
    if (state.status === 'done') return state.result.text
    if (state.status !== 'running') throw new Error(state.message || '한국어 초안을 만들지 못했습니다.')
    await new Promise(resolve => setTimeout(resolve, 300))
  }
  await api('api/cancel', {id: ticket.id}).catch(() => {})
  throw new Error('한국어 초안 작성을 취소했습니다.')
}

function makePortfolioTemplatePicker(initial, onChange) {
  const section = E('div', 'pf-template-picker')
  const fieldset = field('포트폴리오 구성 템플릿', '', null, {items: [['', '기본 구성']]})
  const select = fieldset.lastChild
  const details = E('details'), caption = E('summary', '', '템플릿 지침 보기'), text = E('pre', 'doc')
  details.append(caption, text)
  details.hidden = true
  select.disabled = true
  const status = E('p', 'pf-help', '설치된 구성 템플릿을 불러오는 중…')
  section.append(fieldset, status, details)
  function explain() {
    const value = select.value
    details.open = false
    details.hidden = !value
    text.textContent = ''
    status.textContent = value ? '원본 지침에 맞춘 포트폴리오용 배치를 적용합니다.' : '구성 템플릿은 선택 사항입니다.'
  }
  details.addEventListener('toggle', async () => {
    if (!details.open || text.textContent) return
    const id = select.value
    try {
      const data = await api('api/portfolio-templates?id=' + encodeURIComponent(id))
      if (select.value === id) text.textContent = data.guidance
    } catch (error) { if (select.value === id) text.textContent = error.message }
  })
  select.addEventListener('change', () => { explain(); onChange(select.value) })
  api('api/portfolio-templates').then(options => {
    for (const option of options) select.add(new Option(option.name, option.id))
    if (initial && !options.some(item => item.id === initial)) select.add(new Option('사용할 수 없는 템플릿 · ' + initial, initial))
    select.value = initial || ''
    select.disabled = false
    explain()
  }).catch(error => { status.textContent = error.message })
  return section
}

async function portfolioDesignSamples(slug, editor) {
  if (!slug || !editor?.isConnected) return
  const popup = E('dialog', 'portfolio-samples')
  popup.setAttribute('aria-label', 'Open Design 원본 예시')
  const head = E('header'), heading = E('h2', '', '원본 디자인 예시')
  const closeButton = btn('닫기', () => popup.close(), 'quiet')
  head.append(heading, closeButton)
  const status = E('p', 'hint', '예시를 불러오는 중…')
  status.setAttribute('aria-live', 'polite')
  const frame = E('iframe')
  frame.setAttribute('sandbox', '')
  frame.title = 'Open Design 원본 예시 미리보기'
  frame.hidden = true
  const select = field('예시 종류', '', null, {items: []})
  select.hidden = true
  const download = E('a', 'outlink', '원본 예시 HTML 저장')
  download.hidden = true
  popup.append(head, select, status, frame, download)
  document.body.append(popup)
  popup.addEventListener('close', () => popup.remove(), {once: true})
  popup.showModal()
  closeButton.focus()
  const query = 'api/portfolio-design-samples?design=' + encodeURIComponent(slug)
  let generation = 0
  async function display() {
    const turn = ++generation
    status.textContent = '예시를 불러오는 중…'
    frame.hidden = true
    download.hidden = true
    try {
      const response = await api(query + '&sample=' + encodeURIComponent(select.lastChild.value))
      if (turn !== generation || !popup.open) return
      frame.srcdoc = response.html
      frame.hidden = false
      download.href = 'portfolio-design-example?design=' + encodeURIComponent(slug) + '&sample=' + encodeURIComponent(select.lastChild.value)
      download.download = slug + '-' + select.lastChild.value.replace(':', '-') + '-예시.html'
      download.hidden = false
      status.textContent = '설치된 원본의 구성과 서식을 보여줍니다. 제출 파일에는 편집한 작품 내용이 들어갑니다.'
    } catch (error) {
      if (turn === generation && popup.open) status.textContent = error.message
    }
  }
  try {
    const choices = await api(query)
    if (!popup.open) return
    if (!choices.length) throw new Error('사용할 수 있는 원본 예시가 없습니다.')
    for (const choice of choices) select.lastChild.add(new Option(choice.name, choice.id))
    select.hidden = false
    select.lastChild.addEventListener('change', display)
    await display()
  } catch (error) {
    if (popup.open) status.textContent = error.message
  }
}
