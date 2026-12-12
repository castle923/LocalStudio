'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { portfolioPdf } = require('../core/showcase-pdf.cjs')
const { normalize } = require('../core/portfolio.cjs')

async function main() {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-showcase-pdf-test-'))
  process.env.LOCALSTUDIO_DATA = scratch
  const { studio, dep } = require('../core/paths.cjs')
  const { PDFDocument, PDFName } = require(path.join(studio, 'open-design', 'node_modules', '.pnpm', 'node_modules', 'pdf-lib'))
  const { fontCSS } = require('../core/showcase-font.cjs')
  const resources = []
  const context = { resource: entry => resources.push(entry) }
  const build = async (data, images) => PDFDocument.load(await portfolioPdf(data, images, context))
  const fill = '한글로 작성한 시스템의 구성과 검증 방법입니다. '.repeat(100)
  const project = (title, slug, fields) => ({
    title, category: '로봇 시뮬레이션', url: 'https://github.com/example/' + slug,
    summary: '상태 변화와 제어 명령을 비교해 확인할 수 있는 실험 환경을 구성했습니다.',
    languages: ['Python', 'ROS 2'], ...fields
  })
  const data = normalize({
    name: '김정리', headline: '로봇 시뮬레이션 포트폴리오', role: '시뮬레이션 개발',
    email: 'example@example.com', intro: '주행과 센서 실험을 정리했습니다.',
    projects: [
      project('모델 점검 도구', 'model-check', { cover: 'missing.png', goal: '센서 갱신 과정 확인' }),
      project('시설 디지털 트윈', 'facility-twin', {
        featured: true, cover: 'overview.webp', coverAlt: '장치 배치 화면',
        gallery: [{ file: 'scene.webp', alt: '시뮬레이터 관제 화면' }],
        goal: '관제와 모델 상태를 같은 화면에서 확인', role: '실험 모델 작성', approach: '장치를 모델로 변환해 상태와 연결',
        contribution: '상태 표시 추가', validation: '장치 동작 전후 데이터 비교', result: '장치 동작을 표시하는 화면 구현',
        readmeUrl: 'https://example.com/guide', evidenceUrl: 'https://example.com/evidence'
      }),
      project('라이다 점검', 'lidar-check', { validation: '장애물 거리와 반환된 값을 비교' }),
      { title: '자동 주행 구성' }
    ]
  })
  // The renderer validates link protocols even if an internal caller skips normalize().
  data.projects[3].url = 'javascript:alert(1)'
  data.projects[3].evidenceUrl = 'https://test-user:sample@example.com/private'
  try {
    assert.match(fontCSS(), /Noto Sans KR Variable/)
    const mockImage = async (background, sample) => 'data:image/webp;base64,' +
      (await dep('sharp')(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 510"><rect width="900" height="510" fill="' +
        background + '"/><path d="M150 390L340 125 475 350 675 105 810 290" fill="none" stroke="#87ded2" stroke-width="12"/>' +
        '<circle cx="' + sample + '" cy="270" r="38" fill="#f5ab63"/></svg>')).webp().toBuffer()).toString('base64')
    const images = { 'overview.webp': await mockImage('#192b35', 480), 'scene.webp': await mockImage('#213d46', 660) }
    const bytes = await portfolioPdf(data, images, context)
    assert.ok(Buffer.isBuffer(bytes))
    const pdf = await PDFDocument.load(bytes)
    const annotations = page => (page.node.Annots()?.asArray() || []).map(ref => {
      const annotation = pdf.context.lookup(ref)
      return annotation.lookup(PDFName.of('A'))?.lookup(PDFName.of('URI'))?.decodeText()
    }).filter(Boolean)
    assert.equal(pdf.getPageCount(), 2)
    assert.equal(pdf.getTitle(), data.headline)
    const [first, second] = pdf.getPages()
    assert.ok(Math.abs(first.getWidth() - 595.28) < 2 && Math.abs(first.getHeight() - 841.89) < 2)
    assert.deepEqual(new Set(annotations(first)), new Set([data.projects[1].url, data.projects[1].readmeUrl,
      data.projects[1].evidenceUrl, 'mailto:' + data.email]))
    assert.deepEqual(new Set(annotations(second)), new Set([data.projects[0].url, data.projects[2].url, 'mailto:' + data.email]))
    const imagesOn = page => page.node.Resources().lookup(PDFName.of('XObject'))?.entries()
      .filter(([, value]) => pdf.context.lookup(value).dict?.lookup(PDFName.of('Subtype'))?.asString() === '/Image').length || 0
    assert.ok(imagesOn(first) >= 2, 'uploaded cover and gallery both rendered')
    assert.ok(pdf.catalog.lookup(PDFName.of('StructTreeRoot')), 'tagged PDF')

    const stress = normalize({ ...data, headline: fill.slice(0, 160), intro: fill.slice(0, 3000), name: fill.slice(0, 160),
      role: fill.slice(0, 250), email: 'a'.repeat(200) + '@example.com',
      projects: Array.from({ length: 5 }, (_, i) => project(fill.slice(0, 159) + i, 'long-' + i, {
        summary: fill.slice(0, 3000), category: fill.slice(0, 64), role: ('실험 역할 ' + fill).slice(0, 250),
        goal: ('해결 과제 ' + fill).slice(0, 3000), approach: ('구현 방법 ' + fill).slice(0, 3000),
        contribution: ('기여 내용 ' + fill).slice(0, 3000), validation: ('검증 근거 ' + fill).slice(0, 3000),
        result: ('실험 결과 ' + fill).slice(0, 3000),
        languages: [fill.slice(0, 100)], gallery: [{ file: 'scene.webp', alt: fill.slice(0, 500) }]
      })) })
    const stressBytes = await portfolioPdf(stress, images, context)
    const stressPdf = await PDFDocument.load(stressBytes)
    assert.equal(stressPdf.getPageCount(), 3)
    for (const [page, expected] of stressPdf.getPages().map((page, i) => [page, [2, 4, 2][i]])) {
      const refs = page.node.Annots().asArray()
      assert.equal(refs.length, expected)
      for (const ref of refs) {
        const rect = stressPdf.context.lookup(ref).lookup(PDFName.of('Rect')).asArray().map(value => value.asNumber())
        assert.ok(rect[0] >= 0 && rect[1] > 46 && rect[2] <= page.getWidth() && rect[3] <= page.getHeight(), 'link inside content area')
      }
    }
    assert.equal((await build({ projects: [{ title: '기획 단계' }] })).getPageCount(), 1)
    await assert.rejects(portfolioPdf({ projects: [] }), /하나 이상/)
    const controller = new AbortController()
    await assert.rejects(portfolioPdf(data, images, {
      signal: controller.signal,
      resource: entry => {
        resources.push(entry)
        if (entry.status === 'started') controller.abort()
      }
    }), { name: 'AbortError' })
    await assert.rejects(portfolioPdf(data, images, { signal: controller.signal }), { name: 'AbortError' })
    const exampleZip = process.env.LOCALSTUDIO_PDF_EXAMPLE_ZIP
    let example
    if (exampleZip) {
      const { importZip } = require('../core/import.cjs')
      const { publishPortfolio } = require('../core/portfolio-assets.cjs')
      const project = await importZip(fs.readFileSync(exampleZip), '제출 출력 확인')
      project.portfolio.projects = project.portfolio.projects.slice(0, 4)
      const bundle = await publishPortfolio(project, true, { ...context, progress() {}, signal: new AbortController().signal })
      const pdfBytes = new (dep('adm-zip'))(bundle).readFile('portfolio.pdf')
      const output = await PDFDocument.load(pdfBytes)
      assert.equal(output.getPageCount(), 2)
      assert.ok(pdfBytes.length < 1024 * 1024, 'four-project example below 1 MiB')
      const directory = process.env.LOCALSTUDIO_PDF_SAMPLE_DIR
      if (directory) fs.writeFileSync(path.join(directory, 'showcase-four-real.pdf'), pdfBytes, { flag: 'wx' })
      example = { pages: output.getPageCount(), bytes: pdfBytes.length }
    }
    assert.equal(resources.length, example ? 10 : 8)
    for (let i = 0; i < resources.length; i += 2) {
      const [start, end] = resources.slice(i, i + 2)
      assert.equal(start.status, 'started')
      assert.equal(start.parent, process.pid)
      assert.ok(start.executable.endsWith('chrome.exe'))
      assert.equal(end.status, 'closed')
      assert.equal(start.pid, end.pid)
      assert.throws(() => process.kill(start.pid, 0), { code: 'ESRCH' })
    }
    if (process.env.LOCALSTUDIO_PDF_SAMPLE_DIR) {
      const directory = process.env.LOCALSTUDIO_PDF_SAMPLE_DIR
      fs.writeFileSync(path.join(directory, 'showcase-example.pdf'), bytes, { flag: 'wx' })
      fs.writeFileSync(path.join(directory, 'showcase-long-input.pdf'), stressBytes, { flag: 'wx' })
    }
    console.log(JSON.stringify({ pages: [2, 3, 1], title: pdf.getTitle(), example, resources }, null, 2))
  } finally {
    if (path.dirname(scratch) === os.tmpdir() && path.basename(scratch).startsWith('ls-showcase-pdf-test-')) {
      fs.rmSync(scratch, { recursive: true, force: true })
    }
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
