(function () {
  'use strict';

  const color = (x, fallback) => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x : fallback;
  const finite = (x, fallback) => typeof x === 'number' && Number.isFinite(x) ? x : fallback;
  const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
  function add(parent, cls, style, text = '') {
    const child = parent.ownerDocument.createElement('div');
    child.className = cls;
    child.textContent = text;
    Object.assign(child.style, style);
    parent.appendChild(child);
    return child;
  }
  function stageDecor(root, content, scene, time, accent, reduced) {
    const stage = scene.catalogStage;
    if (stage === 'rule' || stage === 'poster') {
      const gold = add(content, 'ls-catalog-rule', {
        display: 'block', height: '2px', backgroundColor: accent,
        width: (8 + 22 * (reduced ? 1 : clamp(time / .7))) + '%',
        margin: scene.layout === 'center' ? '3% auto 0' : '3% 0 0',
      });
      gold.setAttribute('aria-hidden', 'true');
      if (stage === 'poster') {
        content.style.borderInlineStart = '4px solid ' + accent;
        content.style.paddingInlineStart = '3%';
      }
    } else if (stage === 'grid' || stage === 'light') {
      const p = reduced ? .5 : (Math.sin(time * 1.7) + 1) / 2;
      root.style.backgroundImage = stage === 'grid'
        ? 'linear-gradient(' + accent + '29 1px, transparent 1px),linear-gradient(90deg,' + accent + '29 1px,transparent 1px),radial-gradient(ellipse at 50% 45%,' + accent + '40,transparent 65%)'
        : 'radial-gradient(ellipse at ' + (22 + 46 * p) + '% 35%,' + accent + '72,transparent 58%)';
      root.style.backgroundSize = stage === 'grid' ? '7% 12%, 7% 12%, 100% 100%' : '100% 100%';
    } else if (stage === 'kinetic') {
      const title = content.querySelector('.ls-title');
      if (title) {
        title.style.fontWeight = '900';
        title.style.letterSpacing = '-.035em';
        title.style.textShadow = '.065em .065em ' + accent + '75';
      }
    } else if (stage === 'chart' || stage === 'decision') {
      const rows = String(scene.body || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).slice(0, 5);
      const data = rows.map(row => {
        const matched = row.match(/^(.{1,70}?)\s*[:：]\s*(-?\d{1,8}(?:\.\d{1,4})?)(%?)$/);
        return matched && { label: matched[1], value: Number(matched[2]), unit: matched[3] };
      });
      const chart = stage === 'chart' && data.length && data.every(Boolean);
      if (!(chart || (stage === 'decision' && rows.length >= 2))) return;
      const strip = add(content, 'ls-catalog-rows', { display: 'grid', gap: '.35em', marginTop: '.65em',
        fontSize: clamp((root.clientHeight || 1080) * .025, 11, 52) + 'px' });
      const max = chart ? Math.max(1, ...data.map(x => Math.abs(x.value))) : 1;
      for (let i = 0; i < rows.length; i++) {
        const row = add(strip, 'ls-catalog-row', { padding: '.35em .5em', border: '1px solid ' + accent + '75',
          backgroundColor: accent + '17', borderRadius: '.35em', overflow: 'hidden', position: 'relative', textAlign: 'left' });
        if (chart) {
          const { label, value, unit } = data[i];
          const amount = Math.abs(value) / max * (reduced ? 1 : clamp((time - i * .08) / .75));
          add(row, 'ls-catalog-bar', { height: '100%', position: 'absolute', top: 0,
            insetInlineStart: value < 0 ? 'auto' : 0, insetInlineEnd: value < 0 ? 0 : 'auto',
            width: (100 * amount) + '%', backgroundColor: accent + '55' });
          add(row, 'ls-catalog-label', { position: 'relative' }, label + ' · ' + value + unit);
        } else {
          add(row, 'ls-catalog-label', { opacity: String(reduced ? 1 : clamp((time - .10 * i) / .24)) }, (i + 1) + '  ' + rows[i]);
        }
      }
      const body = content.querySelector('.ls-body');
      if (body) body.style.display = 'none';
    }
  }

  const supported = new Set(['opacity', 'transform', 'filter', 'clipPath']);
  function validFrames(frames) {
    return Array.isArray(frames) && frames.length >= 2 && frames.length <= 64 && frames.every((frame, i) => frame
      && typeof frame.offset === 'number' && frame.offset >= 0 && frame.offset <= 1 && (!i || frame.offset >= frames[i - 1].offset)
      && Object.entries(frame).every(([key, val]) => key === 'offset' || supported.has(key)
        && typeof val === 'string' && /^[\w.%(), \t+-]{1,180}$/.test(val)));
  }
  function nativeFrames(target, frames, p, spec) {
    if (!validFrames(frames) || !target.animate) return;
    const milliseconds = clamp(finite(spec.seconds, 1), .05, 400) * 1000;
    let anim;
    try {
      anim = target.animate(frames, { duration: milliseconds, fill: 'both', easing: spec.easing || 'linear' });
    } catch {
      anim = target.animate(frames, { duration: milliseconds, fill: 'both' });
    }
    anim.pause();
    anim.currentTime = p * milliseconds;
  }
  function adapted(target, effect, p, accent) {
    switch (effect.id) {
      case 'fade-content': target.style.opacity = String(p); break;
      case 'fade-in-up':
      case 'stagger-list':
        Array.from(target.children).forEach((item, index) => {
          const progress = clamp((p - index * .12) * 1.5);
          item.style.opacity = String(progress);
          item.style.transform = 'translateY(' + (1 - progress) * 18 + 'px)';
        });
        break;
      case 'blur-text':
        target.style.opacity = String(p);
        target.style.filter = 'blur(' + (1 - p) * 12 + 'px)';
        break;
      case 'kinetic-headline': target.style.clipPath = 'inset(0 ' + (1 - p) * 100 + '% 0 0)'; break;
      case 'gradient-text':
      case 'shiny-text':
        target.style.backgroundImage = 'linear-gradient(105deg,currentColor 12%,' + accent + ' 48%,currentColor 62%)';
        target.style.backgroundSize = '230% 100%';
        target.style.backgroundPositionX = (100 - p * 100) + '%';
        target.style.backgroundClip = 'text';
        target.style.webkitTextFillColor = 'transparent';
        break;
      case 'border-beam': {
        target.style.border = '2px solid ' + accent;
        target.style.opacity = '.9';
        const point = add(target, 'ls-catalog-beam', { position: 'absolute', top: '-2px', left: (p * 95) + '%',
          width: '5%', height: '2px', backgroundColor: '#ffffff', boxShadow: '0 0 10px ' + accent });
        point.setAttribute('aria-hidden', 'true');
        break;
      }
      case 'card-lift-hover': target.style.transform = 'translateY(' + -9 * Math.sin(Math.PI * p) + 'px)'; break;
      case 'tilt-3d': target.style.transform = 'perspective(950px) rotateY(' + 6 * Math.sin(Math.PI * p) + 'deg)'; break;
      case 'count-up': {
        const label = target.textContent;
        const match = label.match(/\d{1,11}(?:\.\d{1,4})?/);
        if (match) target.textContent = label.replace(match[0], (Number(match[0]) * p).toFixed(match[0].split('.')[1]?.length || 0));
        break;
      }
    }
  }

  function apply(root, scene, time) {
    if (!root || !scene) return;
    // The drawing layer reuses its container between frames.
    root.style.backgroundImage = 'none';
    root.style.backgroundSize = '';
    const content = root.querySelector('.ls-content');
    if (!content) return;
    const reduced = root.dataset.lsTimeline !== 'true' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const accent = color(scene.accent, '#857bff');
    const brand = scene.catalogBrand;
    if (brand && scene.layout === 'split' && scene.media) {
      const surface = color(brand.surface, '');
      if (surface) content.style.background = surface + 'e8';
      if (Number.isFinite(brand.radius)) content.style.borderRadius = clamp(brand.radius, 0, 80) + 'px';
      if (brand.border) content.style.border = '1px solid ' + color(brand.border, '#8c8c8c');
      content.style.padding = '2%';
    }
    stageDecor(root, content, scene, Math.max(0, finite(time, 0)), accent, reduced);
    const effect = scene.catalogEffect;
    if (reduced || !effect || !['keyframes', 'adapted'].includes(effect.mode)) return;
    const elapsed = Math.max(0, finite(time, 0) - finite(scene.delay, 0));
    const duration = Math.max(.05, finite(effect.seconds, 1));
    const p = effect.loop ? elapsed / duration % 1 : clamp(elapsed / duration);
    const target = effect.target === 'outline'
      ? add(content, 'ls-catalog-effect', { position: 'absolute', inset: '-5%', pointerEvents: 'none',
          borderRadius: '12px', border: '2px solid ' + accent })
      : effect.target === 'title' || effect.id === 'count-up' ? content.querySelector('.ls-title') || content : content;
    if (effect.mode === 'keyframes') {
      // Animate a nested wrapper when the renderer owns the target's transform.
      let layer = target;
      if (target === content) {
        layer = target.ownerDocument.createElement('div');
        layer.className = 'ls-catalog-effect-copy';
        layer.append(...target.childNodes);
        target.appendChild(layer);
      }
      nativeFrames(layer, effect.frames, p, effect);
    } else {
      let layer = target;
      if (target === content) {
        layer = target.ownerDocument.createElement('div');
        layer.className = 'ls-catalog-effect-copy';
        layer.append(...target.childNodes);
        target.appendChild(layer);
      }
      adapted(layer, effect, p, accent);
    }
  }
  window.StudioEffects = { apply };
}());
