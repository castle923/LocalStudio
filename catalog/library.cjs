const fs = require('node:fs/promises');
const path = require('node:path');

const root = path.join(process.env.USERPROFILE || require('node:os').homedir(), '.codex', 'tooling', 'design-studio');
const upstream = {
  'open-design': 'ed27ee546ea8a3a99e8842dbf118c4ecce8073e1',
  'motion-anything': '2b780435',
  'html-video': 'ae9a8cd3',
  openmotion: '31e50fbf59774d22285b0ff15ead56101d4930ae',
};
const localModules = path.join(root, 'open-design', 'node_modules', '.pnpm', 'node_modules');
const { load: yaml } = require(path.join(localModules, 'js-yaml'));
const postcss = require(path.join(localModules, 'postcss'));
const copied = new Set(['Apache-2.0', 'MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'CC0-1.0']);
const safeColor = x => typeof x === 'string' && /^#[\dA-F]{6}$/i.test(x.trim()) ? x.trim().toLowerCase() : undefined;
const safeId = x => typeof x === 'string' && /^[a-z\d][-a-z\d_.]{0,150}$/i.test(x);
const value = x => typeof x === 'string' ? x.trim() : '';
const oneLine = x => value(x).replace(/\s+/g, ' ').slice(0, 450);
const cleanGuide = x => value(x).replace(/https?:\/\/[^\s)>"']+/gi, '[원본 링크]').slice(0, 24000);
const mdTitle = x => value(x).match(/^#\s+(.+)$/m)?.[1]?.trim();
const hashPalette = x => [...new Set(value(x).match(/#[\da-f]{6}\b/gi) || [])];
const limitedNumber = (n, low, high, fallback) => Number.isFinite(n) && n >= low && n <= high ? n : fallback;
const cleanTime = n => limitedNumber(Number(n), 0.05, 400, undefined);
const easingPattern = /^(?:linear|ease(?:-in(?:-out)?|-out)?|cubic-bezier\(\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*\))$/i;
const safeEase = x => easingPattern.test(value(x)) ? value(x) : undefined;

async function textFile(file, max = 600_000) {
  try {
    const stat = await fs.stat(file);
    if (!stat.isFile() || stat.size > max) return '';
    const raw = await fs.readFile(file, 'utf8');
    return raw.startsWith('version https://git-lfs.github.com/spec/') ? '' : raw;
  } catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }
}
async function jsonFile(file) {
  const raw = await textFile(file, 2_000_000);
  if (!raw) return {};
  try { return JSON.parse(raw) || {}; } catch { return {}; }
}
function readYaml(raw) {
  try { return yaml(raw) || {}; } catch { return {}; }
}
async function folders(dir) {
  try {
    return (await fs.readdir(dir, { withFileTypes: true }))
      .filter(item => item.isDirectory() && safeId(item.name)).map(({ name }) => path.join(dir, name));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}
function origin(repo, file) {
  const rel = path.relative(path.join(root, repo), file).split(path.sep).join('/');
  return { repo, revision: upstream[repo], path: rel, url: `https://github.com/nexu-io/${repo}/blob/${upstream[repo]}/${rel.split('/').map(encodeURIComponent).join('/')}` };
}
function item(kind, repo, file, name, description, extra = {}) {
  const source = origin(repo, file);
  const id = [kind, repo, source.path.replaceAll('/', ':')].join(':');
  return { id, kind, name: oneLine(name) || path.basename(path.dirname(file)), description: oneLine(description),
    source, license: 'Apache-2.0', ...extra };
}
function frontMatter(text) {
  return readYaml(text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1] || '');
}
function firstDescription(raw) {
  return raw.split(/\r?\n/).map(x => x.trim()).find(x => x && !/^(#|---|\*\*|!\[|\x60\x60\x60|\|)/.test(x))?.replace(/^>\s*/, '') || '';
}
function paletteFromText(raw) {
  const readRole = role => {
    for (const line of raw.split(/\r?\n/)) {
      if (role.test(line)) {
        const found = hashPalette(line)[0];
        if (found) return safeColor(found);
      }
    }
  };
  return {
    bg: readRole(/^\s*[-|*].*\b(?:page background|canvas white|background|canvas)\b/i),
    fg: readRole(/^\s*[-|*].*\b(?:foreground|body text|text primary|primary text|ink)\b/i),
    accent: readRole(/^\s*[-|*].*\b(?:accent|brand primary|primary action|cta)\b/i),
  };
}
function availableFont(name) {
  const first = value(name).split(',')[0].replace(/['"]/g, '').trim();
  const local = ['Malgun Gothic','맑은 고딕','Segoe UI','Arial','Arial Black','Calibri','Georgia','Times New Roman','Courier New','Consolas','Tahoma','Verdana','Impact','Trebuchet MS'];
  return local.find(x => x.toLowerCase() === first.toLowerCase()) ||
    (/serif/i.test(first) && !/sans/i.test(first) ? 'Georgia' : /mono|code/i.test(first) ? 'Consolas' : 'Malgun Gothic');
}
function headerPresentation(keywords) {
  if (/decision|flow|roadmap|process|diagram/.test(keywords)) return { stage: 'decision', layout: 'left', motion: 'rise' };
  if (/data|chart|kpi|analytic|dashboard|stat|numeric|report/.test(keywords)) return { stage: 'chart', layout: 'left', motion: 'rise' };
  if (/kinetic|type|typography|glitch|word|headline/.test(keywords)) return { stage: 'kinetic', layout: 'center', motion: 'type' };
  if (/build|luxury|minimal|swiss|editorial|article|clinical|document/.test(keywords)) return { stage: 'rule', layout: 'left', motion: 'rise' };
  if (/light|liquid|aurora|cinem|glow|beam/.test(keywords)) return { stage: 'light', layout: 'center', motion: 'fade' };
  if (/tunnel|crt|grid|wireframe|spatial|3d|网格|线框/.test(keywords)) return { stage: 'grid', layout: 'center', motion: 'zoom' };
  if (/poster|bold|creative|promo|ad-|outro|logo/.test(keywords)) return { stage: 'poster', layout: 'poster', motion: 'slide' };
  return { stage: 'rule', layout: 'split', motion: 'fade' };
}
function styleFromTokens(data) {
  const pairs = new Map((Array.isArray(data.tokens) ? data.tokens : []).map(t => [t.name, t.value]));
  const read = (...names) => names.map(k => pairs.get(k)).find(v => typeof v === 'string' && v.trim());
  const font = read('--font-body', '--font-sans', '--font-display', '--font-family');
  const rawRadius = value(read('--radius-md', '--radius-card', '--radius'));
  return { bg: safeColor(read('--bg', '--surface')), fg: safeColor(read('--text', '--fg', '--text-primary', '--ink')),
    accent: safeColor(read('--primary', '--accent', '--brand')), surface: safeColor(read('--surface', '--surface-warm')),
    border: safeColor(read('--border')), radius: /^\d{1,2}px$/.test(rawRadius) ? Number.parseInt(rawRadius) : undefined, originalFont: font,
    font: font ? availableFont(font) : undefined };
}
async function design(file) {
  const [raw, manifest, tokens] = await Promise.all([textFile(file), jsonFile(path.join(path.dirname(file), 'manifest.json')),
    jsonFile(path.join(path.dirname(file), 'design-tokens.json'))]);
  if (!raw) return null;
  const fallback = paletteFromText(raw), canonical = styleFromTokens(tokens);
  const palette = Object.fromEntries(Object.entries({ ...fallback, ...Object.fromEntries(Object.entries(canonical).filter(([, v]) => v !== undefined)) }).filter(([, v]) => v !== undefined));
  return item('design', 'open-design', file, manifest.name || mdTitle(raw)?.replace(/^Design System Inspired by /i, ''),
    firstDescription(raw) || manifest.description, { category: manifest.category || '', applies: !!Object.keys(palette).length,
    changes: { ...palette }, document: raw });
}
async function odSkill(file, kind) {
  const raw = await textFile(file);
  if (!raw) return null;
  const meta = frontMatter(raw);
  const body = raw.replace(/^---\r?\n[\s\S]+?\r?\n---\r?\n/, '');
  const title = meta.name || mdTitle(body);
  const desc = typeof meta.description === 'string' ? meta.description : firstDescription(body);
  // shortcut: instructions are searchable and exportable as notes; no third-party skill execution in the offline app.
  const adapted = kind === 'template' ? headerPresentation(`${title} ${meta.od?.scenario || ''}`.toLowerCase()) : {};
  return item(kind, 'open-design', file, title, desc, { category: meta.od?.category || meta.od?.mode || '',
    license: typeof meta.license === 'string' ? meta.license : meta.od?.upstream ? '원본별 확인' : 'Apache-2.0 (저장소)',
    applies: true, keywords: Array.isArray(meta.triggers) ? meta.triggers : [], changes: adapted, document: body });
}
function selectKeyframes(css) {
  const allowed = { opacity: /^(?:0|1|0?\.\d+)$/, transform: /^(?:none|(?:(?:translate(?:[XYZ]|3d)?|scale(?:[XYZ]|3d)?|rotate(?:[XYZ]|3d)?|skew(?:[XY])?|perspective)\([-\d.,%\s]+(?:px|deg|turn|rem|em)?[-\d.,%\s\w]*\)\s*)+)$/i,
    filter: /^(?:none|blur\(\d+(?:\.\d+)?px\))$/i, clipPath: /^inset\([\d.\s%]+\)$/i };
  const cssToJs = { opacity: 'opacity', transform: 'transform', filter: 'filter', 'clip-path': 'clipPath' };
  let parsed;
  try { parsed = postcss.parse(css); } catch { return []; }
  const tracks = [];
  parsed.walkAtRules('keyframes', group => {
    const frames = [];
    group.each(rule => {
      if (rule.type !== 'rule') return;
      const fields = {};
      rule.walkDecls(decl => {
        const prop = cssToJs[decl.prop];
        const val = decl.value.trim();
        if (prop && allowed[prop].test(val) && !/[;{}<>]/.test(val)) fields[prop] = val;
      });
      if (!Object.keys(fields).length) return;
      for (const part of rule.selector.split(',')) {
        const raw = part.trim();
        const offset = raw === 'from' ? 0 : raw === 'to' ? 1 : /^\d{1,3}(?:\.\d+)?%$/.test(raw) ? Number.parseFloat(raw) / 100 : -1;
        if (offset >= 0 && offset <= 1) frames.push({ offset, ...fields });
      }
    });
    if (frames.length >= 2) tracks.push({ name: group.params, frames: frames.sort((a, b) => a.offset - b.offset) });
  });
  return tracks;
}
async function motion(file) {
  const raw = await textFile(file);
  if (!raw) return null;
  const meta = readYaml(raw);
  if (!safeId(meta.id)) return null;
  const dir = path.dirname(file), type = value(meta.category);
  const cssFiles = (Array.isArray(meta.implementations) ? meta.implementations : []).flatMap(x => Array.isArray(x.files) ? x.files : [])
    .filter(name => safeId(name) && name.endsWith('.css'));
  const license = value(meta.license?.spdx) || '원본별 확인';
  const known = copied.has(license);
  const css = (known ? await Promise.all(cssFiles.map(name => textFile(path.join(dir, name), 80_000))) : []).join('\n');
  const track = selectKeyframes(css).find(x => !/cursor|noise/i.test(x.name));
  const id = meta.id;
  const original = Boolean(track?.frames?.length);
  const spec = {
    id, mode: original ? 'keyframes' : 'reference', frames: track?.frames, seconds: cleanTime(Number(meta.motion?.duration_ms) / 1000) || 1,
    easing: safeEase(meta.motion?.easing) || 'ease-out',
    target: /pulse|beam|border|shimmer/i.test(id) ? 'outline' : /text|title|headline/i.test(id) ? 'title' : 'copy',
    loop: /pulse|beam|shine|immer|twinkle/.test(id), license,
  };
  // Motion cards without reusable keyframes or a confirmed license remain guidance.
  const adopted = known && /^(fade-in-up|fade-content|blur-text|kinetic-headline|stagger-list|card-lift-hover|gradient-text|glitch-text|count-up|border-beam|shiny-text|attention-pulse|tilt-3d)$/.test(id);
  if (!original && adopted) spec.mode = 'adapted';
  const docs = await textFile(path.join(dir, 'SKILL.md'));
  const applies = original || adopted;
  return item('motion', 'motion-anything', file, meta.name || id, meta.description, {
    license, category: type, applies, tech: meta.tech || [], keywords: meta.intent_keywords || meta.tags || [],
    changes: applies ? { motion: 'none', delay: 0, easing: spec.easing, catalogEffect: spec } : {},
    usage: meta.implementations?.map(x => x.usage).filter(Boolean).join('\n'),
    document: docs || raw, motionType: original ? '원본 CSS 키프레임' : adopted ? '검증 가능한 로컬 재구현' : '참고 자료',
  });
}
function videoColors(raw) {
  const section = raw.match(/<style\b[^>]*>([^]*?)<\/style>/i)?.[1] || raw;
  const find = roles => safeColor(section.match(new RegExp(`(?:^|[;{\\s])(?:${roles})\\s*:\\s*(#[\\da-f]{6})\\b`, 'i'))?.[1]);
  return { bg: find('--bg|--background|--paper|background(?:-color)?'), fg: find('--fg|--text|--ink|color'), accent: find('--accent|--gold|--primary') };
}
async function video(file) {
  const raw = await textFile(file), meta = readYaml(raw);
  if (!meta.id || !raw) return null;
  const dir = path.dirname(file);
  const entry = /^[a-z\d_/-]+\.html$/i.test(value(meta.source_entry)) ? path.join(dir, meta.source_entry) : '';
  const source = entry ? await textFile(entry, 900_000) : '';
  const adapted = headerPresentation(`${meta.id} ${meta.subcategory || ''}`.toLowerCase());
  const colors = Object.fromEntries(Object.entries(videoColors(source)).filter(([, v]) => v));
  const schema = meta.inputs?.schema?.properties || {};
  const slots = Object.entries(schema).map(([key, def]) => ({ key, label: oneLine(def?.description), type: def?.type || 'string' }));
  const license = value(meta.license?.spdx) || '원본별 확인';
  return item('video', 'html-video', file, meta.name || meta.id, meta.description, {
    license, category: meta.category || '', applies: Boolean(source) && copied.has(license), keywords: meta.tags || [],
    changes: { ...adapted, ...colors, ...(cleanTime(meta.output?.duration?.default_sec) ? { duration: cleanTime(meta.output.duration.default_sec) } : {}) },
    mediaReady: Boolean(source), slots, attribution: meta.assets_attribution || meta.provenance?.via_skill || null,
    document: await textFile(path.join(dir, 'SKILL.md')) || raw,
  });
}
async function guide(dir) {
  const base = path.join(dir, 'source');
  const file = path.join(base, 'motion.md');
  const [doc, details, style, timing, manifest] = await Promise.all([
    textFile(file), jsonFile(path.join(dir, 'template.json')), jsonFile(path.join(base, 'style.json')),
    jsonFile(path.join(base, 'timeline.json')), jsonFile(path.join(base, 'manifest.json')),
  ]);
  if (!doc) return null;
  const data = details.entry?.original || {};
  const keywords = [data.styleDescription, data.visualPresentation, data.promotionalUseCases].map(value).join(' ');
  const guideDuration = cleanTime(manifest.durationSeconds);
  const beats = (Array.isArray(timing.narrativeStages) ? timing.narrativeStages : []).slice(0, 40).flatMap(s =>
    Number.isFinite(s.start) && Number.isFinite(s.end) && s.start < s.end
      ? [{ label: oneLine(s.label), start: s.start, end: s.end, status: oneLine(s.status) }] : []);
  const adapted = headerPresentation(keywords.toLowerCase());
  const bg = safeColor(style.background?.color);
  const changes = { ...adapted, ...(bg ? { bg } : {}) };
  return item('guide', 'openmotion', file, data.templateName || mdTitle(doc), data.summary || firstDescription(doc),
    { category: '영상 재구성 참고', license: 'Apache-2.0 문서 범위 · 원본 영상 미포함', applies: true,
      keywords: [keywords], changes, duration: guideDuration, beats, document: doc });
}
async function specialGuide(file) {
  const doc = await textFile(file);
  if (!doc) return null;
  return item('guide', 'openmotion', file, mdTitle(doc), firstDescription(doc), {
    applies: true, category: '영상 재구성 참고', changes: path.basename(path.dirname(file)) === 'presenter-tech'
      ? { bg: '#22232a', fg: '#f5f5f6', accent: '#ffc15a', layout: 'split', motion: 'rise', stage: 'poster' }
      : { bg: '#faf6ee', fg: '#272421', accent: '#79766b', layout: 'center', motion: 'fade', stage: 'rule' }, document: doc,
  });
}
async function build() {
  const od = path.join(root, 'open-design'), ma = path.join(root, 'motion-anything');
  const hv = path.join(root, 'html-video'), om = path.join(root, 'openmotion');
  const [brands, templates, skills, motionGroups, videos, guides] = await Promise.all([
    folders(path.join(od, 'design-systems')), folders(path.join(od, 'design-templates')), folders(path.join(od, 'skills')),
    folders(path.join(ma, 'recipes')), folders(path.join(hv, 'templates')), folders(path.join(om, 'library', 'templates', 'catalog')),
  ]);
  const recipeFolders = (await Promise.all(motionGroups.filter(g => path.basename(g) !== 'imported').map(folders))).flat();
  const designed = await Promise.all([
    ...brands.map(dir => design(path.join(dir, 'DESIGN.md'))),
    ...templates.map(dir => odSkill(path.join(dir, 'SKILL.md'), 'template')),
    ...skills.map(dir => odSkill(path.join(dir, 'SKILL.md'), 'skill')),
    ...recipeFolders.map(dir => motion(path.join(dir, 'recipe.motion.yaml'))),
    ...videos.map(dir => video(path.join(dir, 'template.html-video.yaml'))),
    ...guides.map(guide),
    specialGuide(path.join(om, 'library', 'templates', 'presenter-tech', 'MOTION_DESIGN.md')),
    specialGuide(path.join(om, 'library', 'design-systems', 'ink-water', 'MOTION_DESIGN.md')),
  ]);
  const seen = new Set();
  return designed.filter(x => x && !seen.has(x.id) && seen.add(x.id));
}

let cache;
const loadCatalog = () => cache ||= build().catch(err => { cache = null; throw err; });
function summary(x) {
  const { document, changes, attribution, usage, source, ...rest } = x;
  const language = {
    chart: '데이터 차트 그래프 대시보드 지표', decision: '의사결정 흐름 장면', kinetic: '타이포그래피 제목 글자',
    rule: '미니멀 레이아웃 발표 문서', light: '조명 그라디언트 배경', grid: '격자 입체 배경', poster: '포스터 홍보 광고',
  };
  const status = x.kind === 'motion' ? x.motionType : x.kind === 'guide' ? '영상 연출 참고 장면 구성'
    : x.kind === 'design' ? '브랜드 색상 디자인 시스템' : x.kind === 'skill' ? '제작 지침 · 참고용' : '';
  return { ...rest, source: source.url, origin: source,
    description: [rest.description, status, language[changes.stage], !x.applies ? '원본 참고' : ''].filter(Boolean).join(' · ') };
}
async function list() { return (await loadCatalog()).map(summary); }
async function entry(id) {
  const found = (await loadCatalog()).find(x => x.id === id);
  if (!found) throw Object.assign(new Error('카탈로그 항목을 찾을 수 없습니다.'), { statusCode: 404 });
  return found;
}
async function describe(id) {
  const x = await entry(id);
  return { ...summary(x), changes: x.changes, usage: oneLine(x.usage), attribution: x.attribution || null, document: cleanGuide(x.document) };
}
async function search(query = '', kind = '', limit = 80) {
  const terms = value(query).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  return (await loadCatalog()).flatMap(x => {
    if (kind && x.kind !== kind) return [];
    const title = x.name.toLowerCase();
    const prose = [summary(x).description, x.category, ...x.keywords || [], x.source.path].join(' ').toLowerCase();
    if (!terms.every(t => title.includes(t) || prose.includes(t))) return [];
    return [{ x, rank: terms.reduce((n, t) => n + (title === t ? 6 : title.includes(t) ? 3 : 1), 0) }];
  }).sort((a, b) => b.rank - a.rank || Number(b.x.applies) - Number(a.x.applies)).slice(0, Math.min(300, Math.max(1, Number(limit) || 80))).map(x => summary(x.x));
}
function luminance(hex) {
  return hex.slice(1).match(/../g).map(h => Number.parseInt(h, 16) / 255).reduce((sum, v, i) => sum + (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) * [.2126,.7152,.0722][i], 0);
}
async function apply(id, scene = {}) {
  const x = await entry(id);
  const { originalFont, surface, border, radius, stage, ...patch } = x.changes;
  const out = { ...scene, ...(x.applies ? patch : {}) };
  if (patch.bg) {
    const fg = safeColor(out.fg);
    const bg = luminance(patch.bg), fgL = fg ? luminance(fg) : bg;
    if ((Math.max(bg, fgL) + .05) / (Math.min(bg, fgL) + .05) < 4.5) out.fg = bg > .179 ? '#101010' : '#ffffff';
  }
  const record = { id: x.id, kind: x.kind, name: x.name, source: x.source, license: x.license, applied: x.applies };
  out.catalog = [...(Array.isArray(scene.catalog) ? scene.catalog : []).filter(a => typeof a?.id === 'string' && a.id !== id).slice(-19), record];
  if (stage && x.applies) out.catalogStage = stage;
  if (x.kind === 'design') out.catalogBrand = { name: x.name, originalFont, font: patch.font, surface, border, radius };
  if (x.kind === 'guide' || x.kind === 'skill' || !x.applies) {
    out.catalogGuidance = { title: x.name, text: cleanGuide(x.document), beats: x.beats || [], duration: x.duration, source: x.source };
  }
  if (x.kind === 'video') out.catalogTemplate = { name: x.name, slots: x.slots, attribution: x.attribution };
  return out;
}

module.exports = { list, search, describe, apply, root, localModules, availableFont, safeColor, safeEase };
