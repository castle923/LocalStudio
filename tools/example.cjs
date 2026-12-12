'use strict'
const path=require('path'),fs=require('fs'),cp=require('child_process'),base=path.join(process.env.LOCALAPPDATA,'LocalStudio','public-checks');fs.mkdirSync(base,{recursive:true});const tmp=fs.mkdtempSync(path.join(base,'example-'));process.env.LOCALSTUDIO_DATA=tmp
const out=path.join(__dirname,'..','examples'),{dir,tools}=require('../core/paths.cjs'),server=require('../server.cjs'),P=require('../core/project.cjs'),I=require('../core/import.cjs'),render=require('../render/index.cjs')
async function main(){const resources=[];try{
 fs.mkdirSync(out,{recursive:true});const url=await server.start();let p=P.load(P.list()[0].id);p.name='궤도의 발견 · 내레이션 예제'
 cp.execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',"$arg1=$env:LS_EXAMPLE_TMP;$src=[IO.File]::ReadAllText($env:LS_VOICE_SCRIPT,[Text.Encoding]::UTF8);& ([ScriptBlock]::Create($src)) -Folder $arg1"],{env:{...process.env,LS_EXAMPLE_TMP:tmp,LS_VOICE_SCRIPT:path.join(__dirname,'example-voice.ps1')},windowsHide:true,timeout:30000})
 const captions=['반복되는 선에서, 새로운 궤도가 태어납니다.','형태가 바뀔 때마다 리듬도 달라집니다.','빛을 따라, 나만의 장면을 만들어 보세요.']
 p.captions=[];for(let i=0;i<3;i++){const f=path.join(tmp,'voice-'+i+'.wav'),duration=Number(cp.execFileSync(path.join(tools,'bin','ffprobe.exe'),['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',f])),a=I.addBuffer(p,fs.readFileSync(f),'한국어 내레이션 '+(i+1)+'.wav')
 p.audio.push({file:a.file,start:i*10+1,offset:0,duration,volume:1});p.captions.push({start:i*10+1,end:i*10+1+duration,text:captions[i]})}
 p=P.save(p,{checkpoint:true});const ctx={signal:new AbortController().signal,progress:()=>{},baseUrl:url,projectId:p.id,dir:tmp,resource:e=>resources.push(e)}
 await I.projectZip(p,dir(p.id),path.join(tmp,'example.zip'),ctx);await require('../catalog/index.cjs').publish(p,dir(p.id),'pptx',path.join(tmp,'example.pptx'),ctx);await render.publish(p,dir(p.id),'mp4',path.join(tmp,'example.mp4'),ctx)
 for(const e of ['zip','pptx','mp4'])fs.copyFileSync(path.join(tmp,'example.'+e),path.join(out,'궤도의 발견.'+e))
 const f=path.join(out,'궤도의 발견.mp4');cp.execFileSync(path.join(tools,'bin','ffmpeg.exe'),['-v','error','-i',f,'-f','null','-'])
 fs.writeFileSync(path.join(__dirname,'..','evidence','narrated-example.json'),JSON.stringify({resources,voice:'Microsoft Heami Desktop - Korean',captions:p.captions,bytes:fs.statSync(f).size},null,2));console.log('Generated ZIP, PPTX, narrated 1080p MP4')
 }finally{await server.close();if(path.dirname(tmp)===base&&path.basename(tmp).startsWith('example-'))fs.rmSync(tmp,{recursive:true,force:true})}}
main().catch(e=>{console.error(e.message);process.exitCode=1})
