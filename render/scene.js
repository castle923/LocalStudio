(function () {
  'use strict';

  function finite(value, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function color(value, fallback) {
    return typeof value === 'string' && !/url\s*\(/i.test(value) && CSS.supports('color', value) ? value : fallback;
  }

  function safeHtml(value) {
    const fragment = document.createDocumentFragment();
    const template = document.createElement('template');
    template.innerHTML = String(value || '');
    const allowed = new Set(['P', 'BR', 'STRONG', 'EM', 'B', 'I', 'U', 'SPAN', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'BLOCKQUOTE']);
    function copy(parent, node) {
      if (node.nodeType === Node.TEXT_NODE) return parent.appendChild(document.createTextNode(node.nodeValue));
      if (node.nodeType !== Node.ELEMENT_NODE || !allowed.has(node.tagName)) return;
      const element = document.createElement(node.tagName.toLowerCase());
      parent.appendChild(element);
      for (const child of node.childNodes) copy(element, child);
    }
    for (const child of template.content.childNodes) copy(fragment, child);
    return fragment;
  }

  function keyframe(scene, time) {
    const frames = Array.isArray(scene.keyframes) ? scene.keyframes.filter(frame => Number.isFinite(Number(frame.time))).slice().sort((a, b) => Number(a.time) - Number(b.time)) : [];
    if (!frames.length) return {};
    let before = frames[0];
    let after = frames[frames.length - 1];
    for (let i = 1; i < frames.length; i++) {
      if (Number(frames[i].time) >= time) { before = frames[i - 1]; after = frames[i]; break; }
    }
    const ratio = Math.max(0, Math.min(1, (time - Number(before.time)) / (Number(after.time) - Number(before.time) || 1)));
    const result = {};
    for (const name of ['x', 'y', 'scale', 'opacity', 'rotation']) {
      if (Number.isFinite(Number(before[name])) || Number.isFinite(Number(after[name]))) {
        const fallback = name === 'scale' || name === 'opacity' ? 1 : 0;
        const a = finite(before[name], fallback);
        const b = finite(after[name], a);
        result[name] = a + (b - a) * ratio;
      }
    }
    return result;
  }

  function waitMedia(element, event, predicate) {
    return new Promise((resolve, reject) => {
      if (predicate()) return resolve();
      let timer;
      function finish(error) {
        clearTimeout(timer);
        element.removeEventListener(event, onReady);
        element.removeEventListener('error', onError);
        error ? reject(error) : resolve();
      }
      function onReady() { finish(); }
      function onError() { finish(new Error('미디어를 읽을 수 없습니다.')); }
      element.addEventListener(event, onReady, { once: true });
      element.addEventListener('error', onError, { once: true });
      timer = setTimeout(() => finish(new Error('미디어 준비 시간이 초과되었습니다.')), 10000);
    });
  }

  async function draw(root, scene, time, assetUrl, width, height) {
    scene = scene || {};
    time = Math.max(0, finite(time, 0));
    width = Math.max(1, finite(width, 1920));
    height = Math.max(1, finite(height, 1080));
    root.replaceChildren();
    Object.assign(root.style, { position: 'relative', overflow: 'hidden', width: '100%', height: '100%',
      background: color(scene.bg, '#111827'), color: color(scene.fg, '#ffffff'), fontFamily: '"Malgun Gothic", "Noto Sans KR", sans-serif' });
    if (typeof scene.font === 'string' && /^[\p{L}\p{N} _-]{1,60}$/u.test(scene.font)) root.style.fontFamily = '"' + scene.font + '", "Malgun Gothic", sans-serif';
    const displayWidth = root.clientWidth || width;
    const displayHeight = root.clientHeight || height;

    const stage = document.createElement('div');
    stage.className = 'ls-stage';
    Object.assign(stage.style, { position: 'absolute', inset: '0', boxSizing: 'border-box', display: 'flex',
      gap: '4%', padding: '6%', alignItems: 'center', justifyContent: 'center' });
    root.appendChild(stage);

    const layout = ['center', 'left', 'split', 'poster'].includes(scene.layout) ? scene.layout : 'center';
    const mediaFile = typeof scene.media === 'string' ? scene.media : (scene.media && scene.media.file);
    const pending = [];
    if (mediaFile) {
      const url = assetUrl(mediaFile);
      if (!url) throw new Error('유효하지 않은 미디어 파일입니다.');
      const video = /\.(mp4|webm|mov|m4v)$/i.test(mediaFile);
      const element = document.createElement(video ? 'video' : 'img');
      element.src = url;
      if (video) { element.muted = true; element.preload = 'auto'; element.playsInline = true; }
      Object.assign(element.style, { display: 'block', width: layout === 'split' ? '48%' : '100%',
        height: layout === 'split' ? '80%' : '100%', objectFit: scene.fit === 'contain' ? 'contain' : 'cover',
        position: layout === 'split' ? 'relative' : 'absolute', inset: layout === 'split' ? 'auto' : '0',
        borderRadius: layout === 'split' ? '1.5%' : '0', opacity: layout === 'split' ? '1' : '.48' });
      if (!video && scene.mediaMotion === 'orbit') {
        const phase = Math.min(1, Math.max(0, time / Math.max(.2, finite(scene.duration, 5))));
        const angle = phase * 2 * Math.PI;
        element.style.transform = 'rotate(' + (phase * 42 - 14) + 'deg) scale(' + (1 + .07 * Math.sin(angle)) + ')';
      }
      stage.appendChild(element);
      if (video) {
        pending.push((async () => {
          await waitMedia(element, 'loadedmetadata', () => element.readyState >= 1);
          await waitMedia(element, 'loadeddata', () => element.readyState >= 2);
          const target = Math.min(Math.max(0, finite(scene.mediaOffset, 0) + time), Math.max(0, element.duration - 0.001));
          if (Math.abs(element.currentTime - target) > 0.001) {
            element.currentTime = target;
            await waitMedia(element, 'seeked', () => !element.seeking && element.readyState >= 2 && Math.abs(element.currentTime - target) < 0.05);
          }
        })());
      } else {
        pending.push(waitMedia(element, 'load', () => element.complete && element.naturalWidth > 0));
      }
    }

    const content = document.createElement('div');
    content.className = 'ls-content';
    Object.assign(content.style, { position: 'relative', zIndex: '1', boxSizing: 'border-box',
      width: layout === 'split' ? '48%' : '100%', maxWidth: layout === 'center' ? '85%' : '100%',
      textAlign: layout === 'center' ? 'center' : 'left', overflowWrap: 'anywhere' });
    if (layout === 'poster') stage.style.alignItems = 'flex-end';
    if (layout === 'left') stage.style.justifyContent = 'flex-start';
    const accent = color(scene.accent, '#a78bfa');
    function text(tag, className, value, style) {
      if (!value) return;
      const item = document.createElement(tag);
      item.className = className;
      item.textContent = String(value);
      Object.assign(item.style, style);
      content.appendChild(item);
    }
    text('div', 'ls-eyebrow', scene.eyebrow, { color: accent, fontSize: Math.round(displayHeight * .026) + 'px', fontWeight: '700', letterSpacing: '.08em', marginBottom: '2%' });
    text('h1', 'ls-title', scene.title, { fontSize: Math.round(displayHeight * .075) + 'px', lineHeight: '1.15', margin: '0 0 2%', fontWeight: '750', whiteSpace: 'pre-wrap' });
    text('p', 'ls-body', scene.body, { fontSize: Math.round(displayHeight * .035) + 'px', lineHeight: '1.5', margin: '0', whiteSpace: 'pre-wrap' });
    if (scene.html) {
      const extra = document.createElement('div');
      extra.className = 'ls-html';
      extra.style.fontSize = Math.round(displayHeight * .03) + 'px';
      extra.appendChild(safeHtml(scene.html));
      content.appendChild(extra);
    }
    stage.appendChild(content);

    const progress = Math.max(0, Math.min(1, (time - Math.max(0, finite(scene.delay, 0))) / .7));
    const eased = scene.easing === 'linear' ? progress : 1 - Math.pow(1 - progress, 3);
    const frame = keyframe(scene, time);
    let x = finite(scene.x, 0) + finite(frame.x, 0);
    let y = finite(scene.y, 0) + finite(frame.y, 0);
    let scale = Math.max(.01, finite(scene.scale, 1) * finite(frame.scale, 1));
    let opacity = Math.max(0, Math.min(1, finite(frame.opacity, 1)));
    if (scene.motion === 'fade' || scene.motion === 'rise' || scene.motion === 'slide' || scene.motion === 'zoom' || scene.motion === 'type') opacity *= eased;
    if (scene.motion === 'rise') y += (1 - eased) * 4;
    if (scene.motion === 'slide') x -= (1 - eased) * 5;
    if (scene.motion === 'zoom') scale *= .9 + eased * .1;
    Object.assign(content.style, { opacity: String(opacity), transform: 'translate(' + (x * displayWidth / 100) + 'px, ' + (y * displayHeight / 100) + 'px) scale(' + scale + ') rotate(' + finite(frame.rotation, 0) + 'deg)', transformOrigin: 'center' });
    if (scene.motion === 'type' && content.querySelector('.ls-title')) content.querySelector('.ls-title').style.clipPath = 'inset(0 ' + ((1 - eased) * 100) + '% 0 0)';

    const captions = Array.isArray(scene.captions) ? scene.captions : [];
    const currentCaption = captions.find(item => time >= finite(item.start, 0) && time < finite(item.end, Infinity));
    const captionText = currentCaption ? currentCaption.text : (typeof scene.caption === 'string' ? scene.caption : '');
    if (captionText) {
      const caption = document.createElement('div');
      caption.className = 'ls-caption';
      caption.textContent = String(captionText);
      Object.assign(caption.style, { position: 'absolute', zIndex: '3', left: '8%', right: '8%', bottom: '5%', textAlign: 'center',
        color: '#fff', fontSize: Math.round(displayHeight * .033) + 'px', fontWeight: '700', textShadow: '0 2px 4px #000, 0 0 8px #000',
        whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' });
      root.appendChild(caption);
    }
    if (window.StudioEffects && typeof window.StudioEffects.apply === 'function') await window.StudioEffects.apply(root, scene, time);
    await Promise.all(pending);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  }
  window.StudioScene = { draw };
}());
