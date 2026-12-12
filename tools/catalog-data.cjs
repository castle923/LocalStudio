'use strict'
const {fs,path,studio,root}=require('../core/paths.cjs'),{execFileSync}=require('node:child_process')
const code=execFileSync('git',['-C',path.join(studio,'motion-anything'),'show','2b780435564058d5bddf2f06e69122a3ac9c0a4c:app/data/recipes.js'],{encoding:'utf8',windowsHide:true,maxBuffer:3*1024**2}),ctx={window:{}}
require('node:vm').runInNewContext(code,ctx,{timeout:500})
const out=Array.from(ctx.window.MA_RECIPES,x=>Object.fromEntries(['id','name','desc','code','preview','status'].filter(k=>typeof x[k]==='string').map(k=>[k,x[k]])))
fs.writeFileSync(path.join(root,'core','motion-cards.json'),JSON.stringify(out))
