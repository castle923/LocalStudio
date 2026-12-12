'use strict'
const fs=require('fs'),path=require('path'),assert=require('assert/strict')
const base=path.join(process.env.LOCALAPPDATA,'LocalStudio','public-checks');fs.mkdirSync(base,{recursive:true});const tmp=fs.mkdtempSync(path.join(base,'engine-'));process.env.LOCALSTUDIO_DATA=tmp
const {studio,tools,dir}=require('../core/paths.cjs'),P=require('../core/project.cjs'),{render}=require('../core/hf.cjs'),cp=require('node:child_process')
async function main(){const results=[],ledger=[];try{
 const p=await P.demo();p.scenes=p.scenes.slice(0,1);p.scenes[0].duration=1;p.width=640;p.height=360;p.fps=24
 for(const fmt of ['hf-mp4','hf-webm','hf-mov']){const job=path.join(tmp,fmt);fs.mkdirSync(job);const out=path.join(job,'export.'+fmt.slice(3));await render(p,dir(p.id),fmt,out,{dir:job,signal:new AbortController().signal,progress:()=>{},resource:e=>ledger.push(e)})
 const data=JSON.parse(cp.execFileSync(path.join(tools,'bin','ffprobe.exe'),['-v','error','-show_streams','-show_format','-of','json',out]));const v=data.streams.find(s=>s.codec_type==='video');assert.equal(v.width,640);assert.equal(v.height,360);assert.ok(Math.abs(+data.format.duration-1)<.07);results.push({format:fmt,codec:v.codec_name,bytes:fs.statSync(out).size});console.log('PASS',fmt,v.codec_name)}
 }finally{fs.writeFileSync(path.join(__dirname,'..','evidence','hyperframes-test.json'),JSON.stringify({results,ledger},null,2));if(path.dirname(tmp)===base&&path.basename(tmp).startsWith('engine-'))fs.rmSync(tmp,{recursive:true,force:true})}}
main().catch(e=>{console.error(e.message);process.exitCode=1})
