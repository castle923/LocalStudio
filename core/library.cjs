'use strict'
const {fs,path,studio,check,dep}=require('./paths.cjs'),base=require('../catalog/index.cjs')
const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''),od=path.join(studio,'open-design'),ma=path.join(studio,'motion-anything')
let extras
function build(baseList){
 const items=new Map()
 const add=(kind,key,repo,name,description,doc,extra={})=>{const id=kind+':'+key;if(items.has(id))return;const origin={repo,path:key,revision:repo==='motion-anything'?'2b780435564058d5bddf2f06e69122a3ac9c0a4c':'ed27ee546ea8a3a99e8842dbf118c4ecce8073e1'},source='https://github.com/nexu-io/'+repo+'/tree/'+origin.revision+'/'+key.split('/').map(encodeURIComponent).join('/')
 items.set(id,{id,kind,name:String(name||key),description:String(description||'').slice(0,420),source,origin,applies:false,document:String(doc||'').slice(0,50000),...extra})}
 for(const kind of ['image','video'])for(const name of fs.readdirSync(path.join(od,'prompt-templates',kind)).filter(n=>n.endsWith('.json'))){const rel='prompt-templates/'+kind+'/'+name,j=JSON.parse(read(path.join(od,rel)));add('prompt',rel,'open-design',j.title,j.summary,j.prompt,{action:kind,license:'원본별 확인'})}
 function walk(dir){for(const x of fs.readdirSync(dir,{withFileTypes:true})){if(!x.isDirectory()||x.name.startsWith('.')||x.name==='node_modules')continue;const folder=path.join(dir,x.name),manifest=path.join(folder,'open-design.json');if(fs.existsSync(manifest)){const j=JSON.parse(read(manifest)),src=['SKILL.md','README.md','DESIGN.md'].map(n=>path.join(folder,n)).find(fs.existsSync);const rel=path.relative(od,folder).replaceAll('\\','/');add('plugin',rel,'open-design',typeof j.title==='string'?j.title:j.name,typeof j.description==='string'?j.description:'로컬 플러그인 설명',src?read(src):JSON.stringify(j.od||j.plugin,null,2),{license:typeof j.license==='string'?j.license:'원본별 확인'})}else walk(folder)}}
 for(const folder of ['community','_official','open-design'])walk(path.join(od,'plugins',folder))
 const official=JSON.parse(read(path.join(__dirname,'motion-cards.json'))),known=new Set(baseList.filter(v=>v.kind==='motion').map(x=>x.origin.path.split('/').at(-2)))
 for(const c of official){if(known.has(c.id))continue;let text=c.desc||'',folder
 if(c.code&&/^recipes\/imported\/[\w-]+\/?$/.test(c.code)){folder=path.join(ma,c.code);if(fs.existsSync(folder)){const parts=fs.readdirSync(folder).filter(n=>/\.(jsx?|tsx?|css)$/i.test(n)).sort();text+='\n\n'+parts.map(n=>'—— '+n+' ——\n'+read(path.join(folder,n)).slice(0,18000)).join('\n\n')}}
 const key=folder?c.code:'app/data/recipes.js#'+c.id;add('reference',key,'motion-anything',c.name,c.desc,text,{license:'원본별 확인',cardId:c.id,action:'text'})}
 return items
}
async function loaded(){if(!extras)extras=build(await base.list());return extras}
const summary=({document,...x})=>x
async function list(){return [...await base.list(),...[...(await loaded()).values()].map(summary)]}
async function describe(id){const x=(await loaded()).get(id)||await base.describe(id);return {...x,hasLayout:x.kind==='guide'&&!!require('./artifact.cjs').videoSource(x)}}
async function apply(id,s){const e=(await loaded()).get(id);if(!e)return base.apply(id,s);return {...s,catalogGuidance:{title:e.name,text:e.document,source:e.origin},catalog:[...(s.catalog||[]).slice(-19),{id,kind:e.kind,name:e.name,source:e.origin,license:e.license,applied:false}]}}
module.exports={...base,list,describe,apply}
