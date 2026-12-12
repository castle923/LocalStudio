'use strict'

const fs = require('node:fs/promises')
const path = require('node:path')
const {studio, boundary, check} = require('./paths.cjs')
const {compile} = require('./artifact.cjs')

const root = path.join(studio, 'open-design', 'design-systems')
const designPattern = /^design-systems\/([a-z0-9]+(?:-[a-z0-9]+)*)\/DESIGN\.md$/
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const artifactNames = new Map([
 ['deck', '발표 자료'], ['email', '이메일'], ['form', '양식 화면'],
 ['landing', '랜딩 페이지'], ['newsletter', '뉴스레터'], ['poster', '포스터'],
])
const maxSourceBytes = 250_000
let designMap

function escape(value) {
 return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

async function catalogDesigns() {
 if (!designMap) designMap = require('../catalog/library.cjs').list().then(items => {
  const designs = new Map()
  for (const item of items) {
   if (item.kind !== 'design' || item.origin?.repo !== 'open-design') continue
   const match = designPattern.exec(item.origin.path || '')
   if (!match) continue
   const slug = match[1]
   designs.set(slug, item.name || slug)
  }
  return designs
 }).catch(error => { designMap = null; throw error })
 return designMap
}

async function resolveDesign(designId) {
 check(typeof designId === 'string' && slugPattern.test(designId), '디자인 시스템 ID는 카탈로그 slug여야 합니다.')
 const designs = await catalogDesigns()
 check(designs.has(designId), '설치된 디자인 시스템 카탈로그에서 찾을 수 없습니다.')
 return {slug: designId, name: designs.get(designId), dir: boundary(root, path.join(root, designId))}
}

function sourceFile(design, sampleId) {
 check(typeof sampleId === 'string', '샘플 ID를 확인해 주세요.')
 if (sampleId === 'components') return boundary(root, path.join(design.dir, 'components.html'))
 check(sampleId.startsWith('artifact:'), '지원하지 않는 디자인 샘플입니다.')
 const kind = sampleId.slice('artifact:'.length)
 check(artifactNames.has(kind), '지원하지 않는 디자인 샘플입니다.')
 return boundary(root, path.join(design.dir, 'system', 'artifacts', kind + '.html'))
}

async function readSample(design, sampleId) {
 const filename = sourceFile(design, sampleId)
 let info
 try { info = await fs.lstat(filename) } catch (error) {
  if (error.code === 'ENOENT') return ''
  throw error
 }
 if (!info.isFile() || info.isSymbolicLink() || info.size < 1 || info.size > maxSourceBytes) return ''
 const source = await fs.readFile(filename, 'utf8')
 if (!source.trim() || source.startsWith('version https://git-lfs.github.com/spec/')) return ''
 return source
}

// Convert interactive source controls to inert text/layout elements before the
// shared sanitizer drops active tags. The sanitizer still owns the final HTML
// and attribute/CSS allowlists.
function inertControls(source) {
 return String(source)
  .replace(/<input\b([^>]*)\/?\s*>/gi, (_, attrs) => {
   const value = /\bvalue\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs)
   const placeholder = /\bplaceholder\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs)
   const label = /\baria-label\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs)
   const text = value?.[1] ?? value?.[2] ?? value?.[3] ?? placeholder?.[1] ?? placeholder?.[2] ?? placeholder?.[3] ?? label?.[1] ?? label?.[2] ?? label?.[3] ?? ''
   return '<span' + attrs + '>' + escape(text) + '</span>'
  })
  .replace(/<(\/?)(form|button|textarea|select|option)\b([^>]*)>/gi, (_, close, tag, attrs) => {
   const mapped = tag.toLowerCase() === 'form' ? 'div' : 'span'
   return '<' + close + mapped + (close ? '' : attrs) + '>'
  })
}

async function listSamples(designId) {
 const design = await resolveDesign(designId)
 const samples = []
 if (await readSample(design, 'components')) samples.push({id: 'components', name: '구성 요소 예시'})
 for (const [kind, name] of artifactNames) {
  if (await readSample(design, 'artifact:' + kind)) samples.push({id: 'artifact:' + kind, name: name + ' 예시'})
 }
 return samples
}

async function sampleDocument(designId, sampleId) {
 const design = await resolveDesign(designId)
 const source = await readSample(design, sampleId)
 check(source, '선택한 디자인 예시 파일을 찾을 수 없습니다.')
 const sample = sampleId === 'components' ? '구성 요소 예시' : artifactNames.get(sampleId.slice('artifact:'.length)) + ' 예시'
 const compiled = compile(inertControls(source))
 const markup = compiled.markup.replace(/<span data-ls-text="\d+">([\s\S]*?)<\/span>/g, '$1')
 check(markup.trim() || compiled.css.trim(), '표시할 내용이 없는 디자인 예시입니다.')
 const title = design.name + ' · ' + sample
 const banner = '<aside class="ls-sample-banner" aria-label="디자인 예시 안내"><strong>참고용 정적 예시</strong><span>' + escape(title) + '</span><small>원본 시스템의 색상과 배치를 살펴보세요. 입력·버튼·링크 기능은 실행하지 않습니다.</small></aside>'
 const bannerStyle = '.ls-sample-banner{all:initial;box-sizing:border-box;position:relative;z-index:9999;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 14px;background:#182127;color:#fff;font:12px/1.5 "Segoe UI",Arial,sans-serif;border-bottom:1px solid #48545b}.ls-sample-banner *{box-sizing:border-box}.ls-sample-banner strong{font-weight:700;color:#d9f4a5}.ls-sample-banner span{font-weight:600}.ls-sample-banner small{font-size:11px;color:#d0d8dc}'
 const csp = "default-src 'none'; script-src 'none'; connect-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; media-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'"
 return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="' + csp + '"><title>' + escape(title) + '</title><style>' + compiled.css + '\n' + bannerStyle + '</style></head><body>' + banner + '<main>' + markup + '</main></body></html>'
}

module.exports = {listSamples, sampleDocument}
