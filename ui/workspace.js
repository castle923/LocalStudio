'use strict'
function mountWorkspace({root,source,profile,works,presentationBox,design,preview,previewButton,saveButton,submission,state,initialStep}) {
 const el=E
 const button=(label,cls)=>{const node=el('button',cls,label);node.type='button';return node}
 const titles=['작품 가져오기','내용 작성','디자인','미리보기·제출']
 const hints=['GitHub에서 가져오거나 작품을 직접 입력하세요.','작품의 설명과 확인한 내용을 정리하세요.','출력 형식과 스타일을 선택하세요.','완성된 화면을 살펴보고 제출 파일을 만드세요.']
 const nav=el('nav','pfw-steps');nav.setAttribute('aria-label','포트폴리오 제작 단계')
 const stepButtons=titles.map((title,index)=>{
  const b=button('', 'pfw-step-button');b.dataset.step=String(index+1)
  b.setAttribute('aria-label',(index+1)+'단계 '+title);const number=el('span','pfw-step-number',String(index+1)),label=el('span','pfw-step-label',title)
  number.setAttribute('aria-hidden','true');b.append(number,label);nav.append(b);return b
 })
 const viewSwitch=el('div','pfw-view-switch');viewSwitch.setAttribute('aria-label','작업 화면 전환')
 const editView=button('작성하기','pfw-view-button'),previewView=button('미리보기','pfw-view-button')
 viewSwitch.append(editView,previewView)
 const body=el('div','pfw-body'),form=el('div','pfw-form'),previewPane=el('aside','pfw-preview-pane')
 form.setAttribute('aria-label','포트폴리오 입력')
 const headings=titles.map((title,index)=>{
  const area=el('section','pfw-step');area.dataset.workspaceStep=String(index+1)
  const h=el('h2','pfw-heading',title);h.tabIndex=-1;h.id='portfolio-workspace-step-'+(index+1)
  area.setAttribute('aria-labelledby',h.id)
  area.append(h,el('p','pfw-hint',hints[index]));return area
 })
 const summary=el('section','pfw-summary');summary.setAttribute('aria-label','추가한 작품')
 const summaryTitle=el('h3','','추가한 작품'),summaryList=el('div','pfw-summary-list'),summaryNote=el('p','pfw-summary-note')
 summaryNote.setAttribute('role','status');summaryNote.setAttribute('aria-live','polite')
 summary.append(summaryTitle,summaryNote,summaryList)
 headings[0].append(source,summary)
 const profileDetails=el('details','pfw-profile');profileDetails.append(el('summary','','내 소개 작성 (선택)'),profile)
 headings[1].append(profileDetails,works)
 headings[2].append(presentationBox,design)
 headings[3].append(submission)
 form.append(...headings)
 const previewHead=el('div','pfw-preview-head');previewHead.append(el('h2','','실시간 미리보기'),previewButton)
 previewPane.append(previewHead,preview)
 body.append(form,previewPane)
 const foot=el('div','pfw-footer'),footLeft=el('div','pfw-footer-left'),footRight=el('div','pfw-footer-right')
 const previous=button('이전','pfw-previous'),next=button('다음','pfw-next')
 saveButton.textContent='작성 내용 저장';saveButton.setAttribute('aria-label','작성 내용 저장')
 footLeft.append(previous);footRight.append(saveButton,next);foot.append(footLeft,footRight)
 root.classList.add('pf-workspace');root.append(nav,viewSwitch,body,foot)
 let step=1
 function setView(value){
  root.dataset.workspaceView=value
  editView.setAttribute('aria-pressed',String(value==='edit'));previewView.setAttribute('aria-pressed',String(value==='preview'))
 }
 function refresh(){
  const projects=Array.isArray(state?.draft?.projects)?state.draft.projects:[]
  summaryNote.textContent=projects.length?'선택한 작품 '+projects.length+'개':'아직 작품이 없습니다. 디자인을 먼저 살펴볼 수도 있습니다.'
  summaryList.replaceChildren()
  projects.forEach((project,index)=>{
   const item=el('div','pfw-summary-item'),name=el('strong','',project.title||'제목 없는 작품')
   const meta=el('span','',project.url||'직접 입력한 작품'),edit=button('내용 편집','pfw-summary-edit')
   edit.setAttribute('aria-label',(project.title||'제목 없는 작품')+' 내용 편집')
   edit.addEventListener('click',()=>{go(2);const card=works.querySelectorAll('.pf-project')[index];if(card)card.scrollIntoView({block:'nearest'})})
   const copy=el('div','pfw-summary-copy');copy.append(name,meta);item.append(copy,edit);summaryList.append(item)
  })
  previous.disabled=step===1;next.hidden=step===4
  next.textContent=step===3?'미리보기·제출':'다음'
 }
 function go(value){
  const requested=Number(value);step=Number.isFinite(requested)?Math.min(4,Math.max(1,Math.trunc(requested))):1
  headings.forEach((area,index)=>{area.hidden=index!==step-1})
  stepButtons.forEach((b,index)=>{if(index===step-1)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')})
  setView('edit');form.scrollTop=0;refresh();headings[step-1].firstChild.focus({preventScroll:true});stepButtons[step-1].scrollIntoView({inline:'nearest',block:'nearest'})
 }
 stepButtons.forEach((b,index)=>b.addEventListener('click',()=>go(index+1)))
 previous.addEventListener('click',()=>go(step-1));next.addEventListener('click',()=>go(step+1))
 editView.addEventListener('click',()=>setView('edit'));previewView.addEventListener('click',()=>setView('preview'))
 go(initialStep||1)
 return {go,refresh}
}
