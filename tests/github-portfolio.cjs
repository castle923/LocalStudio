'use strict'
const assert = require('node:assert/strict')
const { test, after } = require('node:test')
const { Readable } = require('node:stream')
const { EventEmitter } = require('node:events')
const fs = require('node:fs')
const path = require('node:path')
const https = require('node:https')
const dns = require('node:dns').promises

const base = path.join(process.env.LOCALAPPDATA, 'LocalStudio', 'public-checks')
fs.mkdirSync(base, { recursive: true })
const scratch = fs.mkdtempSync(path.join(base, 'github-portfolio-'))
process.env.LOCALSTUDIO_DATA = scratch
const { readRepository } = require('../core/github-portfolio.cjs')
after(() => {
 if (path.dirname(scratch) === base && path.basename(scratch).startsWith('github-portfolio-')) fs.rmSync(scratch, { recursive: true, force: true })
})

const root = 'https://github.com/example/demo'
const endpoint = '/repos/example/demo'
const repo = { full_name: 'Example/demo', name: 'demo', private: false, visibility: 'public', description: '공개 GitHub 설명입니다.', language: 'TypeScript' }
const reply = (value, status = 200, headers = {}) => ({ status, value, headers })
const md = (source, html_url = 'https://github.com/Example/demo/blob/main/README.md') =>
 reply({ html_url, encoding: 'base64', content: Buffer.from(source).toString('base64') })

function requests(t, routes, address = '8.8.8.8') {
 const visited = []
 t.mock.method(dns, 'lookup', async (host, options) => {
  assert.equal(host, 'api.github.com')
  assert.deepEqual(options, { family: 4, all: true })
  return [{ address, family: 4 }]
 })
 t.mock.method(https, 'get', (url, options, onResponse) => {
  assert.equal(url.origin, 'https://api.github.com')
  assert.equal(options.headers.Accept, 'application/vnd.github+json')
  assert.doesNotMatch(Object.keys(options.headers).join(' '), /authorization|cookie/i)
  options.lookup(url.hostname, {}, (err, pinned, family) => {
   assert.equal(err, null)
   assert.equal(pinned, address)
   assert.equal(family, 4)
  })
  const key = url.pathname + url.search, item = routes[key]
  assert.ok(item, 'unexpected outbound API request: ' + key)
  visited.push(key)
  const request = new EventEmitter()
  request.destroy = error => request.emit('error', error)
  queueMicrotask(() => {
   if (item.error) return request.emit('error', item.error)
   const response = Readable.from([Buffer.from(item.raw ?? JSON.stringify(item.value))])
   Object.assign(response, { statusCode: item.status, headers: { 'content-type': 'application/json', ...item.headers } })
   onResponse(response)
  })
  return request
 })
  return visited
}

test('구조화된 README 개요와 한국어 기능 및 사용 언어, 각 리소스를 한 번씩 요청', async t => {
 const lines = [
  '# 데모', '[![Build](https://untrusted.invalid/badge.svg)](https://untrusted.invalid)',
  '[English](README.en.md) | [한국어](README.md)', '## 프로젝트 소개',
  '장치 검사 기록을 정리하고 작업자가 불량품 위치를 확인하는 오프라인 도구입니다.',
  '## 주요 기능', '- 웹에서 검사 이력을 [비교합니다](https://bad.invalid) 및 **결과를 저장합니다**.',
  '  - 하위 구현 구성은 요약에서 제외합니다.', '1. 로컬에서 `SQLite` 통계 확인',
  '## 설치', '- npm install demo', '## 면책 조항', '- 제품으로 쓰지 마세요.', '<script>alert(1)</script>',
 ]
 const seen = requests(t, { [endpoint]: reply(repo), [endpoint + '/readme']: md(lines.join('\n')),
  [endpoint + '/languages']: reply({ CSS: 400, TypeScript: 10000, Python: 3100, '<script>': 999, Unknown: -1 }) })
 const out = await readRepository(root + '/')
 assert.deepEqual(seen.slice().sort(), [endpoint, endpoint + '/languages', endpoint + '/readme'])
 assert.equal(out.url, 'https://github.com/Example/demo')
 assert.equal(out.kind, 'repo')
 assert.equal(out.title, 'demo')
 assert.equal(out.summary, lines[4])
 assert.deepEqual(out.features, ['웹에서 검사 이력을 비교합니다 및 결과를 저장합니다.', '로컬에서 SQLite 통계 확인'])
 assert.deepEqual(out.languages, ['TypeScript', 'Python', 'CSS'])
 assert.equal(out.readmeUrl, 'https://github.com/Example/demo/blob/main/README.md')
 assert.equal(out.source.summary, 'readme')
 assert.deepEqual(out.warnings, [])
})

