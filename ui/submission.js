'use strict'

function makeSubmission({collect,exportButton,bundleButton,backupButton,go}) {
  const panel=E('section','ls-submit'),heading=E('header','ls-submit-head'),format=E('p','ls-submit-format'),issues=E('div','ls-submit-issues'),notice=E('p','ls-submit-note'),actions=E('div','ls-submit-actions')
  panel.setAttribute('aria-labelledby','ls-submit-title')
  const title=E('h2','','제출 전 확인')
  title.id='ls-submit-title'
  heading.append(title,E('span','ls-submit-step','4 / 4'))
  actions.append(exportButton,bundleButton,backupButton)
  panel.append(heading,format,issues,notice,actions)
  function addIssue(message,step,key,kind='error',index=0,imageIndex=0){
    const row=E('article','ls-submit-item '+kind),copy=E('p','',message)
    row.append(copy)
    if(step){const edit=btn('수정하기',()=>go(step,key,index,imageIndex),'quiet');edit.setAttribute('aria-label',message+' 수정하기');row.append(edit)}
    issues.append(row)
  }
  function refresh(){
    let draft,validationError=''
    try{draft=collect(false)}catch(error){draft={projects:[]};validationError=error.message||'입력값을 읽지 못했습니다.'}
    const projects=Array.isArray(draft?.projects)?draft.projects:[],showcase=draft?.presentation==='showcase'
    format.textContent=(showcase?'인터랙티브 쇼케이스':'문서형 포트폴리오')+' · '+(draft?.aiTheme&&showcase?draft.aiTheme.name:draft?.designId?'스타일 '+draft.designId:'기본 스타일')+(draft?.templateId?' · 템플릿 '+draft.templateId:'')
    issues.replaceChildren()
    let ready=!!projects.length
    if(!projects.length)addIssue('작품을 하나 이상 추가해야 파일을 만들 수 있습니다.',1,'url')
    projects.forEach((project,index)=>{
      const number=index+1,problem=(message,key,imageIndex)=>addIssue(message,2,key,'error',index,imageIndex)
      if(!String(project.title||'').trim()){ready=false;problem(`${number}번 작품의 이름을 입력해 주세요.`,'title')}
      if(project.url&&!validRepo(project.url)){ready=false;addIssue(`${number}번 작품의 GitHub 저장소 주소 형식을 확인해 주세요.`,1,'url')}
      if(project.cover&&!String(project.coverAlt||'').trim()){ready=false;problem(`${number}번 작품 표지의 대체 텍스트가 필요합니다.`,'coverAlt')}
      const gallery=Array.isArray(project.gallery)?project.gallery:[]
      if(gallery.length>3){ready=false;problem(`${number}번 작품의 추가 이미지는 세 장까지 사용할 수 있습니다.`,'gallery')}
      gallery.forEach((image,imageIndex)=>{if(!String(image.alt||'').trim()){ready=false;problem(`${number}번 작품 ${imageIndex+1}번째 추가 이미지에 설명을 입력해 주세요.`,'gallery',imageIndex) }})
      for(const [key,label] of [['evidenceUrl','근거 링크'],['readmeUrl','README 링크']])if(project[key]&&!validHttps(project[key])){ready=false;problem(`${number}번 작품의 ${label} 주소가 안전한 HTTPS 형식인지 확인해 주세요.`,key)}
    })
    if(draft.email&&!validEmail(draft.email)){ready=false;addIssue('공개 연락처의 이메일 형식을 확인해 주세요.',2,'email')}
    if(validationError){ready=false;addIssue(validationError,2)}
    try{collect()}catch(error){ready=false;const message=error?.message||'필수 입력을 확인해 주세요.';if(!issues.childElementCount)addIssue(message,2)}
    if(ready)addIssue('작품 '+projects.length+'개를 확인했습니다. 역할·성과와 연락처는 선택 사항입니다.',0,'','ok')
    notice.textContent='제출용 HTML은 브라우저에서 열 수 있습니다. 제출용 ZIP에는 HTML과 PDF가 들어갑니다. 편집용 ZIP은 다시 수정할 때 사용하세요. 링크는 주소 형식만 확인합니다.'
    exportButton.disabled=!ready
    bundleButton.hidden=!showcase
    bundleButton.disabled=!ready||!showcase
    backupButton.disabled=!!draft?.email&&!validEmail(draft.email)||projects.some(x=>[x.readmeUrl,x.evidenceUrl].some(link=>link&&!validHttps(link)))
    return {ready,canSave:!backupButton.disabled}
  }
  panel.refresh=refresh
  refresh()
  return panel
}

function validHttps(value){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password}
  catch{return false}}
function validRepo(value){try{const url=new URL(value);return url.protocol==='https:'&&url.hostname.toLowerCase()==='github.com'&&!url.port&&!url.username&&!url.password&&!url.search&&!url.hash&&/^\/[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_.-]+\/?$/.test(url.pathname)}
  catch{return false}}
function validEmail(value){return /^[a-z0-9.!_+\-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(String(value||''))}
