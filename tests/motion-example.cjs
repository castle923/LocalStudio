'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {execFileSync} = require('node:child_process')
const {pathToFileURL} = require('node:url')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'localstudio-motion-example-'))
process.env.LOCALSTUDIO_DATA = tmp
const {dep, dir, root, tools} = require('../core/paths.cjs')
const server = require('../server.cjs')
const out = path.join(root,'examples','모션 재생')
const proof = path.join(root,'evidence','motion-playback')
const name = '움직이는 웹과 모션 그래픽'
const ledger = {session:'motion-example',pid:process.pid,executable:process.execPath,start:new Date(Date.now()-process.uptime()*1000),tmp,resources:[]}
const durations = []
async function main() {
  let browser
  try {
    const url = await server.start()
    const p = await require('../core/motion-demo.cjs').create()
    const ctx = {baseUrl:url,projectId:p.id,signal:new AbortController().signal,resource:r=>ledger.resources.push(r)}
    const part = ext => path.join(tmp,name+'.'+ext)
    fs.mkdirSync(out,{recursive:true})
    fs.mkdirSync(proof,{recursive:true})
    await require('../catalog/index.cjs').publish(p,dir(p.id),'html',part('html'),ctx)
    await require('../core/import.cjs').projectZip(p,dir(p.id),part('zip'),ctx)
    await require('../render/index.cjs').publish(p,dir(p.id),'mp4',part('mp4'),ctx)
    const bin = path.join(tools,'bin')
    const stream = JSON.parse(execFileSync(path.join(bin,'ffprobe.exe'),['-v','error','-select_streams','v:0','-show_entries','stream=codec_name,width,height,nb_frames,duration','-of','json',part('mp4')])).streams[0]
    assert.equal(+stream.nb_frames,336)
    const points = [[.35,1.75],[4.4,5.8],[8.6,12.8]]
    function sample(t) {
      return execFileSync(path.join(bin,'ffmpeg.exe'),['-v','error','-ss',String(t),'-i',part('mp4'),'-frames:v','1','-vf','scale=480:270','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{maxBuffer:2e6})
    }
    const tiles = []
    for (const [a,b] of points) {
      const x=sample(a), y=sample(b)
      let changed=0
      for(let i=0;i<x.length;i+=3) if(Math.max(...[0,1,2].map(c=>Math.abs(x[i+c]-y[i+c])))>=16) changed++
      const percent=100*changed/(x.length/3)
      assert.ok(percent>1,'장면 픽셀 변화 부족 '+a+'s '+percent.toFixed(2)+'%')
      durations.push({seconds:[a,b],changedPercent:+percent.toFixed(2)})
      for(const raw of [x,y]) tiles.push(await dep('sharp')(raw,{raw:{width:480,height:270,channels:3}}).png().toBuffer())
    }
    await dep('sharp')({create:{width:960,height:810,channels:3,background:'#000'}}).composite(tiles.map((input,i)=>({input,left:(i%2)*480,top:Math.floor(i/2)*270}))).png().toFile(path.join(proof,'example-frames.png'))
    const puppeteer=dep('puppeteer-core')
    browser=await puppeteer.launch({executablePath:path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'),headless:true,args:['--disable-background-networking','--disable-sync','--disable-extensions']})
    ledger.resources.push({pid:browser.process().pid,executable:browser.process().spawnfile,purpose:'offline playback'})
    const page=await browser.newPage()
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
    const outside=[]
    await page.setRequestInterception(true)
    page.on('request',r=>{if(/^https?:/.test(r.url())) {outside.push(new URL(r.url()).origin);r.abort()} else r.continue()})
    await page.goto(pathToFileURL(part('html')).href)
    await page.evaluate(()=>window.localStudioReady)
    await page.click('#play')
    await page.waitForFunction(()=>Number(document.querySelector('#position').value)>.5)
    await page.click('#play')
    const paused=await page.$eval('#position',el=>+el.value)
    await new Promise(ok=>setTimeout(ok,250))
    assert.equal(await page.$eval('#position',el=>+el.value),paused)
    await page.click('#next')
    await page.waitForFunction(()=>document.querySelector('#counter').textContent==='2 / 3')
    assert.deepEqual(outside,[])
    await page.close()
    for(const ext of ['html','zip','mp4']) fs.copyFileSync(part(ext),path.join(out,name+'.'+ext))
    console.log(JSON.stringify({stream,comparison:durations,paused,outside}))
    ledger.stream=stream;ledger.scenePixels=durations;ledger.offline={paused,outside}
  } finally {
    try { if(browser) await browser.close() } finally { await server.close() }
    if(path.dirname(tmp)===os.tmpdir() && path.basename(tmp).startsWith('localstudio-motion-example-')) fs.rmSync(tmp,{recursive:true,force:true})
    ledger.tempReleased=!fs.existsSync(tmp)
    fs.writeFileSync(path.join(proof,'example-verification.json'),JSON.stringify(ledger,null,2))
  }
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
