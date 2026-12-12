'use strict'
const fs=require('node:fs'),path=require('node:path')
const modules=path.join(process.env.USERPROFILE,'.codex','tooling','design-studio','open-design','node_modules','.pnpm','node_modules')
const esbuild=require(path.join(modules,'esbuild'))
const versions={three:'0.185.1',gsap:'3.14.2',esbuild:'0.28.0'}
for(const [name,version] of Object.entries(versions)){
 const actual=JSON.parse(fs.readFileSync(path.join(modules,name,'package.json'),'utf8')).version
 if(actual!==version)throw Error(name+' 버전이 다릅니다. '+version+'이 필요합니다.')
}
const threeLicense=fs.readFileSync(path.join(__dirname,'THREE-LICENSE.txt'),'utf8').replace(/\*\//g,'* /').trim()
const result=esbuild.buildSync({
 entryPoints:[path.join(__dirname,'scene.js')],bundle:true,write:false,format:'iife',globalName:'LocalStudioGenerative',
 platform:'browser',target:['chrome100'],minify:true,legalComments:'inline',nodePaths:[modules],charset:'utf8',
 banner:{js:'/*! LocalStudio generative scene. Three.js 0.185.1 MIT:\n'+threeLicense+'\nGSAP 3.14.2 Copyright 2008-2025 GreenSock, https://gsap.com/standard-license. */'},
 footer:{js:'const createSea = LocalStudioGenerative.createSea;'}
})
const code=result.outputFiles[0].text
new Function(code)
const output=path.resolve(__dirname,'../../core/showcase/generative.js')
fs.writeFileSync(output,code,'utf8')
console.log(JSON.stringify({output,bytes:Buffer.byteLength(code),versions}))
