'use strict'
const {fs,path,root}=require('../core/paths.cjs'),{list}=require('../core/library.cjs')
async function main(){
 const e=path.join(root,'evidence'),read=n=>JSON.parse(fs.readFileSync(path.join(e,n),'utf8')),runtime=read('library-runtime.json'),visited=new Set(runtime.opened),sources=new Set(runtime.documents.map(d=>d.id)),sourcesPacked=new Set(read('upstream-test.json').recipes.packaged)
 const items=await list(),rows=items.map(x=>({id:x.id,kind:x.kind,name:x.name,commit:x.origin?.revision,path:x.origin?.path,license:x.license,canApplyAsStyle:!!x.applies,sourceDocumentVerified:sources.has(x.id),standaloneSourceBuilt:sourcesPacked.has(x.id),standaloneFrameVerified:visited.has(x.id),scope:x.kind==='reference'?'참고·코드 읽기':x.kind==='prompt'?'로컬 모델의 입력':x.kind==='plugin'?'지침 읽기·프롬프트 사용':'기능표 참고'}))
 fs.writeFileSync(path.join(e,'source-inventory.json'),JSON.stringify({generated:new Date().toISOString(),rows},null,1));console.log('catalog rows verified',rows.length)
}main().catch(e=>{console.error(e);process.exitCode=1})
