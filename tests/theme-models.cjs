'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { performance } = require('node:perf_hooks')

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'localstudio-theme-models-'))
process.env.LOCALSTUDIO_DATA = root
const ai = require('../ai/index.cjs')
const models = ['qwen3:4b-instruct', 'qwen3:14b']
const fixtures = [{
  id: 'robot-telemetry',
  brief: '창고 순찰 훈련용 모의 관제 화면. 장비 위치를 0.1초마다 기록하고 8대의 경로를 보여준다. 실물에는 적용하지 않았다. 장비 경로가 교차하지 않도록 궤도를 나누는 인상을 준다.',
  styleId: 'linear', layout: 'split', motif: 'orbit',
  colors: ['#092c36', '#f1f8f7', '#62d8c6', '#a9c7ff'], checks: ['0.1초', '8대', '모의']
}, {
  id: 'public-archive',
  brief: '동네 기록관의 오프라인 찾기 시범 프로젝트. 동의받은 사진 36장을 분류하고 연도 3개로 검색할 수 있다. 지역 방문자를 위한 시범이며 회원 수와 이용 실적은 아직 없다. 지역의 기록이 피어나는 인상을 준다.',
  styleId: 'airbnb', layout: 'editorial', motif: 'bloom',
  colors: ['#f9f3e6', '#34241e', '#a24232', '#28574e'], checks: ['36장', '연도', '3개']
}]

const paletteKeys = ['background', 'foreground', 'accent', 'secondary']
function promptFor(fixture) {
  return [
    '당신은 한국어 포트폴리오 편집자입니다. 아래의 합성 원문에만 근거해 한국어 요약과 디자인을 제안하세요. JSON 객체 하나만 출력하세요.',
    '원문: ' + fixture.brief,
    'name은 한국어 테마명, headline은 한국어 제목, intro는 원문에서 검증 가능한 기능과 수치를 모두 담은 한국어 소개 두 문장입니다.',
    '사용자 역할, 실제 운영, 이용 실적 등 제공되지 않은 사실을 추측하지 마세요. 소개는 아래 숫자와 사실을 그대로 보존하세요: ' + fixture.checks.join(', '),
    ['styleId=' + fixture.styleId, 'layout=' + fixture.layout, 'motif=' + fixture.motif, ...paletteKeys.map((key, i) => key + '=' + fixture.colors[i])].join(', ') + '를 그대로 사용하세요.',
    'speed는 0.3~2, density는 정수 24~120, seed는 정수 1~9999, layers는 1~3개 배열입니다. 각 배열 항목의 키는 x,y,size,tilt,count이며 x와 y는 0~100, size는 10~100, tilt는 -90~90, count는 3~32 정수입니다.',
    '키는 name,headline,intro,styleId,layout,motif,background,foreground,accent,secondary,speed,density,seed,layers만 주세요.'
  ].join('\n')
}

