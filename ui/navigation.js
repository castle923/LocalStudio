'use strict'
const onHome=()=>document.body.classList.contains('home-active')
let switching=false
async function showHome(){
 if(content().querySelector('.portfolio-dialog')?.blocked?.()){beep('표시된 입력값을 수정하거나 지우면 저장하고 홈으로 갈 수 있습니다.');return}
 stop()
 await save()
 const items=await api('api/projects')
 document.body.classList.add('home-active')
 document.body.classList.remove('wideview','show-props')
 endModal()
 clearDialog()
 renderHome(items,{newPortfolio:()=>newPortfolio(),open:resumeProject,newVideo,designs:browseDesigns,importZip:importProject,help:helpDialog,projects:projectsDialog,example:showPortfolioExample})
 $('#home').scrollTop=0
 if(p)$('#start-portfolio')?.focus({preventScroll:true})
 // Keep the bundled video ready for the first editor session and native startup check.
 if(!p&&items.length===1&&items[0].example){
  const demo=await api('api/project?id='+items[0].id)
  if(!p&&onHome()&&!switching)await openP(demo)
 }
}
async function dismissView(){
 if(job)return beep('작업이 끝날 때까지 기다리거나 작업 취소를 선택하세요.')
 if(content().querySelector('.portfolio-dialog')||$('#dialogk').textContent==='PORTFOLIO READY'){
  await showHome()
 }else endModal()
}
async function switchProject(load,mode,designId='',templateId=''){
 if(switching||job)return
 switching=true
 try{
  await save()
  const next=await load()
  if(mode==='portfolio'||(!mode&&next.kind==='portfolio')){
   document.body.classList.add('home-active')
   await openP(next)
   await portfolioDialog(designId,templateId)
  }else{
   endModal()
   document.body.classList.remove('home-active')
   await openP(next)
   switchPanel('library')
   $('#projects').focus()
  }
 }finally{switching=false}
}
function resumeProject(id,mode){return switchProject(()=>api('api/project?id='+encodeURIComponent(id)),mode)}
function newPortfolio(designId='',templateId=''){
 return switchProject(()=>api('api/create',{kind:'portfolio',name:'취업 포트폴리오'}),'portfolio',designId,templateId)
}
async function enterPortfolio(designId='',templateId=''){
 if(!p?.portfolio)return newPortfolio(designId,templateId)
 await save()
 stop()
 await portfolioDialog(designId,templateId)
}
function importProject(){
 choose('.zip',f=>switchProject(()=>bin('api/import-zip?name='+encodeURIComponent(f.name),f)))
}
function newVideo(){
 const d=modal('새 영상 프로젝트'),name=field('프로젝트 이름','나의 디자인')
 d.append(name,btn('만들기',()=>switchProject(()=>api('api/create',{name:name.lastChild.value}),'video'),'primary'))
 name.lastChild.select()
}
async function browseDesigns(){
 const d=modal('디자인 둘러보기','OPEN DESIGN'),search=field('스타일 검색','',null,{placeholder:'이름이나 영문 ID로 검색'})
 const result=E('div','style-list'),status=txt('설치된 스타일을 읽는 중…')
 d.append(search,status,result)
 const designs=await api('api/portfolio-designs')
 if(!result.isConnected)return
 function draw(){
  const term=search.lastChild.value.trim().toLowerCase()
  const items=designs.filter(x=>(x.name+' '+x.id).toLowerCase().includes(term))
  status.textContent=items.length?items.length+'개 스타일 · 예시를 보거나 새 포트폴리오를 시작하세요.':'일치하는 스타일이 없습니다. 검색어를 줄여 보세요.'
  result.replaceChildren()
  for(const item of items){
   const row=E('div','style-line'),sample=btn('예시',()=>portfolioDesignSamples(item.id,result),'quiet')
   const start=btn('이 스타일로 시작',()=>newPortfolio(item.id),'quiet')
   sample.setAttribute('aria-label',item.name+' 예시');start.setAttribute('aria-label',item.name+' 스타일로 시작')
   const title=E('b','',item.name)
   row.append(title)
   for(const color of [item.background,item.foreground,item.accent]){
    const chip=E('i')
    chip.style.backgroundColor=color
    row.append(chip)
   }
   row.append(sample,start);result.append(row)
  }
 }
 search.lastChild.oninput=draw;draw();search.lastChild.focus()
}

async function showPortfolioExample(){
 const d=modal('쇼케이스 예시','포트폴리오'),box=E('div','portfolio-demo'),frame=E('iframe')
 frame.title='예시 포트폴리오';frame.setAttribute('sandbox','allow-scripts')
 box.append(txt('예시 작품입니다. 내 작업에는 저장되지 않습니다.'),frame,btn('새 포트폴리오',()=>newPortfolio(),'primary','plus'))
 d.append(box)
 const demo=await api('api/portfolio-example')
 if(box.isConnected)frame.srcdoc=demo.html
}
