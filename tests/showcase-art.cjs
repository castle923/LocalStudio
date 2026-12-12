'use strict'

const assert = require('node:assert/strict')
const {artwork} = require('../core/showcase-art.cjs')
const {dep} = require('../core/paths.cjs')

const sharp = dep('sharp')
const examples = [
 ['robotics', {title:'Mobile robot', category:'robotics', features:['LiDAR navigation']}],
 ['database', {title:'Data store', category:'database', summary:'Storage architecture'}],
 ['vision', {title:'Camera model', category:'computer vision', languages:['Python']}],
 ['nodes', {title:'AI agent', category:'AI', features:['LLM orchestration']}],
 ['browser', {title:'Portfolio site', category:'web application', features:['browser components']}],
 ['architecture', {title:'Command line toolkit', category:'developer tools'}],
]

;(async () => {
 const outputs = []
 for (const [subject, project] of examples) {
  const uri = artwork(project, outputs.length)
  assert.match(uri, /^data:image\/svg\+xml;base64,/, `${subject} returns a base64 SVG data URI`)
  const svg = Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64').toString('utf8')
  assert.match(svg, /^<svg\b/)
  assert.match(svg, /width="1200" height="600" viewBox="0 0 1200 600"/)
  assert.match(svg, /illustration/i)
  assert.doesNotMatch(svg, /<script\b|<foreignObject\b|<image\b|\bon[a-z]+\s*=|\bhref\s*=|@import|url\(\s*["']?https?:|(?:src|poster)\s*=\s*["']https?:/i, `${subject} has no active or remote resource`)
  assert.doesNotMatch(svg, /fake|achievement|success rate|%\s*\d/i)
  assert.doesNotMatch(svg, /Mobile robot|Data store|Camera model|AI agent|Portfolio site|Command line toolkit/, `${subject} does not embed project-specific text`)
  assert.ok((svg.match(/<(?:path|ellipse|circle|rect|polygon)\b/g) || []).length > 35, `${subject} has detailed vector construction`)
  const rendered = await sharp(Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64')).png().metadata()
  assert.equal(rendered.width, 1200)
  assert.equal(rendered.height, 600)
  outputs.push(uri)
 }

 assert.equal(new Set(outputs).size, examples.length, 'different subjects produce different illustrations')
 assert.notEqual(artwork(examples[0][1], 0), artwork(examples[0][1], 1), 'index varies the palette')
 assert.equal(artwork(null, 0), artwork({}, 0), 'missing project fields safely use the generic artwork')
 assert.ok(artwork({title:'x'.repeat(100000)}, Infinity).length < 20000, 'large user text does not inflate artwork or resource work')
 assert.match(Buffer.from(artwork({title:'Robot'}, 0).split(',')[1], 'base64').toString(), /Robotics illustration/)
 assert.match(Buffer.from(artwork({title:'Private Name', category:'other'}, 0).split(',')[1], 'base64').toString(), /Software-architecture illustration/)
 console.log(JSON.stringify({subjects:examples.map(([subject])=>subject),rendered:outputs.length,aspect:'2:1',offline:'passed'}))
})().catch(error => { console.error(error); process.exitCode = 1 })
