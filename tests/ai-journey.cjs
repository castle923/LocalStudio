'use strict'
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert/strict'),base=path.join(process.env.LOCALAPPDATA,'LocalStudio','public-checks');fs.mkdirSync(base,{recursive:true});const tmp=fs.mkdtempSync(path.join(base,'ai-run-'));process.env.LOCALSTUDIO_DATA=tmp
const {dir,tools,dep}=require('../core/paths.cjs'),P=require('../core/project.cjs'),I=require('../core/import.cjs'),server=require('../server.cjs'),evidence=path.join(__dirname,'..','evidence',...(process.env.LS_AI_BENCH?['bench']:[]));fs.mkdirSync(evidence,{recursive:true})
async function main(){const results={};let requested=process.argv.slice(2);if(!requested.length)requested=['text','tts','transcribe','vision','story','design','image','variation','music','video']
 try{
 const u=await server.start(),api=async(n,v)=>{const r=await fetch(u+'/api/'+n,v===undefined?{}:{method:'POST',headers:{origin:new URL(u).origin,'x-localstudio':'1','content-type':'application/json'},body:JSON.stringify(v)}),j=await r.json();assert.ok(r.ok,j.error);return j}
 const health=await api('ai');let p=P.load(P.list()[0].id);const pic=p.assets[0].file
 const sample=await I.unpack(fs.readFileSync(path.join(__dirname,'..','examples','궤도의 발견.zip'))),src=[...sample.keys()].find(k=>k.endsWith('.wav')),voice=I.addBuffer(p,sample.get(src),'한국어 예제.wav');p=P.save(p)
 const prompts={text:'봄을 주제로 짧은 한국어 제목 하나만 작성하세요.',tts:'부드러운 선이 화면 위에 새로운 장면을 그립니다.',story:'디자인 도구를 소개하는 한국어 세 장면 기획을 작성하세요.',vision:'이 그림에서 보이는 색과 형태를 한국어 한 문장으로 묘사하세요.',image:'A blue ceramic vase on a warm white studio table, afternoon window light, minimal product photography',music:'Soft instrumental piano, quiet three note opening, gentle chords, no vocals',video:'A blue circle drifting to the right on a soft pastel background',transcribe:''}
 for(const action of requested){
  const op=({variation:'image',design:'text'})[action]||action;const result=results[action]={ready:!!health.features?.[op]?.ready,detail:health.features?.[op]?.detail},st=Date.now()
  try{
   assert.ok(result.ready,'로컬 모델 미준비');const j=await api('generate',{id:p.id,action:op,prompt:action==='variation'?'원본 구도를 유지하고 파란 도자기처럼 색을 조절합니다.':action==='design'?'Return only a complete self-contained HTML design with CSS and a visible Korean title about the night sky, no scripts or links.':prompts[action],duration:2,file:['vision','variation'].includes(action)?pic:action==='transcribe'?voice.file:undefined})
   let job;do{await new Promise(r=>setTimeout(r,550));job=await api('job?id='+j.id)}while(job.status==='running');assert.equal(job.status,'done',job.message);const r=job.result
   if(['text','vision'].includes(action)){assert.ok(r.text?.trim().length>1);result.text=r.text.slice(0,240)}
   if(action==='design'){assert.match(r.text,/<(?:html|div|body|section|h1)\b/i);const a=await api('art',{source:r.text.replace(/^\s*\x60\x60\x60(?:html)?\s*|\s*\x60\x60\x60\s*$/gi,''),scene:{title:'AI 디자인',duration:3}});assert.ok(a);result.characters=r.text.length}if(action==='story'){assert.ok(r.scenes?.length||r.text?.length);result.count=r.scenes?.length||0;result.text=r.scenes?.[0]?.title||r.text?.slice(0,150)}
   if(action==='transcribe'){assert.ok(r.captions?.length||r.text?.trim());result.text=(r.captions?.map(c=>c.text).join(' ')||r.text).slice(0,250);assert.match(result.text,/[가-힣]/)}
   if(r.asset){const f=path.join(dir(p.id),'assets',r.asset.file);result.bytes=fs.statSync(f).size;assert.ok(result.bytes>200)
    if(op==='image'){const st=await dep('sharp')(f).stats(),m=await dep('sharp')(f).metadata();assert.ok(st.channels.some(ch=>ch.stdev>2));result.size=[m.width,m.height]}
    if(['tts','music','video'].includes(action)){const meta=JSON.parse(cp.execFileSync(path.join(tools,'bin','ffprobe.exe'),['-v','error','-show_format','-show_streams','-of','json',f]));result.seconds=+meta.format.duration;assert.ok(result.seconds>.2);const v=meta.streams.find(s=>s.codec_type===(action==='video'?'video':'audio'));assert.ok(v);result.codec=v.codec_name
     if(action==='video'){const raw=cp.execFileSync(path.join(tools,'bin','ffmpeg.exe'),['-v','error','-i',f,'-vf','scale=64:64','-f','framemd5','-'],{maxBuffer:2e6}).toString();assert.ok(new Set(raw.split('\n').filter(l=>/^0,/.test(l)).map(l=>l.split(',').at(-1))).size>1)}
     else{const pcm=cp.execFileSync(path.join(tools,'bin','ffmpeg.exe'),['-v','error','-i',f,'-ac','1','-ar','8000','-f','s16le','-'],{maxBuffer:4e6});let peak=0;for(let i=0;i<pcm.length-1;i+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(i)));assert.ok(peak>128);result.peak=peak}
    }
    const d=path.join(__dirname,'..','examples','로컬 AI');fs.mkdirSync(d,{recursive:true});if(!process.env.LS_AI_BENCH)fs.copyFileSync(f,path.join(d,action+path.extname(f)))
   }result.ok=true
  }catch(e){result.ok=false;result.reason=String(e.message).slice(0,420)}
  result.elapsedSeconds=Math.round((Date.now()-st)/100)/10;console.log(action,result.ok,result.elapsedSeconds,result.reason||'')
  const file=path.join(evidence,'ai-integration.json');let prev={};if(fs.existsSync(file))prev=JSON.parse(fs.readFileSync(file,'utf8'));fs.writeFileSync(file,JSON.stringify({...prev,...results},null,2))
 }
 if(Object.values(results).some(r=>!r.ok))process.exitCode=1
 }finally{await server.close();const journal=path.join(tmp,'runtime.jsonl');if(fs.existsSync(journal)){const dst=path.join(evidence,'ai-resources.jsonl');fs.appendFileSync(dst,fs.readFileSync(journal))}if(path.dirname(tmp)===base&&path.basename(tmp).startsWith('ai-run-'))fs.rmSync(tmp,{recursive:true,force:true})}}
main().catch(e=>{console.error(e.message);process.exitCode=1})
