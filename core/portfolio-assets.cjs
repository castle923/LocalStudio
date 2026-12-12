'use strict'

const {fs, path, dir, file, boundary, check, dep} = require('./paths.cjs')
const portfolio = require('./portfolio.cjs')

async function prepare(project, draft, signal) {
  const data = portfolio.normalize(draft)
  check(data.projects.length, '공개 저장소를 하나 이상 추가하세요.')
  const styleId = (data.presentation === 'showcase' && data.aiTheme?.styleId) || data.designId
  const design = styleId ? await require('./portfolio-designs.cjs').getDesign(styleId, data.presentation) : null
  const template = data.templateId ? await require('./portfolio-templates.cjs').getTemplate(data.templateId) : null
  const images = Object.create(null)
  const covers = new Set(data.projects.flatMap(item => [item.cover, ...item.gallery.map(image => image.file)]).filter(Boolean))
  for (const cover of covers) {
    signal?.throwIfAborted()
    const asset = project.assets.find(item => item.file === cover && item.type.startsWith('image/'))
    check(asset, '대표 이미지가 프로젝트에서 사라졌습니다. 다른 이미지를 선택하세요.')
    const projectDir = dir(project.id)
    const image = boundary(projectDir, path.join(projectDir, 'assets', file(cover)))
    const stat = await fs.promises.stat(image)
    check(stat.isFile() && stat.size <= 32 * 1024 * 1024, '대표 이미지는 32 MiB 이하의 이미지 파일을 선택하세요.')
    const buffer = await dep('sharp')(image, {limitInputPixels: 48000000})
      .rotate().resize({width: 1440, height: 1200, fit: 'inside', withoutEnlargement: true})
      .webp({quality: 83}).toBuffer()
    images[cover] = 'data:image/webp;base64,' + buffer.toString('base64')
  }
  return {data, images, design, template}
}

function render({data, images, design, template}, pdf) {
  if (data.presentation === 'showcase') return require('./showcase.cjs').showcase(data, images, design, template, pdf)
  return portfolio.render(data, images, design, template)
}

async function documentFor(project, draft, signal) {
  return render(await prepare(project, draft, signal))
}

async function publishPortfolio(project, bundle, ctx) {
  const contents = await prepare(project, project.portfolio, ctx.signal)
  const {data, images} = contents
  if (!bundle && data.presentation === 'document') return render(contents)
  ctx.progress(20, '제출용 PDF를 구성하는 중입니다.')
  let printData = data
  if (data.presentation === 'showcase' && data.pdfScope === 'focus') {
    const {categoryOf} = require('./showcase.cjs')
    const category = categoryOf(data.projects.find(p => p.featured) || data.projects[0])
    printData = {...data, projects:data.projects.filter(p => categoryOf(p) === category)}
  }
  const pdf = await require('./showcase-pdf.cjs').portfolioPdf(printData, images, ctx)
  ctx.signal.throwIfAborted()
  const html = render(contents, pdf)
  if (!bundle) return html
  ctx.progress(85, 'HTML과 PDF를 묶는 중입니다.')
  const zip = new (dep('adm-zip'))()
  zip.addFile('index.html', Buffer.from(html))
  zip.addFile('portfolio.pdf', pdf)
  return zip.toBuffer()
}
module.exports = {documentFor, publishPortfolio}
