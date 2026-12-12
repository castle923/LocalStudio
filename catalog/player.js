(function () {
  const data = JSON.parse(document.querySelector('#localstudio-project').textContent);
  const embedded = JSON.parse(document.querySelector('#localstudio-assets').textContent);
  const pages = [...document.querySelectorAll('.page')];
  const asset = file => Object.hasOwn(embedded, file) ? embedded[file] : '';
  const clock = data.scenes.map(s => Math.min(3600, Math.max(.1, Number(s.duration) || 4)));
  const point = position => {
    for (let i = 0; i < clock.length; i++) {
      if (position < clock[i] || i === clock.length - 1) return [i, Math.min(position, clock[i] - .001)];
      position -= clock[i];
    }
  };
  async function draw(index, sec) {
    const page = pages[index];
    if (!page) return;
    const root = page.firstElementChild || document.createElement('div');
    root.dataset.lsTimeline = 'true';
    if (!root.parentElement) page.append(root);
    await window.StudioScene.draw(root, data.scenes[index], sec, asset, data.width, data.height);
  }
  window.localStudioReady = Promise.all(pages.map((_, i) => draw(i, Math.min(clock[i] * .6, clock[i] - .001))));
  const play = document.querySelector('#play');
  if (!play) return;
  const controls = document.querySelectorAll('nav button, nav input');
  controls.forEach(el => { el.disabled = true; });
  window.localStudioReady.then(() => controls.forEach(el => { el.disabled = false; }))
    .catch(error => { document.querySelector('#counter').textContent = error.message; });
  const audios = (data.audio || []).flatMap(track => {
    const src = asset(track.file);
    if (!src || !src.startsWith('data:audio/')) return [];
    const element = new Audio(src);
    element.volume = Math.min(1, Math.max(0, Number(track.volume ?? 1) || 0));
    return [{ ...track, element }];
  });
  const end = clock.reduce((sum, n) => sum + n, 0);
  const slider = document.querySelector('#position');
  slider.max = end;
  let position = 0, frame = 0, stamp = 0, running = false, awaiting = false, redraw = false;
  function info(index) {
    pages.forEach((page, i) => page.classList.toggle('active', index === i));
    const counter = document.querySelector('#counter');
    const label = (index + 1) + ' / ' + pages.length;
    if (counter.textContent !== label) counter.textContent = label;
  }
  function stop() {
    running = false;
    cancelAnimationFrame(frame);
    play.textContent = '재생';
    document.body.classList.remove('is-playing');
    audios.forEach(({ element }) => element.pause());
  }
  function show() {
    document.body.classList.add('is-presenting');
    slider.value = position;
    if (awaiting) { redraw = true; return; }
    const [index, sec] = point(position);
    info(index);
    awaiting = true;
    window.localStudioReady.then(() => draw(index, sec))
      .catch(error => { stop(); document.querySelector('#counter').textContent = error.message; })
      .finally(() => { awaiting = false; if (redraw) { redraw = false; show(); } });
    for (const track of audios) {
      const time = position - (Number(track.start) || 0);
      const offset = Math.max(0, Number(track.offset) || 0);
      const included = running && time >= 0 && time < (Number(track.duration) || track.element.duration - offset);
      if (!included) { track.element.pause(); continue; }
      const desired = time + offset;
      if (track.element.readyState && Math.abs(track.element.currentTime - desired) > .22) track.element.currentTime = desired;
      if (track.element.paused) track.element.play().catch(() => {});
    }
  }
  function tick(now) {
    if (!running) return;
    position += (now - stamp) / 1000;
    stamp = now;
    if (position >= end) { position = end; stop(); show(); return; }
    show();
    frame = requestAnimationFrame(tick);
  }
  play.addEventListener('click', () => {
    if (running) { stop(); show(); return; }
    if (position >= end) position = 0;
    show();
    running = true;
    play.textContent = '일시정지';
    document.body.classList.add('is-playing');
    stamp = performance.now();
    frame = requestAnimationFrame(tick);
  });
  function goto(delta) {
    const [index] = point(position);
    const next = Math.min(pages.length - 1, Math.max(0, index + delta));
    position = clock.slice(0, next).reduce((sum, n) => sum + n, 0);
    show();
    if (!running) pages[next].scrollIntoView({ block: 'nearest' });
  }
  document.querySelector('#previous').addEventListener('click', () => goto(-1));
  document.querySelector('#next').addEventListener('click', () => goto(1));
  slider.addEventListener('input', () => { position = Number(slider.value); stamp = performance.now(); show(); });
  info(0);
  window.addEventListener('pagehide', stop);
}());
