'use strict'
// Local integration checks use a new, isolated profile on each run.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process')
const evidence=process.env.LOCALSTUDIO_TEST_EVIDENCE||path.join(__dirname,'..','evidence');fs.mkdirSync(evidence,{recursive:true})
const base=path.join(process.env.LOCALAPPDATA,'LocalStudio','public-checks');fs.mkdirSync(base,{recursive:true})
const profile=fs.mkdtempSync(path.join(base,'run-'));process.env.LOCALSTUDIO_DATA=profile
const {dep,studio}=require('../core/paths.cjs'),P=require('../core/project.cjs'),I=require('../core/import.cjs'),server=require('../server.cjs')
const results=[],errors=[],foreign=new Set(),ledger=[{role:'public check',pid:process.pid,path:process.execPath,time:new Date().toISOString(),profile}]
const ok=(label,v)=>{assert.ok(v,label);results.push(label);console.log('PASS '+label)}
async function main(){
 let browser,baseUrl,port
 try{
 baseUrl=await server.start();port=Number(new URL(baseUrl).port)
 const get=async(u,d,bin,extra={})=>{const r=await fetch(baseUrl+'/'+u,d===undefined?undefined:{method:'POST',headers:{origin:new URL(baseUrl).origin,'X-LocalStudio':'1','Content-Type':bin?'application/octet-stream':'application/json',...extra},body:bin?d:JSON.stringify(d)});const v=await r.json();if(!r.ok)throw Error(v.error);return v}
 let p=await get('api/project?id='+(await get('api/projects'))[0].id)
 ok('새 프로필 3장면 예제',p.scenes.length===3&&p.assets.length===3)
 const list=await get('api/catalog');ok('공개 라이브러리 로드',list.length>=500)
 const recipe=list.find(x=>x.kind==='design'&&x.applies!==false);const revised=await get('api/apply',{recipe:recipe.id,scene:p.scenes[0]});ok('디자인 적용 이력',revised.catalog?.at(-1).id===recipe.id)
 let r=await get('api/parse',{kind:'text',text:'제목 A\n본문입니다.\n\n제목 B\n둘째 본문',name:'대본'});ok('대본을 장면으로 분리',r.length===2)
 ok('자막 시간 해석',(await get('api/parse',{kind:'srt',text:'1\n00:00:05,000 --> 00:00:06,500\n한국어 자막'}))[0].end===6.5)
 const puppeteer=dep('puppeteer-core')
 browser=await puppeteer.launch({executablePath:path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'),headless:true,args:['--disable-background-networking','--disable-sync','--disable-component-update','--no-first-run','--disable-breakpad','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']})
 ledger.push({role:'UI test browser',pid:browser.process().pid,path:browser.process().spawnfile,time:new Date().toISOString(),parent:process.pid})
 const page=await browser.newPage();await page.setRequestInterception(true);page.on('request',req=>{let a=req.url();if(a.startsWith(baseUrl+'/')||/^(data|blob|about):/.test(a))req.continue();else{foreign.add(new URL(a).hostname);req.abort()}});page.on('pageerror',e=>errors.push(e.message))
 await page.setViewport({width:1440,height:900});await page.goto(baseUrl+'/',{waitUntil:'domcontentloaded'})
 await page.waitForSelector('#home [data-mode=video]');await page.click('#home [data-mode=video]')
 await page.waitForSelector('#panelbody .card',{timeout:60000});await page.waitForSelector('#preview .ls-title');await new Promise(r=>setTimeout(r,700));await page.screenshot({path:path.join(evidence,'studio-desktop.png')})
 ok('실제 화면에 예제와 라이브러리 표시',(await page.$eval('#preview',e=>e.innerText)).includes('궤도'))
 await page.click('#duplicate');await page.waitForFunction(()=>document.querySelectorAll('#scenes .clip').length===4);await page.click('#undo');await page.waitForFunction(()=>document.querySelectorAll('#scenes .clip').length===3)
 await page.click('#save');await page.waitForFunction(()=>document.querySelector('#saved').textContent==='저장됨')
 ok('편집기 장면 복제와 실행 취소',true)
 await page.setViewport({width:390,height:844});await new Promise(r=>setTimeout(r,250));await page.screenshot({path:path.join(evidence,'studio-narrow.png')});ok('좁은 화면 가로 경계',await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 await page.setViewport({width:1024,height:768});await page.screenshot({path:path.join(evidence,'studio-1024.png')});ok('1024 화면 가로 경계',await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 ok('브라우저 스크립트 오류 없음',!errors.length);ok('편집 화면 외부 자료 요청 없음',foreign.size===0)
 p=await get('api/project?id='+p.id)
 const vf=path.join(profile,'tone.wav'),ff=path.join(process.env.USERPROFILE,'.codex','tooling','bin','ffmpeg.exe')
 cp.execFileSync(ff,['-v','error','-f','lavfi','-i','sine=frequency=330:duration=1','-ac','1',vf],{windowsHide:true})
 const {asset,project}=await get('api/upload?id='+p.id+'&rev='+p.rev+'&name=tone.wav',fs.readFileSync(vf),true);p=project;p.audio=[{file:asset.file,start:0,duration:1,offset:0,volume:.15}];p.captions=[{start:0,end:1,text:'한글 자막'}]
 if(!process.argv.includes('--full')){p.width=640;p.height=360;p.fps=8;p.scenes.forEach(s=>s.duration=1)}
 p=await get('api/save',{project:p,checkpoint:true});ok('버전 생성',(await get('api/versions?id='+p.id)).length>0)
 async function output(format){const j=await get('api/export',{id:p.id,rev:p.rev,format});let s;do{await new Promise(r=>setTimeout(r,250));s=await get('api/job?id='+j.id)}while(s.status==='running');assert.equal(s.status,'done',format+' '+s.message);const f=path.join(profile,'projects',p.id,'exports',s.result.name);ok(format+' 실제 파일 생성',fs.statSync(f).size>0);return f}
 for(const format of ['zip','srt','openmotion','html','pptx','pdf','png','css','react','json','lottie','skill','gif','mp4']){
 if(process.argv.includes('--full')&&!['mp4','zip','openmotion'].includes(format))continue
 const f=await output(format)
 if(format==='zip'||format==='openmotion'){const rr=await get('api/import-zip?name=roundtrip',fs.readFileSync(f),true);ok(format+' 재열기·원본 보존',JSON.stringify(rr.scenes)===JSON.stringify(p.scenes)&&rr.assets.length===p.assets.length)}
 if(format==='mp4'){
 const probe=path.join(path.dirname(ff),'ffprobe.exe'),info=JSON.parse(cp.execFileSync(probe,['-v','error','-show_streams','-show_format','-of','json',f]))
 const v=info.streams.find(x=>x.codec_type==='video'),a=info.streams.find(x=>x.codec_type==='audio');ok('MP4 길이·해상도·오디오',v.width===p.width&&v.height===p.height&&a&&Math.abs(Number(info.format.duration)-p.scenes.reduce((n,s)=>n+s.duration,0))<=1/p.fps+.0001)
 cp.execFileSync(ff,['-v','error','-i',f,'-f','null','-']);ok('MP4 전체 디코딩',true)
 const resultName=process.argv.includes('--full')?'localstudio-1080p.mp4':'sample.mp4';fs.copyFileSync(f,path.join(evidence,resultName))
 }
 }
 ok('외부 연결과 키 없이 제작·저장·출력',!errors.length&&foreign.size===0)
 }finally{
 if(browser){await browser.close();ledger.push({role:'UI test browser',status:'closed',pid:browser.process()?.pid})}
 await server.close();if(port){const idle=await new Promise(resolve=>{const s=require('net').connect(port,'127.0.0.1');s.once('error',()=>resolve(true));s.once('connect',()=>{s.end();resolve(false)})});ok('검사 리스너 종료',idle)}
 fs.writeFileSync(path.join(evidence,process.argv.includes('--full')?'full-test.json':'public-test.json'),JSON.stringify({time:new Date().toISOString(),results,errors,foreign:[...foreign],ledger},null,2))
 if(path.dirname(profile)===base&&path.basename(profile).startsWith('run-'))fs.rmSync(profile,{recursive:true,force:true})
 }
}
main().catch(e=>{console.error(String(e.stack||e).replace(/\/s\/[a-f0-9]{48}/g,'/s/[session]'));process.exitCode=1})
