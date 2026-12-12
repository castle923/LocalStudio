'use strict'
const {fs,dep,path,home,mkdir}=require('./paths.cjs'),{pathToFileURL}=require('node:url')
async function snapshot(project,assets,format,ctx){
 const chrome=path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'),base=mkdir(path.join(ctx?.dir||home,'snapshots')),scratch=fs.mkdtempSync(path.join(base,'view-'))
 let b,closing
 const close=()=>b&&(closing||=b.close());ctx?.signal?.addEventListener('abort',close,{once:true})
 try{
  ctx?.signal?.throwIfAborted();const f=path.join(scratch,'page.html');fs.writeFileSync(f,await require('../catalog/web.cjs').webHtml(project,assets,format))
  b=await dep('puppeteer-core').launch({headless:true,executablePath:chrome,args:['--disable-background-networking','--disable-sync','--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND']})
  const proc=b.process();ctx?.resource?.({kind:'document renderer',pid:proc.pid,parent:process.pid,executable:proc.spawnfile,time:new Date().toISOString(),status:'started'})
  ctx?.signal?.throwIfAborted();const page=await b.newPage();await page.setViewport({width:project.width,height:project.height});await page.setRequestInterception(true)
  const url=pathToFileURL(f).href;page.on('request',r=>{if(r.url()===url||/^(?:about|data|blob):/.test(r.url()))r.continue().catch(()=>{});else r.abort().catch(()=>{})})
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});await page.waitForFunction(()=>!!window.localStudioReady,{timeout:10000});await page.evaluate(()=>window.localStudioReady)
  ctx?.signal?.throwIfAborted()
  if(format==='png')return Buffer.from(await (await page.$('.page')).screenshot({type:'png'}))
  return Buffer.from(await page.pdf({preferCSSPageSize:true,printBackground:true}))
 }finally{ctx?.signal?.removeEventListener('abort',close);const pid=b?.process()?.pid;await close();if(pid)ctx?.resource?.({kind:'document renderer',pid,status:'closed',time:new Date().toISOString()});if(path.dirname(scratch)===base&&path.basename(scratch).startsWith('view-'))fs.rmSync(scratch,{recursive:true,force:true});try{fs.rmdirSync(base)}catch{}}
}
module.exports={snapshot}
