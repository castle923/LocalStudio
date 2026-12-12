const path = require('node:path');
const { localModules, safeColor, safeEase, availableFont } = require('./library.cjs');
const number = (v, fallback, low, high) => typeof v === 'number' && Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : fallback;
const str = v => v === undefined || v === null ? '' : String(v);
const color = (v, fallback) => safeColor(v) || fallback;
const fileOf = scene => typeof scene.media === 'string' ? scene.media : scene.media?.file;
const duration = scene => number(scene.duration, 4, .1, 3600);

async function deck(project, assets, ctx) {
  const PptxGenJS = require(path.join(localModules, 'pptxgenjs'));
  const pptx = new PptxGenJS();
  const w = 13.3333, h = w * project.height / project.width;
  pptx.defineLayout({ name: 'LocalStudio', width: w, height: h });
  pptx.layout = 'LocalStudio';
  pptx.title = String(project.name || 'LocalStudio');
  pptx.lang = 'ko-KR';
  for (const s of project.scenes) {
    ctx?.signal?.throwIfAborted();
    const slide = pptx.addSlide();
    if(s.artSource||s.nativeRecipe||s.layers?.length||s.grade||s.brandLogo){const png=await require('./web.cjs').browserSnapshot({...project,scenes:[s]},assets,'png',ctx);slide.addImage({data:'image/png;base64,'+png.toString('base64'),x:0,y:0,w,h});slide.addNotes('원본 디자인이 포함된 장면입니다. 전체 텍스트와 모션 편집은 LocalStudio 프로젝트 ZIP에서 지원합니다.');continue}
    const media = assets[fileOf(s)], hasImage = typeof media === 'string' && /^data:image\/(?:png|jpeg|gif);/.test(media);
    const split = s.layout === 'split' && hasImage;
    const bg = color(s.bg, '#111827').slice(1), fg = color(s.fg, '#ffffff').slice(1), accent = color(s.accent, '#a78bfa').slice(1);
    const x = split ? w * .52 : w * .065, y = s.layout === 'poster' ? h * .48 : h * .23;
    const width = split ? w * .41 : w * .87;
    slide.background = { color: bg };
    if (hasImage) {
      const box = split ? { x: w * .065, y: h * .08, w: w * .43, h: h * .84 } : { x: 0, y: 0, w, h };
      const image = media.replace(/^data:/, '');
      slide.addImage({ data: image, ...box, sizing: {
        type: s.fit === 'contain' ? 'contain' : 'cover', w: box.w, h: box.h,
      }, transparency: split ? 0 : 64 });
    }
    const basis = Math.max(14, Math.min(49, h * 6.2));
    const align = s.layout === 'center' ? 'center' : 'left';
    const opts = { x, w: width, color: fg, align, fontFace: availableFont(s.font), margin: 0, fit: 'shrink' };
    if (s.eyebrow) slide.addText(str(s.eyebrow), { ...opts, y: y - h * .065, h: h * .06, color: accent, bold: true, fontSize: basis * .29 });
    slide.addText(str(s.title), { ...opts, y, h: h * .20, bold: true, fontSize: basis });
    if (s.body) slide.addText(str(s.body), { ...opts, y: y + h * .22, h: h * .19, fontSize: basis * .43 });
    if (s.caption) slide.addText(str(s.caption), { ...opts, y: h * .91, h: h * .065, fontSize: basis * .39 });
    if (['poster', 'rule', 'kinetic'].includes(s.catalogStage)) slide.addShape(pptx.ShapeType.rect, {
      x: align === 'center' ? (w - width * .27) / 2 : x, y: Math.min(h * .89, y + h * .43),
      w: width * .27, h: .04, line: { transparency: 100 }, fill: { color: accent },
    });
    const notes = [s.catalogGuidance?.title, ...(s.catalog || []).flatMap(r => r?.source?.repo ? [r.name + ' · ' + r.source.repo + ' · ' + r.license] : [])].filter(Boolean);
    if (notes.length) slide.addNotes(notes);
  }
  ctx?.progress?.(76, '편집 가능한 슬라이드 생성');
  return pptx.write({ outputType: 'nodebuffer' });
}

