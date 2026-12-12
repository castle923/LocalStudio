'use strict'

const {themePalette} = require('./portfolio-designs.cjs')
const motifs = ['orbit','wave','bloom']
const layouts = ['split','grid','editorial','display','sequence']
const isObject = v => v && typeof v === 'object' && !Array.isArray(v)
function requireValue(ok, key) {
  if (!ok) throw Error('AI 테마의 ' + key + ' 값을 확인해 주세요.')
}
function number(v,min,max,integer = true) {
  requireValue(Number.isFinite(v) && (!integer || Number.isInteger(v)) && v >= min && v <= max, min+'~'+max+(integer?' 정수':' 숫자'))
  return v
}
function label(v,key) {
  requireValue(typeof v === 'string' && v.trim() && v.length <= 90 && !/[<>\x00-\x1f]/.test(v),key)
  return v.trim()
}
// The model and imported projects use the same schema. Never pass raw CSS or scripts through.
function normalizeTheme(raw) {
  requireValue(isObject(raw),'설계')
  const {motif,layout,styleId} = raw
  requireValue(motifs.includes(motif),'motif')
  requireValue(layouts.includes(layout),'layout')
  requireValue(typeof styleId === 'string' && /^[a-z0-9][a-z0-9_-]{0,109}$/.test(styleId),'styleId')
  const colors = {}
  for (const key of ['background','foreground','accent','secondary']) {
    requireValue(typeof raw[key] === 'string' && /^#[0-9a-f]{6}$/i.test(raw[key]),key+' (#RRGGBB)')
    colors[key] = raw[key].toLowerCase()
  }
  requireValue(Array.isArray(raw.layers) && raw.layers.length >= 1 && raw.layers.length <= 3,'layers 1~3개')
  const layers = raw.layers.map(l => {
    requireValue(isObject(l),'layer')
    return {x:number(l.x,0,100,false),y:number(l.y,0,100,false),size:number(l.size,10,100,false),
      tilt:number(l.tilt,-90,90,false),count:number(l.count,3,32)}
  })
  return {name:label(raw.name,'이름'),styleName:label(raw.styleName,'원본 스타일'),styleId,motif,layout,...colors,
    speed:number(raw.speed,.3,2,false),density:number(raw.density,24,120),seed:number(raw.seed,1,9999),layers}
}
function compileTheme(raw) {
  const theme = normalizeTheme(raw)
  const {name,styleId,styleName,layout,...composition} = theme
  const vars = Object.entries(themePalette(theme)).map(([key,value])=>'--'+key+':'+value).join(';')
  return {composition,layout,css:'html[data-composition]{'+vars+'}'}
}
// Abstract editorial artwork only when the author did not provide a project image.
function cover({motif,background,foreground,accent,secondary,seed,layers},index) {
  const shape=layers[index%layers.length], phase=(seed+index*47)%180
  const strokes=Array.from({length:shape.count+16},(_,i)=>{
    const stroke=i%4===0?foreground:i%3===0?secondary:accent
    const style=' stroke="'+stroke+'" stroke-opacity="'+(i%4===0?.36:.78)+'" stroke-width="2.2"'
    const angle=i*360/(shape.count+16)+phase
    if(motif==='wave')return '<path d="M-800 '+(i*9-250)+' Q-400 '+(340-i*15)+' -80 '+(i*5-42)+' T780 '+(i*11-210)+'"'+style+'/>'
    if(motif==='orbit')return '<ellipse rx="'+(224+i*7)+'" ry="'+(100+i*2)+'" transform="rotate('+(phase+i*3)+')"'+style+'/>'
    return '<path d="M0 0 C-90 -150 -100 -270 0 -318 C100 -270 90 -150 0 0Z" transform="rotate('+angle+')"'+style+' fill="'+stroke+'" fill-opacity=".035"/>'
  }).join('')
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600" viewBox="0 0 1200 600"><rect width="1200" height="600" fill="'+background+'"/><g transform="translate(600 300) rotate('+shape.tilt+')" fill="none">'+strokes+'</g></svg>'
  return 'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')
}
module.exports = {normalizeTheme,compileTheme,layouts,motifs,cover}
