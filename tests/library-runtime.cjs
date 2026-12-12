'use strict'
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
const base=path.join(process.env.LOCALAPPDATA,'LocalStudio','public-checks');fs.mkdirSync(base,{recursive:true});const tmp=fs.mkdtempSync(path.join(base,'shelf-'));process.env.LOCALSTUDIO_DATA=tmp
const {dep}=require('../core/paths.cjs'),catalog=require('../core/library.cjs'),art=require('../core/artifact.cjs'),server=require('../server.cjs'),P=require('../core/project.cjs')
const result={created:new Date().toISOString(),opened:[],errors:[],documents:[],outside:[],notes:'모션 원본 로드·프레임 응답 및 스크립트 오류 검사. 시각적 일치 판정은 제외.'}
async function main(){let browser
 try{
 const u=await server.start(),items=await catalog.list(),list=items.filter(x=>x.kind==='motion'),project=P.load(P.list()[0].id);let i=0
 const other=items.filter(x=>x.kind==='design'||x.kind==='video')
 for(const x of other){const src=art.videoSource(x);if(!src)continue;const out=art.compile(src);result.documents.push({id:x.id,source:true,texts:out.texts.length,cssBytes:out.css.length})}
 browser=await dep('puppeteer-core').launch({executablePath:path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'),headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
 result.browser={pid:browser.process().pid,exe:browser.process().spawnfile,parent:process.pid}
 async function runner(){const pg=await browser.newPage();let errs=[]
 pg.on('pageerror',e=>errs.push(e.message.slice(0,220)));await pg.setViewport({width:400,height:225});await pg.setRequestInterception(true);pg.on('request',r=>{if(r.url().startsWith(u+'/')||/^(data|about|blob):/.test(r.url()))r.continue();else{result.outside.push(new URL(r.url()).hostname);r.abort()}})
 await pg.goto(u+'/render.html?id='+project.id)
 while(i<list.length){const x=list[i++];errs=[];try{await pg.evaluate(async(p,id)=>{p.scenes[0].nativeRecipe=id;await window.drawFrame(p,.25)},project,x.id);const frame=pg.frames().find(f=>f.parentFrame()===pg.mainFrame());const visible=await frame.evaluate(()=>document.body.children.length>0);assert.ok(visible);if(errs.length)throw Error(errs.join(' | '));result.opened.push(x.id)}catch(e){result.errors.push({id:x.id,reason:e.message.slice(0,230)})};if(i%50===0)console.log('checked',i)}await pg.close()}
 await Promise.all([runner(),runner()]);console.log('opened',result.opened.length,'errors',result.errors.length,'documents',result.documents.length);assert.equal(result.opened.length,list.length,'모든 원본이 시간 내 프레임을 반환해야 합니다.');assert.equal(result.outside.length,0,'원본 모션이 외부 자원을 요청했습니다.')
 }finally{if(browser)await browser.close();await server.close();fs.writeFileSync(path.join(__dirname,'..','evidence','library-runtime.json'),JSON.stringify(result,null,2));if(path.dirname(tmp)===base&&path.basename(tmp).startsWith('shelf-'))fs.rmSync(tmp,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e.message.replace(/\/s\/[a-f0-9]{48}/g,'/s/[session]'));process.exitCode=1})