test('중문 개요와 프랑스어 기능 표, 검증되지 않은 README 링크 제외', async t => {
 requests(t, { [endpoint]: reply(repo), [endpoint + '/readme']: md([
  '# demo', '## 概述', '这是用于验收机器人导航及调度功能的本地运行工具。',
  '## Fonctionnalités', '| Fonction | Détail |', '| --- | --- |',
  '| Locomotion | Affiche la position |', '| Cycle | [Compare](https://else.invalid/path) |',
  '## Licence', '- These terms are not capabilities', '<script>secret()</script>',
 ].join('\n'), 'https://else.invalid/example/demo/blob/main/README.md'),
 [endpoint + '/languages']: reply({}) })
 const out = await readRepository(root)
 assert.match(out.summary, /机器人/)
 assert.deepEqual(out.features, ['Locomotion · Affiche la position', 'Cycle · Compare'])
 assert.equal(out.readmeUrl, '')
 assert.deepEqual(out.languages, ['TypeScript'])
})

test('README 404와 빈 저장소, 요청 한도와 부분 오류 처리', async t => {
 requests(t, { [endpoint]: reply({ ...repo, description: '', language: null }),
  [endpoint + '/readme']: reply({}, 404), [endpoint + '/languages']: reply({}) })
 const empty = await readRepository(root)
 assert.equal(empty.summary, '')
 assert.deepEqual([empty.features, empty.languages, empty.warnings], [[], [], []])
 t.mock.restoreAll()
 requests(t, { [endpoint]: reply(repo), [endpoint + '/readme']: reply({}, 403, { 'x-ratelimit-remaining': '0' }),
  [endpoint + '/languages']: { error: Object.assign(new Error('abort'), { name: 'AbortError' }) } })
 const partial = await readRepository(root)
 assert.equal(partial.summary, repo.description)
 assert.equal(partial.source.summary, 'metadata')
 assert.deepEqual(partial.languages, ['TypeScript'])
 assert.equal(partial.warnings.length, 2)
 assert.ok(partial.warnings.some(message => /README.*한도/.test(message)))
 assert.ok(partial.warnings.some(message => /사용 언어.*초과/.test(message)))
})

test('기능 목록이 없는 소개에서 근거가 있는 문장만 가져오기', async t => {
 const about = '브라우저에서 물류센터를 시뮬레이션하는 도구입니다. Three.js 화면에서 장비 상태와 안전 경보를 확인할 수 있습니다. 승인한 운영 조치는 시뮬레이션에 반영됩니다.'
 requests(t, { [endpoint]: reply(repo), [endpoint + '/readme']: md(['# Demo', about, '## 로컬 실행',
  '터미널에서 npm install을 실행합니다.', '## 프로젝트 자료', '- 관련 자료'].join('\n')),
 [endpoint + '/languages']: reply({ HTML: 20 }) })
 const out = await readRepository(root)
 assert.equal(out.summary, about)
 assert.deepEqual(out.features, ['Three.js 화면에서 장비 상태와 안전 경보를 확인할 수 있습니다.', '승인한 운영 조치는 시뮬레이션에 반영됩니다.'])
})

