'use strict'

const assert = require('node:assert/strict')
const samples = require('../core/portfolio-design-samples.cjs')
const catalog = require('../catalog/library.cjs')

async function rejects(promise, message) {
 await assert.rejects(promise, error => error instanceof Error && error.message.includes(message))
}

function checkDocument(html, design, sample) {
 assert.ok(html.startsWith('<!doctype html>'), `${design}/${sample} is standalone HTML`)
 assert.ok(html.includes('lang="ko"'), `${design}/${sample} has Korean document language`)
 assert.ok(html.includes('참고용 정적 예시'), `${design}/${sample} is clearly marked as an example`)
 assert.doesNotMatch(html, /data-ls-text/, `${design}/${sample} has no editor-only text wrappers`)
 assert.ok(html.includes('default-src &#39;none&#39;') || html.includes("default-src 'none'"), `${design}/${sample} restricts resources`)
 assert.doesNotMatch(html, /<(?:script|iframe|object|embed|form|input|button|textarea|select|option|a)\b/i, `${design}/${sample} has no active or navigable elements`)
 assert.doesNotMatch(html, /\b(?:href|action|formaction)\s*=/i, `${design}/${sample} has no navigation or form targets`)
 assert.doesNotMatch(html, /@import\b|url\s*\(\s*['"]?(?:https?:)?\/\//i, `${design}/${sample} has no remote CSS resource`)
 assert.doesNotMatch(html, /<(?:link|base|meta\s+http-equiv\s*=\s*['"]?refresh)\b/i, `${design}/${sample} has no external or redirecting document resource`)
 assert.doesNotMatch(html, /<img\b[^>]*\bsrc\s*=\s*['"](?!data:image\/(?:png|jpeg|webp|gif);base64,)/i, `${design}/${sample} only embeds inlined data images`)
 assert.ok(html.length > 400, `${design}/${sample} contains a non-empty example`)
 assert.ok(html.length <= 1_000_000, `${design}/${sample} stays within the bounded output size`)
}

;(async () => {
 const designs = (await catalog.list()).filter(item => item.kind === 'design' && item.origin?.repo === 'open-design')
 assert.equal(designs.length, 152, 'installed catalog contains 152 design systems')
 let components = 0, artifacts = 0, documents = 0
 const unavailable = new Set(['cloudflare-kumo', 'tom-modern'])

 for (const entry of designs) {
  const match = /^design-systems\/([a-z0-9]+(?:-[a-z0-9]+)*)\/DESIGN\.md$/.exec(entry.origin.path)
  assert.ok(match, `${entry.id} resolves to one fixed design-systems slug`)
  const slug = match[1]
  const list = await samples.listSamples(slug)
  assert.ok(list.length > 0, `${slug} has a usable sample`)
  assert.equal(list[0].id, 'components', `${slug} lists its components as the default sample`)
  assert.equal(list[0].name, '구성 요소 예시', `${slug} labels component markup as an example`)
  components++

  const artifactSamples = list.slice(1)
  if (unavailable.has(slug)) assert.equal(artifactSamples.length, 0, `${slug} has no artifact sample files`)
  else assert.equal(artifactSamples.length, 6, `${slug} lists its six existing artifact files`)
  artifacts += artifactSamples.length

  for (const sample of list) {
   const html = await samples.sampleDocument(slug, sample.id)
   checkDocument(html, slug, sample.id)
   assert.ok(html.includes('<title>' + entry.name.replaceAll('&', '&amp;') + ' · ' + sample.name + '</title>'), 'correct sample title')
   assert.ok(html.includes(entry.name), `${slug}/${sample.id} names its source design system`)
   documents++
  }
 }

 assert.equal(components, 152)
 assert.equal(artifacts, 900)
 assert.equal(documents, 1052)

 for (const id of ['', '../airbnb', 'airbnb/system/artifacts/landing', 'AIRBNB', 'design:open-design:design-systems:airbnb:DESIGN.md']) {
  await rejects(samples.listSamples(id), 'slug')
 }
 await rejects(samples.listSamples('not-installed'), '카탈로그에서 찾을 수 없습니다')
 for (const id of ['', '../DESIGN.md', 'components.html', 'artifact:../../DESIGN.md', 'artifact:script']) {
  await rejects(samples.sampleDocument('airbnb', id), '샘플')
 }
 await rejects(samples.sampleDocument('cloudflare-kumo', 'artifact:landing'), '파일을 찾을 수 없습니다')
 await rejects(samples.sampleDocument('airbnb', 'components.html'), '샘플')

 const controls = await samples.sampleDocument('airtable', 'components')
 assert.ok(controls.includes('you@company.com'), 'input placeholders remain visible as inert text')
 assert.ok(controls.includes('Create my workspace'), 'button captions remain visible as inert text')
 assert.ok(controls.includes('Talk to sales'), 'secondary button captions remain visible as inert text')
 assert.ok(controls.includes('<div class="form"'), 'form layout remains in the sanitized sample')
 const select = await samples.sampleDocument('claude', 'artifact:form')
 assert.ok(select.includes('Claude (Anthropic)'), 'input values remain visible as inert text')
 assert.ok(select.includes('Ready') && select.includes('Draft'), 'select options remain visible as inert text')

 console.log(JSON.stringify({designs: designs.length, components, artifacts, documents, boundary: 'passed'}))
})().catch(error => { console.error(error); process.exitCode = 1 })
