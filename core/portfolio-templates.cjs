'use strict'

const library = require('../catalog/library.cjs')
let choices
async function listTemplates() {
  choices ??= library.list().then(entries => entries.filter(entry => entry.kind === 'template' && entry.origin.repo === 'open-design').map(entry => ({
    id: entry.origin.path.split('/')[1], name: entry.name, entryId: entry.id
  })).sort((left, right) => left.name.localeCompare(right.name, 'en'))).catch(error => { choices = undefined; throw error })
  return choices
}

const layouts = {
  decision: 'sequence', chart: 'grid', grid: 'grid', kinetic: 'display', light: 'display', poster: 'display'
}
async function getTemplate(id) {
  const selected = (await listTemplates()).find(entry => entry.id === id)
  if (!selected) throw new Error('선택한 Open Design 템플릿을 찾지 못했습니다.')
  const item = await library.describe(selected.entryId)
  const layout = layouts[item.changes.stage] || (item.changes.layout === 'split' ? 'split' : 'editorial')
  return {...selected, layout, guidance: item.document}
}

module.exports = {listTemplates, getTemplate}
