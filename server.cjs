'use strict'
const http=require('node:http'),{randomBytes}=require('node:crypto')
const {fs,path,root,home,jobs,uuid,check,id,file,dir,mkdir,json,write,room,boundary,projects}=require('./core/paths.cjs')
const P=require('./core/project.cjs'),I=require('./core/import.cjs')
const token=randomBytes(24).toString('hex'),prefix='/s/'+token,work=new Map(),activeSaves=new Set()
const files={'/home.js':'ui/home.js','/home.css':'ui/home.css','/workspace.js':'ui/workspace.js','/workspace.css':'ui/workspace.css','/submission.js':'ui/submission.js','/submission.css':'ui/submission.css','/navigation.js':'ui/navigation.js','/navigation.css':'ui/navigation.css','/fonts.css':'ui/fonts.css','/Caveat.ttf':'ui/fonts/Caveat.ttf','/NotoSerifDisplay-VF.ttf':'ui/fonts/NotoSerifDisplay-VF.ttf','/':'ui/index.html','/index.html':'ui/index.html','/rich.js':'ui/rich.js','/original.js':'ui/original.js','/openmotion-time.js':'ui/openmotion-time.js','/finish.js':'ui/finish.js','/layers.js':'ui/layers.js','/layer-editor.js':'ui/layer-editor.js','/app.js':'ui/app.js','/features.js':'ui/features.js','/portfolio.js':'ui/portfolio.js','/portfolio-tools.js':'ui/portfolio-tools.js','/portfolio-samples.css':'ui/portfolio-samples.css','/portfolio.css':'ui/portfolio.css','/boot.js':'ui/boot.js','/style.css':'ui/style.css','/icons.svg':'ui/icons.svg','/render.html':'ui/render.html','/frame.js':'ui/frame.js','/scene.js':'render/scene.js','/effects.js':'catalog/effects.js','/logo.svg':'ui/logo.svg'}
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'application/javascript; charset=utf-8',svg:'image/svg+xml',json:'application/json',...P.mime}
let origin,baseUrl,closing=false
const catalog=()=>require('./core/library.cjs'),render=()=>require('./render/index.cjs'),ai=()=>require('./ai/index.cjs')
const answer=(res,data)=>{res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(data))}
async function body(req,max=4*1024**2,binary=false){check(!Number(req.headers['content-length'])||Number(req.headers['content-length'])<=max,'파일이 너무 큽니다.');let n=0,a=[];for await(const b of req){n+=b.length;check(n<=max,'자료 크기 제한을 초과했습니다.');a.push(b)}const buf=Buffer.concat(a);return binary?buf:JSON.parse(buf.toString('utf8')||'{}')}
function sendFile(req,res,f,type,download=false){
 if(path.relative(projects,f).split(path.sep)[0]!=='..'&&!path.isAbsolute(path.relative(projects,f)))boundary(projects,f);const st=fs.lstatSync(f);check(st.isFile(),'파일을 열 수 없습니다.');res.setHeader('Content-Type',type||'application/octet-stream');res.setHeader('Accept-Ranges','bytes')
 if(download)res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(typeof download==='string'?download:path.basename(f)))
 let start=0,end=st.size-1
 if(req.headers.range){const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);if(!m||+m[1]>end||m[2]&&+m[2]<+m[1]){res.writeHead(416);return res.end()}start=+m[1];end=m[2]?Math.min(end,+m[2]):end;res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${st.size}`)}
 res.setHeader('Content-Length',Math.max(0,end-start+1));if(st.size===0||req.method==='HEAD')return res.end()
 const stream=fs.createReadStream(f,{start,end});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res)
}
function startJob(k,task){
 check(![...work.values()].some(j=>j.status==='running'),'진행 중인 작업을 완료하거나 취소해 주세요.')
 const key=uuid(),ctrl=new AbortController(),j={id:key,projectId:k,status:'running',percent:0,message:'작업 준비 중',ctrl}
 work.set(key,j);const folder=mkdir(path.join(jobs,key));const ctx={signal:ctrl.signal,dir:folder,baseUrl,projectId:k,resource:event=>fs.appendFileSync(path.join(home,'runtime.jsonl'),JSON.stringify({job:key,...event})+'\n'),progress:(p,s)=>{if(!Number.isFinite(+p))return;j.percent=Math.min(99,Math.max(0,+p));if(s)j.message=String(s).slice(0,300)}}
 j.promise=(async()=>{try{const r=await task(ctx);ctrl.signal.throwIfAborted();j.result=r;j.status='done';j.percent=100;j.message='완료'}catch(e){j.status=ctrl.signal.aborted?'cancelled':'error';j.message=ctrl.signal.aborted?'작업을 취소했습니다.':String(e.message||e).replaceAll(token,'[session]').slice(0,650)}finally{j.finished=Date.now();try{fs.rmSync(folder,{recursive:true,force:true})}catch{j.cleanupPending=true}}})()
 return {id:key}
}
function details(j){check(j,'작업을 찾을 수 없습니다.');const {ctrl,promise,...rest}=j;return rest}
async function guardSave(k,fn){check(!activeSaves.has(k),'프로젝트 저장 중입니다. 잠시 후 다시 시도하세요.');activeSaves.add(k);try{return await fn()}finally{activeSaves.delete(k)}}
async function manage(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' "+require('./core/showcase.cjs').scriptHash+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self' about:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'")
 check(req.headers.host===new URL(origin).host,'허용되지 않는 호스트입니다.')
 const u=new URL(req.url,origin);if(!u.pathname.startsWith(prefix+'/')){res.writeHead(404);return res.end()}
 const key=u.pathname.slice(prefix.length),q=u.searchParams,get=['GET','HEAD'].includes(req.method)
 if(!get){check(req.method==='POST'&&req.headers.origin===origin&&req.headers['x-localstudio']==='1','이 편집기에서 시작한 요청만 허용합니다.')}
 if(get&&Object.hasOwn(files,key))return sendFile(req,res,path.join(root,files[key]),types[P.ext(files[key])])
 if(get&&key==='/api/projects')return answer(res,P.list())
 if(get&&key==='/api/project')return answer(res,P.load(q.get('id')))
 if(get&&key==='/api/versions')return answer(res,P.revisions(q.get('id')))
 if(get&&key==='/original'){const r=await require('./core/recipes.cjs').recipe(q.get('id'));res.setHeader('Content-Security-Policy',r.csp);res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(r.html)}
 if(get&&key==='/api/catalog'){const list=await catalog().list();return answer(res,await Promise.all(list.map(async x=>{if(x.kind!=='design')return x;const it=await catalog().describe(x.id);return {...x,palette:[it.changes?.bg,it.changes?.fg,it.changes?.accent].filter(Boolean)}})))}
 if(get&&key==='/api/entry')return answer(res,await catalog().describe(q.get('id')))
 if(get&&key==='/api/portfolio-templates'){
  const templates=require('./core/portfolio-templates.cjs')
  return answer(res,q.has('id') ? await templates.getTemplate(q.get('id')) : await templates.listTemplates())
 }
 if(get&&key==='/api/portfolio-example')return answer(res,{html:await require('./core/portfolio-assets.cjs').documentFor({assets:[]},{presentation:'showcase',name:'포트폴리오 예시',headline:'바다의 기록',projects:[{title:'바다의 기록',summary:'해안에서 관찰한 생물을 사진과 날짜별로 정리하는 웹 도감입니다.',features:['관찰 기록 검색','서식지별 분류'],languages:['JavaScript','CSS']}]})})
 if(get&&key==='/api/portfolio-designs')return answer(res,await require('./core/portfolio-designs.cjs').listDesigns())
 if(get&&key==='/portfolio-design-example'){
  const design=q.get('design'),sample=q.get('sample')
  const html=await require('./core/portfolio-design-samples.cjs').sampleDocument(design,sample)
  res.setHeader('Content-Type','text/html; charset=utf-8')
  res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(design+'-'+sample.replace(':','-')+'-예시.html'))
  return res.end(html)
 }
 if(get&&key==='/api/portfolio-design-samples'){
  const samples=require('./core/portfolio-design-samples.cjs'),design=q.get('design')
  if(q.has('sample'))return answer(res,{html:await samples.sampleDocument(design,q.get('sample'))})
  return answer(res,await samples.listSamples(design))
 }
 if(get&&key==='/api/ai')return answer(res,await ai().status())
 if(get&&key==='/api/formats')return answer(res,[...new Set(['zip','portfolio-html','portfolio-bundle','openmotion','srt','hf-mp4','hf-webm','hf-mov',...(render().formats||['mp4','gif']),...(catalog().formats||[])])])
 if(get&&key==='/api/job')return answer(res,details(work.get(q.get('id'))))
 if(get&&key==='/api/exports'){const d=path.join(dir(q.get('id')),'exports');return answer(res,fs.readdirSync(d).filter(n=>!n.startsWith('.')).map(n=>({name:n,size:fs.statSync(path.join(d,n)).size})).reverse())}
 if(get&&key==='/asset'){const n=file(q.get('file'));check(P.mime[P.ext(n)]);return sendFile(req,res,path.join(dir(q.get('id')),'assets',n),P.mime[P.ext(n)])}
 if(get&&key==='/download'){
  const k=id(q.get('id')),n=file(q.get('file'))
  let saveAs=true
  if(n.endsWith('-portfolio-bundle.zip'))saveAs='포트폴리오-제출용.zip'
  if(n.endsWith('-portfolio-html.html')){
   const name=String(P.load(k).portfolio?.name||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,45)
   saveAs=(name?name+'_':'')+'포트폴리오.html'
  }
  return sendFile(req,res,path.join(dir(k),'exports',n),'application/octet-stream',saveAs)
 }
 if(get&&key==='/api/info')return answer(res,{version:'0.1',workspace:home,local:true})
 if(!get&&key==='/api/import-zip'){const b=await body(req,300*1024**2,true);return answer(res,await I.importZip(b,q.get('name')||'가져온 프로젝트'))}
 if(!get&&key==='/api/upload'){const k=id(q.get('id')),name=q.get('name')||'media';const b=await body(req,240*1024**2,true);return answer(res,await guardSave(k,()=>{const p=P.load(k);check(p.rev===q.get('rev'),'다른 창에서 변경되었습니다.');const a=I.addBuffer(p,b,name);return {project:P.save(p),asset:a}}))}
 if(get){res.writeHead(404);return res.end()}
 const d=await body(req)
 if(key==='/api/portfolio-repo'){
  check(d.confirm===true,'공개 GitHub 주소의 가져오기를 선택하세요.')
  return answer(res,await require('./core/github-portfolio.cjs').readRepository(d.url,d.page??1))
 }
 if(key==='/api/portfolio-theme'){
  const project=P.load(d.id)
  room()
  return answer(res,startJob(project.id,ctx=>require('./core/theme-job.cjs').create(project,d,ctx)))
 }
 if(key==='/api/portfolio-korean'){
  const project=P.load(d.id)
  const template=d.templateId ? await require('./core/portfolio-templates.cjs').getTemplate(d.templateId) : null
  const writer=require('./core/portfolio-korean.cjs'),prompt=writer.makePrompt(d,template)
  return answer(res,startJob(project.id,async ctx=>{
   async function generate(instruction){
    const result=await ai().run('text',{prompt:instruction,model:d.model},ctx)
    ctx.signal.throwIfAborted()
    return result.text
   }
   const first=await generate(prompt)
   try{return {text:writer.readDraft(first,d)}}catch(validation){
    const corrected=await generate(prompt+'\n이전 초안의 검토 결과를 반영해 한 번만 다시 작성하세요. '+validation.message)
    return {text:writer.readDraft(corrected,d)}
   }
  }))
 }
 if(key==='/api/portfolio-preview'){
  const project=P.load(d.id)
  return answer(res,{html:await require('./core/portfolio-assets.cjs').documentFor(project,d.portfolio)})
 }
 if(key==='/api/create'&&d.kind==='portfolio'){
  const draft=P.fresh(d.name||'취업 포트폴리오')
  return answer(res,P.save({...draft,kind:'portfolio',portfolio:{}},{create:true}))
 }
 if(key==='/api/create')return answer(res,d.demo==='motion'?await require('./core/motion-demo.cjs').create():d.demo?await P.demo():P.save(P.fresh(d.name),{create:true}))
 if(key==='/api/save')return answer(res,await guardSave(d.project.id,()=>P.save(d.project,{checkpoint:!!d.checkpoint})))
 if(key==='/api/restore')return answer(res,await guardSave(id(d.id),()=>{check(P.revisions(d.id).includes(d.version));const p=json(path.join(dir(d.id),'versions',d.version));check(p.id===d.id);return P.save(p,{checkpoint:true,restore:true})}))
 if(key==='/api/graph'){const g=require('./core/storyboard.cjs');return answer(res,d.graph?await g.compose(d.graph):g.graph(P.load(d.id)))}
 if(key==='/api/palette')return answer(res,await require('./core/picture.cjs').palette(P.load(d.id),file(d.file)))
 if(key==='/api/photo')return answer(res,await guardSave(id(d.id),async()=>{const p=P.load(d.id);check(p.rev===d.rev,'다시 저장하세요.');return require('./core/picture.cjs').edit(p,file(d.file),d.options||{})}))
 if(key==='/api/chart'){const src=require('./core/artifact.cjs').chart(d.data,d.name||'데이터');return answer(res,P.scene({title:d.name||'데이터',artSource:src,duration:6,dataTable:String(d.data).slice(0,20000)}))}
 if(key==='/api/art'){let src=String(d.source||'');if(d.recipe){const item=await catalog().describe(d.recipe);if(item.kind==='motion'){await require('./core/recipes.cjs').recipe(d.recipe);return answer(res,P.scene({...d.scene,artSource:'',nativeRecipe:d.recipe}))}src=require('./core/artifact.cjs').videoSource(item);check(src,'원본 HTML을 찾을 수 없습니다.')}return answer(res,P.scene({...d.scene,artSource:src,artValues:d.values||[],nativeRecipe:null}))}
 if(key==='/api/apply')return answer(res,P.scene(await catalog().apply(String(d.recipe||''),P.scene(d.scene))))
 if(key==='/api/parse')return answer(res,d.kind==='srt'?I.srt(d.text):d.kind==='html'?I.htmlScenes(d.text,d.name||'HTML'):I.story(d.text,d.name))
 if(key==='/api/fetch'){check(d.confirm===true);return answer(res,{text:await I.publicPage(d.url)})}
 if(key==='/api/cancel'){work.get(d.id)?.ctrl.abort();return answer(res,{ok:true})}
 if(key==='/api/reference'){const p=P.load(d.id);return answer(res,startJob(p.id,ctx=>require('./core/interop.cjs').analyze(p,file(d.file),ctx)))}
 if(key==='/api/export'){
  const p=P.load(d.id),f=String(d.format);check(p.rev===d.rev,'내보내기 전에 다시 저장해 주세요.')
  const nativeVideo=render().formats||['mp4','gif'],design=catalog().formats||[];check(['zip','portfolio-html','portfolio-bundle','openmotion','srt','hf-mp4','hf-webm','hf-mov'].includes(f)||nativeVideo.includes(f)||design.includes(f),'지원되지 않는 출력 형식입니다.')
  check(/^[a-z0-9-]{1,25}$/.test(f));const suffix=({'portfolio-html':'html','portfolio-bundle':'zip','hf-mp4':'mp4','hf-webm':'webm','hf-mov':'mov',react:'jsx',skill:'md',lottie:'json','openmotion':'zip','hyperframes':'zip'})[f]||f
  const name=new Date().toISOString().replace(/\D/g,'').slice(0,17)+'-'+f+'.'+suffix
  return answer(res,startJob(p.id,async ctx=>{
   const target=path.join(dir(p.id),'exports',name),out=path.join(ctx.dir,'output.'+suffix)
   room();if(f==='portfolio-html'||f==='portfolio-bundle'){
    const contents=await require('./core/portfolio-assets.cjs').publishPortfolio(p,f==='portfolio-bundle',ctx)
    await fs.promises.writeFile(out,contents,{flag:'wx',signal:ctx.signal})
   }else if(f.startsWith('hf-'))await require('./core/hf.cjs').render(p,dir(p.id),f,out,ctx);else if(f==='openmotion')await require('./core/interop.cjs').projectArchive(p,dir(p.id),out,ctx);else if(f==='srt'){let pos=0;const caps=[...(p.captions||[])];for(const s of p.scenes){if(s.caption)caps.push({start:pos,end:pos+s.duration,text:s.caption});pos+=s.duration}check(caps.length,'내보낼 자막이 없습니다.');const fmt=n=>new Date(Math.max(0,n)*1000).toISOString().slice(11,23).replace('.',',');fs.writeFileSync(out,caps.sort((a,b)=>a.start-b.start).map((a,i)=>(i+1)+'\n'+fmt(a.start)+' --> '+fmt(a.end)+'\n'+a.text+'\n').join('\n'))}else if(f==='zip')await I.projectZip(p,dir(p.id),out,ctx);else await (nativeVideo.includes(f)?render():catalog()).publish(p,dir(p.id),f,out,ctx)
   ctx.signal.throwIfAborted();check(fs.statSync(out).size>0,'빈 결과 파일입니다.');fs.renameSync(out,target);return {name,size:fs.statSync(target).size}
  }))
 }
 if(key==='/api/generate'){
  const p=P.load(d.id),act=String(d.action);check(['text','story','vision','tts','transcribe','image','video','music'].includes(act))
  const input={prompt:P.str(d.prompt,20000),duration:P.num(d.duration,1,300,5)}
  if(d.file){const name=file(d.file);check(p.assets.some(x=>x.file===name));input.file=path.join(dir(p.id),'assets',name)}
  return answer(res,startJob(p.id,async ctx=>{
   const result=await ai().run(act,input,ctx);ctx.signal.throwIfAborted();check(result&&typeof result==='object','모델에서 결과를 받지 못했습니다.')
   const r={};if(typeof result.text==='string')r.text=result.text;if(result.scenes)r.scenes=result.scenes.slice(0,100).map(P.scene);if(result.captions)r.captions=result.captions
   if(result.file){const real=fs.realpathSync(result.file),rel=path.relative(fs.realpathSync(ctx.dir),real);check(rel&&!path.isAbsolute(rel)&&!rel.startsWith('..'+path.sep)&&rel!=='..','작업 폴더 밖의 결과는 사용할 수 없습니다.')
    await guardSave(p.id,()=>{const live=P.load(p.id);const a=I.addBuffer(live,fs.readFileSync(real),path.basename(real));P.save(live);r.asset=a})
   }return r
  }))
 }
 res.writeHead(404);res.end()
}
const server=http.createServer((req,res)=>manage(req,res).catch(e=>{if(res.headersSent)return res.destroy();res.statusCode=400;answer(res,{error:String(e.message).replaceAll(token,'[session]').slice(0,650)})}))
server.requestTimeout=600000;server.headersTimeout=15000
let resolveClosed;const closed=new Promise(r=>resolveClosed=r)
async function close(){if(closing)return closed;closing=true;for(const j of work.values())if(j.status==='running')j.ctrl.abort();await Promise.allSettled([...work.values()].map(j=>j.promise));try{if(require.cache[require.resolve('./ai/index.cjs')])await ai().close?.()}catch{};server.closeAllConnections();await new Promise(r=>server.close(r));lifecycle('closed');resolveClosed()}
function lifecycle(status){fs.appendFileSync(path.join(home,'runtime.jsonl'),JSON.stringify({kind:'server',pid:process.pid,parent:process.ppid,executable:process.execPath,status,time:new Date().toISOString(),started:new Date(Date.now()-process.uptime()*1000).toISOString()})+'\n')}
async function start(){room();lifecycle('starting');if(!P.list().length)await P.demo();await new Promise((r,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',r)});origin='http://127.0.0.1:'+server.address().port;baseUrl=origin+prefix;return baseUrl}
module.exports={start,close}
if(require.main===module){process.once('SIGINT',()=>close());process.once('SIGTERM',()=>close());process.stdin.resume();process.stdin.on('end',()=>close());process.stdin.on('data',c=>{if(String(c).trim()==='close')close()});start().then(url=>console.log(url+'/')).catch(e=>{console.error(e.message);process.exitCode=1;process.stdin.pause()})}
