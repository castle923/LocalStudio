'use strict'
;(() => {
  const $ = (selector, root = document) => root.querySelector(selector)
  const all = (selector, root = document) => [...root.querySelectorAll(selector)]
  const body = document.body
  const menu = $('#menu')
  const rail = $('#rail')
  const shade = $('.shade')
  const projects = all('.project')
  const category = card => $('.route[href="#category-' + card.dataset.group + '"] span').textContent
  const title = card => $('h3', card).textContent.trim()
  const popup = $('#detail')
  const palette = $('#palette')
  const query = $('#query')
  const archive = $('.archive')
  const track = $('.reel')
  const heading = $('.section-heading')
  const mobile = matchMedia('(max-width: 760px)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let current = 'home'
  let collection = projects
  let cursor = 0
  let detailList = projects
  const cycle = (i, list) => (i % list.length + list.length) % list.length

  function setDrawer(open) {
    const wasOpen = body.classList.contains('drawer')
    body.classList.toggle('drawer', open)
    menu.setAttribute('aria-expanded', String(open))
    shade.hidden = !open
    rail.inert = mobile.matches && !open
    $('#content').inert = open
    if (open) $('#search').focus()
    else if (wasOpen && mobile.matches) menu.focus({preventScroll:true})
  }
  menu.onclick = () => setDrawer(true)
  shade.onclick = () => setDrawer(false)
  mobile.addEventListener('change', () => setDrawer(false))
  $('#collapse').onclick = event => {
    if (mobile.matches) return setDrawer(false)
    const compact = body.classList.toggle('compact')
    event.currentTarget.setAttribute('aria-label', compact ? '메뉴 펼치기' : '메뉴 접기')
  }
  for (const dialog of [popup, palette]) {
    $('.close', dialog).onclick = () => dialog.close()
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return
      const rect = dialog.getBoundingClientRect()
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close()
    })
  }
  function imageGallery(card) {
    const gallery = document.createElement('div')
    gallery.className = 'gallery'
    const photos = all('img', card)
    const focus = document.createElement('img')
    const caption = document.createElement('small')
    const thumbs = document.createElement('div')
    function choose(i) {
      focus.src = photos[i].src
      focus.alt = caption.textContent = photos[i].alt
      Array.from(thumbs.children).forEach((button, index) => button.setAttribute('aria-pressed', String(i === index)))
    }
    if (photos.length > 1) photos.forEach((photo,i) => {
      const button = document.createElement('button')
      button.setAttribute('aria-label',photo.alt || '화면 ' + (i+1))
      button.append(photo.cloneNode())
      button.onclick = () => choose(i)
      thumbs.append(button)
    })
    choose(0)
    gallery.append(focus,caption,thumbs)
    return gallery
  }
  function openDetail(card, list = collection) {
    setDrawer(false)
    if (palette.open) palette.close()
    detailList = list
    const name = document.createElement('h2')
    name.id = 'projectTitle'
    name.textContent = title(card)
    const left = document.createElement('div')
    left.append(name)
    const tags = $('.tags',card)
    if (tags) left.append(tags.cloneNode(true))
    left.append(imageGallery(card))
    const copy = document.createElement('div')
    copy.className = 'explanation'
    for (const element of all('.summary,.case section,.evidence',card)) copy.append(element.cloneNode(true))
    $('.story',popup).replaceChildren(left,copy)
    $('header b',popup).textContent = category(card)
    const url = $('.evidence a',card)?.href
    $('footer span',popup).textContent = url ? new URL(url).pathname.slice(1).replace('/', ' / ') : ''
    const next = $('.forward',popup)
    next.hidden = list.length < 2
    next.onclick = () => openDetail(list[cycle(list.indexOf(card)+1,list)],list)
    if (!popup.open) popup.showModal()
    popup.scrollTop = 0
    $('.close',popup).focus({preventScroll:true})
  }
  function roll(change) {
    cursor = cycle(cursor + change,collection)
    $('.open',archive).textContent = title(collection[cursor]) + '  ↗'
    track.replaceChildren()
    const n = collection.length
    const max = Math.min(n,5)
    for (let k = 0; k < max; k++) {
      const distance = k - Math.floor((max-1)/2)
      const card = collection[cycle(cursor+distance,collection)]
      const slide = document.createElement('button')
      slide.className = 'sheet'
      slide.style.setProperty('--offset',distance)
      slide.style.setProperty('--depth',Math.abs(distance))
      slide.setAttribute('aria-label',title(card))
      slide.append($('.picture img',card).cloneNode(),document.createTextNode(title(card)))
      slide.onclick = () => distance ? roll(distance) : openDetail(card)
      track.append(slide)
    }
  }
  $('.prev',archive).onclick = () => roll(-1)
  $('.next',archive).onclick = () => roll(1)
  $('.open',archive).onclick = () => openDetail(collection[cursor])
  let drag
  track.addEventListener('pointerdown',event => {drag = event.clientX})
  track.addEventListener('pointercancel',() => {drag = undefined})
  track.addEventListener('pointerup',event => {
    const distance = drag - event.clientX
    drag = undefined
    if (Math.abs(distance) > 28) {
      roll(Math.sign(distance))
      track.addEventListener('click',e => e.stopImmediatePropagation(),{capture:true,once:true,signal:AbortSignal.timeout(160)})
    }
  })

  let sea
  function switchScene() {
    if (!sea) return
    const label = $('h1',archive).textContent
    let scene = 'home'
    if (current === 'all') scene = 'documents'
    else if (current !== 'home') {
      if (/로봇|로보틱스|시뮬레이션|robot|simulation/i.test(label)) scene = 'settings'
      else if (/도구|tools?|개발/i.test(label)) scene = 'tags'
      else if (/비전|데이터|분석|vision|data/i.test(label)) scene = 'analytics'
      else if (/실험|lab/i.test(label)) scene = 'billing'
      else scene = 'inbox'
    }
    if (scene !== $('.ocean').dataset.scene) {
      $('.ocean').dataset.scene = scene
      sea.switchTo(scene,reduced.matches)
    }
  }
  function navigate(route) {
    const selected = all('.route').find(a=>a.hash === '#' + route) || $('.route')
    current = selected.hash.slice(1)
    const home = current === 'home'
    setDrawer(false)
    for (const a of all('.route')) {
      if (a === selected) a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    $('.hero').hidden = !home
    archive.hidden = home
    heading.hidden = !home
    $('h2',heading).textContent = '대표 프로젝트'
    $('a',heading).hidden = projects.length < 2
    collection = projects.filter(card => {
      const visible = home ? card.dataset.featured === 'true' : current === 'all' || current === 'category-' + card.dataset.group
      card.hidden = !visible
      return visible
    })
    $('.deck').dataset.count = String(collection.length)
    if (!home) {
      $('h1',archive).textContent = $('span',selected).textContent
      $('p',archive).textContent = collection.length+'개 프로젝트'
      $('.browse-help',archive).hidden = collection.length < 2
      $('.carousel').hidden = collection.length < 2
      cursor = 0
      if (collection.length > 1) roll(0)
    } else track.replaceChildren()
    switchScene()
    window.scrollTo(0,0)
    if (!reduced.matches) $('.wrap').animate([{opacity:.5,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:280})
  }
  document.addEventListener('click',e => {
    const a = e.target.closest('a[href^="#"]')
    if (!a) return
    e.preventDefault()
    const route = a.hash.slice(1)
    if (route === 'content') return $('#content').focus()
    const card = projects.find(item => item.id === route)
    if (card) return openDetail(card,collection.includes(card) ? collection : projects)
    if (window === window.top && location.hash !== a.hash) location.hash = a.hash
    navigate(route)
  })
  window.addEventListener('hashchange',() => {
    const route = location.hash.slice(1)
    // A link click already rendered its page. A later hashchange must not dismiss a new dialog.
    if (route === current) return
    popup.close()
    navigate(route)
  })

  const index = projects.map(card => ({card, text:[category(card),card.textContent,$('.evidence a',card)?.href].join(' ').toLowerCase()}))
  function find() {
    const words = query.value.trim().toLowerCase().split(/\s+/)
    const matches = index.filter(item => words.every(word => item.text.includes(word)))
    const results = $('#results')
    results.replaceChildren()
    if (!matches.length) results.textContent = '일치하는 프로젝트가 없습니다.'
    for (const {card} of matches) {
      const button = document.createElement('button')
      const sub = document.createElement('small')
      sub.textContent = category(card)
      button.append(document.createTextNode(title(card)),sub)
      button.onclick = () => openDetail(card,projects)
      results.append(button)
    }
  }
  function openSearch() {
    setDrawer(false)
    query.value = ''
    find()
    palette.showModal()
    query.focus()
  }
  $('#search').onclick = $('#find').onclick = openSearch
  query.oninput = find
  document.addEventListener('keydown',event=>{
    if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return
    if (palette.open) {
      const results = all('#results button')
      if (event.key === 'Enter' && event.target === query) {
        // The first result moves focus to the new dialog. Don't activate its close button too.
        event.preventDefault()
        results[0]?.click()
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const i = results.indexOf(document.activeElement)
        const next = event.key === 'ArrowDown' ? i+1 : i-1
        ;(results[next] || query).focus()
      }
    } else if (!popup.open && event.key === '/') {
      event.preventDefault()
      openSearch()
    } else if (event.key === 'Escape' && !popup.open && body.classList.contains('drawer')) setDrawer(false)
  })
  for (const tint of all('.tint')) tint.onclick = () => {
    for (const button of all('.tint')) button.setAttribute('aria-pressed',String(button === tint))
    body.style.setProperty('--accent',getComputedStyle(tint).backgroundColor)
    body.style.setProperty('--link','var(--accent)')
  }
  body.classList.add('ready')
  navigate(location.hash.slice(1))

  const ocean = $('.ocean')
  if (!ocean) return
  const motion = $('#motion')
  const heroMotion = $('#hero-motion')
  const mode = ocean.dataset.playback
  let playing = mode === 'play' || mode === 'system' && !reduced.matches
  const input = $('#content')
  const options = {
    input,
    onHit(scene, index) {
      if (scene !== 'home' || current !== 'home' || !playing) return
      const available = [...collection, ...projects.filter(card => !collection.includes(card))]
      if (available[index]) openDetail(available[index], available)
    },
    onSplash() {}
  }
  const canvas = $('#sea')
  try {
    sea = createSea(canvas, options)
  } catch {
    // A WebGL context may exist but fail to initialize. Use a fresh canvas for 2D.
    const fallback = canvas.cloneNode()
    canvas.replaceWith(fallback)
    const context = fallback.getContext.bind(fallback)
    fallback.getContext = (type, opts) => type === 'webgl2' ? null : context(type, opts)
    try {
      sea = createSea(fallback, options)
    } catch {
      motion.hidden = true
      return
    }
  }
  ocean.dataset.renderer = sea.mode
  ocean.dataset.scene = 'home'
  function sync() {
    sea.pause(!playing)
    body.classList.toggle('moving',playing)
    const label = playing ? '배경 일시 정지' : '배경 재생'
    motion.title = label
    motion.setAttribute('aria-label',label)
    heroMotion.hidden = false
    $('span',heroMotion).textContent = playing ? '일시 정지' : '배경 재생'
    heroMotion.setAttribute('aria-label',playing ? '애니메이션 일시 정지' : '애니메이션 재생')
    heroMotion.title = !playing && mode === 'system' && reduced.matches ? '기기에서 동작 줄이기를 사용 중입니다. 눌러서 재생하세요.' : label
  }
  motion.onclick = heroMotion.onclick = () => {playing = !playing; sync()}
  reduced.addEventListener('change',() => {
    if (mode === 'system') {playing = !reduced.matches;sync()}
  })
  sync()
  if (current !== 'home') switchScene()
})()
