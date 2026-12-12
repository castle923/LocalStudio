'use strict'
const path=require('node:path'),fs=require('node:fs'),os=require('node:os')
const root=path.resolve(__dirname,'..'),home=path.resolve(process.env.LOCALSTUDIO_DATA||path.join(process.env.LOCALAPPDATA,'LocalStudio','workspace'))
const tools=path.join(os.homedir(),'.codex','tooling'),studio=path.join(tools,'design-studio'),om=path.join(studio,'openmotion','node_modules')
const dep=name=>require(path.join(om,name))
const mkdir=p=>(fs.mkdirSync(p,{recursive:true}),p)
const projects=mkdir(path.join(home,'projects')),jobs=mkdir(path.join(home,'jobs'))
const {randomUUID:uuid}=require('crypto')
function check(ok,msg='잘못된 요청입니다.'){if(!ok)throw new Error(msg)}
function id(v){check(typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v),'프로젝트 번호가 올바르지 않습니다.');return v}
function file(v){check(typeof v==='string'&&/^[a-z0-9][a-z0-9_.-]{0,130}$/i.test(v)&&!v.includes('..')&&!v.endsWith('.')&&!/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(v),'허용되지 않는 파일 이름입니다.');return v}
function boundary(base,target){
 const absolute=path.resolve(target),relative=path.relative(path.resolve(base),absolute);check(relative!== '..'&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative),'저장소 경계를 벗어났습니다.')
 let cur=path.resolve(base);for(const part of relative.split(path.sep).filter(Boolean)){cur=path.join(cur,part);if(fs.existsSync(cur)){check(!fs.lstatSync(cur).isSymbolicLink(),'연결된 경로는 사용하지 않습니다.');const real=fs.realpathSync(cur),r=path.relative(fs.realpathSync(base),real);check(r!=='..'&&!r.startsWith('..'+path.sep)&&!path.isAbsolute(r),'저장소 밖의 파일입니다.')}}return absolute
}
function dir(v){return boundary(projects,path.join(projects,id(v)))}
function atomic(p,content){const tmp=p+'.'+uuid()+'.part';try{fs.writeFileSync(tmp,content,{flag:'wx'});fs.renameSync(tmp,p)}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}}
const json=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'')),write=(p,v)=>atomic(p,JSON.stringify(v,null,2))
function room(bytes=0){const s=fs.statfsSync(home);check(s.bavail*s.bsize-bytes>=40*1024**3,'C 드라이브 여유 40 GiB를 유지해야 합니다.')}
module.exports={path,fs,root,home,tools,studio,dep,mkdir,projects,jobs,uuid,check,id,file,dir,atomic,json,write,room,boundary}
