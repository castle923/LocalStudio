const fs = require('node:fs/promises');
const path = require('node:path');
const { localModules } = require('./library.cjs');
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const scriptJson = value => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

async function runtime() {
  return (await Promise.all([fs.readFile(path.join(__dirname, 'effects.js'), 'utf8'),
    fs.readFile(path.join(__dirname, '..', 'render', 'scene.js'), 'utf8'), fs.readFile(path.join(__dirname, '..', 'ui','rich.js'),'utf8'), fs.readFile(path.join(__dirname,'..','ui','original.js'),'utf8'), fs.readFile(path.join(__dirname,'..','ui','finish.js'),'utf8'), fs.readFile(path.join(__dirname,'..','ui','layers.js'),'utf8')])).join('\n');
}
async function packed(project){
 const ids=[...new Set(project.scenes.map(s=>s.nativeRecipe).filter(Boolean))];const pages={}
 for(const id of ids){const r=await require('../core/recipes.cjs').recipe(id);
 const csp=r.csp.replace(/^sandbox allow-scripts; /,'').replace(/; frame-ancestors 'self'$/,'');
 pages[id]=r.html.replace(/<head\b[^>]*>/i,m=>m+'<meta http-equiv="Content-Security-Policy" content="'+escape(csp)+'">')}
 const at=ids.length?await fs.readFile(path.join(__dirname,'..','licenses','Animate-css.txt'),'utf8'):'';
 return 'window.LocalStudioRecipePages='+scriptJson(pages)+';window.LocalStudioMotionCredits='+scriptJson(at)+';\n'
}
async function webHtml(project, assets, staticMode) {
  const title = project.name || 'LocalStudio';
  const sections = (staticMode === 'png' ? project.scenes.slice(0, 1) : project.scenes).map((s, i) =>
    '<section class="page" aria-label="' + escape(s.title || '장면 ' + (i + 1)) + '"></section>').join('\n');
  const controls = staticMode ? '' : '<nav aria-label="재생 제어"><button id="previous" type="button">이전</button><button id="play" type="button">재생</button><button id="next" type="button">다음</button><input id="position" type="range" min="0" step="0.01" value="0" aria-label="전체 재생 위치"><span id="counter" aria-live="polite"></span></nav>';
  const csp = "default-src 'none'; img-src data:; media-src data:; font-src 'none'; connect-src 'none'; frame-src 'self' about:; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'";
  const size = 'width:' + project.width + 'px;height:' + project.height + 'px';
  const css = '*{box-sizing:border-box}body{margin:0;background:#101118;color:#e9e9f0;font-family:Malgun Gothic,Arial,sans-serif}main{display:grid;gap:2rem;margin:2rem auto;max-width:' + project.width + 'px;width:min(95vw,' + project.width + 'px)}.page{width:100%;aspect-ratio:' + project.width + '/' + project.height + ';position:relative;overflow:hidden} .page>div{height:100%;width:100%;position:relative;overflow:hidden}nav{position:sticky;top:0;z-index:4;display:flex;justify-content:center;gap:.7em;padding:.8em;background:#101118}button{font:inherit;color:inherit;background:#25273b;padding:.45em .9em;border:1px solid #888cac;border-radius:5px}button:focus-visible{outline:2px solid #b4a6ff}nav span{align-content:center}@media screen{.is-presenting .page:not(.active){display:none}}@media print{@page{size:' + project.width + 'px ' + project.height + 'px;margin:0}nav{display:none}body,main{margin:0;width:auto;max-width:none}main{display:block}.page{' + size + ';break-after:page;print-color-adjust:exact}.page:last-child{break-after:auto}}' +
    (staticMode ? 'main{width:' + project.width + 'px;margin:0;display:block}.page{' + size + '}' : '');
  const [drawing, player] = await Promise.all([runtime(), fs.readFile(path.join(__dirname, 'player.js'), 'utf8')]);
  return '<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="' + escape(csp) + '"><title>' + escape(title) + '</title><style>' + css + '</style></head><body>' + controls + '<main>' + sections + '</main>\n' +
    '<!-- 장면, 제목, 색상, 시간과 에셋은 아래 JSON에서 편집할 수 있습니다. -->\n<script type="application/json" id="localstudio-project">' + scriptJson(project) + '</script>\n<script type="application/json" id="localstudio-assets">' + scriptJson(assets) + '</script>\n<script>\n' + await packed(project) + drawing + ';\n' + player + '\n</script></body></html>\n';
}
const browserSnapshot = require('../core/snapshot.cjs').snapshot;
async function reactExport(project, assets) {
  const [code, component] = await Promise.all([runtime(), fs.readFile(path.join(__dirname, 'player-react.jsx'), 'utf8')]);
  return "'use client';\nimport React,{useEffect,useRef,useState} from 'react';\nconst project=" + scriptJson(project) +
    ";\nconst files=" + scriptJson(assets) + ";\nif(typeof window!=='undefined'){\n" + await packed(project) + code + "\n}\n" + component;
}
module.exports = { webHtml, browserSnapshot, reactExport };
