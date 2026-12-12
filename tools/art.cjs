'use strict'
const {fs,path,studio,dep,root,mkdir}=require('../core/paths.cjs')
const af=fs.readdirSync(path.join(studio,'open-design','node_modules','.pnpm')).find(n=>n.startsWith('lucide-react@'))
const base=path.join(studio,'open-design','node_modules','.pnpm',af,'node_modules','lucide-react')
const names='clapperboard folder-open chevron-down undo-2 redo-2 save arrow-up-right layout-grid image notebook-pen sparkles layers-3 circle-help scan-line maximize sliders-horizontal x play pause panels-top-left chevron-left chevron-right copy plus audio-lines search check trash-2 upload file-text link captions history message-square download film'.split(' ')
const alias={'circle-help':'circle-question-mark','layers-3':'layers','panels-top-left':'panels-top-left'}
let svg='<svg xmlns="http://www.w3.org/2000/svg">'
for(const n of names){let file=path.join(base,'dist/esm/icons',n+'.mjs');if(!fs.existsSync(file))file=path.join(base,'dist/esm/icons',(alias[n]||n)+'.mjs')
 let src=fs.readFileSync(file,'utf8');if(!src.includes('const __iconNode')){const m=src.match(/from '\.\/(.*?)'/);if(m)src=fs.readFileSync(path.join(path.dirname(file),m[1]),'utf8')}
 const m=src.match(/const __iconNode = (\[[\s\S]*?\]);/);if(!m)throw Error(file)
 const nodes=require('node:vm').runInNewContext('('+m[1]+')',{}, {timeout:200}),items=nodes.map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).filter(([k])=>k!=='key').map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
 svg+='<symbol id="'+n+'" viewBox="0 0 24 24">'+items+'</symbol>'
}
fs.writeFileSync(path.join(root,'ui','icons.svg'),svg+'</svg>')
const licenses=mkdir(path.join(root,'licenses'));fs.copyFileSync(path.join(base,'LICENSE'),path.join(licenses,'lucide.txt'))
async function main(){const png=await dep('sharp')(path.join(root,'ui','logo.svg')).resize(128,128).png().toBuffer(),hdr=Buffer.alloc(22);hdr.writeUInt16LE(1,2);hdr.writeUInt16LE(1,4);hdr[6]=hdr[7]=128;hdr.writeUInt16LE(1,10);hdr.writeUInt16LE(32,12);hdr.writeUInt32LE(png.length,14);hdr.writeUInt32LE(22,18);fs.writeFileSync(path.join(root,'host','studio.ico'),Buffer.concat([hdr,png]))}main().catch(e=>{console.error(e);process.exitCode=1})
