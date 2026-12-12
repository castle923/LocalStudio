'use strict'

const { fs, path, studio } = require('./paths.cjs')
const { parse } = require(path.join(studio, 'open-design', 'node_modules', '.pnpm', 'node_modules', 'postcss'))
const assets = path.join(studio, 'open-design', 'design-systems')
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const maxBytes = 512 * 1024
const slot = /^--[a-z][a-z0-9-]*$/
const fonts = ['Arial Black', 'Arial', 'Calibri', 'Cambria', 'Consolas', 'Courier New', 'Georgia', 'Helvetica', 'Impact',
  'Inter', 'Lucida Console', 'Malgun Gothic', 'Segoe UI', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana']

async function file(dir, name) {
  try {
    const p = path.join(dir, name)
    const st = await fs.promises.lstat(p)
    if (!st.isFile() || st.isSymbolicLink() || st.size > maxBytes) return ''
    return await fs.promises.readFile(p, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return ''
  }
}
function json(input) { try { return JSON.parse(input) } catch { return null } }
function tokens(source, structured) {
  const values = new Map()
  try {
    parse(source).each(rule => {
      if (rule.type === 'rule' && rule.selector.trim() === ':root') {
        rule.walkDecls(prop => {
          if (slot.test(prop.prop) && !values.has(prop.prop)) values.set(prop.prop, prop.value)
        })
      }
    })
  } catch { /* A malformed stylesheet cannot enter the output. */ }
  for (const token of Array.isArray(structured?.tokens) ? structured.tokens : []) {
    if (slot.test(token?.name) && typeof token.value === 'string') values.set(token.name, token.value.trim())
  }
  return function read(name) {
    const visited = new Set()
    while (name && !visited.has(name)) {
      visited.add(name)
      const value = values.get(name) || ''
      const alias = /^var\(\s*(--[a-z0-9-]+)\s*\)$/.exec(value)
      if (!alias) return value
      name = alias[1]
    }
    return ''
  }
}
const bound = (n, lo, hi) => Math.max(lo, Math.min(n, hi))
const px = (value, fallback, lo, hi) => {
  const size = /^(\d+(?:\.\d+)?)(px|rem)?$/.exec(value)
  return size && (size[2] || Number(size[1]) === 0) ? Math.round(bound(Number(size[1]) * (size[2] === 'rem' ? 16 : 1), lo, hi)) : fallback
}
const scalar = (value, fallback, min, max) => /^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value) ? bound(Number(value), min, max) : fallback
const channel = c => Math.round(bound(c, 0, 255))
const hex = rgb => '#' + rgb.slice(0, 3).map(c => channel(c).toString(16).padStart(2, '0')).join('')
const srgb = n => n <= 0.0031308 ? 12.92 * n : 1.055 * n ** (1 / 2.4) - 0.055
function oklch(light, chroma, angle) {
  const a = chroma * Math.cos(angle * Math.PI / 180), b = chroma * Math.sin(angle * Math.PI / 180)
  const l = (light + .3963377774 * a + .2158037573 * b) ** 3
  const m = (light - .1055613458 * a - .0638541728 * b) ** 3
  const s = (light - .0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
    -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(c => channel(255 * srgb(c)))
}
function rgba(raw) {
  const value = raw.trim().toLowerCase()
  if (value === 'black' || value === 'white') return value === 'black' ? [0, 0, 0, 1] : [255, 255, 255, 1]
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(value)) {
    const chars = value.slice(1)
    const parts = chars.length < 5 ? Array.from(chars, c => c + c) : chars.match(/../g)
    const channels = parts.map(part => parseInt(part, 16))
    return [...channels.slice(0, 3), channels.length === 4 ? channels[3] / 255 : 1]
  }
  const rgb = /^rgba?\(\s*([\d.]+%?)[,\s]+([\d.]+%?)[,\s]+([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(value)
  const fraction = (v, fallback) => v ? bound(parseFloat(v) / (v.endsWith('%') ? 100 : 1), 0, 1) : fallback
  if (rgb && rgb.slice(1).filter(Boolean).every(v => /^\d+(?:\.\d+)?%?$|^\.\d+%?$/.test(v))) {
    return [...rgb.slice(1, 4).map(v => channel(v.endsWith('%') ? Number.parseFloat(v) * 2.55 : Number(v))), fraction(rgb[4], 1)]
  }
  const lab = /^oklch\(\s*(\d+(?:\.\d+)?%?|\.\d+)\s+(\d+(?:\.\d+)?|\.\d+)\s+(-?\d+(?:\.\d+)?)(?:deg)?(?:\s*\/\s*(\d+(?:\.\d+)?%?|\.\d+))?\s*\)$/.exec(value)
  if (lab) return [...oklch(fraction(lab[1], 0), bound(Number(lab[2]), 0, .5), Number(lab[3])), fraction(lab[4], 1)]
}
const mix = (from, to, t) => from.slice(0, 3).map((n, i) => n * (1 - t) + to[i] * t)
function color(value, fallback, backdrop = [255, 255, 255]) {
  const decoded = rgba(value)
  return decoded ? mix(backdrop, decoded, decoded[3]) : fallback
}
const white = [255, 255, 255], black = [0, 0, 0]
const luminance = rgb => rgb.reduce((n, c, i) => n + [0.2126, 0.7152, 0.0722][i] * (c / 255 <= .04045 ? c / 255 / 12.92 : ((c / 255 + .055) / 1.055) ** 2.4), 0)
function contrast(a, b) {
  const x = luminance(a.map(channel)), y = luminance(b.map(channel))
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05)
}
const stronger = ground => contrast(white, ground) >= contrast(black, ground) ? white : black
function readable(input, ink, surfaces) {
  for (let i = 0; i <= 20; i++) {
    const shade = mix(input, ink, i / 20)
    if (surfaces.every(surface => contrast(shade, surface) >= 4.5)) return shade
  }
  return ink
}
function font(value, documented = '') {
  const names = [documented, ...value.split(',')].map(x => x.trim().replace(/^(['"])(.*)\1$/, '$2')).filter(Boolean)
  const exists = names.map(name => fonts.find(f => f.toLowerCase() === name.toLowerCase())).find(Boolean)
  const family = names.find(x => /^(?:serif|ui-serif|monospace|ui-monospace|sans-serif|ui-sans-serif|system-ui)$/i.test(x)) || 'sans-serif'
  const generic = /mono/i.test(family) ? 'monospace' : /^(?:ui-)?serif$/i.test(family) ? 'serif' : 'sans-serif'
  const primary = exists || (generic === 'serif' ? 'Georgia' : generic === 'monospace' ? 'Consolas' : 'Segoe UI')
  const sourceFaces = names.filter(n => /^[a-z][a-z0-9 .-]{0,55}$/i.test(n) && !/^(?:inherit|initial|unset|normal|system-ui|(?:ui-)?(?:serif|sans-serif|monospace))$/i.test(n)).slice(0, 5)
  // Local fallbacks retain serif, heavy display and technical faces on a PC without the source font.
  const serif = /serif|garamond|playfair|abril fatface|limelight|baskerville|baskervville|merriweather/i.test(documented) || (!documented && generic === 'serif')
  const fallback = serif ? ['Georgia', 'Batang', '바탕', 'AppleMyungjo'] :
    /bangers|archivo black|anton|bebas/i.test(documented) ? ['Impact'] :
    /audiowide|orbitron|space mono|plex mono/i.test(documented) ? ['Consolas'] : []
  const stack = [...new Set([...(documented ? [documented] : []), ...fallback, ...sourceFaces, primary, 'Malgun Gothic', 'Apple SD Gothic Neo'])]
  return stack.map(face => '"' + face + '"').join(',') + ',' + generic
}
function shadow(value, background) {
  const one = /^(-?\d+(?:\.\d+)?(?:px)?(?:\s+-?\d+(?:\.\d+)?(?:px)?){1,3})\s+((?:rgba?|oklch)\([^)]*\)|#[0-9a-f]{3,8}|black)(?:\s*,|$)/i.exec(value)
  if (!one) return { css: 'none', hard: false }
  const n = one[1].split(/\s+/).map(x => Number.parseFloat(x))
  if (n.some(x => !Number.isFinite(x) || Math.abs(x) > 120)) return { css: 'none', hard: false }
  const paint = rgba(one[2])
  if (!paint) return { css: 'none', hard: false }
  const hard = !n[2] && (Math.abs(n[0]) > 3 || Math.abs(n[1]) > 3)
  const alpha = hard && contrast(paint.slice(0, 3), background) > 3 ? paint[3] : Math.min(paint[3], .28)
  return { css: n.map(x => x + 'px').join(' ') + ' rgb(' + paint.slice(0, 3).join(' ') + ' / ' + alpha + ')', hard }
}

function palette(read) {
  const page = color(read('--bg'), [248, 248, 246])
  const ink = readable(color(read('--fg'), stronger(page), page), stronger(page), [page])
  let surface = color(read('--surface'), page, page)
  for (let i = 0; i < 18 && contrast(ink, surface) < 4.5; i++) surface = mix(surface, page, .2)
  if (contrast(ink, surface) < 4.5) surface = page
  const accent = color(read('--accent'), [48, 83, 153], page)
  const accentInk = readable(color(read('--accent-on'), stronger(accent), accent), stronger(accent), [accent])
  const link = readable(accent, ink, [page, surface])
  const muted = readable(color(read('--muted'), ink, page), ink, [page, surface])
  const edge = color(read('--border'), mix(page, ink, .26), page)
  return { page, surface, ink, accent, accentInk, link, muted, edge }
}
function stylesheet(read, c, documentedWidth, faces) {
  const value = (key, fallback, lo, hi) => px(read('--'+key), fallback, lo, hi)
  const gap = value('space-6', 24, 16, 52)
  const roomy = value('space-8', 32, 20, 72)
  const desktop = value('section-y-desktop', 78, 40, 156)
  const compact = value('section-y-tablet', 58, 30, 112)
  const phone = value('section-y-phone', 40, 22, 94)
  const wide = value('container-max', documentedWidth, 640, 1680)
  const gutter = value('container-gutter-desktop', 32, 16, 88)
  const mid = value('container-gutter-tablet', 24, 12, 48)
  const narrow = value('container-gutter-phone', 16, 12, 32)
  const r = value('radius-md', 8, 0, 36), rounded = value('radius-lg', r, 0, 48)
  const pill = value('radius-pill', r, 0, 9999), chip = value('radius-sm', r, 0, 40)
  const lead = scalar(read('--leading-body'), 1.56, 1.38, 1.9)
  const tight = scalar(read('--leading-tight'), 1.13, 1.02, 1.45)
  const rawTracking = read('--tracking-display')
  const spacing = rawTracking.endsWith('em') ? scalar(rawTracking.slice(0,-2), 0, -.065, .08) : 0
  const base = value('text-base', 16, 14, 23)
  const small = value('text-sm', 14, 12, 19)
  const section = value('text-2xl', 28, 22, 64), heading = value('text-4xl', 50, 30, 108)
  const project = value('text-3xl', section, 21, 72)
  const display = font(read('--font-display'), faces.display), body = font(read('--font-body'), faces.body)
  const elevation = shadow(read('--elev-raised'), c.page)
  const border = value('border-width', elevation.hard ? 2 : 1, 1, 5)
  const editor = /,serif$/.test(display) && r < 13
  const cards = !editor && (r >= 8 || elevation.hard)
  const primaryFontWeight = scalar(read('--font-weight-heading'), elevation.hard ? 800 : editor ? 600 : 700, 500, 900)
  const gapGrid = Math.max(gap, Math.round(gutter * .75))
  const widths = Math.max(23, Math.min(40, Math.round(wide * .058 / (base / 11))))
  const p = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, hex(v)]))
  const widthCSS = inset => 'width:min('+wide+'px,calc(100% - '+inset * 2+'px))'
  const printInk = hex(readable(c.ink, black, [white]))
  const printLink = hex(readable(c.accent, black, [white]))
  const showcaseCss = `:root{--page:${p.page};--panel:${cards ? p.surface : p.page};--ink:${p.ink};--line:${p.edge};--dim:${p.muted};
    --accent:${p.accent};--on:${p.accentInk};--link:${p.link};--corner:${rounded}px;--chip:${chip}px;--gap:${bound(gapGrid,14,34)}px;
    --face:${body.replace('"Malgun Gothic"','"Noto Sans KR Variable","Malgun Gothic"')};--display:${display.replace('"Malgun Gothic"','"Noto Sans KR Variable","Malgun Gothic"')};
    --weight:${primaryFontWeight};--leading:${lead};--pad:${bound(gutter,24,72)}px;--scale:${bound(heading,54,104)}px;--tracking:${spacing}em;
    --inner:${bound(wide,920,1500)}px;--shadow:${elevation.css}}`
  const css = [
    '@media screen{',
    'html body{background:'+p.page+';color:'+p.ink+';font:'+base+'px/'+lead+' '+body+';word-break:keep-all;overflow-wrap:anywhere}',
    'main.wrap,footer.wrap{'+widthCSS(gutter)+';margin-inline:auto}',
    '.hero{min-height:0;display:grid;grid-template-columns:'+(editor?'minmax(0,1fr) minmax(0,.32fr)':'minmax(0,1fr) minmax(0,.4fr)')+';align-items:end;gap:'+gapGrid+'px;padding:'+desktop+'px 0 '+Math.round(desktop*.58)+'px;border-bottom:'+border+'px solid '+p.edge+'}',
    '.hero-main,.hero-side,.project,.detail,.work-nav{min-width:0}.hero-main{max-width:none}.hero-side{gap:'+gap+'px}.work-nav{min-width:0;border-color:'+p.edge+'}.work-nav a{min-height:36px;border-color:'+p.edge+';padding:'+Math.max(7, Math.round(gap/3))+'px 0}',
    '.hero h1,.section-head h2,.project h3{font-family:'+display+';font-weight:'+primaryFontWeight+';line-height:'+tight+';letter-spacing:'+spacing+'em;overflow-wrap:anywhere}',
    '.hero h1{font-size:clamp('+Math.min(30,Math.round(heading*.67))+'px,'+((heading/gutter+3).toFixed(2))+'vw,'+heading+'px)}.section-head h2{font-size:clamp(22px,3vw,'+section+'px)}.project h3{font-size:clamp(21px,3.3vw,'+project+'px)}',
    '.hero .role{color:'+p.link+'}.intro,.summary{max-width:'+widths+'rem;font-size:'+base+'px;line-height:'+lead+';white-space:pre-line}',
    '.work{padding:'+Math.round(desktop*.65)+'px 0 '+gap+'px}.section-head{padding-bottom:'+roomy+'px}',
    '.project{padding:'+(cards?roomy:Math.round(desktop*.46))+'px '+(cards?roomy:0)+'px;margin-bottom:'+(cards?gap:0)+'px;background:'+(cards?p.surface:p.page)+';border:'+(cards?border+'px solid '+p.edge:'0')+';border-top:'+border+'px solid '+p.edge+';border-radius:'+(cards?rounded:0)+'px;box-shadow:'+(cards&&!elevation.hard?elevation.css:'none')+'}',
    '.cover{overflow:hidden;border-radius:'+rounded+'px;background:'+p.surface+';margin-block-start:'+gap+'px}.cover img{display:block;max-width:100%}',
    '.skills,.details,.links{margin-block-start:'+gap+'px}.details{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:'+gapGrid+'px}.skills li{border:'+border+'px solid '+p.edge+';border-radius:'+chip+'px;font-size:'+small+'px;overflow-wrap:anywhere}',
    '.skills h4,.detail h4,.footer{color:'+p.muted+';font-size:'+small+'px}.footer{border-color:'+p.edge+';padding-block:'+gap+'px}',
    'a,a:visited{color:'+p.link+';text-underline-offset:.2em}a:hover{text-underline-offset:.3em}a:focus-visible{outline:3px solid '+p.link+';outline-offset:4px}',
    '.hero .primary,.hero .primary:visited{background:'+p.accent+';color:'+p.accentInk+';border-radius:'+pill+'px;min-height:44px;box-shadow:'+(elevation.hard?elevation.css:'none')+'}.skip,.skip:visited{background:'+p.surface+';color:'+p.link+'}',
    '}',
    '@media screen and (max-width:900px){main.wrap,footer.wrap{'+widthCSS(mid)+'}.hero{padding-block:'+compact+'px '+Math.round(compact*.63)+'px}}',
    '@media screen and (max-width:700px){main.wrap,footer.wrap{'+widthCSS(narrow)+'}.hero{display:block;padding-block:'+phone+'px '+Math.round(phone*.68)+'px}.hero-side{margin-top:'+gap+'px}.work{padding-block:'+phone+'px}.project{padding:'+gap+'px '+(cards?narrow:0)+'px}.details{grid-template-columns:minmax(0,1fr);gap:'+gap+'px}.links{gap:'+Math.round(gap*.67)+'px}.project h3{overflow-wrap:anywhere}}',
    '@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}',
    '@media print{@page{size:A4;margin:16mm}html body{background:#fff;color:'+printInk+';font:10.5pt/'+lead+' '+body+'}.wrap,main.wrap,footer.wrap{width:100%;margin:0}.hero{min-height:0;display:block;padding:0 0 8mm;border-bottom:1px solid #999}.hero h1{font:700 '+Math.round(bound(heading*.64,24,38))+'pt/'+tight+' '+display+'}.hero .role,a,a:visited{color:'+printLink+'}.primary,.skip,.work-nav{display:none}.project{background:#fff;color:'+printInk+';padding:6mm 0;box-shadow:none;border-radius:0;border:0;border-top:1px solid #999}.section-head h2,.project h3,.project h4{break-after:avoid}.cover,.skills{break-inside:avoid}.cover img{max-height:80mm}.details{display:block}.detail+.detail{margin-top:4mm}.skills h4,.detail h4,.footer{color:'+printInk+'}}',
  ].join('\n')
  return {css, showcaseCss}
}

async function load() {
  const dirs = await fs.promises.readdir(assets, { withFileTypes:true })
  const profiles = await Promise.all(dirs.filter(x => x.isDirectory() && !x.isSymbolicLink() && slug.test(x.name)).map(async ({name:id}) => {
    const dir = path.join(assets,id)
    const [manifestFile, doc, css, tokenFile] = await Promise.all(['manifest.json','DESIGN.md','tokens.css','design-tokens.json'].map(f => file(dir,f)))
    if (!doc && !manifestFile) return null
    const manifest = json(manifestFile), structured = json(tokenFile)
    const title = typeof manifest?.name === 'string' ? manifest.name : doc.match(/^#\s+(.+)$/m)?.[1]
    const name = (title || id).replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,120) || id
    const families = /^\s*- \*\*Families:\*\*\s+primary=([A-Za-z][A-Za-z0-9 .-]{0,55}),\s*display=([A-Za-z][A-Za-z0-9 .-]{0,55})(?:,|$)/im.exec(doc)
    const faces = {body: families?.[1]?.trim() || '', display: families?.[2]?.trim() || ''}
    const read = tokens(css, structured)
    const p = palette(read)
    // Some bundled families share tokens.css but specify their own primary colour in DESIGN.md.
    const documentedPrimary = /^\s*- \*\*Primary:\*\* `?(#[\da-f]{6})\b/im.exec(doc)?.[1]
    const sectionStyle = documentedPrimary
      ? '@media screen{.section-head h2{border-inline-start:4px solid ' + documentedPrimary.toLowerCase() + ';padding-inline-start:.45em}}'
      : ''
    const fallback = doc.match(/\b(?:max[- ]width|container width)\b[^.\r\n]{0,30}?(\d{3,4})px/i)?.[1]
    const style = stylesheet(read,p,fallback ? bound(Number(fallback),640,1680) : 1160,faces)
    return {id, name, background:hex(p.page), foreground:hex(p.ink), accent:hex(p.accent),
      css:style.css + sectionStyle, showcaseCss:style.showcaseCss + (documentedPrimary ? '.section-heading h2{border-inline-start:4px solid '+documentedPrimary+';padding-inline-start:.5em}' : '')}
  }))
  return new Map(profiles.filter(Boolean).sort((a,b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)).map(d => [d.id, d]))
}
let cached
const designs = () => cached ||= load().catch(error => { cached = null; throw error })
async function listDesigns() {
  return [...(await designs()).values()].map(({ css, showcaseCss, ...preview }) => preview)
}
async function getDesign(id, presentation = 'document') {
  if (typeof id !== 'string' || !slug.test(id)) throw new Error('디자인 번호가 올바르지 않습니다.')
  const d = (await designs()).get(id)
  if (!d) throw new Error('설치된 Open Design 스타일을 찾을 수 없습니다.')
  const {showcaseCss, ...design} = d
  if (presentation === 'showcase') design.css = showcaseCss
  return design
}
// Share the same contrast and color conversion rules with generated showcases.
function themePalette(theme) {
  const bg = color(theme.background), ink = readable(color(theme.foreground), stronger(bg), [bg])
  const panel = mix(bg,ink,.038)
  const surface = contrast(ink,panel) >= 4.5 ? panel : bg
  const bases = [bg,surface]
  const accent = color(theme.accent)
  return {
    page:hex(bg), ink:hex(ink), panel:hex(surface), line:hex(mix(bg,ink,.19)),
    dim:hex(readable(mix(bg,ink,.69),ink,bases)), on:hex(stronger(accent)),
    accent:hex(accent), link:hex(readable(accent,ink,bases))
  }
}
module.exports = { listDesigns, getDesign, themePalette, contrast }