function cssExport(project) {
  const out = [
    '@keyframes ls-fade{from{opacity:0}to{opacity:1}}',
    '@keyframes ls-rise{from{opacity:0;transform:translateY(4%)}to{opacity:1;transform:translateY(0)}}',
    '@keyframes ls-slide{from{opacity:0;transform:translateX(-5%)}to{opacity:1;transform:translateX(0)}}',
    '@keyframes ls-zoom{from{opacity:0;transform:scale(.9)}to{opacity:1;transform:scale(1)}}',
    '@keyframes ls-type{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}',
  ];
  const toKebab = key => key === 'clipPath' ? 'clip-path' : key;
  project.scenes.forEach((s, index) => {
    const n = index + 1;
    const keys = ['opacity', 'transform', 'filter', 'clipPath'], fx = s.catalogEffect;
    let motion = ['fade', 'rise', 'slide', 'zoom', 'type'].includes(s.motion) ? 'ls-' + s.motion : 'none';
    let seconds = .7, iterations = 1, timing = safeEase(s.easing) || 'ease-out';
    if (fx?.mode === 'keyframes' && Array.isArray(fx.frames)) {
      const content = fx.frames.slice(0, 64).filter(f => f && typeof f.offset === 'number' && f.offset >= 0 && f.offset <= 1)
        .map(f => (100 * f.offset) + '%{' + keys.flatMap(k => typeof f[k] === 'string' && /^[\w.%(), \t+-]{1,180}$/.test(f[k]) ? [toKebab(k) + ':' + f[k]] : []).join(';') + '}').join('');
      if (content) {
        motion = 'ls-recipe-' + n;
        out.push('@keyframes ' + motion + '{' + content + '}');
        seconds = number(fx.seconds, 1, .05, 400);
        iterations = fx.loop ? 'infinite' : 1;
        timing = safeEase(fx.easing) || timing;
      }
    }
    const cls = '.ls-scene-' + n;
    out.push(cls + '{--ls-bg:' + color(s.bg, '#111827') + ';--ls-fg:' + color(s.fg, '#ffffff') + ';--ls-accent:' +
      color(s.accent, '#a78bfa') + ';background:var(--ls-bg);color:var(--ls-fg);font-family:"' + availableFont(s.font) +
      '",sans-serif}' + cls + ' .ls-animate{animation:' + motion + ' ' + seconds + 's ' + timing + ' ' +
      number(s.delay, 0, 0, 3600) + 's ' + iterations + ' both}');
  });
  out.push('@media(prefers-reduced-motion:reduce){[class*="ls-scene-"] .ls-animate{animation:none!important}}');
  return out.join('\n') + '\n';
}

