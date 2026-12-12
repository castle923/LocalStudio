'use strict'
const fs=require('node:fs'),path=require('node:path')
const help='LocalStudio CLI\n  list\n  new [프로젝트 이름]\n  example\n  catalog <검색어>\n  story <프로젝트 번호> <대본파일.txt>\n  import <프로젝트.zip>\n  export <프로젝트 번호> <mp4|gif|pptx|html|zip|openmotion|...>\n  models\n  ai <프로젝트 번호> <story|text|tts|image|music|video> <프롬프트>\n실행 결과는 로컬 프로젝트 폴더에 저장합니다.'
const [cmd,...args]=process.argv.slice(2)
async function main(){
 if(!cmd||['help','--help','-h'].includes(cmd)){console.log(help);return}
 const {start,close}=require('./server.cjs'),{dir}=require('./core/paths.cjs')
 let url,job,cancelled=false
 const req=async(n,v,binary=false)=>{const r=await fetch(url+'/'+n,v===undefined?{}:{method:'POST',headers:{origin:new URL(url).origin,'x-localstudio':'1','content-type':binary?'application/octet-stream':'application/json'},body:binary?v:JSON.stringify(v)}),j=await r.json();if(!r.ok)throw Error(j.error);return j}
 const cancel=()=>{cancelled=true;if(job)req('api/cancel',{id:job}).catch(()=>{})}
 process.on('SIGINT',cancel)
 async function wait(x){job=x.id;let last=-1;for(;;){if(cancelled)await req('api/cancel',{id:job});const j=await req('api/job?id='+job);if(j.status==='done')return j.result;if(j.status!=='running')throw Error(j.message);if(last!==j.percent){process.stderr.write(j.percent+'% '+j.message+'\n');last=j.percent}await new Promise(r=>setTimeout(r,500))}}
 try{url=await start();let out
 if(cmd==='list')out=await req('api/projects')
 else if(cmd==='new'||cmd==='example'){const p=await req('api/create',{name:args.join(' '),demo:cmd==='example'});out={id:p.id,name:p.name,project:dir(p.id)}}
 else if(cmd==='models')out=await req('api/ai')
 else if(cmd==='catalog'){const q=args.join(' ').toLowerCase();out=(await req('api/catalog')).filter(x=>(x.name+' '+x.id).toLowerCase().includes(q)).slice(0,40).map(x=>({id:x.id,name:x.name,kind:x.kind}))}
 else if(cmd==='import'){const f=path.resolve(args[0]||'');if(fs.statSync(f).size>300*1024**2)throw Error('300 MiB 이하 ZIP을 선택하세요.');const p=await req('api/import-zip?name='+encodeURIComponent(path.basename(f)),fs.readFileSync(f),true);out={id:p.id,name:p.name,project:dir(p.id)}}
 else if(['story','export','ai'].includes(cmd)){const p=await req('api/project?id='+encodeURIComponent(args[0]||''));if(cmd==='story'){const f=path.resolve(args[1]||'');if(fs.statSync(f).size>1024**2)throw Error('1 MiB 이하 대본을 선택하세요.');const scenes=await req('api/parse',{text:fs.readFileSync(f,'utf8'),name:path.basename(f),kind:'text'});p.scenes.push(...scenes);const s=await req('api/save',{project:p,checkpoint:true});out={id:s.id,count:s.scenes.length}}
 else if(cmd==='export'){const r=await wait(await req('api/export',{id:p.id,rev:p.rev,format:args[1]||'mp4'}));out={file:path.join(dir(p.id),'exports',r.name),bytes:r.size}}
 else{const r=await wait(await req('api/generate',{id:p.id,action:args[1],prompt:args.slice(2).join(' ')}));out=r;if(r.asset)out.file=path.join(dir(p.id),'assets',r.asset.file);if(r.scenes?.length){const current=await req('api/project?id='+p.id);current.scenes.push(...r.scenes);await req('api/save',{project:current,checkpoint:true});out.added=r.scenes.length}}}
 else throw Error(help);console.log(JSON.stringify(out,null,2))
 }finally{process.removeListener('SIGINT',cancel);await close()}
}
main().catch(e=>{console.error(String(e.message).replace(/\/s\/[a-z0-9]{48}/g,'/s/[session]'));process.exitCode=1})
