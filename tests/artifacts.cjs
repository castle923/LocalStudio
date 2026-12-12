'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const base=path.join(process.env.LOCALAPPDATA,'LocalStudio','public-checks');fs.mkdirSync(base,{recursive:true});const profile=fs.mkdtempSync(path.join(base,'art-'));process.env.LOCALSTUDIO_DATA=profile
const lib=require('../catalog/index.cjs'),{dep}=require('../core/paths.cjs'),A=require('../core/artifact.cjs'),R=require('../core/recipes.cjs'),P=require('../core/project.cjs'),server=require('../server.cjs')
const evidence=path.join(__dirname,'..','evidence'),res={},errors=[]
async function main(){let browser
 try{
 const url=await server.start(),p=P.load(P.list()[0].id),list=await lib.list()
 const origin=new URL(url).origin;const post=async(route,d)=>{const r=await fetch(url+'/api/'+route,{method:'POST',headers:{origin,'x-localstudio':'1','content-type':'application/json'},body:JSON.stringify(d)});const o=await r.json();assert.ok(r.ok,o.error);return o}
 const vid=list.find(x=>x.kind==='video'&&x.name==='Bold Poster'),mot=list.find(x=>x.id.includes('attention-pulse')&&x.kind==='motion')
 const s=await post('art',{recipe:vid.id,scene:p.scenes[0]});assert.ok(s.artifact.css.includes('@keyframes'));assert.ok(s.artifact.texts.length>0)
 res.templates=(await Promise.all(list.filter(x=>x.kind==='video').map(async x=>!!A.videoSource(x)))).filter(Boolean).length
 const m=await post('art',{recipe:mot.id,scene:p.scenes[1]});assert.equal(m.nativeRecipe,mot.id);res.motionPack=true
 const c=await post('chart',{data:'테스트,55\n정상,88',name:'내 표'});assert.ok(c.artifact.texts.includes('내 표'));s.artValues=s.artifact.texts.map(x=>x.trim()==='loud.'?'궤도':x)
 p.scenes=[s,m,c].map(x=>({...x,duration:2}));p.width=640;p.height=360;p.fps=6;const saved=await post('save',{project:p,checkpoint:true})
 browser=await dep('puppeteer-core').launch({executablePath:path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'),headless:true,args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
 const page=await browser.newPage();await page.setViewport({width:640,height:360});await page.setRequestInterception(true)
 page.on('request',r=>{if(r.url().startsWith(url+'/')||r.url().startsWith('about:')||r.url().startsWith('data:'))r.continue();else{errors.push(new URL(r.url()).hostname+' '+new URL(r.url()).pathname.replace(/\/s\/[a-z0-9]{48}/g,'/s/[session]'));r.abort()}})
 await page.goto(url+'/render.html?id='+p.id);await page.evaluate(p=>window.drawFrame(p,1.6),saved);const txt=await page.evaluate(()=>document.querySelector('iframe').contentDocument.body.innerText);assert.ok(txt.includes('궤도'));res.editableText=true;await page.screenshot({path:path.join(evidence,'source-template.png')})
 await page.evaluate(p=>window.drawFrame(p,2.7),saved);res.opaque=await page.evaluate(()=>document.querySelector('iframe').contentDocument===null);assert.ok(res.opaque);await page.screenshot({path:path.join(evidence,'source-motion.png')})
 await page.evaluate(p=>window.drawFrame(p,4.8),saved);assert.ok((await page.evaluate(()=>document.querySelector('iframe').contentDocument.body.innerText)).includes('내 표'));res.csv=true
 const j=await post('export',{id:p.id,rev:saved.rev,format:'mp4'});let job;do{await new Promise(r=>setTimeout(r,200));job=await(await fetch(url+'/api/job?id='+j.id)).json()}while(job.status==='running');assert.equal(job.status,'done',job.message);res.rendered=true
 fs.copyFileSync(path.join(profile,'projects',p.id,'exports',job.result.name),path.join(evidence,'source-motion-demo.mp4'))
 const archiveJob=await post('export',{id:p.id,rev:saved.rev,format:'openmotion'});let archive;do{await new Promise(r=>setTimeout(r,200));archive=await(await fetch(url+'/api/job?id='+archiveJob.id)).json()}while(archive.status==='running');assert.equal(archive.status,'done',archive.message);const zip=new(dep('adm-zip'))(path.join(profile,'projects',p.id,'exports',archive.result.name));assert.ok(zip.getEntry('assets/baked-0.mp4')&&zip.getEntry('assets/baked-1.mp4'));res.exchangeBaked=true;
 assert.equal(errors.length,0);res.offline=true;console.log(JSON.stringify(res))
 }finally{if(browser)await browser.close();await server.close();fs.writeFileSync(path.join(evidence,'source-test.json'),JSON.stringify({res,errors},null,2));if(path.dirname(profile)===base&&path.basename(profile).startsWith('art-'))fs.rmSync(profile,{recursive:true,force:true})}
}
main().catch(e=>{console.error(String(e.stack||e).replace(/\/s\/[a-z0-9]{48}/g,'/s/[session]'));process.exitCode=1})
