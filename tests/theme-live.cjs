'use strict'
const fs=require('fs'), path=require('path'), os=require('os'), assert=require('assert/strict')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ls-theme-live-'))
process.env.LOCALSTUDIO_DATA=tmp
const {root,dep,dir}=require('../core/paths.cjs')
const P=require('../core/project.cjs'), I=require('../core/import.cjs')
const themeJob=require('../core/theme-job.cjs')
const {publishPortfolio}=require('../core/portfolio-assets.cjs')
const {withPortfolioPage}=require('../core/showcase-pdf.cjs')
const out=path.join(root,'evidence/ai-theme')
const report={time:new Date().toISOString(),pid:process.pid,parent:process.ppid,exe:process.execPath,tmp,resources:[],cases:[]}
fs.mkdirSync(out,{recursive:true})
const name=process.env.THEME_RUN||'live'
assert.match(name,/^[a-z0-9-]+$/)
const save=()=>fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(report,null,2))
const ctx={dir:tmp,signal:new AbortController().signal,resource:e=>{report.resources.push(e);save()},progress:(p,s)=>console.log(Math.floor(p),s)}
const ai=require('../ai/index.cjs')
const engine={status:ai.status,run:async(...args)=>{
  const result=await ai.run(...args)
  report.cases.at(-1).outputs.push(result);save()
  return result
}}
async function main(){
  const examples=path.join(root,'examples','AI 테마')
  fs.mkdirSync(examples,{recursive:true})
  const original=await I.importZip(fs.readFileSync(path.join(root,'examples','포트폴리오 쇼케이스','편집용.zip')),'테마 샘플')
  const second=P.fresh('식물 기록 · 가상 예시')
  second.kind='portfolio'
  second.portfolio={name:'식물 기록실',role:'디지털 아카이브',presentation:'showcase',oceanMotion:'play',designId:'airbnb',projects:[
    {title:'잎의 모양',summary:'잎의 형태와 가장자리로 식물을 찾아보는 오프라인 도감입니다.',category:'관찰 기록',languages:['JavaScript','CSS']},
    {title:'계절별 꽃 달력',summary:'월별로 개화 시기와 장소를 정리한 달력입니다.',category:'관찰 기록',languages:['TypeScript']},
    {title:'작은 식물 표본집',summary:'계절에 따라 색이 달라지는 잎을 나란히 비교합니다.',category:'비교 도구',languages:['HTML','Canvas']}]}
  const wave={...original,portfolio:{...original.portfolio,designId:'stripe',pdfScope:'all',projects:original.portfolio.projects.filter(x=>/Agent Lab|Mixing Skills|Ai Manager/.test(x.title)).reverse().map(item=>({...item,featured:true}))}}
  for(const [key,p,brief] of [
    ['wave',wave,'데이터를 표현하는 밝고 선명한 물결(wave) 모션을 오른쪽에, 프로젝트는 순서대로. 배경 #11112a 글자 #fcfaf6 강조 #8acbfd 보조 #bf98fb.'],
    ['orbit',original,'남색의 어두운 우주와 밝은 청록 궤도(orbit), 주황색 보조선. 배경 #071625, 글자 #effbff, 강조 #61e3d0, 보조 #ffaf62. 움직임이 선명한 입체 모형을 오른쪽에 크게 배치하고 왼쪽은 간결한 한글 제목으로. 프로젝트 카드는 grid.'],
    ['bloom',second,'배경 #fcf6e9, 글자 #173d34, 강조 #dc5539, 보조 #f99866. 식물도감 같은 밝은 크림색 종이에 진한 초록색 글자와 코랄·주홍색 꽃이 천천히 피어나는 개화(bloom) 모션. 편집 디자인을 살린 editorial 배치.']
  ]) {
    if(process.env.THEME_ONLY ? key!==process.env.THEME_ONLY : key==='wave')continue
    const model=process.env.THEME_MODEL||'qwen3:14b'
    const item={key,brief,model,outputs:[]};report.cases.push(item);save()
    const cache=process.env.THEME_REPLAY
    const proposal=cache?JSON.parse(fs.readFileSync(path.join(out,cache+'.json'))).cases.find(c=>c.key===key).proposal:
      await themeJob.create(p,{portfolio:p.portfolio,model,brief},ctx,engine)
    item.proposal=proposal;save()
    assert.equal(proposal.theme.motif,key)
    assert.equal(proposal.model,model)
    if(p.portfolio.designId)assert.equal(proposal.theme.styleId,p.portfolio.designId)
    const folder=path.join(examples,key)
    fs.mkdirSync(folder,{recursive:true})
    p.portfolio={...p.portfolio,headline:proposal.headline,intro:proposal.intro,aiTheme:proposal.theme,oceanMotion:'play'}
    const project=P.save(p,{create:p===second})
    const edit=path.join(tmp,key+'.zip')
    await I.projectZip(project,dir(project.id),edit,ctx)
    const restored=await I.importZip(fs.readFileSync(edit),'검증')
    assert.deepEqual(restored.portfolio,project.portfolio)
    const bundle=await publishPortfolio(restored,true,ctx)
    const z=new (dep('adm-zip'))(bundle)
    assert.ok(z.test())
    const html=z.readAsText('index.html')
    assert.ok(html.includes('data-composition="'+key+'"'))
    assert.ok(html.includes(z.readFile('portfolio.pdf').toString('base64')))
    const review=await require('../core/theme-check.cjs').inspect(html,ctx)
    assert.deepEqual(review.errors,[])
    item.export=review
    await withPortfolioPage(ctx,'theme sample review',async page=>{
      await page.setOfflineMode(true)
      await page.setViewport({width:1440,height:900})
      await page.setContent(html)
      await page.evaluate(()=>document.fonts.ready)
      await new Promise(r=>setTimeout(r,600))
      await page.screenshot({path:path.join(out,key+'.png')})
      await page.setViewport({width:390,height:840})
      await new Promise(r=>setTimeout(r,400))
      await page.screenshot({path:path.join(out,key+'-mobile.png')})
    })
    fs.writeFileSync(path.join(folder,'index.html'),html)
    fs.writeFileSync(path.join(folder,'제출용.zip'),bundle)
    fs.copyFileSync(edit,path.join(folder,'편집용.zip'))
    item.passed=true;save()
  }
  assert.ok(report.cases.length)
}
main().catch(e=>{report.error=e.stack;console.error(e.stack);process.exitCode=1}).finally(()=>{
  if(path.dirname(tmp)===os.tmpdir()&&path.basename(tmp).startsWith('ls-theme-live-'))fs.rmSync(tmp,{recursive:true,force:true})
  report.cleaned=!fs.existsSync(tmp);report.end=new Date().toISOString();save()
})
