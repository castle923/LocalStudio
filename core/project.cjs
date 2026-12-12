'use strict'
const {path,fs,dep,mkdir,projects,uuid,check,id,file,dir,json,write,room,boundary}=require('./paths.cjs')
const {parseDocument}=dep('htmlparser2')
const mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',avif:'image/avif',mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime',mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',ogg:'audio/ogg',flac:'audio/flac',aac:'audio/aac',woff2:'font/woff2',ttf:'font/ttf',otf:'font/otf'}
const ext=n=>String(n).split('.').pop().toLowerCase()
const str=(s,n=500)=>String(s??'').slice(0,n)
const num=(v,min,max,d)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):d
const color=(s,d)=>/^#[a-f0-9]{6}$/i.test(s)?s:d
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function clean(html,plain=false){
 const tags='p h1 h2 h3 h4 strong b i em u s ul ol li br span div article section header footer small blockquote pre code table thead tbody tr td th hr mark'.split(' ')
 function visit(n,depth=0){
  if(depth>48)return ''
  if(n.type==='text')return plain?n.data:esc(n.data)
  if(['script','style','iframe','object','svg','math','template','head','noscript'].includes(n.name))return ''
  const body=(n.children||[]).map(c=>visit(c,depth+1)).join('')
  if(plain)return body+(['p','div','br','li','h1','h2','tr'].includes(n.name)?'\n':'')
  if(!tags.includes(n.name))return body
  const style=(n.attribs?.style||'').split(';').filter(x=>/^\s*(?:color|background-color|font-size|font-weight|text-align|padding|margin|border-radius|line-height|letter-spacing|display|gap|width|height)\s*:\s*[-#a-z0-9.% ]{1,60}$/i.test(x)).join(';')
  return '<'+n.name+(style?' style="'+style+'"':'')+'>'+body+'</'+n.name+'>'
 }
 return visit(parseDocument(str(html,300000)))
}
function safeObject(v,depth=0){
 check(depth<18,'프로젝트 구조가 너무 깊습니다.')
 if(Array.isArray(v))return v.map(x=>safeObject(x,depth+1))
 if(v&&typeof v==='object'){const out={};for(const [k,x] of Object.entries(v)){check(!['constructor','prototype','__proto__'].includes(k));out[k]=safeObject(x,depth+1)}return out}
 return v
}
function scene(s={},i=0){
 const o={...s,id:typeof s.id==='string'&&/^[\w-]{1,70}$/.test(s.id)?s.id:uuid(),title:str(s.title??'새 장면',2000),body:str(s.body,10000),eyebrow:str(s.eyebrow,200),caption:str(s.caption,2000),bg:color(s.bg,'#15242c'),fg:color(s.fg,'#ffffff'),accent:color(s.accent,'#b9f37a'),font:str(s.font||'Malgun Gothic',80).replace(/[^\p{L}\d ,_-]/gu,''),layout:str(s.layout||'left',60).replace(/[^\w-]/g,''),motion:str(s.motion||'rise',128).replace(/[^\w.-]/g,''),duration:num(s.duration,.2,3600,5),media:s.media?file(s.media):'',fit:s.fit==='contain'?'contain':'cover',x:num(s.x,-100,100,0),y:num(s.y,-100,100,0),scale:num(s.scale,.05,8,1),delay:num(s.delay,0,3600,0),easing:str(s.easing||'ease-out',60).replace(/[^\w.,() -]/g,''),html:clean(s.html||'')}
 if(s.artSource){o.webMotion=['auto','tour','reveal','original'].includes(s.webMotion)?s.webMotion:'auto';o.artSource=str(s.artSource,250000);o.artifact=require("./artifact.cjs").compile(o.artSource);o.artValues=(Array.isArray(s.artValues)?s.artValues:[]).slice(0,300).map(v=>str(v,3000))}else {delete o.webMotion;delete o.artifact;delete o.artSource;delete o.artValues} if(s.nativeRecipe)check(typeof s.nativeRecipe==="string"&&/^motion:motion-anything:recipes:[a-zA-Z0-9_.:-]+$/.test(s.nativeRecipe),"모션 원본 번호 오류");return o
}
function normalize(raw){
 const p=safeObject(raw);id(p.id);check(p.scenes?.length>0&&p.scenes.length<=500,'장면은 1~500개까지 가능합니다.')
 p.name=str(p.name||'이름 없는 프로젝트',100);p.width=Math.round(num(p.width,160,3840,1920)/2)*2;p.height=Math.round(num(p.height,160,3840,1080)/2)*2;p.fps=Math.round(num(p.fps,1,60,30))
 p.scenes=p.scenes.map(scene);check(new Set(p.scenes.map(s=>s.id)).size===p.scenes.length,'장면 번호가 중복됩니다.')
 p.assets=(p.assets||[]).map(a=>{check(Object.hasOwn(mime,ext(a.file)),'지원하지 않는 자료 형식입니다.');return {file:file(a.file),name:str(a.name||a.file,200),type:mime[ext(a.file)]}})
 if(p.portfolio!==undefined){
  p.portfolio=require('./portfolio.cjs').normalize(p.portfolio)
  for(const item of p.portfolio.projects){
   const files=[item.cover,...item.gallery.map(image=>image.file)].filter(Boolean)
   for(const file of files)check(p.assets.some(a=>a.file===file&&a.type.startsWith('image/')),'포트폴리오 이미지 자료를 찾을 수 없습니다.')
  }
 }
 const has=f=>p.assets.some(a=>a.file===f)
 for(const s of p.scenes){
 // Earlier copies of the bundled poster stored the orbit illustrations as still PNGs.
 if(s.mediaMotion===undefined && p.name==='궤도 · 모션 포스터' && /^orbit-[0-2]\.png$/.test(s.media) && s.motion!=='none' && p.assets.some(a=>a.file===s.media && /^궤도 [1-3]\.png$/.test(a.name))) s.mediaMotion='orbit'
 if(s.layers){check(Array.isArray(s.layers)&&s.layers.length<=48,'장면당 레이어는 48개까지입니다.');s.layers=s.layers.map(l=>{check(['text','rect','ellipse','image','video'].includes(l.kind),'레이어 종류 오류');if(['image','video'].includes(l.kind))check(has(file(l.file))&&p.assets.find(a=>a.file===l.file).type.startsWith(l.kind+'/'),'레이어 자료 오류');return {...l,id:typeof l.id==='string'?l.id:uuid(),file:l.file?file(l.file):'',text:str(l.text,1600),color:color(l.color,'#ffffff'),x:num(l.x,-100,200,10),y:num(l.y,-100,200,10),w:num(l.w,.1,300,32),h:num(l.h,.1,300,18),size:num(l.size,.1,100,6),opacity:num(l.opacity,0,1,1),rotation:num(l.rotation,-360,360,0),start:num(l.start,0,3600,0),duration:num(l.duration,.01,3600,s.duration),fade:num(l.fade,0,3600,0),offset:num(l.offset,0,36000,0)}})}
 if(s.grade)s.grade=Object.fromEntries(['brightness','contrast','saturation'].map(k=>[k,num(s.grade[k],0,3,1)]))
 }
 for(const s of p.scenes)check(!s.media||has(s.media),'장면 자료를 찾을 수 없습니다.')
 for(const s of p.scenes)if(s.brandLogo)check(has(file(s.brandLogo)),'로고 파일이 누락되었습니다.')
 p.audio=(p.audio||[]).map(a=>{check(has(a.file),'음원을 찾을 수 없습니다.');return {...a,file:file(a.file),start:num(a.start,0,36000,0),offset:num(a.offset,0,36000,0),volume:num(a.volume,0,2,1),duration:num(a.duration,.01,36000,30)}})
 p.brand=p.brand||{};p.notes=(p.notes||[]).slice(-500);p.version=1;return p
}
const manifest=k=>boundary(projects,path.join(dir(k),'project.json'))
function load(k){return normalize(json(manifest(k)))}
function list(){return fs.readdirSync(projects).flatMap(k=>{try{const p=load(k);return [{id:k,name:p.name,updated:p.updated,count:p.scenes.length,...(p.example===true?{example:true}:{}),...(p.kind==='portfolio'?{portfolioCount:p.portfolio?.projects.length||0}:p.portfolio?{hasPortfolio:true}:{})}]}catch{return []}}).sort((a,b)=>b.updated.localeCompare(a.updated))}
function revisions(k){const d=mkdir(boundary(projects,path.join(dir(k),'versions')));return fs.readdirSync(d).filter(n=>/^\d+-[\da-f-]+\.json$/.test(n)).sort().reverse()}
function save(raw,{create=false,checkpoint=false,restore=false}={}){
 const p=normalize(raw),k=p.id,d=dir(k),f=manifest(k);room()
 if(!create){const old=load(k);check(restore||p.rev===old.rev,'이 프로젝트가 다른 창에서 바뀌었습니다. 백업 후 다시 여세요.')}
 else check(!fs.existsSync(f),'이미 존재하는 프로젝트입니다.')
 mkdir(boundary(projects,path.join(d,'assets')));mkdir(boundary(projects,path.join(d,'exports')));const vs=revisions(k)
 for(const a of p.assets){const f=path.join(d,'assets',a.file);check(fs.existsSync(f)&&fs.lstatSync(f).isFile(),'자료 누락 · '+a.name)}
 if(!create&&(checkpoint||!vs.length||Date.now()-Number(vs[0].split('-')[0])>300000))fs.copyFileSync(f,path.join(d,'versions',Date.now()+'-'+uuid()+'.json'))
 p.rev=uuid();p.updated=new Date().toISOString();write(f,p);return p
}
function fresh(name){return {id:uuid(),name:name||'새 프로젝트',width:1920,height:1080,fps:30,scenes:[scene()],audio:[],assets:[],notes:[],brand:{}}}
async function demo(){
 const p=fresh('궤도 · 모션 포스터'),sharp=dep('sharp'),d=mkdir(path.join(dir(p.id),'assets'))
 p.example=true
 const designs=[['ORBIT   /   01','궤도의 발견','빛과 형태로 기록한 움직임','#12252d','#d4fc82','#7df1d0'],['FORM   /   02','형태의 리듬','반복되는 선이 하나의 형태를 만듭니다.','#30263d','#ffb299','#ffdf98'],['LIGHT   /   03','빛의 흔적','나만의 장면을 이어 보세요.','#182845','#a0ceff','#c5b8ff']]
 p.scenes=await Promise.all(designs.map(async ([eyebrow,title,body,bg,accent,other],i)=>{
 const rings=Array.from({length:66},(_,j)=>`<ellipse cx="${500+Math.sin(j/15+i)*100}" cy="500" rx="${310+j*.75}" ry="${90+j*2}" transform="rotate(${j*2.3+i*52} 500 500)" fill="none" stroke="url(#g)" stroke-width="3.2" opacity="${.5+j/150}"/>`).join('')
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${accent}"/><stop offset="1" stop-color="${other}"/></linearGradient></defs>${rings}<circle cx="763" cy="195" r="27" fill="${accent}"/></svg>`
 const file='orbit-'+i+'.png';await sharp(Buffer.from(svg)).png().toFile(path.join(d,file));p.assets[i]={file,name:'궤도 '+(i+1)+'.png',type:'image/png'}
 return scene({eyebrow,title,body,bg,accent,layout:'split',media:file,mediaMotion:'orbit',fit:'contain',duration:10,motion:['rise','slide','zoom'][i]})
 }))
 return save(p,{create:true})
}
module.exports={mime,ext,str,num,color,esc,clean,scene,normalize,load,list,revisions,save,fresh,demo}
