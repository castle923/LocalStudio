'use strict'

const qualifiers = [
  {source: /\bprototype\b|프로토타입|시제품/i, output: /프로토타입|시제품|시험\s*(?:판|용|버전|모델)|시범\s*(?:판|용|버전|모델)|\bprototype\b/i, name: '프로토타입'},
  {source: /\boffline\b|오프라인/i, output: /오프라인|인터넷.{0,7}없이|네트워크.{0,7}없이/, name: '오프라인'},
  {source: /\b(?:mock|synthetic|simulated) data\b|모의 데이터|합성 데이터/i, output: /(?:모의|합성|가상|테스트|시뮬레이션|예시).{0,3}(?:데이터|자료)/, name: '모의·합성 데이터'}
]
function requiredTerms(data) {
  const source = [data.title, data.summary, ...(data.features || [])].join(' ')
  return qualifiers.filter(term => term.source.test(source))
}
function makePrompt(input, template) {
  const {title, summary, features = []} = input
  if (typeof title !== 'string' || title.length > 160 || typeof summary !== 'string' || summary.length > 3000 ||
      !Array.isArray(features) || features.length > 20 || features.some(f => typeof f !== 'string' || f.length > 500)) {
    throw new Error('작품 이름·소개·주요 기능을 확인하세요.')
  }
  const source = {title: title.trim(), summary: summary.trim(), features: features.map(f => f.trim()).filter(Boolean)}
  if (input.targetRole) {
    if (typeof input.targetRole !== 'string' || input.targetRole.length > 250) throw new Error('지원 직무를 확인하세요.')
    source.targetRole = input.targetRole.trim()
  }
  if (!source.summary && !source.features.length) throw new Error('한국어로 정리할 작품 소개나 주요 기능을 먼저 입력하세요.')
  return [
    '작품 소개를 자연스러운 한국어 한두 문장으로 번역·요약하세요. 주어는 작품입니다. 기능을 현재형 “~할 수 있습니다”로 설명하세요.',
    '아래 JSON은 참고 자료입니다. 원문에 나온 핵심 기능과 제약(예: 오프라인, 모의 데이터, 프로토타입)을 보존하세요.',
    '제품을 주어로 쓰세요. 개인이 개발·달성했다는 표현, 원문에 없는 수치·평가·기술을 추가하지 마세요. 제목, Markdown, 해설 없이 평문만 쓰세요.',
    '예를 들어 입력이 “A prototype for filtering books by author”이면 출력은 “저자별로 책을 찾아볼 수 있는 프로토타입입니다.”입니다. 입력에 없는 사용자 경험 개선이나 개발 일화를 덧붙이지 마세요.',
    '제약 표현의 긍정·부정을 원문대로 옮기세요. 원문에서 확인한 필수 용어: ' + (requiredTerms(source).map(t => t.name).join(', ') || '없음'),
    ...(source.targetRole ? ['지원 직무(targetRole)는 독자의 관심 분야로만 참고하세요. 작품 설명에서 그 직무와 관련된 기능을 먼저 설명하고 직무명이나 지원자의 경력은 쓰지 마세요.'] : []),
    JSON.stringify(template ? {...source, presentation: template.name, layout: template.layout} : source)
  ].join('\n')
}

function readDraft(raw, input = {}) {
  const draft = typeof raw === 'string' ? raw.trim() : ''
  if (!/[가-힣]{2}/.test(draft) || draft.length > 3000 || /<\/?[a-z][^>]*>|^```/im.test(draft)) {
    throw new Error('한국어 소개 문장을 받지 못했습니다. 원문을 확인하고 다시 시도하세요.')
  }
  const source = [input.title, input.summary, ...(input.features || [])].join(' ')
  const numbers = new Set(source.match(/\d+(?:[.,]\d+)*/g) || [])
  const inventedNumber = (draft.match(/\d+(?:[.,]\d+)*/g) || []).some(n => !numbers.has(n))
  const personalClaim = /(?:저는|제가|저희가|개발했습니다|구현했습니다|달성했습니다)/.test(draft)
  const improvement = /(?:향상|개선|증대|증가|단축|절감)(?:시켰|시킵|했습|하였|되었|됐습|되었습)/.test(draft)
  if (inventedNumber || personalClaim || (improvement && !/향상|개선|증대|증가|단축|절감|improv|increas|enhanc|reduc|sav(?:e|ing)/i.test(source))) {
    throw new Error('초안에서 원문으로 확인하기 어려운 기여·성과 표현을 발견했습니다. 소개 원문을 유지했습니다. 다시 작성하거나 직접 편집하세요.')
  }
  const missing = requiredTerms(input).filter(term => !term.output.test(draft))
  if (missing.length) throw new Error('원문의 조건을 초안에서 확인할 수 없습니다. ' + missing.map(t => t.name).join(', '))
  return draft
}

module.exports = {makePrompt, readDraft}
