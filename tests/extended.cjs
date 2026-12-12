'use strict'
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),base=path.join(process.env.LOCALAPPDATA,'LocalStudio','public-checks');fs.mkdirSync(base,{recursive:true});const tmp=fs.mkdtempSync(path.join(base,'extra-'));process.env.LOCALSTUDIO_DATA=tmp
const P=require('../core/project.cjs'),I=require('../core/import.cjs'),{dir,dep}=require('../core/paths.cjs'),art=require('../core/artifact.cjs'),cat=require('../catalog/index.cjs'),g=require('../core/storyboard.cjs')
const results=[]
async function main(){let browser;try{
 let p=await P.demo();const graph=g.graph(p),sc=await g.compose(graph);assert.deepEqual(sc.map(s=>s.title),p.scenes.map(s=>s.title));results.push('공식 content-graph 왕복');const data={...graph,nodes:[{kind:'data',id:'a',label:'차트',data:[['서울',23],['부산',10]]}],edges:[]};assert.ok((await g.compose(data))[0].artSource.includes('서울'));results.push('콘텐츠 그래프에서 차트 생성')
 assert.ok(!I.public4('127.0.0.1')&&!I.public4('192.168.0.1'));assert.throws(()=>I.zipName('../invalid'));results.push('범위 밖 입력 거절')
 const v=await cat.list(),entry=v.find(x=>x.kind==='video'&&x.name==='Bold Poster'),m=v.find(x=>x.kind==='motion'&&x.id.includes('attention-pulse'))
 p.scenes=[P.scene({...p.scenes[0],artSource:art.videoSource(entry),duration:2}),P.scene({...p.scenes[1],nativeRecipe:m.id,duration:2})];p.width=640;p.height=360;p=P.save(p,{checkpoint:true});assert.ok(P.revisions(p.id).length);const src=fs.readFileSync(path.join(dir(p.id),'project.json'),'utf8');assert.doesNotThrow(()=>P.normalize(JSON.parse(src)));results.push('원본 구성 저장·재검증')
 const ctx={signal:new AbortController().signal,progress:()=>{}};for(const format of ['html','pptx','png','pdf','react']){
 const f=path.join(tmp,'output.'+format);await cat.publish(p,dir(p.id),format,f,ctx);assert.ok(fs.statSync(f).size>100);results.push('원본 장면 '+format+' 출력')
 if(format==='html'){assert.ok(fs.readFileSync(f,'utf8').includes('window.LocalStudioRecipePages'));browser=await dep('puppeteer-core').launch({executablePath:path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'),headless:true,args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});const page=await browser.newPage();await page.goto(require('url').pathToFileURL(f).href);await page.evaluate(()=>window.localStudioReady);assert.equal(await page.$$eval('.page iframe',xs=>xs.length),2);results.push('인터넷 차단 독립 HTML 재열기')}
 if(format==='pptx'){const zip=new (dep('adm-zip'))(f);assert.ok(zip.getEntries().some(x=>x.entryName.startsWith('ppt/media/')));results.push('PPTX 원본 디자인 이미지 보존')}
 }console.log(results.join('\n'))
 }finally{if(browser)await browser.close();fs.writeFileSync(path.join(__dirname,'..','evidence','extended-test.json'),JSON.stringify({results},null,2));if(path.dirname(tmp)===base&&path.basename(tmp).startsWith('extra-'))fs.rmSync(tmp,{recursive:true,force:true})}}
main().catch(e=>{console.error(e.message);process.exitCode=1})
