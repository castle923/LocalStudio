'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'localstudio-od-integration-'))
process.env.LOCALSTUDIO_DATA=tmp
const {start,close}=require('../server.cjs'),{documentFor}=require('../core/portfolio-assets.cjs')
const {importZip}=require('../core/import.cjs'),{makePrompt,readDraft}=require('../core/portfolio-korean.cjs')
const evidence=process.env.LOCALSTUDIO_TEST_EVIDENCE||path.join(__dirname,'../evidence/open-design-portfolio'),report={pid:process.pid,parent:process.ppid,exe:process.execPath,start:new Date().toISOString(),tmp}
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
async function main(){
 const base=(await start())+'/'
 report.port=Number(new URL(base).port)
 async function call(url,d){const r=await fetch(base+url,d===undefined?{}:{method:'POST',headers:{Origin:new URL(base).origin,'Content-Type':'application/json','X-LocalStudio':'1'},body:JSON.stringify(d)});const json=await r.json();if(!r.ok)throw Error(json.error);return json}
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 async function job(j){for(let i=0;i<800;i++){const s=await call('api/job?id='+j.id);if(s.status==='done')return s.result;if(s.status!=='running')throw Error(s.message);await wait(220)}throw Error('작업 시간 초과')}
 let p=await call('api/create',{kind:'portfolio',name:'포트폴리오 통합 시험'})
 const entry={title:'컬러 점검',summary:'Checks colour contrast and supports keyboard navigation in a prototype.',features:['Keyboard navigation','Colour contrast'],role:'',contribution:'',result:'',url:'https://github.com/example/sample'}
 const draft={theme:'paper',projects:[entry]}
 const baseline=await documentFor(p,draft)
 const designs=await call('api/portfolio-designs'),templates=await call('api/portfolio-templates')
 assert.equal(designs.length,152);assert.equal(templates.length,115)
 const signatures=new Set()
 for(const choice of designs){const r=await call('api/portfolio-preview',{id:p.id,portfolio:{...draft,designId:choice.id}});assert.ok(r.html.includes('data-design="'+choice.id+'"'));signatures.add(hash(r.html.match(/<style>([\s\S]*?)<\/style>/)[1]));assert.ok(!r.html.includes('<script'));assert.ok(r.html.includes(entry.summary))}
 assert.ok(signatures.size>100)
 report.designs=designs.length;report.distinctStylesheets=signatures.size
 const layouts=new Set()
 for(const [i,choice] of templates.entries()){
  const layout=await call('api/portfolio-templates?id='+encodeURIComponent(choice.id))
  assert.ok(layout.guidance.trim());layouts.add(layout.layout)
  const d={...draft,templateId:choice.id,designId:designs[i].id},r=await call('api/portfolio-preview',{id:p.id,portfolio:d})
  assert.ok(r.html.includes('data-layout="'+layout.layout+'"'));assert.ok(r.html.includes('data-template="'+choice.id+'"'));assert.ok(r.html.includes(entry.summary))
 }
 report.templates=templates.length;report.layouts=[...layouts]
 assert.equal((await call('api/portfolio-preview',{id:p.id,portfolio:draft})).html,baseline)
 await assert.rejects(call('api/portfolio-preview',{id:p.id,portfolio:{...draft,designId:'unknown-portfolio-style'}}))
 await assert.rejects(call('api/portfolio-preview',{id:p.id,portfolio:{...draft,templateId:'not-a-template'}}))
 await assert.rejects(call('api/portfolio-preview',{id:p.id,portfolio:{...draft,designId:'../airbnb'}}))
 assert.match(makePrompt({...entry,targetRole:'프론트엔드 개발'}),/프론트엔드 개발/)
 assert.throws(()=>makePrompt({...entry,targetRole:'x'.repeat(251)}))
 assert.throws(()=>makePrompt({title:'Test',summary:'',features:[]}))
 assert.throws(()=>readDraft(''))
 assert.throws(()=>readDraft('사용자 경험을 향상시켰습니다.',entry))
 assert.throws(()=>readDraft('속도를 30% 높였습니다.',entry))
 assert.throws(()=>readDraft('색상 대비를 확인합니다.',entry),/원문의 조건/)
 assert.equal(readDraft('색 대비를 확인하는 시험판입니다.',entry),'색 대비를 확인하는 시험판입니다.')
 assert.equal(readDraft('색상 대비를 확인하는 프로토타입입니다.',entry),'색상 대비를 확인하는 프로토타입입니다.')
 const info=await call('api/portfolio-design-samples?design=airbnb')
 assert.ok(info.length>=2);for(const s of info){const query='design=airbnb&sample='+encodeURIComponent(s.id);const r=await call('api/portfolio-design-samples?'+query);const f=await fetch(base+'portfolio-design-example?'+query);assert.equal(f.status,200);assert.equal(await f.text(),r.html);assert.ok(f.headers.get('content-disposition').includes('attachment;'))}
 p.portfolio={...draft,designId:'airbnb',templateId:'blog-post'};p=await call('api/save',{project:p,checkpoint:true})
 const preview=await call('api/portfolio-preview',{id:p.id,portfolio:p.portfolio})
 for(const format of ['portfolio-html','zip']){const result=await job(await call('api/export',{id:p.id,rev:p.rev,format}));const r=await fetch(base+'download?id='+p.id+'&file='+encodeURIComponent(result.name));assert.equal(r.status,200)
  if(format==='portfolio-html'){assert.equal(await r.text(),preview.html);report.previewEqualsDownload=true}
  else{const incoming=await importZip(Buffer.from(await r.arrayBuffer()),'복구 시험');assert.equal(incoming.portfolio.designId,'airbnb');assert.equal(incoming.portfolio.templateId,'blog-post');assert.equal(incoming.portfolio.projects[0].summary,entry.summary);report.zipRoundTrip=true}}
 if(process.env.LOCALSTUDIO_TEST_PORTFOLIO_KOREAN==='1'){
  const res=await job(await call('api/portfolio-korean',{id:p.id,...entry,targetRole:'프론트엔드 개발',templateId:'blog-post'}));report.koreanDraft=res.text
  assert.match(res.text,/프로토타입|시제품|시험|시범|prototype/i);const after=await call('api/project?id='+p.id);assert.deepEqual(after.portfolio,p.portfolio);report.suggestionDidNotModifyProject=true
 }
}
main().catch(e=>{console.error(e.message);report.error=e.message;process.exitCode=1}).finally(async()=>{
 await close()
 const ledger=path.join(tmp,'runtime.jsonl');if(fs.existsSync(ledger))report.resources=fs.readFileSync(ledger,'utf8').trim().split('\n').filter(Boolean).map(x=>JSON.parse(x))
 if(path.dirname(tmp)===os.tmpdir()&&path.basename(tmp).startsWith('localstudio-od-integration-'))fs.rmSync(tmp,{recursive:true,force:true})
 report.closed=!fs.existsSync(tmp);report.end=new Date().toISOString();fs.mkdirSync(evidence,{recursive:true});fs.writeFileSync(path.join(evidence,'integration.json'),JSON.stringify(report,null,2));console.log(report.error||'PASS · '+report.designs+'개 스타일, '+report.templates+'개 템플릿, HTML·ZIP')
})
