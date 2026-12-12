'use strict'
const {dep,path,dir,file,check}=require('./paths.cjs'),P=require('./project.cjs'),I=require('./import.cjs')
function input(p,k){const a=p.assets.find(a=>a.file===k&&a.type.startsWith('image/'));check(a,'이미지 자료를 선택하세요.');return {a,src:path.join(dir(p.id),'assets',file(k))}}
async function edit(p,k,opts){
 const {a,src}=input(p,k),sharp=dep('sharp'),im=sharp(src,{limitInputPixels:48000000,animated:false}).rotate();let buf=await im.png().toBuffer(),meta=await sharp(buf).metadata()
 const clamp=(x,min,max,f)=>P.num(x,min,max,f),left=Math.floor(meta.width*clamp(opts.left,0,95,0)/100),top=Math.floor(meta.height*clamp(opts.top,0,95,0)/100),right=Math.min(meta.width,Math.max(left+1,Math.round(meta.width*(1-clamp(opts.right,0,95,0)/100)))),bottom=Math.min(meta.height,Math.max(top+1,Math.round(meta.height*(1-clamp(opts.bottom,0,95,0)/100))))
 let pic=sharp(buf).extract({left,top,width:right-left,height:bottom-top}).modulate({brightness:clamp(opts.brightness,.1,3,1),saturation:clamp(opts.saturation,0,3,1)})
 if(opts.mirror===true)pic=pic.flop();const rot=Number(opts.rotate);if([90,180,270].includes(rot))pic=sharp(await pic.png().toBuffer()).rotate(rot)
 const result=await pic.png().toBuffer();const asset=I.addBuffer(p,result,a.name.replace(/\.[^.]+$/,'')+'-편집.png');return {project:P.save(p,{checkpoint:true}),asset}
}
async function palette(p,k){
 const {src}=input(p,k),{data}=await dep('sharp')(src,{limitInputPixels:48000000}).resize(80,80,{fit:'inside'}).flatten({background:'#ffffff'}).removeAlpha().raw().toBuffer({resolveWithObject:true})
 const bins=new Map();for(let i=0;i<data.length;i+=3){const rgb=[data[i],data[i+1],data[i+2]],key=rgb.map(n=>n>>5).join('-');const a=bins.get(key)||[0,0,0,0];a[0]++;rgb.forEach((v,j)=>a[j+1]+=v);bins.set(key,a)}
 const colors=[];for(const v of [...bins.values()].sort((a,b)=>b[0]-a[0])){const rgb=v.slice(1).map(n=>Math.round(n/v[0]));if(colors.some(c=>c.reduce((sum,n,i)=>sum+(n-rgb[i])**2,0)<2600))continue;colors.push(rgb);if(colors.length===5)break}
 return colors.map(c=>'#'+c.map(n=>n.toString(16).padStart(2,'0')).join(''))
}
module.exports={edit,palette}
