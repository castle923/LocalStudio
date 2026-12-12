'use strict'
const {spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path')
const dir=path.resolve(__dirname,'../evidence/ux'),out=path.join(dir,'suite-'+Date.now()+'.json')
fs.mkdirSync(dir,{recursive:true})
const jobs=[],report={pid:process.pid,creator:'main',exe:process.execPath,start:new Date().toISOString(),jobs}
function save(){fs.writeFileSync(out,JSON.stringify(report,null,2))}
async function run(){
 const names=process.argv.length>2?process.argv.slice(2):['workspace','portfolio-journey','editor-journey','public','player-motion','recipe-playback','portfolio-open-design','portfolio-designs','portfolio-design-samples','portfolio-document','github-portfolio']
 for(const name of names){
  if(!/^[a-z-]+$/.test(name))throw Error('Unknown test')
  const start=new Date().toISOString(),proc=spawn(process.execPath,[path.join(__dirname,name+'.cjs')],{windowsHide:true,env:{...process.env,LOCALSTUDIO_TEST_EVIDENCE:dir,LOCALSTUDIO_TEST_FIXTURE:'1',LOCALSTUDIO_TEST_GITHUB_URL:'',LOCALSTUDIO_TEST_PORTFOLIO_KOREAN:'1'}})
  const entry={name,pid:proc.pid,start,parent:process.pid,exe:process.execPath};jobs.push(entry);save()
  let output=''
  for(const stream of [proc.stdout,proc.stderr])stream.on('data',b=>output+=b.toString())
  const result=await new Promise((resolve,reject)=>{proc.once('error',reject);proc.once('close',resolve)})
  Object.assign(entry,{code:result,end:new Date().toISOString(),output:output.replace(/\/s\/[\da-z]{24,}/gi,'/session').slice(-3800)})
  if(result!==0){process.exitCode=1;console.log(entry.output)}
  console.log(name,result);save()
 }
 report.end=new Date().toISOString();save();console.log(path.basename(out))
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