test('사용자·조직 공개 목록 페이지와 비공개·다른 소유자 필터링', async t => {
 const user = '/users/example/repos?type=owner&sort=updated&direction=desc&per_page=30&page=2'
 const org = '/orgs/example/repos?type=public&sort=updated&direction=desc&per_page=30&page=1'
 const seen = requests(t, {
  [user]: reply([repo, { ...repo, private: true }, { ...repo, full_name: 'other/demo' }], 200, { link: '<https://untrusted.invalid/link>; rel="next"' }),
  [org]: reply([repo]),
 })
 assert.deepEqual(await readRepository('https://github.com/example', 2), { kind: 'account',
  url: 'https://github.com/example', repositories: [{ url: 'https://github.com/Example/demo', title: 'demo', summary: repo.description }],
  page: 2, hasMore: true })
 assert.equal((await readRepository('https://github.com/orgs/example/')).hasMore, false)
 assert.deepEqual(seen, [user, org])
})

test('외부 호스트·인증·하위 경로·쿼리 및 잘못된 페이지를 DNS 호출 전에 거절', async t => {
 const lookup = t.mock.method(dns, 'lookup', async () => { throw Error('DNS should not run') })
 for (const url of ['http://github.com/example/demo', root + '?token=ABC', root + '#admin', 'https://github.com.evil.test/example/demo',
  'https://user:secret@github.com/example/demo', 'https://github.com:8443/example/demo', 'https://github.com/example/%2e%2e',
  root + '/blob/main/README.md', 'https://github.com/example//demo', 'https://github.com/example/../demo']) {
  await assert.rejects(readRepository(url), /GitHub|github.com/)
 }
 await assert.rejects(readRepository('https://github.com/example', -1), /페이지/)
 assert.equal(lookup.mock.callCount(), 0)
})

test('공인 IPv4 제한 및 외부 리디렉션 거절', async t => {
 const denied = requests(t, {}, '127.0.0.1')
 await assert.rejects(readRepository(root), /공개 IPv4/)
 assert.equal(denied.length, 0)
 t.mock.restoreAll()
 const moved = requests(t, { [endpoint]: reply({}, 301, { location: 'https://else.invalid/private' }) })
 await assert.rejects(readRepository(root), /주소가 바뀌었습니다/)
 assert.deepEqual(moved, [endpoint])
})

test('404·비공개·요청 한도·큰 응답 거절과 추가 요청 제한', async t => {
 for (const [response, pattern] of [
  [reply({}, 404), /찾을 수 없습니다/], [reply({ ...repo, private: true }), /공개 GitHub 저장소만/], [reply({}, 429), /요청 한도/],
  [reply({ message: 'x'.repeat(525000) }), /응답 크기/],
  [{ status: 200, raw: '<html>', headers: { 'content-type': 'text/html' } }, /JSON 형식/],
 ]) {
  const seen = requests(t, { [endpoint]: response })
  await assert.rejects(readRepository(root), pattern)
  assert.deepEqual(seen, [endpoint])
  t.mock.restoreAll()
 }
})

test('복사한 GitHub 탭·클론 주소도 같은 공개 API로 조회한다', async t => {
 const personal='/users/example/repos?type=owner&sort=updated&direction=desc&per_page=30&page=1'
 const org='/orgs/example/repos?type=public&sort=updated&direction=desc&per_page=30&page=1'
 const seen=requests(t,{[personal]:reply([]),[org]:reply([]),[endpoint]:reply(repo),[endpoint+'/readme']:reply({},404),[endpoint+'/languages']:reply({})})
 for(const url of ['https://github.com/example?tab=repositories','https://github.com/orgs/example/repositories']){
  assert.equal((await readRepository(url)).kind,'account')
 }
 assert.equal((await readRepository(root+'.git')).title,'demo')
 assert.ok(seen.includes(personal)&&seen.includes(org)&&seen.includes(endpoint))
})

test('명시적으로 지정한 공개 URL 실제 확인', { skip: !process.env.LOCALSTUDIO_TEST_GITHUB_URL }, async () => {
 const out = await readRepository(process.env.LOCALSTUDIO_TEST_GITHUB_URL)
 if (out.kind === 'account') assert.ok(Array.isArray(out.repositories))
 else assert.ok(out.title && out.url && Array.isArray(out.features) && Array.isArray(out.languages))
 console.log(JSON.stringify(out))
})