const inRange = (n, low, high) => typeof n === 'number' && Number.isFinite(n) && n >= low && n <= high
const keysAre = (value, keys) => value && Object.keys(value).sort().join(' ') === [...keys].sort().join(' ')
function score(value, fixture) {
  const valid = {
    schema: keysAre(value, ['name','headline','intro','styleId','layout','motif',...paletteKeys,'speed','density','seed','layers']) &&
      ['name','headline','intro'].every(k => typeof value[k] === 'string' && /[가-힣]/.test(value[k])) &&
      paletteKeys.every(key => typeof value[key] === 'string' && /^#[\da-f]{6}$/i.test(value[key])) &&
      inRange(value.speed,.3,2) && Number.isInteger(value.density) && inRange(value.density,24,120) &&
      Number.isInteger(value.seed) && inRange(value.seed,1,9999) && Array.isArray(value.layers) &&
      value.layers.length >= 1 && value.layers.length <= 3 && value.layers.every(layer =>
        keysAre(layer,['x','y','size','tilt','count']) && inRange(layer.x,0,100) && inRange(layer.y,0,100) &&
        inRange(layer.size,10,100) && inRange(layer.tilt,-90,90) && Number.isInteger(layer.count) && inRange(layer.count,3,32)),
    design: ['styleId','layout','motif'].every(key => value[key] === fixture[key]) &&
      paletteKeys.every((key,i) => value[key] === fixture.colors[i]),
    factMarkers: Object.fromEntries(fixture.checks.map(marker => [marker, String(value.intro).includes(marker)]))
  }
  return valid
}

const resources = []
function context(id, { controller = new AbortController(), progress } = {}) {
  const dir = path.join(root, id)
  fs.mkdirSync(dir)
  const entries = []
  return {
    dir, entries, signal: controller.signal,
    progress(percent,message) {
      entries.push({ percent, message, time: new Date().toISOString() })
      progress?.(percent)
    },
    resource(entry) { resources.push({ job:id, ...entry }) }
  }
}

async function main() {
  const state = ai.status()
  assert.deepEqual(state.portfolioModels.map(item => item.id), models)
  assert.ok(state.portfolioModels.every(item => typeof item.ready === 'boolean' && item.label))
  const unknown = context('unknown')
  await assert.rejects(ai.run('text',{ prompt:'프로젝트 설명',model:'other:latest',structured:true },unknown),/사용 가능한/)
  await assert.rejects(ai.run('text',{ prompt:'프로젝트 설명',structured:true },unknown),/사용 가능한/)
  for (const schema of [null, [], 'json']) {
    await assert.rejects(ai.run('text',{prompt:'프로젝트 설명',model:models[0],structured:true,schema},unknown),/스키마를 확인/)
  }
  assert.equal(resources.length,0)
  const missing = context('missing')
  // Suppress this model's manifest and verify the worker is never started.
  const readFileSync=fs.readFileSync
  fs.readFileSync=function(file,...args) {
    if (typeof file==='string' && file.endsWith(path.join('qwen3','14b'))) throw Object.assign(Error('not present'),{code:'ENOENT'})
    return readFileSync.call(this,file,...args)
  }
  try {
    assert.equal(ai.status().portfolioModels[1].ready,false)
    await assert.rejects(ai.run('text',{ prompt:'프로젝트 설명',model:models[1] },missing),/준비되지/)
  } finally { fs.readFileSync=readFileSync }
  assert.equal(resources.length,0)
  if (process.env.LOCALSTUDIO_COMPARE_THEME_MODELS!=='1') return
  const schema = require('../core/theme-job.cjs').schema(['linear','airbnb','stripe'])

  assert.ok(state.portfolioModels.every(item => item.ready),'two existing models required for the live comparison')
  const results=[]
  const start=new Date().toISOString()
  const compare=(model,fixture)=>model.replace(':','-')+'-'+fixture.id
  for (const fixture of fixtures) {
    for (const model of models) {
      const current=context(compare(model,fixture))
      const prompt=promptFor(fixture)
      const began=performance.now()
      try {
        const output=await ai.run('text',{ prompt,model,structured:true,schema },current)
        assert.equal(output.model,model)
        const raw=JSON.parse(output.text)
        results.push({ fixture:fixture.id, model, wallMs:Math.round(performance.now()-began), ...output,
          scores:score(raw,fixture), progress:current.entries })
      } catch(error) {
        results.push({ fixture:fixture.id, model, wallMs:Math.round(performance.now()-began),
          error:error.message, progress:current.entries })
      }
    }
  }
  const plain=await ai.run('text',{ prompt:'“로컬 기록관”과 “자료 검색”을 포함하는 짧은 한국어 제목 한 줄만 써 주세요.', model:models[1] },context('plain'))
  assert.equal(plain.model,models[1])
  assert.match(plain.text,/[가-힣]/)
  const controller=new AbortController()
  const cancel=context('cancel',{ controller,progress:percent=>{ if(percent===22) controller.abort() } })
  await assert.rejects(ai.run('text',{ prompt:promptFor(fixtures[0]),model:models[0],structured:true,schema },cancel),{name:'AbortError'})
  await ai.close()
  const started=resources.filter(entry=>entry.status==='started')
  for(const entry of started){
    assert.ok(entry.pid&&resources.some(other=>other.status==='closed'&&entry.pid===other.pid&&entry.job===other.job))
    assert.throws(()=>process.kill(entry.pid,0),{code:'ESRCH'})
  }
  const report={ start, finish:new Date().toISOString(), models:state.portfolioModels, schema,
    fixtures:fixtures.map(fixture=>({...fixture,prompt:promptFor(fixture)})),
    results, plain, cancellation:{aborted:controller.signal.aborted,progress:cancel.entries}, resources }
  const evidence=process.env.LOCALSTUDIO_THEME_MODEL_EVIDENCE
  if(evidence) fs.writeFileSync(evidence,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({ results:results.map(({fixture,model,wallMs,scores,error,stats})=>({fixture,model,wallMs,scores,error,stats})),
    resources:started.map(entry=>({pid:entry.pid,kind:entry.kind})),plain,cancelled:controller.signal.aborted },null,2))
  assert.ok(results.every(result=>!result.error),'all four model outputs must have been received')
}

main().catch(error=>{ console.error(error);process.exitCode=1 }).finally(()=>{
  if(path.dirname(root)===os.tmpdir()&&path.basename(root).startsWith('localstudio-theme-models-')) fs.rmSync(root,{recursive:true,force:true})
})
