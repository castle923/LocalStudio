'use strict'
const {studio,path,check}=require('./paths.cjs'),{scene}=require('./project.cjs'),{pathToFileURL}=require('node:url'),{chart}=require('./artifact.cjs')
const engine=()=>import(pathToFileURL(path.join(studio,'html-video','packages','content-graph','dist','index.js')).href)
function graph(p){
 const nodes=p.scenes.map(s=>({id:s.id,kind:'text',label:s.title,text:s.title+'\n'+s.body,frameIntent:s.layout,durationSec:s.duration}));return {schemaVersion:1,intent:'explainer',synopsis:p.name,nodes,edges:nodes.slice(1).map((v,i)=>({from:nodes[i].id,to:v.id,kind:'sequence'}))}
}
async function compose(g){
 check(g?.schemaVersion===1&&Array.isArray(g.nodes)&&g.nodes.length<=300&&Array.isArray(g.edges)&&g.edges.length<=2000,'유효한 콘텐츠 그래프를 입력하세요.')
 for(const n of g.nodes)check(n&&typeof n.id==='string'&&n.id.length<=120&&['entity','data','text'].includes(n.kind),'허용되지 않는 노드입니다.')
 const e=await engine(),result=e.validate(g);check(result.ok,result.errors.map(x=>x.message).join(' · '));const order=e.topoSort(g)
 return order.map(k=>{const n=e.getNode(g,k),text=String(n.text||n.label||n.id),parts=text.split('\n'),title=parts.shift(),s={title,body:parts.join('\n'),eyebrow:g.synopsis||'',layout:n.frameIntent==='center'?'center':'left',duration:n.durationSec||3}
 if(n.kind==='data'&&Array.isArray(n.data)){const csv=n.data.map(v=>Array.isArray(v)?v.join(','):String(v.label||v.name)+','+Number(v.value)).join('\n');if(csv){s.dataTable=csv;s.artSource=chart(csv,title)}}
 if(n.kind==='entity'){s.eyebrow=n.label||'BRAND';if(/^#[a-f0-9]{6}$/i.test(n.props?.color))s.accent=n.props.color}
 return scene(s)})
}
module.exports={graph,compose}