function lottieExport(project) {
  const { width: w, height: h, fps } = project;
  const layers = [], fonts = new Set();
  const next = () => layers.length + 1;
  const scalar = k => ({ a: 0, k });
  const anim = (from, to, start, end) => ({ a: 1, k: [{ t: start, s: from, i: { x: .42, y: 1 }, o: { x: .58, y: 0 } }, { t: end, s: to }] });
  const rgb = c => c.slice(1).match(/../g).map(v => Number.parseInt(v, 16) / 255);
  let start = 0;
  for (const s of project.scenes) {
    const end = start + Math.max(1, Math.round(duration(s) * fps));
    const effectStart = Math.min(end - 1, start + Math.round(number(s.delay, 0, 0, 3600) * fps));
    const effectEnd = Math.min(end, effectStart + Math.max(1, Math.round(.7 * fps)));
    const animated = ['fade', 'rise', 'slide', 'zoom', 'type'].includes(s.motion);
    const fg = color(s.fg, '#ffffff'), bg = color(s.bg, '#111827'), accent = color(s.accent, '#a78bfa');
    const font = availableFont(s.font);
    fonts.add(font);
    const center = s.layout === 'center', x = (center ? w / 2 : w * .065) + w * number(s.x, 0, -100, 100) / 100;
    const y = (s.layout === 'poster' ? h * .68 : h * .48) + h * number(s.y, 0, -100, 100) / 100;
    const scale = 100 * number(s.scale, 1, .05, 15);
    for (const [label, text, yy, size, fill] of [
      ['Eyebrow', s.eyebrow, y - h * .13, h * .027, accent], ['Title', s.title, y, h * .078, fg],
      ['Body', s.body, y + h * .11, h * .035, fg], ['Caption', s.caption, h * .9, h * .03, fg],
    ]) {
      if (!text) continue;
      const pos = [x, yy, 0];
      const from = [x - (s.motion === 'slide' ? .05 * w : 0), yy + (s.motion === 'rise' ? .04 * h : 0), 0];
      layers.push({ ddd: 0, ind: next(), ty: 5, nm: label, sr: 1, ip: start, op: end, st: 0, bm: 0, ao: 0,
        ks: { a: scalar([0, 0, 0]), r: scalar(0), o: animated ? anim([0], [100], effectStart, effectEnd) : scalar(100),
          p: animated && (s.motion === 'rise' || s.motion === 'slide') ? anim(from, pos, effectStart, effectEnd) : scalar(pos),
          s: animated && s.motion === 'zoom' ? anim([scale * .9, scale * .9, 100], [scale, scale, 100], effectStart, effectEnd) : scalar([scale, scale, 100]) },
        t: { d: { k: [{ t: 0, s: { f: font, s: size, t: str(text), j: center ? 2 : 0, tr: 0, lh: size * 1.25, ls: 0, fc: rgb(fill) } }] }, p: {}, m: { g: 1, a: scalar([0, 0]) }, a: [] } });
    }
    layers.push({ ddd: 0, ind: next(), ty: 1, nm: 'Background', sr: 1, ip: start, op: end, st: 0, bm: 0, ao: 0, sw: w, sh: h, sc: bg,
      ks: { a: scalar([0, 0, 0]), p: scalar([0, 0, 0]), o: scalar(100), r: scalar(0), s: scalar([100, 100, 100]) } });
    start = end;
  }
  return { v: '5.12.2', nm: project.name || 'LocalStudio', ddd: 0, fr: fps, ip: 0, op: start, w, h, assets: [], layers,
    fonts: { list: [...fonts].map(f => ({ fName: f, fFamily: f, fStyle: 'Regular', ascent: 75 })) } };
}

function skillExport(project) {
  const describe = s => String(s).replace(/\r/g, '').replace(/^[#>-]\s*/gm, '').slice(0, 8000);
  return [
    '---', 'name: localstudio-scene-design', 'description: 재사용 가능한 LocalStudio 장면 디자인과 모션 설정.',
    '---', '', '# LocalStudio 장면 제작 지침', '',
    '이 문서는 편집 지침이다. 실행·설치·외부 요청 권한을 부여하지 않는다.', '',
    ...project.scenes.flatMap((s, i) => [
      '## 장면 ' + (i + 1) + ' · ' + describe(str(s.title)).replace(/\n/g, ' '),
      '', describe(s.body || ''),
      '', '- 시간 ' + duration(s) + '초, 레이아웃 ' + str(s.layout || 'center') + ', 모션 ' + str(s.motion || 'none'),
      '- 배경 ' + color(s.bg, '#111827') + ', 글자 ' + color(s.fg, '#ffffff') + ', 강조 ' + color(s.accent, '#a78bfa'),
      ...(s.catalog || []).flatMap(x => x?.source?.repo ? ['- 자료 ' + describe(x.name) + ' · ' + describe(x.source.repo) + ' · ' + describe(x.license)] : []),
      ...(s.catalogGuidance?.beats || []).map(b => '- 참고 구간 ' + b.start + '–' + b.end + '초 · ' + describe(b.label)), '',
    ]),
  ].join('\n');
}

module.exports = { deck, cssExport, lottieExport, skillExport };
