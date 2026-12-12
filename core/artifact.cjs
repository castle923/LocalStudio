'use strict'
const {dep,studio,path,fs,check}=require('./paths.cjs')
const {esc}=require('./project.cjs')
const {contentMotion}=require('./timeline-motion.cjs')
const {parseDocument}=dep('htmlparser2')
const tags=new Set('div main section article aside header footer nav figure figcaption h1 h2 h3 h4 h5 h6 p span strong em small b i u s mark pre code br hr ol ul li table thead tbody tfoot tr th td colgroup col dl dt dd blockquote svg g path circle ellipse rect line polygon polyline defs linearGradient radialGradient stop text tspan clipPath img'.split(' ').map(s=>s.toLowerCase()))
const attrs=new Set('class id style role title aria-label viewBox xmlns preserveAspectRatio fill stroke d points x y width height x1 y1 x2 y2 cx cy rx ry r dx dy offset stop-color stop-opacity opacity stroke-width transform font-size text-anchor colspan rowspan'.toLowerCase().split(' '))
const casing={viewbox:'viewBox',preserveaspectratio:'preserveAspectRatio',lineargradient:'linearGradient',radialgradient:'radialGradient',clippath:'clipPath'}
const safeCSS=s=>String(s||'').slice(0,220000).replace(/@import\b[^;{}]*[;{}]/gi,'').replace(/url\s*\(\s*(['"]?)(?!#)[^)]*\)/gi,'none').replace(/<\/?style/gi,'')
function compile(source){
 const texts=[],styles=[];const tree=parseDocument(String(source).slice(0,250000))
 function visit(n,depth=0){if(depth>55)return ''
  if(n.type==='text'){if(n.data.trim()&&texts.length<300){const i=texts.length;texts.push(n.data);return '<span data-ls-text="'+i+'">'+esc(n.data)+'</span>'}return esc(n.data)}
  const tag=String(n.name||'').toLowerCase()
  if(tag==='style'){styles.push(contentMotion(safeCSS(n.children?.map(c=>c.data||'').join(''))));return ''}
  if(tag==='head'){for(const x of n.children||[])if(x.name==='style')visit(x,depth+1);return ''}
  if(['script','iframe','meta','base','link','object','embed','form','input','button','textarea','template','noscript','title','audio','video','source','foreignobject'].includes(tag)||n.type==='comment'||n.type==='directive')return ''
  const children=(n.children||[]).map(x=>visit(x,depth+1)).join('')
  if(!tags.has(tag))return children
  const aa=Object.entries(n.attribs||{}).filter(([k,v])=>attrs.has(k.toLowerCase())||(tag==='img'&&k==='src'&&/^data:image\/(?:png|jpeg|webp|gif);base64,[\da-z+/=]+$/i.test(v)))
  const at=aa.map(([k,v])=>' '+(casing[k]||k)+'="'+esc(k==='style'?safeCSS(v):v)+'"').join('')
  const name=casing[tag]||tag
  if(['br','hr','img','col'].includes(name))return '<'+name+at+'>'
  return '<'+name+at+'>'+children+'</'+name+'>'
 }
 return {markup:visit(tree),css:styles.join('\n'),texts}
}
function videoSource(item){
 const info=item?.origin||{};
 if(info.repo==='openmotion'&&/^library\/templates\/catalog\/motion-[\da-f-]+\/source\/motion\.md$/.test(info.path||'')){const d=path.join(studio,'openmotion',path.dirname(info.path)),f=path.join(d,'index.html');if(!fs.existsSync(f))return null;let html=fs.readFileSync(f,'utf8');const parts=path.join(d,'compositions');if(fs.existsSync(parts))html+=fs.readdirSync(parts).filter(n=>n.endsWith('.html')).sort().slice(0,20).map(n=>fs.readFileSync(path.join(parts,n),'utf8').replace(/<\/?template\b[^>]*>/gi,'')).join('');return html.slice(0,250000)}
 if(info.repo==='open-design'&&/^design-systems\/[\w-]+\/DESIGN\.md$/.test(info.path||'')){const d=path.join(studio,'open-design',path.dirname(info.path)),f=path.join(d,'components.html');if(!fs.existsSync(f))return null;const style=path.join(d,'tokens.css');return(fs.existsSync(style)?'<style>'+fs.readFileSync(style,'utf8')+'</style>':'')+fs.readFileSync(f,'utf8')}
 if(info.repo!=='html-video'||!/^templates\/[\w-]+\/template\.html-video\.yaml$/.test(info.path||''))return null
 const folder=path.join(studio,'html-video',path.dirname(info.path)),f=path.join(folder,'source','index.html')
 if(fs.existsSync(f))return fs.readFileSync(f,'utf8')
 const root=path.join(folder,'index.html'),parts=path.join(folder,'compositions');if(!fs.existsSync(root))return null
 if(!fs.existsSync(parts))return fs.readFileSync(root,'utf8')
 const entries=fs.readdirSync(parts).filter(n=>n.endsWith('.html')).sort()
 const base=fs.readFileSync(root,'utf8'),css=[...base.matchAll(/<style[^>]*>[\s\S]*?<\/style>/gi)].map(x=>x[0]).join('')
 return css+entries.map(n=>fs.readFileSync(path.join(parts,n),'utf8').replace(/<\/?template\b[^>]*>/gi,'')).join('\n').slice(0,240000)
}
function chart(raw,title){
 const rows=String(raw).trim().split(/\r?\n/).slice(0,41).map(l=>l.trim().split(/\s*[,;\t]\s*/)).filter(a=>a.length>=2&&a[1].length&&Number.isFinite(Number(a[1])))
 check(rows.length,'이름,값 형식의 숫자 데이터가 필요합니다.');const peak=Math.max(1,...rows.map(a=>Math.abs(+a[1])))
 const html='<style>body{margin:0;background:#182b30;color:#eff4e9;font:36px Malgun Gothic,sans-serif;padding:6%}small{color:#bbedac;font:30px Segoe UI;letter-spacing:.25em}h1{font-size:72px;margin:20px 0 45px}.row{display:flex;align-items:center;gap:26px;margin:22px 0}.row b{width:23%;font-size:36px}.bar{height:34px;background:#c9ed91;transform-origin:left;animation:grow 1s both}@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}label{font-size:30px}</style><small>DATA REPORT</small><h1>'+esc(title)+'</h1>'+rows.slice(0,12).map(([label,v])=>'<div class="row"><b>'+esc(label)+'</b><div class="bar" style="width:'+Math.max(1,Math.abs(+v)/peak*52)+'%"></div><span>'+esc(v)+'</span></div>').join('')
 return html
}
module.exports={compile,videoSource,chart}
