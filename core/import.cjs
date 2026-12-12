'use strict'
const {fs,path,uuid,file,check,room,mkdir,dir,dep}=require('./paths.cjs')
const {scene,normalize,save,fresh,clean,mime,ext}=require('./project.cjs')
const {parseDocument}=dep('htmlparser2'),https=require('node:https'),dns=require('node:dns').promises
function story(text,name='자료',seconds=6){
 const raw=String(text??'').replace(/\r/g,'').trim();check(raw.length,'내용이 비어 있습니다.')
 let parts=raw.split(/\n\s*(?:---+|\n)\s*/).filter(Boolean)
 if(parts.length<2&&raw.length>150)parts=raw.match(/[\s\S]{1,350}(?:\s+|$)|[\s\S]{1,350}/g)
 return parts.slice(0,100).map((part,i)=>{const lines=part.trim().split(/\n+/),first=lines.shift().replace(/^#+\s*/,'');return scene({eyebrow:name+'   /   '+String(i+1).padStart(2,'0'),title:first.slice(0,85),body:[first.slice(85),...lines].filter(Boolean).join('\n'),duration:seconds,layout:i%3===1?'center':'left'})})
}
function srt(text){
 const t=s=>{const [h,m,x]=s.replace(',','.').split(':');return Number(h)*3600+Number(m)*60+Number(x)}
 return String(text).replace(/\r/g,'').split(/\n\s*\n/).map(b=>{const m=b.match(/(\d{2}:\d{2}:\d{2}[.,]\d+)\s*-->\s*(\d{2}:\d{2}:\d{2}[.,]\d+)[^\n]*\n([\s\S]+)/);return m?{start:t(m[1]),end:t(m[2]),text:clean(m[3],true).trim()}:null}).filter(a=>a&&a.end>a.start)
}
function zipName(n){
 check(typeof n==='string'&&n.length<350&&!/[:\\\u0000-\u001f]/.test(n)&&!n.startsWith('/')&&!n.split('/').some(x=>x==='.'||x==='..'||x.trimEnd()!==x||x.endsWith('.')),'안전하지 않은 ZIP 경로입니다.')
 return n
}
async function unpack(buffer){
 check(buffer.length<=300*1024**2,'ZIP 파일 한도는 300 MiB입니다.')
 const zip=await new Promise((ok,no)=>dep('yauzl').fromBuffer(buffer,{lazyEntries:true,validateEntrySizes:true},(e,z)=>e?no(e):ok(z)))
 const all=new Map(),seen=new Set();let total=0,count=0
 return new Promise((resolve,reject)=>{
  let ended=false;const fail=e=>{if(ended)return;ended=true;zip.close();reject(e)};zip.on('error',fail);zip.on('end',()=>{if(!ended)resolve(all)})
  zip.on('entry',async e=>{try{
   const n=zipName(e.fileName),key=n.toLowerCase();check(++count<=1800&&!seen.has(key),'ZIP 항목 수 또는 중복 오류입니다.');seen.add(key);total+=e.uncompressedSize
   check(total<=500*1024**2&&e.uncompressedSize<=240*1024**2&&!(e.generalPurposeBitFlag&1)&&((e.externalFileAttributes>>>16)&0xf000)!==0xa000,'ZIP 크기 또는 형식 제한을 초과했습니다.');room(total)
   if(!n.endsWith('/')&&(n.endsWith('.json')||/\.html?$/i.test(n)||Object.hasOwn(mime,ext(n)))){
    const s=await new Promise((ok,no)=>zip.openReadStream(e,(err,s)=>err?no(err):ok(s))),chunks=[];let got=0
    for await(const chunk of s){got+=chunk.length;check(got<=e.uncompressedSize);chunks.push(chunk)}all.set(n,Buffer.concat(chunks))
   }
   zip.readEntry()
  }catch(err){fail(err)}});zip.readEntry()
 })
}
function textOf(n){return n.type==='text'?n.data:(n.children||[]).map(textOf).join('')}
function nodes(n,p,arr=[]){if(p(n))arr.push(n);for(const c of n.children||[])nodes(c,p,arr);return arr}
function htmlScenes(html,name){
 const doc=parseDocument(String(html).slice(0,300000)),clips=nodes(doc,n=>n.type==='tag'&&('data-start' in n.attribs)&&('data-duration' in n.attribs))
 if(clips.length)return clips.slice(0,300).map((n,i)=>scene({title:textOf(n).trim().slice(0,150)||name+' '+(i+1),duration:+n.attribs['data-duration']||5}))
 const cleanHTML=clean(html),text=clean(html,true).trim()
 return [scene({title:text.slice(0,100)||name,html:cleanHTML,artSource:String(html).slice(0,250000),duration:5})]
}
function addBuffer(p,buf,name){
 const e=ext(name);check(Object.hasOwn(mime,e),'지원하지 않는 파일 형식입니다.');check(buf.length>0&&buf.length<=240*1024**2,'자료 크기는 240 MiB까지 가능합니다.');room(buf.length)
 const a={name:String(name).slice(0,200),file:uuid()+'.'+e,type:mime[e]};mkdir(path.join(dir(p.id),'assets'));fs.writeFileSync(path.join(dir(p.id),'assets',a.file),buf,{flag:'wx'});p.assets.push(a);return a
}
async function importZip(buf,name){
 const entries=await unpack(buf),manifest=[...entries.keys()].find(n=>/(^|\/)localstudio\.json$/i.test(n))
 let p=fresh(name),assetData=[]
 if(manifest){
  const base=manifest.slice(0,-'localstudio.json'.length);p=normalize(JSON.parse(entries.get(manifest)));p.id=uuid()
  for(const a of p.assets){const b=entries.get(base+'assets/'+file(a.file));check(b,'ZIP에 사용 중인 자료가 누락됐습니다.');assetData.push([a.file,b])}
 }else{
  const pages=[...entries.keys()].filter(n=>/\.html?$/i.test(n)).sort((a,b)=>Number(!a.endsWith('index.html'))-Number(!b.endsWith('index.html')));check(pages.length,'가져올 프로젝트 또는 HTML 장면이 없습니다.')
  p.scenes=pages.flatMap(n=>htmlScenes(entries.get(n).toString('utf8'),n));p.notes.push({text:'HTML 프로젝트에서 정적 장면과 자료를 가져왔습니다. 원본 스크립트는 실행하지 않습니다.'})
  for(const [n,b] of entries)if(Object.hasOwn(mime,ext(n))){
   const f=uuid()+'.'+ext(n);p.assets.push({name:n.split('/').pop(),file:f,type:mime[ext(n)]});assetData.push([f,b])
  }
 }
 p=normalize(p);const d=mkdir(path.join(dir(p.id),'assets'));for(const [n,b] of assetData)fs.writeFileSync(path.join(d,n),b,{flag:'wx'})
 return save(p,{create:true})
}
async function projectZip(p,projectDir,out,ctx){
 const zip=new (dep('jszip'))();zip.file('localstudio.json',JSON.stringify(p,null,2))
 for(const a of p.assets){ctx.signal?.throwIfAborted();zip.file('assets/'+file(a.file),fs.createReadStream(path.join(projectDir,'assets',a.file)))}
 await require('node:stream/promises').pipeline(zip.generateNodeStream({streamFiles:true,compression:'STORE'}),fs.createWriteStream(out,{flags:'wx'}),{signal:ctx.signal})
}
function public4(address){
 const a=address.split('.').map(Number),[x,y,z]=a
 return a.length===4&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=255)&&!(x===0||x===10||x===127||x===169&&y===254||x===172&&y>=16&&y<=31||x===192&&(y===168||y===0||y===2||y===88&&z===99)||x===100&&y>=64&&y<=127||x===198&&(y===18||y===19||y===51&&z===100)||x===203&&y===0&&z===113||x>=224)
}
async function publicPage(address,depth=0){
 const u=new URL(address);check(u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443')&&depth<4,'공개 HTTPS 웹 주소만 읽을 수 있습니다.')
 const ips=await dns.lookup(u.hostname,{family:4,all:true});check(ips.length&&ips.every(x=>public4(x.address)),'외부 공개 주소만 허용합니다.')
 return new Promise((ok,no)=>{
  const req=https.get(u,{family:4,autoSelectFamily:false,lookup:(_,opt,cb)=>opt.all?cb(null,[ips[0]]):cb(null,ips[0].address,4),headers:{'User-Agent':'LocalStudio public page reader','Accept':'text/html,text/plain'}},res=>{
   if([301,302,303,307,308].includes(res.statusCode)){res.resume();try{return ok(publicPage(new URL(res.headers.location,u).href,depth+1))}catch(e){return no(e)}}
   if(res.statusCode!==200||!/^text\/(html|plain|markdown)/i.test(res.headers['content-type']||'')){res.resume();return no(Error('읽을 수 있는 공개 문서가 아닙니다.'))}
   let bytes=0,chunks=[];res.on('error',no);res.on('data',c=>{bytes+=c.length;if(bytes>2*1024**2)req.destroy(Error('웹 문서는 2 MiB까지 지원합니다.'));else chunks.push(c)});res.on('end',()=>ok(clean(Buffer.concat(chunks).toString(),true).trim()))
  });const timer=setTimeout(()=>req.destroy(Error('주소 읽기 시간 초과')),12000);req.on('error',no);req.on('close',()=>clearTimeout(timer))
 })
}
module.exports={story,srt,zipName,unpack,htmlScenes,addBuffer,importZip,projectZip,public4,publicPage}
