'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url')
const base=path.join(process.env.LOCALAPPDATA,'LocalStudio','public-checks');fs.mkdirSync(base,{recursive:true});const tmp=fs.mkdtempSync(path.join(base,'interop-'));process.env.LOCALSTUDIO_DATA=tmp
const {studio}=require('../core/paths.cjs'),P=require('../core/project.cjs'),{projectArchive}=require('../core/interop.cjs'),lib=require('../catalog/index.cjs'),{recipe}=require('../core/recipes.cjs')
async function main(){
 const res={date:new Date().toISOString(),recipes:{packaged:[],unavailable:[]}};const om=path.join(studio,'openmotion')
 try{
 const p=await P.demo(),f=path.join(tmp,'source.zip');p.captions=[{start:0,end:1,text:'테스트 자막'}];await projectArchive(p,path.join(tmp,'projects',p.id),f,{signal:new AbortController().signal})
 const load=n=>import(pathToFileURL(path.join(om,n)))
 const {WorkspaceStore}=await load('workspace.ts'),{importProjects}=await load('project-archive.ts')
 const native=new WorkspaceStore(path.join(tmp,'openmotion'))
 const imported=await importProjects(native,'localstudio-private-example',fs.readFileSync(f),om)
 assert.equal(imported.projects.length,1);res.openmotionImport=true;console.log('PASS upstream OpenMotion imports ZIP')
 const list=(await lib.list()).filter(x=>x.kind==='motion')
 for(let i=0;i<list.length;i+=4)await Promise.all(list.slice(i,i+4).map(async x=>{try{const r=await recipe(x.id);assert.ok(r.html.includes('<script>'));res.recipes.packaged.push(x.id)}catch(e){res.recipes.unavailable.push({id:x.id,reason:String(e.message).split('\n')[0]})}}))
 console.log('Native motion source packages',res.recipes.packaged.length,'unavailable',res.recipes.unavailable.length)
 }finally{fs.writeFileSync(path.join(__dirname,'..','evidence','upstream-test.json'),JSON.stringify(res,null,2));if(path.dirname(tmp)===base&&path.basename(tmp).startsWith('interop-'))fs.rmSync(tmp,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
