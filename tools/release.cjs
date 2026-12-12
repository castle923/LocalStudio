'use strict'
const path=require('path'),fs=require('fs'),crypto=require('crypto'),root=path.resolve(__dirname,'..'),manifest=path.join(root,'evidence','release-manifest.json')
const folders=['ui','core','catalog','render','ai','host','licenses'],extra=['LocalStudio-CLI.cmd','studio-cli.cjs','server.cjs','LocalStudio.exe','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll'],skip=new Set(['node_modules','.git','.venv','__pycache__','evidence'])
function walk(d){return fs.readdirSync(path.join(root,d),{withFileTypes:true}).flatMap(x=>{if(skip.has(x.name)||/(\.log|\.pyc|REPORT\.md|\.part)$/.test(x.name))return [];const name=d+'/'+x.name;return x.isDirectory()?walk(name):[name]})}
const names=[...extra,...folders.flatMap(d=>fs.existsSync(path.join(root,d))?walk(d):[])].sort()
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')
const files=Object.fromEntries(names.map(n=>[n,hash(n)])),digest=crypto.createHash('sha256').update(JSON.stringify(files)).digest('hex')
if(process.argv.includes('--freeze')){fs.writeFileSync(manifest,JSON.stringify({date:new Date().toISOString(),digest,files},null,2));console.log('Frozen',names.length,digest)}
else{const saved=JSON.parse(fs.readFileSync(manifest));if(saved.digest!==digest){console.error('Version mismatch',Object.keys({...saved.files,...files}).filter(k=>saved.files[k]!==files[k]));process.exitCode=1}else console.log('Verified',names.length,digest)}
