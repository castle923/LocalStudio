'use strict'

const https = require('node:https')
const dns = require('node:dns').promises
const { path, studio } = require('./paths.cjs')
const { public4 } = require('./import.cjs')
const { lexer } = require(path.join(studio, 'open-design', 'node_modules', '.pnpm', 'node_modules', 'marked'))

const ownerPattern = /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i
const repoPattern = /^[a-z0-9._-]{1,100}$/i
const apiHost = 'api.github.com'
const maxBytes = 512 * 1024
const pageSize = 30

function githubAddress(input) {
 if(typeof input!=='string')throw Error('공개 GitHub 주소를 입력하세요.')
 const address=input.trim()
   .replace(/^(https:\/\/github\.com\/[a-z0-9-]+)\/?\?tab=repositories$/i,'$1')
   .replace(/^(https:\/\/github\.com\/orgs\/[a-z0-9-]+)\/repositories\/?$/i,'$1')
   .replace(/^(https:\/\/github\.com\/[a-z0-9-]+\/[a-z0-9._-]+?)(?:\.git\/?|\/?#readme)$/i,'$1')
 const rest = /^https:\/\/github\.com\/([a-z0-9._-]+(?:\/[a-z0-9._-]+)?)\/?$/i.exec(address)
 if (!rest) throw new Error('https://github.com/소유자 또는 https://github.com/소유자/저장소 주소를 입력하세요.')
 const [first, second] = rest[1].split('/')
 if (first.toLowerCase() === 'orgs' && second && ownerPattern.test(second)) return { owner: second, account: 'orgs', url: 'https://github.com/orgs/' + second }
 if (!ownerPattern.test(first) || second && (!repoPattern.test(second) || /^\.+$/.test(second))) throw new Error('GitHub 소유자 또는 저장소 이름이 올바르지 않습니다.')
 return { owner: first, repo: second, account: second ? '' : 'users', url: 'https://github.com/' + rest[1] }
}

function failure(status, headers) {
 if (status === 404) return Object.assign(new Error('공개 저장소 또는 계정을 찾을 수 없습니다.'), { status })
 if (status === 429 || status === 403 && (headers['x-ratelimit-remaining'] === '0' || headers['retry-after'])) {
  return Object.assign(new Error('GitHub 요청 한도에 도달했습니다. 잠시 뒤 다시 시도하세요.'), { status, rateLimited: true })
 }
 if (status >= 300 && status < 400) return new Error('GitHub 주소가 바뀌었습니다. 현재 표시되는 공개 주소를 사용하세요.')
 return Object.assign(new Error('GitHub에서 공개 자료를 읽지 못했습니다. HTTP ' + status), { status })
}

async function apiClient() {
 let addrs
 try { addrs = await dns.lookup(apiHost, { family: 4, all: true }) }
 catch { throw new Error('GitHub 공개 API에 연결할 수 없습니다. 네트워크를 확인하세요.') }
 if (!addrs.length || !addrs.every(x => public4(x.address))) throw new Error('GitHub가 공개 IPv4 주소로 확인되지 않았습니다.')
 const address = addrs[0].address
 return endpoint => new Promise((resolve, reject) => {
  const req = https.get(new URL(endpoint, 'https://' + apiHost), {
   family: 4, autoSelectFamily: false,
   lookup: (_, options, callback) => options.all ? callback(null, [{ address, family: 4 }]) : callback(null, address, 4),
   headers: { 'User-Agent': 'LocalStudio public GitHub portfolio', Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
   signal: AbortSignal.timeout(12000),
  }, res => {
   if (res.statusCode !== 200) { res.resume(); return reject(failure(res.statusCode, res.headers)) }
   if (!/^application\/(?:json|vnd\.github\+json)(?:\s*;|$)/i.test(res.headers['content-type'] || '')) {
    res.resume()
    return reject(new Error('GitHub가 JSON 형식의 공개 자료를 반환하지 않았습니다.'))
   }
   const parts = []
   let bytes = 0
   const oversized = () => Object.assign(new Error('GitHub 응답 크기가 512 KiB를 넘었습니다.'), { code: 'RESPONSE_LIMIT' })
   res.on('error', reject)
   if (Number(res.headers['content-length']) > maxBytes) return req.destroy(oversized())
   res.on('data', part => {
    bytes += part.length
    if (bytes > maxBytes) req.destroy(oversized())
    else parts.push(part)
   })
   res.on('end', () => {
    try { resolve({ value: JSON.parse(Buffer.concat(parts).toString('utf8')), link: res.headers.link || '' }) }
    catch { reject(new Error('GitHub JSON 응답을 읽을 수 없습니다.')) }
   })
  })
  req.on('error', err => reject(err.code === 'RESPONSE_LIMIT' ? err :
   new Error(err.name === 'AbortError' ? 'GitHub 응답 시간이 초과되었습니다.' : 'GitHub 공개 API에 연결할 수 없습니다.')))
 })
}

const tidy = input => typeof input === 'string' ? input
 .replace(/<[^>\n]*>/g, ' ').replace(/\b(?:https?:\/\/|www\.)[^\s<>]+/gi, '')
 .replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim() : ''
const headingAbout = /\b(?:overview|introduction|about|what (?:is|it does)|presentaci[oó]n|überblick|vis[aã]o geral|обзор)\b|개요|프로젝트 소개|소개$|项目简介|概述|简介|プロジェクト概要|概要/i
const headingFeatures = /\b(?:features?|capabilities|highlights|key functionality|fonctionnalit[eé]s|funciones|funktionen|funcionalidades|recursos|caracter[ií]sticas|possibilit[eé]s|funzionalit[aà])\b|주요 기능|핵심 기능|기능$|특징|功能|特性|特色|機能|特徴|機能紹介|возможност/i
const headingExcluded = /\b(?:install(?:ation)?|setup|quick.?start|requirements|prerequisites|usage|configuration|examples|tutorial|getting started|roadmap|demo|preview|screenshot|licen[sc]e|credits|contribut|changelog|disclaimer|warning|acknowledg|troubleshoot|support|table of contents|contents|language|documentation)\w*|설치|요구 사항|시작하기|사용법|실행 방법|로컬 실행|프로젝트 자료|참고 자료|예제|스크린샷|개발 안내|기여|약관|면책|목차|라이선스|주의|安装|使用说明|免责声明|目录|许可|套件|貢献|インストール|使い方|ライセンス|免責/i
const weakLine = /^(?:[-–—:·\s]+|(?:en|ko|ja|zh|english|korean|한국어|日本語|简体中文|繁體中文)[\s|·/⭐🌐—–_-]*)+$|^(?:\p{Extended_Pictographic}\s*)?(?:\*+)?(?:disclaimer\b|warning\b|note\b|attention\b|important\b|참고\s*[:：]|주의\s*[:：]|면책\s*[:：]|免责声明|仅供学习|免責|for (?:educational|research) purposes|(?:npm|pnpm|yarn|bun|pip) (?:install|add)|git clone|docker (?:run|compose))/iu
const rawText = tokens => (tokens || []).map(token => {
 if (['image', 'html'].includes(token.type)) return ' '
 if (token.type === 'br') return ' '
 if (token.tokens) return rawText(token.tokens)
 if (token.type === 'escape') return token.text
 if (token.type === 'text' || token.type === 'codespan') return token.text || ''
 return ''
}).join('')
const entities = text => text.replace(/&(?:amp|quot|apos|lt|gt|#39|nbsp);/g, key =>
 ({ '&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>', '&#39;': "'", '&nbsp;': ' ' })[key])
const tokenText = token => tidy(entities(rawText(token.tokens)))
const paragraphs = tokens => tokens.filter(t => t.type === 'paragraph' || t.type === 'text')
 .map(tokenText).filter(Boolean)
const useful = (s, length) => !!s && s.length >= length && /[\p{L}\p{N}]/u.test(s) && !weakLine.test(s)
function bounded(s, length) {
 if (s.length <= length) return s
 const excerpt = Array.from(s).slice(0, length - 1).join('')
 const complete = excerpt.match(/^([\s\S]*[.!?。！？])(?:\s|$)/u)
 if (complete && complete[1].length >= 20) return complete[1].trim()
 return (excerpt.replace(/\s+\S*$/u, '').trim() || excerpt) + '…'
}
const capabilitySentence = /\b(?:can|supports?|displays?|tracks?|provides?|exports?|imports?|visualizes?|generates?|automates?|renders?|analy[sz]es?|records?|simulates?)\b|할 수 있|지원|시각화|시뮬레이션|분석|생성|렌더|확인|반영|내보내|가져오|비교|저장|검증|適用|提供|生成|支持|可视化|记录|機能|作成|対応/i
const sentences = new Intl.Segmenter('ko', { granularity: 'sentence' })

function readmeSections(markdown, projectName) {
 if (!markdown) return { summary: '', features: [] }
 // Only read a bounded prefix. Tokenize Markdown without rendering or executing it.
 const tokens = lexer(markdown.slice(0, 96 * 1024), { gfm: true })
 const outline = [], overview = [], top = [], features = []
 const addFeature = (text) => {
  const line = bounded(text, 230)
  if (features.length < 8 && useful(line, 6) && !features.some(x => x.toLowerCase() === line.toLowerCase())) features.push(line)
 }
 for (const token of tokens) {
  if (token.type === 'heading') {
   const title = tokenText(token)
   while (outline.length && outline.at(-1).depth >= token.depth) outline.pop()
   const parent = outline.at(-1)?.section
   const section = token.depth > 1 && headingExcluded.test(title) ? 'skip' : headingFeatures.test(title) ? 'features' :
    headingAbout.test(title) ? 'overview' : parent || (token.depth === 1 ? 'top' : 'other')
   outline.push({ depth: token.depth, section })
   continue
  }
  const active = outline.at(-1)?.section || 'top'
  if (active === 'skip') continue
  if (token.type === 'paragraph' || token.type === 'blockquote') {
   const lines = token.type === 'blockquote' ? paragraphs(token.tokens || []) : [tokenText(token)]
   for (const line of lines) {
    if (active === 'features') addFeature(line)
    else if ((active === 'overview' || active === 'top') && useful(line, 16) && line !== projectName) {
     const candidate = bounded(line, 460)
     if (active === 'overview') overview.push(candidate)
     else top.push(candidate)
    }
   }
  } else if (active === 'features' && token.type === 'list') {
   for (const listItem of token.items) addFeature(paragraphs(listItem.tokens || []).join(' '))
  } else if (active === 'features' && token.type === 'table') {
   for (const row of token.rows) addFeature(row.map(tokenText).filter(Boolean).join(' · '))
  }
 }
 const summary = overview[0] || top[0] || ''
 if (!features.length && summary) {
  for (const part of [...sentences.segment(summary)].slice(1)) {
   const line = part.segment.trim()
   if (capabilitySentence.test(line)) addFeature(line)
  }
 }
 return { summary, features }
}

function readmeLink(readme, root) {
 if (typeof readme?.html_url !== 'string') return ''
 try {
  const u = new URL(readme.html_url)
  return u.protocol === 'https:' && u.hostname === 'github.com' && !u.port && !u.username && !u.password && !u.search && !u.hash &&
   u.href.toLowerCase().startsWith(root.toLowerCase() + '/blob/') ? u.href : ''
 } catch { return '' }
}
function decodeReadme(readme) {
 if (readme?.encoding !== 'base64' || typeof readme.content !== 'string' || !/^[a-z0-9+/=\r\n]+$/i.test(readme.content)) return ''
 return Buffer.from(readme.content, 'base64').toString('utf8')
}
const canonicalOf = (repo, expected) => typeof repo?.full_name === 'string' &&
 repo.full_name.toLowerCase() === expected.toLowerCase() ? 'https://github.com/' + repo.full_name : ''

async function readRepository(input, page = 1) {
 const ref = githubAddress(input)
 if (ref.account && (!Number.isSafeInteger(Number(page)) || Number(page) < 1 || Number(page) > 1000)) {
  throw new Error('GitHub 목록 페이지 번호는 1부터 1000까지입니다.')
 }
 const get = await apiClient()
 if (ref.account) {
  page = Number(page)
  const kind = ref.account === 'orgs' ? 'public' : 'owner'
  const response = await get('/' + ref.account + '/' + ref.owner + '/repos?type=' + kind + '&sort=updated&direction=desc&per_page=' + pageSize + '&page=' + page)
  if (!Array.isArray(response.value)) throw new Error('GitHub 공개 저장소 목록 형식이 올바르지 않습니다.')
  const repositories = response.value.flatMap(repo => {
   if (!repo || repo.private !== false || repo.visibility && repo.visibility !== 'public' || typeof repo.name !== 'string' ||
      !repoPattern.test(repo.name) || /^\.+$/.test(repo.name)) return []
   const url = canonicalOf(repo, ref.owner + '/' + repo.name)
   return url ? [{ url, title: repo.name, summary: bounded(tidy(repo.description), 460) }] : []
  }).slice(0, pageSize)
  return { kind: 'account', url: ref.url, repositories, page, hasMore: page < 1000 && /;\s*rel\s*=\s*"?next\b/i.test(response.link) }
 }
 const expected = ref.owner + '/' + ref.repo
 const endpoint = '/repos/' + expected
 const { value: metadata } = await get(endpoint)
 const url = canonicalOf(metadata, expected)
 if (!url || metadata.private !== false || metadata.visibility && metadata.visibility !== 'public') throw new Error('공개 GitHub 저장소만 가져올 수 있습니다.')
 const title = typeof metadata.name === 'string' && repoPattern.test(metadata.name) && metadata.name.toLowerCase() === ref.repo.toLowerCase() ? metadata.name : ref.repo
 const warnings = []
 async function optional(suffix, label) {
  try { return (await get(endpoint + suffix)).value }
  catch (err) {
   if (err.status !== 404) warnings.push(label + ' · ' + err.message)
   return null
  }
 }
 const [readme, counts] = await Promise.all([optional('/readme', 'README'), optional('/languages', '사용 언어')])
 const sourceReadme = decodeReadme(readme)
 if (readme && !sourceReadme && readme.size > 0) warnings.push('README · 지원하는 Base64 본문이 없습니다.')
 let extracted = { summary: '', features: [] }
 try { extracted = readmeSections(sourceReadme, title) }
 catch { warnings.push('README · 본문 구조를 읽지 못했습니다.') }
 const { summary: fromReadme, features } = extracted
 const description = bounded(tidy(metadata.description), 460)
 const summary = fromReadme || description
 const languages = counts && typeof counts === 'object' && !Array.isArray(counts)
  ? Object.entries(counts).filter(([name, bytes]) => Number.isFinite(bytes) && bytes > 0 && /^[\p{L}\p{N} .+#_-]{1,50}$/u.test(name))
   .sort((left, right) => right[1] - left[1]).slice(0, 12).map(([name]) => name)
  : []
 const mainLanguage = tidy(metadata.language)
 if (!languages.length && /^[\p{L}\p{N} .+#_-]{1,50}$/u.test(mainLanguage)) languages.push(mainLanguage)
 return { kind: 'repo', url, title, summary, features, languages, readmeUrl: readmeLink(readme, url), warnings,
  source: { summary: fromReadme ? 'readme' : description ? 'metadata' : '', readAt: new Date().toISOString() } }
}

module.exports = { readRepository }
