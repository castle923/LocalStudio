'use strict'
async function portfolioDialog(initialDesignId='',initialTemplateId='',startAt=0){
 if(!p)throw Error('먼저 프로젝트를 여세요.')
 if(typeof initialDesignId!=='string')initialDesignId=''
 if(typeof initialTemplateId!=='string')initialTemplateId=''
 const ownerId=p.id
 const isCurrent=()=>p?.id===ownerId && root.isConnected && $('#dialog').open
 const d=modal(p.name,'포트폴리오'),root=E('div','portfolio-dialog'),state={draft:structuredClone(p.portfolio||{name:'',role:'',intro:'',email:'',theme:'paper',projects:[]}),account:null,page:1,preview:0,previewTimer:0,previewFrame:null,warnings:{},designs:[],designTouched:false,portfolioModels:[],themeCandidate:null,themeJob:null,templatePicker:null}
 state.draft.designId=typeof state.draft.designId==='string'?state.draft.designId:''
 state.draft.templateId=typeof state.draft.templateId==='string'?state.draft.templateId:''
 if(initialTemplateId)state.draft.templateId=initialTemplateId
 state.draft.projects=Array.isArray(state.draft.projects)?state.draft.projects:[]
 state.draft.presentation=['showcase','document'].includes(state.draft.presentation)?state.draft.presentation:(state.draft.projects.length?'document':'showcase')
 state.expanded=new Set()
 const url=field('공개 GitHub 저장소 또는 프로필 주소','',null,{placeholder:'https://github.com/사용자/저장소 또는 /사용자'}),source=E('section','pf-source'),profile=E('section','pf-section'),works=E('section','pf-section'),preview=E('section','pf-preview')
 works.classList.add('pf-works')
 function value(f){return f.lastChild.value}
 function input(label,initial,options={}){const wrapper=field(label,initial,null,options);if(options.items)wrapper.lastChild.setAttribute('aria-label',label);return wrapper}
 const presentationBox=E('section','pf-section pf-presentation'),presentation=input('출력 형식',state.draft.presentation,{items:[['showcase','인터랙티브 쇼케이스'],['document','문서형 포트폴리오']]}),headline=input('대표 제목 (선택)',state.draft.headline||'',{placeholder:'예: Robotics & Simulation'})
 const pdfScope=input('PDF 수록 범위',state.draft.pdfScope||'all',{items:[['all','전체 프로젝트'],['focus','첫 대표작과 같은 카테고리만']]})
 const oceanMotion=input('배경 애니메이션',state.draft.oceanMotion||'system',{items:[['system','기기의 동작 줄이기 설정 따르기'],['play','자동 재생'],['pause','재생 버튼을 눌러 시작']]})
 const motionHelp=E('p','pf-help')
 headline.lastChild.maxLength=160
 presentationBox.append(E('h3','','포트폴리오 형식'),E('p','pf-help','쇼케이스는 프로젝트를 탐색하고 상세 내용을 열 수 있습니다. HTML에 요약 PDF가 포함됩니다. 문서형은 정적인 읽기용 문서입니다.'),presentation,headline,pdfScope,oceanMotion,motionHelp)
 function setBusy(button,on,label){button.disabled=on;if(on){button.dataset.label=button.textContent;button.textContent=label}else{button.textContent=button.dataset.label||button.textContent}}
 function unique(url){const key=String(url||'').trim().replace(/\/$/,'').toLowerCase();return state.draft.projects.some(x=>String(x.url||'').trim().replace(/\/$/,'').toLowerCase()===key)}
 function addProject(item){if(state.draft.projects.length>=40)throw Error('포트폴리오에는 작품을 최대 40개까지 넣을 수 있습니다.');if(item.url&&unique(item.url))throw Error('이미 추가한 작품입니다.');state.draft.projects.push({...item,features:Array.isArray(item.features)?item.features:[],languages:Array.isArray(item.languages)?item.languages:[],cover:item.cover||'',coverAlt:item.coverAlt||''});draftChanged();renderWorks();drawDesign();renderAccount()}
 function makeProject(raw,url){const item=raw?.project&&typeof raw.project==='object'?raw.project:raw||{};return {url:item.url||url,title:item.title||item.name||url.split('/').filter(Boolean).at(-1)||'새 작품',summary:item.summary||item.description||'',features:Array.isArray(item.features)?item.features:[],languages:Array.isArray(item.languages)?item.languages:[],role:'',contribution:'',result:'',evidenceUrl:'',readmeUrl:item.readmeUrl||'',cover:'',coverAlt:''}}
 async function inspectRepo(repoUrl){
  const result=await api('api/portfolio-repo',{url:repoUrl,confirm:true})
  if(!isCurrent())return
  if(result.kind==='account'){
   state.account={...result,repositories:(result.repositories||[]).slice(0,30)};state.page=Number(result.page)||1;renderAccount();return
  }
  const item=makeProject(result,repoUrl);state.warnings[item.url]=Array.isArray(result.warnings)?result.warnings:[];if(unique(item.url))throw Error('이미 목록에 있는 작품입니다.');addProject(item)
 }
 function renderAccount(){
  accountBox.replaceChildren();if(!state.account)return
  const a=state.account;accountBox.append(E('h3','','공개 저장소'),E('p','pf-help',`${a.url} · ${a.repositories.length}개 표시${a.hasMore?' · 다음 페이지 있음':''}`))
  if(!a.repositories.length)accountBox.append(E('p','pf-empty','공개 저장소를 찾지 못했습니다.'))
  for(const repo of a.repositories){const row=E('article','pf-repo'),copy=E('div');copy.append(E('strong','',repo.title||repo.url.split('/').at(-1)),E('p','pf-help',repo.summary||repo.url));const b=btn(unique(repo.url)?'추가됨':'작품 추가',async()=>{if(unique(repo.url))return beep('이미 추가한 작품입니다.');await inspectRepo(repo.url)},'quiet');b.disabled=unique(repo.url)||state.draft.projects.length>=40;row.append(copy,b);accountBox.append(row)}
  if(a.page>1||a.hasMore){const nav=group();if(a.page>1)nav.append(btn('이전',async()=>loadAccount(a.page-1),'quiet'));nav.append(E('span','pf-page',`${a.page}쪽`));if(a.hasMore)nav.append(btn('다음',async()=>loadAccount(a.page+1),'quiet'));accountBox.append(nav)}
 }
 async function loadAccount(page){const v=state.account?.url;if(!v)throw Error('GitHub 프로필 주소를 입력하세요.');const r=await api('api/portfolio-repo',{url:v,confirm:true,page});if(!isCurrent())return;if(r.kind!=='account')throw Error('프로필 저장소 목록을 받지 못했습니다.');state.account={...r,repositories:(r.repositories||[]).slice(0,30)};state.page=Number(r.page)||page;renderAccount()}
 const accountBox=E('div','pf-account')
 const feedback=E('p','pf-help');feedback.setAttribute('role','status')
 const look=btn('주소 확인',async()=>{
  const v=value(url).trim();feedback.className='pf-help';feedback.textContent='공개 정보 확인 중…'
  setBusy(look,true,'공개 정보 확인 중…')
  try{if(!v)throw Error('공개 GitHub 주소를 입력하세요.');state.account=null;renderAccount();await inspectRepo(v);feedback.textContent=state.account?'아래에서 추가할 저장소를 선택하세요.':'작품을 추가했습니다. 다음 단계에서 내용을 확인하세요.'}
  catch(error){feedback.className='pf-error';feedback.textContent=error.message;url.lastChild.focus()}
  finally{setBusy(look,false)}
 },'primary')
 url.lastChild.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing)look.click()})
 const direct=btn('작품 직접 입력',()=>{addProject({...makeProject({},''),title:''});wizard.go(2);const field=works.querySelectorAll('[data-key=title]')[state.draft.projects.length-1];field.focus();field.select()},'quiet','plus')
 source.append(E('h3','','GitHub에서 가져오기'),E('p','pf-help','주소 확인을 누르면 GitHub에서 해당 저장소나 프로필의 공개 정보만 읽습니다.'),url,look,feedback,accountBox,direct)
 const projectName=input('작업 이름 (제출본에는 표시되지 않음)',p.name);projectName.lastChild.maxLength=100
 projectName.lastChild.oninput=()=>{p.name=value(projectName).trim()||'취업 포트폴리오';$('#dialogtitle').textContent=p.name;mark()}
 if(p.kind==='portfolio')source.append(projectName)
 const name=input('이름 (선택)',state.draft.name,{placeholder:'비워 둬도 됩니다'}),role=input('지원 직무 (선택)',state.draft.role,{placeholder:'비워 둬도 됩니다'}),intro=input('소개 (선택)',state.draft.intro,{area:true,rows:3,placeholder:'비워 두면 작품 정보만 표시합니다.'}),email=input('공개 연락처 (선택)',state.draft.email,{type:'email',placeholder:'hello@example.com'}),theme=input('페이지 분위기',state.draft.theme||'paper',{items:[['paper','밝은 종이'],['ink','어두운 잉크']]})
 profile.append(E('h3','','내 소개'),E('p','pf-help','개인 정보는 생략하고 작품만으로 포트폴리오를 만들 수 있습니다. 입력한 연락처는 내보낸 HTML과 PDF에 공개됩니다.'),grid('pair',name,role),intro,email);email.lastChild.dataset.key='email';presentationBox.append(theme)
 const design=E('section','pf-section pf-design'),designSearch=input('스타일 검색','',{placeholder:'이름이나 영문 ID로 검색'}),designField=input('포트폴리오 스타일',state.draft.designId,{items:[['','기본 테마']]}),designSelect=designField.lastChild,designStatus=E('p','pf-help','스타일 목록을 불러오는 중입니다.'),swatches=E('div','pf-swatches'),designSamples=btn('원본 디자인 예시',()=>{if(!state.draft.designId)return;if(typeof window.portfolioDesignSamples!=='function')throw Error('원본 디자인 예시를 아직 열 수 없습니다.');return window.portfolioDesignSamples(state.draft.designId,root)},'quiet')
 designStatus.setAttribute('aria-live','polite')
 designSamples.hidden=true
 design.append(E('h3','','포트폴리오 스타일'),E('p','pf-help','Open Design 스타일을 찾아 포트폴리오에 적용합니다. 기본 테마로 되돌릴 수도 있습니다.'),designSearch,designField,designStatus,swatches,designSamples)
 if(typeof window.makePortfolioTemplatePicker==='function'){state.templatePicker=window.makePortfolioTemplatePicker(state.draft.templateId||'',value=>{if(!isCurrent())return;state.draft.templateId=value||'';draftChanged()});design.append(state.templatePicker)}
 else design.append(E('p','pf-warning','포트폴리오 템플릿 선택기를 불러오지 못했습니다.'))
 const aiThemePanel=E('section','pf-ai-theme'),aiModel=input('로컬 글쓰기·테마 모델','',{items:[['','모델 확인 중…']]}),aiModelStatus=E('p','pf-help','설치된 로컬 모델을 확인 중입니다.'),aiThemeControls=E('div','pf-ai-theme-controls'),aiBrief=input('원하는 디자인을 설명하세요','',{area:true,rows:3,placeholder:'예: 남색 배경에 청록색 궤도 두 개가 천천히 회전하도록. 강조 #61e3d0'}),aiRun=btn('AI 테마 설계',generateAiTheme,'primary','sparkles'),aiCancel=btn('생성 취소',cancelAiTheme,'quiet'),aiProgress=E('progress','pf-ai-progress'),aiStatus=E('p','pf-ai-status'),aiReview=E('div','pf-theme-review'),aiRestore=btn('AI 테마 해제 · 기존 스타일 복원',restoreAiTheme,'quiet')
 aiModelStatus.setAttribute('role','status');aiModelStatus.setAttribute('aria-live','polite')
 aiStatus.setAttribute('role','status');aiStatus.setAttribute('aria-live','polite')
 aiCancel.hidden=true;aiReview.hidden=true;aiRestore.hidden=!state.draft.aiTheme;aiProgress.hidden=true;aiProgress.max=100;aiProgress.setAttribute('aria-label','AI 테마 설계 진행률')
 aiBrief.lastChild.maxLength=1000
 aiThemeControls.append(aiBrief,group(aiRun,aiCancel),aiProgress,aiStatus,aiReview)
 aiThemePanel.append(E('h3','','AI 테마 설계'),E('p','pf-help','대표작부터 최대 6개와 선택한 스타일을 참고합니다. 궤도, 물결, 개화 중 원하는 움직임을 적어 주세요. 첫 작품의 제목과 소개 제안은 선택한 항목만 적용됩니다.'),aiModel,aiModelStatus,aiThemeControls,aiRestore)
 const writingModel=input('한국어 초안에 사용할 로컬 AI','',{items:[['','모델 확인 중…']]})
 writingModel.classList.add('pf-writing-model')
 writingModel.lastChild.onchange=()=>{aiModel.lastChild.value=value(writingModel);aiModel.lastChild.dispatchEvent(new Event('change'))}
 function syncModels(){
  writingModel.lastChild.replaceChildren(...Array.from(aiModel.lastChild.options,o=>o.cloneNode(true)))
  writingModel.lastChild.value=value(aiModel)
 }
 const aiHint=E('p','pf-help');design.append(aiHint,aiThemePanel)
 aiRun.disabled=true
 function selectedDesign(){return state.designs.find(x=>x.id===state.draft.designId)}
 function drawDesign(){
  const query=value(designSearch).trim().toLocaleLowerCase(),selected=state.draft.designId
  const matches=state.designs.filter(x=>(x.name+' '+x.id).toLocaleLowerCase().includes(query))
  designSelect.replaceChildren()
  const add=(v,label)=>{const o=E('option','',label);o.value=v;designSelect.append(o)}
  add('','기본 테마')
  const existing=selectedDesign()
  if(selected&&!matches.some(x=>x.id===selected))add(selected,existing?existing.name+' (선택됨)':'선택한 스타일 · '+selected)
  for(const x of matches)add(x.id,x.name+' ('+x.id+')')
  designSelect.value=selected
  designStatus.textContent=state.designs.length?(existing?'선택한 스타일 · '+existing.name:selected?'선택한 스타일을 찾지 못했습니다. 기본 테마를 선택해 주세요.':'기본 테마 · '+(value(presentation)==='showcase'?'심해와 해파리':value(theme)==='ink'?'어두운 잉크':'밝은 종이'))+' · 검색 결과 '+matches.length+'개':'사용할 수 있는 스타일이 없습니다. 기본 테마를 사용할 수 있습니다.'
  const activeTheme=value(presentation)==='showcase'&&state.draft.aiTheme
  if(activeTheme)designStatus.textContent='적용 중 · '+activeTheme.name+' · '+motifName(activeTheme.motif)+' · '+activeTheme.styleName
  const palette=activeTheme||existing
  swatches.replaceChildren()
  if(palette)for(const [label,key] of [['배경','background'],['글자','foreground'],['강조','accent']]){const chip=E('span','pf-swatch');chip.title=label+' '+(palette[key]||'');chip.setAttribute('role','img');chip.setAttribute('aria-label',chip.title);if(/^#[\da-f]{3,8}$/i.test(palette[key]||''))chip.style.backgroundColor=palette[key];swatches.append(chip)}
  designSamples.hidden=!existing
  oceanMotion.lastChild.disabled=!!selected&&!state.draft.aiTheme
  motionHelp.textContent=state.draft.aiTheme?'AI 테마에서도 재생 옵션을 사용할 수 있습니다.':selected?'심해 애니메이션을 사용하려면 포트폴리오 스타일에서 기본 테마를 선택하세요.':'기본 테마에서 해파리가 움직입니다. 자동 재생을 고르면 동작 줄이기가 켜져 있어도 재생됩니다.'
  aiRestore.hidden=!state.draft.aiTheme
  aiThemePanel.hidden=!state.draft.projects.length&&!state.draft.aiTheme
  aiThemeControls.hidden=value(presentation)!=='showcase'
  aiHint.textContent=aiThemePanel.hidden?'작품을 추가하면 로컬 AI로 테마를 설계할 수 있습니다.':aiThemeControls.hidden?'애니메이션과 AI 테마는 인터랙티브 쇼케이스에서 사용할 수 있습니다.':''
  aiHint.hidden=!aiHint.textContent
 }
 function candidateIsCurrent(candidate=state.themeCandidate){return !!candidate&&isCurrent()&&JSON.stringify(collect(false))===candidate.snapshot&&value(aiBrief).trim()===candidate.brief&&value(aiModel)===candidate.model}
 function updateCandidateFreshness(){
  const candidate=state.themeCandidate
  if(!candidate||!candidate.applyButton)return
  const fresh=candidateIsCurrent(candidate)
  candidate.applyButton.disabled=!fresh
  candidate.previewButton.disabled=!fresh
  candidate.freshness.textContent=fresh?'현재 작품과 요청에 맞는 결과입니다. 적용 여부를 직접 선택하세요.':'작품, 모델 또는 요청이 바뀌어 결과가 오래됐습니다. 다시 설계해 주세요.'
 }
 function removeAiTheme(){
  state.draft.aiTheme=null;aiRestore.hidden=true
  drawDesign();draftChanged()
 }
 function restoreAiTheme(){if(!state.draft.aiTheme)return;removeAiTheme();aiStatus.textContent='AI 테마를 해제했습니다. 기존 스타일을 유지했습니다. 저장하면 보관됩니다.'}
 function motifName(value){return ({orbit:'궤도',wave:'물결',bloom:'개화'})[value]||'추상 도형'}
 function renderThemeCandidate(candidate){
  const name=E('h4','','AI 테마 제안'),details=E('dl','pf-theme-details')
  const actualModel=state.portfolioModels.find(item=>item.id===candidate.actualModel)?.label||candidate.actualModel||candidate.model
  for(const [label,text] of [['테마 이름',candidate.theme.name],['참고 스타일',candidate.theme.styleName],['모티프',motifName(candidate.theme.motif)],['모델',actualModel],['검토',candidate.review.summary],['시도',String(candidate.review.attempts)]])details.append(E('dt','',label),E('dd','',text))
  const headlineChoice=E('label','pf-theme-choice'),headlineCheck=E('input'),headlineText=E('div','pf-theme-proposal'),introChoice=E('label','pf-theme-choice'),introCheck=E('input'),introText=E('div','pf-theme-proposal')
  headlineCheck.type=introCheck.type='checkbox';headlineCheck.checked=introCheck.checked=false;headlineCheck.disabled=!candidate.headline;introCheck.disabled=!candidate.intro
  candidate.headlineChoice=headlineCheck;candidate.introChoice=introCheck
  headlineText.append(E('strong','','제목 제안'),E('p','',candidate.headline||'제안 없음'));introText.append(E('strong','','소개 제안'),E('p','',candidate.intro||'제안 없음'))
  headlineChoice.append(headlineCheck,headlineText);introChoice.append(introCheck,introText)
  const freshness=E('p','pf-ai-status'),previewButton=btn('큰 미리보기',()=>previewThemeCandidate(candidate),'quiet','eye'),applyButton=btn('검토한 테마 적용',()=>applyThemeCandidate(candidate,headlineCheck.checked,introCheck.checked),'primary'),discardButton=btn('제안 버리기',()=>{if(state.themeCandidate===candidate)state.themeCandidate=null;aiReview.replaceChildren();aiReview.hidden=true;aiStatus.textContent='AI 테마 제안을 버렸습니다.'},'quiet')
  candidate.previewButton=previewButton;candidate.applyButton=applyButton;candidate.freshness=freshness
  aiReview.replaceChildren(name,details,headlineChoice,introChoice,freshness,group(previewButton,applyButton,discardButton));aiReview.hidden=false;updateCandidateFreshness()
 }
 async function previewThemeCandidate(candidate){
  if(!candidateIsCurrent(candidate))return updateCandidateFreshness()
  aiStatus.textContent='AI 테마 미리보기를 준비 중입니다.'
  try{
   const draft=collect(false),portfolio={...draft,aiTheme:structuredClone(candidate.theme)}
   if(candidate.headlineChoice?.checked&&candidate.headline)portfolio.headline=candidate.headline
   if(candidate.introChoice?.checked&&candidate.intro)portfolio.intro=candidate.intro
   const result=await api('api/portfolio-preview',{id:ownerId,portfolio})
   if(!candidateIsCurrent(candidate))return updateCandidateFreshness()
   if(typeof result.html!=='string')throw Error('테마 미리보기 응답을 확인할 수 없습니다.')
   const dialog=E('dialog','pf-large-preview pf-ai-preview'),bar=E('header','pf-large-head'),frame=E('iframe'),close=btn('닫기',()=>dialog.close(),'quiet')
   dialog.setAttribute('aria-label','AI 테마 큰 미리보기');frame.title='검토 중인 AI 테마 포트폴리오 미리보기';frame.setAttribute('sandbox','allow-scripts');frame.srcdoc=result.html;bar.append(E('h2','','AI 테마 미리보기'),close);dialog.append(bar,frame);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();close.focus();aiStatus.textContent='미리보기는 검토용입니다. 닫은 뒤 적용 또는 버리기를 선택하세요.'
  }catch(error){aiStatus.textContent=error.message;aiStatus.classList.add('pf-error')}
 }
 function applyThemeCandidate(candidate,useHeadline,useIntro){
  if(!candidateIsCurrent(candidate))return updateCandidateFreshness()
  state.draft.aiTheme=structuredClone(candidate.theme)
  if(useHeadline&&candidate.headline)headline.lastChild.value=candidate.headline
  if(useIntro&&candidate.intro)intro.lastChild.value=candidate.intro
  state.themeCandidate=null;aiReview.replaceChildren();aiReview.hidden=true
  drawDesign();draftChanged()
  aiStatus.classList.remove('pf-error');aiStatus.textContent='AI 테마를 적용했습니다. 제목·소개는 선택한 항목만 바뀌었습니다. 저장 버튼을 눌러 보관하세요.'
 }
 async function cancelAiTheme(){
  const running=state.themeJob;if(!running||running.cancelRequested)return
  running.cancelRequested=true;aiCancel.disabled=true;aiStatus.classList.remove('pf-error');aiStatus.textContent='취소를 요청했습니다. 로컬 작업이 멈출 때까지 기다리는 중입니다.'
  if(running.id)try{await api('api/cancel',{id:running.id})}catch(error){aiStatus.textContent='취소 요청을 보내지 못했습니다. '+error.message;aiStatus.classList.add('pf-error')}
 }
 function validThemeResult(result){
  if(!result||typeof result!=='object'||!result.theme||typeof result.theme!=='object'||Array.isArray(result.theme))throw Error('AI 테마 결과 형식이 올바르지 않습니다.')
  const theme={...result.theme}
  for(const key of ['name','styleName','motif'])if(typeof theme[key]!=='string'||!theme[key].trim())throw Error('테마 이름, 참고 스타일과 모티프를 확인할 수 없습니다.')
  const review=result.review
  if(!review||typeof review.summary!=='string'||!Number.isInteger(review.attempts)||review.attempts<0)throw Error('테마 검토 결과 형식이 올바르지 않습니다.')
  if(!['qwen3:14b','qwen3:4b-instruct'].includes(result.model))throw Error('테마를 설계한 로컬 모델을 확인할 수 없습니다.')
  return {theme,actualModel:result.model,review:{summary:review.summary.slice(0,3000),attempts:review.attempts},headline:typeof result.headline==='string'?result.headline.slice(0,500):'',intro:typeof result.intro==='string'?result.intro.slice(0,3000):''}
 }
 async function generateAiTheme(){
  if(!isCurrent())return
  if(job)throw Error('다른 로컬 작업이 끝난 뒤 다시 시도하세요.')
  const brief=value(aiBrief).trim(),model=value(aiModel),available=state.portfolioModels.find(item=>item.id===model&&item.ready)
  if(value(presentation)!=='showcase')throw Error('AI 테마는 인터랙티브 쇼케이스에서 사용할 수 있습니다.')
  if(!state.draft.projects.length)throw Error('작품을 하나 이상 추가한 뒤 테마를 설계하세요.')
  // An empty brief lets the model use project content and the selected style alone.
  if(!available)throw Error('사용 가능한 로컬 모델을 확인한 뒤 선택하세요.')
  const portfolio=collect(),snapshot=JSON.stringify(portfolio),run={id:'',cancelRequested:false}
  state.themeJob=run;state.themeCandidate=null;aiReview.replaceChildren();aiReview.hidden=true;aiRun.disabled=true;aiCancel.hidden=false;aiCancel.disabled=true;aiProgress.value=0;aiProgress.hidden=false;aiStatus.classList.remove('pf-error');aiStatus.textContent='로컬 모델에 디자인을 요청하고 있습니다.';job='portfolio-theme-starting'
  try{
   const ticket=await api('api/portfolio-theme',{id:ownerId,portfolio,brief,model})
   if(!ticket?.id)throw Error('AI 테마 작업 번호를 받지 못했습니다.')
   run.id=ticket.id;if(job==='portfolio-theme-starting')job=ticket.id;aiCancel.disabled=false
   if(run.cancelRequested)await api('api/cancel',{id:run.id})
   while(true){
    const current=await api('api/job?id='+encodeURIComponent(run.id))
    if(!isCurrent())throw Error('포트폴리오 편집이 바뀌어 결과를 적용하지 않았습니다.')
    if(current.status==='done'){
     run.finished=true
     if(run.cancelRequested){aiStatus.textContent='AI 테마 설계를 취소했습니다.';return}
     const parsed=validThemeResult(current.result)
     state.themeCandidate={...parsed,snapshot,brief,model}
     renderThemeCandidate(state.themeCandidate);aiStatus.textContent='AI 테마 초안을 검토할 수 있습니다.';return
    }
    if(current.status!=='running'){run.finished=true;if(run.cancelRequested){aiStatus.textContent='AI 테마 설계를 취소했습니다.';return}throw Error(current.message||'AI 테마 설계를 마치지 못했습니다.')}
    const percent=Number(current.percent),progress=Number.isFinite(percent)?Math.max(0,Math.min(100,percent)):0
    aiProgress.value=progress
    aiStatus.textContent=(current.message||'AI 테마를 설계하고 있습니다.')+' '+progress+'%'
    await new Promise(resolve=>setTimeout(resolve,450))
   }
  }catch(error){aiStatus.textContent=error.message;aiStatus.classList.add('pf-error')}
  finally{
   if(run.id&&state.themeJob===run&&!run.finished)await api('api/cancel',{id:run.id}).catch(()=>{})
   if(state.themeJob===run)state.themeJob=null
   if(job===run.id||job==='portfolio-theme-starting')job=null
   if(isCurrent()){aiRun.disabled=!state.portfolioModels.some(item=>item.id===value(aiModel)&&item.ready);aiCancel.hidden=true;aiCancel.disabled=false;aiProgress.hidden=true}
  }
 }
 async function loadPortfolioModels(){
  try{
   const status=await api('api/ai');if(!isCurrent())return
   const allowed=new Set(['qwen3:14b','qwen3:4b-instruct'])
   state.portfolioModels=(Array.isArray(status.portfolioModels)?status.portfolioModels:[]).filter(item=>allowed.has(item?.id)).map(item=>({id:item.id,label:typeof item.label==='string'?item.label:item.id,ready:item.ready===true})).sort((a,b)=>Number(b.id==='qwen3:14b')-Number(a.id==='qwen3:14b'))
   const select=aiModel.lastChild;select.replaceChildren();const fallback=E('option','','기본 모델 동작');fallback.value='';select.append(fallback)
   for(const item of state.portfolioModels){const option=E('option','',item.label);option.value=item.id;option.disabled=!item.ready;select.append(option)}
   const preferred=state.portfolioModels.find(item=>item.id==='qwen3:14b'&&item.ready)||state.portfolioModels.find(item=>item.id==='qwen3:4b-instruct'&&item.ready)
   if(preferred)select.value=preferred.id;else select.value=''
   syncModels();aiRun.disabled=!preferred
   aiModelStatus.textContent=preferred?preferred.label+'을 선택했습니다. 작품별 한국어 초안에도 이 모델을 사용합니다.':'설치된 글쓰기 모델을 사용할 수 없습니다. 기존 기본 동작으로 한국어 초안을 요청할 수 있습니다.'
  }catch(error){if(isCurrent()){aiRun.disabled=true;writingModel.lastChild.replaceChildren(new Option('모델 상태 확인 실패',''));aiModelStatus.textContent='로컬 모델 상태를 확인하지 못했습니다. '+error.message}}
 }
 aiBrief.lastChild.addEventListener('input',updateCandidateFreshness)
 aiModel.lastChild.addEventListener('change',()=>{writingModel.lastChild.value=value(aiModel); updateCandidateFreshness();const selected=state.portfolioModels.find(item=>item.id===value(aiModel));aiRun.disabled=!selected?.ready||!!state.themeJob;if(selected?.ready)aiModelStatus.textContent=selected.label+'을 선택했습니다. 작품별 한국어 초안에도 이 모델을 사용합니다.'})
 designSearch.lastChild.addEventListener('input',drawDesign)
 designSelect.addEventListener('change',()=>{const next=designSelect.value;if(state.draft.aiTheme&&next!==state.draft.designId&&!confirm('다른 스타일을 선택하면 현재 AI 테마가 해제됩니다. 계속하시겠습니까?')){designSelect.value=state.draft.designId;return}if(state.draft.aiTheme&&next!==state.draft.designId){state.draft.aiTheme=null;aiRestore.hidden=true}state.designTouched=true;state.draft.designId=next;drawDesign();draftChanged()})
 theme.lastChild.addEventListener('change',drawDesign)
 function renderWorks(){
  works.replaceChildren(E('h3','','작품'),E('p','pf-help',`작품 ${state.draft.projects.length}/40 · 주소만으로 HTML을 만들 수 있습니다. 역할·성과·배운 점은 적은 항목만 표시됩니다.`))
  aiThemePanel.hidden=!state.draft.projects.length&&!state.draft.aiTheme
  if (!state.draft.projects.length){works.append(E('div','pf-empty','아직 작품이 없습니다. 작품 가져오기에서 주소를 확인하거나 직접 입력하세요.'));return}
  works.append(writingModel)
  state.draft.projects.forEach((item,index)=>{
   const card=E('article','pf-project'),head=E('header','pf-project-head'),title=E('strong','',item.title||'제목 없는 작품'),urlText=E('span','pf-url',item.url||'');head.append(title,urlText)
   const titleF=input('작품 이름',item.title,{placeholder:'작품 이름'}),summaryF=input('한 줄 소개',item.summary,{area:true,rows:2}),featureF=input('주요 기능 (한 줄에 하나)',(item.features||[]).join('\n'),{area:true,rows:3}),langF=input('사용 기술 (한 줄에 하나)',(item.languages||[]).join('\n'),{area:true,rows:2}),roleF=input('내 역할 (선택)',item.role,{placeholder:'비워 둬도 됩니다'}),contribF=input('기여한 내용 (선택)',item.contribution,{area:true,rows:2}),resultF=input('성과 (선택)',item.result,{area:true,rows:2}),learningF=input('배운 점 (선택)',item.learning,{area:true,rows:2}),evidenceF=input('결과물 링크 (선택)',item.evidenceUrl,{placeholder:'https://…'}),readmeF=input('README 링크 (선택)',item.readmeUrl,{placeholder:'https://…'}),altF=input('표지 이미지 대체 텍스트',item.coverAlt,{placeholder:'이미지에 담긴 내용을 설명하세요.'})
   altF.lastChild.maxLength=500
   const warning=[...(state.warnings[item.url]||[])];if(item.url&&!item.readmeUrl)warning.push('README를 찾지 못했습니다. README 주소는 직접 입력할 수 있습니다.');if(warning.length)card.append(E('p','pf-warning',Array.from(new Set(warning)).join(' · ')))
   ;[[titleF, 'title'],[summaryF,'summary'],[roleF,'role'],[contribF,'contribution'],[resultF,'result'],[learningF,'learning'],[evidenceF,'evidenceUrl'],[readmeF,'readmeUrl'],[altF,'coverAlt']].forEach(([control,key])=>{control.lastChild.dataset.key=key;control.lastChild.addEventListener('input',()=>{item[key]=control.lastChild.value;if(key==='title')title.textContent=item.title||'제목 없는 작품'})})
   featureF.lastChild.addEventListener('input',()=>{item.features=featureF.lastChild.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,20)})
   langF.lastChild.addEventListener('input',()=>{item.languages=langF.lastChild.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,30)})
   const koreanBox=E('div','pf-korean-draft')
   koreanBox.setAttribute('aria-live','polite')
   const koreanBtn=btn('한국어 소개 초안',async()=>{
    if(typeof window.portfolioKoreanDraft!=='function')throw Error('한국어 소개 초안 기능을 아직 사용할 수 없습니다.')
    const snapshot=JSON.stringify(item),source=structuredClone(item),templateId=state.draft.templateId,model=value(aiModel),targetRole=value(role).trim();setBusy(koreanBtn,true,'초안 작성 중…')
    try{
     const result=await window.portfolioKoreanDraft(source,undefined,templateId,model||'',targetRole)
     if(!isCurrent()||!card.isConnected||!state.draft.projects.includes(item))return
     if(JSON.stringify(item)!==snapshot||state.draft.templateId!==templateId||targetRole!==value(role).trim()||model!==value(aiModel)){koreanBox.replaceChildren(E('p','pf-warning','입력 내용이나 모델이 바뀌어 초안을 적용하지 않았습니다. 다시 요청하세요.'));return}
     if(typeof result!=='string'||!result.trim())throw Error('한국어 소개 초안을 받지 못했습니다.')
     const proposal=input('한국어 소개 초안',result,{area:true,rows:3})
     proposal.lastChild.addEventListener('input',event=>event.stopPropagation())
     const apply=btn('소개에 적용',()=>{
      if(!isCurrent()||!card.isConnected||!state.draft.projects.includes(item)||JSON.stringify(item)!==snapshot||state.draft.templateId!==templateId||targetRole!==value(role).trim()||model!==value(aiModel)){koreanBox.replaceChildren(E('p','pf-warning','입력 내용이나 모델이 바뀌어 초안을 적용하지 않았습니다. 다시 요청하세요.'));return}
      item.summary=value(proposal).trim();summaryF.lastChild.value=item.summary;koreanBox.replaceChildren(E('p','pf-help','한국어 소개를 적용했습니다.'));draftChanged()
     },'quiet')
     koreanBox.replaceChildren(E('p','pf-help','현재 소개는 그대로 유지됩니다. 내용을 확인한 뒤 적용하세요.'),proposal,apply)
    }catch(error){if(isCurrent())koreanBox.replaceChildren(E('p','pf-error',error.message))}finally{setBusy(koreanBtn,false)}
   },'quiet')
   const coverRow=E('div','pf-cover-row');if(item.cover){const img=E('img','pf-cover');img.src=asset(item.cover);img.alt=item.coverAlt||'';coverRow.append(img)}
   const coverBtn=btn(item.cover?'표지 이미지 바꾸기':'로컬 이미지 선택',async()=>{p.portfolio=collect(false);await save();if(!isCurrent())return;choose('image/png,image/jpeg,image/webp,image/gif,image/avif',async f=>{if(!isCurrent())return;if(f.size>32*1024*1024)throw Error('대표 이미지는 32 MiB 이하 파일을 선택하세요.');const r=await bin('api/upload?id='+encodeURIComponent(p.id)+'&rev='+encodeURIComponent(p.rev)+'&name='+encodeURIComponent(f.name),f);if(p.id!==ownerId)return;p.assets=r.project.assets;p.rev=r.project.rev;p.updated=r.project.updated;if(!isCurrent()||!state.draft.projects.includes(item))return;item.cover=r.asset.file;draftChanged();renderWorks()})},'quiet','image');coverRow.append(coverBtn);if(item.cover)coverRow.append(btn('표지 제거',()=>{const current=state.draft.projects[index];current.cover='';current.coverAlt='';draftChanged();renderWorks()},'quiet'))
   item.gallery=Array.isArray(item.gallery)?item.gallery:[]
   const extra=E('details','pf-showcase-extra');extra.open=state.expanded.has(item);extra.addEventListener('toggle',()=>{if(extra.open)state.expanded.add(item);else state.expanded.delete(item)})
   const categoryF=input('카테고리 (선택)',item.category,{placeholder:'예: 로보틱스·시뮬레이션'}),goalF=input('설계 목표 (선택)',item.goal,{area:true,rows:2}),approachF=input('구현 방식 (선택)',item.approach,{area:true,rows:2}),validationF=input('검증 범위 (선택)',item.validation,{area:true,rows:2})
   categoryF.lastChild.maxLength=64;for(const f of [goalF,approachF,validationF])f.lastChild.maxLength=3000
   for(const [control,key] of [[categoryF,'category'],[goalF,'goal'],[approachF,'approach'],[validationF,'validation']])control.lastChild.addEventListener('input',()=>{item[key]=control.lastChild.value})
   const featuredLabel=E('label','pf-featured'),featured=E('input');featured.type='checkbox';featured.checked=!!item.featured;featured.addEventListener('input',()=>{item.featured=featured.checked});featuredLabel.append(featured,E('span','','대표 프로젝트로 표시'))
   const gallery=E('div','pf-gallery')
   for(const [i,image] of item.gallery.entries()){
    const row=E('div','pf-gallery-item'),thumb=E('img','pf-cover'),alt=input('추가 이미지 '+(i+1)+' 대체 텍스트',image.alt,{placeholder:'이미지에 담긴 내용을 설명하세요.'})
    alt.lastChild.dataset.key='gallery';alt.lastChild.maxLength=500
    thumb.src=asset(image.file);thumb.alt=image.alt||'';alt.lastChild.addEventListener('input',()=>{image.alt=alt.lastChild.value})
    row.append(thumb,alt,btn('이미지 제거',()=>{item.gallery.splice(i,1);draftChanged();renderWorks()},'quiet'));gallery.append(row)
   }
   const addImage=btn('추가 이미지 선택',async()=>{p.portfolio=collect(false);await save();if(!isCurrent())return;choose('image/png,image/jpeg,image/webp,image/gif,image/avif',async f=>{
    if(!isCurrent()||!state.draft.projects.includes(item))return
    if(item.gallery.length>=3)throw Error('추가 이미지는 작품마다 세 장까지 넣을 수 있습니다.')
    if(f.size>32*1024*1024)throw Error('추가 이미지는 32 MiB 이하 파일을 선택하세요.')
    const r=await bin('api/upload?id='+encodeURIComponent(ownerId)+'&rev='+encodeURIComponent(p.rev)+'&name='+encodeURIComponent(f.name),f)
    if(p.id!==ownerId)return
    p.assets=r.project.assets;p.rev=r.project.rev;p.updated=r.project.updated
    if(!isCurrent()||!state.draft.projects.includes(item))return
    if(item.gallery.length>=3)throw Error('추가 이미지는 작품마다 세 장까지 넣을 수 있습니다.')
    item.gallery.push({file:r.asset.file,alt:''});draftChanged();renderWorks()
   })},'quiet','image');addImage.disabled=item.gallery.length>=3
   extra.append(E('summary','','쇼케이스 상세 설정'),E('p','pf-help','대표 프로젝트를 선택하지 않으면 처음 세 작품이 표시됩니다. 작성한 내용과 추가 이미지만 상세 화면에 표시됩니다.'),categoryF,featuredLabel,goalF,approachF,validationF,E('h4','','추가 이미지'),E('p','pf-help','표지 외에 세 장까지 추가할 수 있습니다. 각 이미지의 대체 텍스트를 입력해 주세요.'),gallery,addImage)
   const actions=group(btn('위로',()=>moveProject(index,-1),'quiet'),btn('아래로',()=>moveProject(index,1),'quiet'),btn('삭제',()=>{if(!confirm('이 작품을 목록에서 삭제할까요? 입력한 설명과 이미지 연결도 사라집니다.'))return;state.draft.projects.splice(index,1);draftChanged();renderWorks();drawDesign()},'danger'))
   actions.children[0].disabled=index===0;actions.children[1].disabled=index===state.draft.projects.length-1
   const optional=E('details','pf-optional');optional.append(E('summary','','내 역할·성과와 관련 링크 (선택)'),roleF,contribF,resultF,learningF,evidenceF,readmeF)
   card.append(head,titleF,summaryF,koreanBtn,koreanBox,grid('pair',featureF,langF),optional,coverRow);if(item.cover)card.append(altF);card.append(extra,actions);works.append(card)
  })
 }
 function moveProject(index,delta){const next=index+delta;if(next<0||next>=state.draft.projects.length)return;const [item]=state.draft.projects.splice(index,1);state.draft.projects.splice(next,0,item);draftChanged();renderWorks()}
 function collect(validate=true){
  const draft={name:value(name).trim(),role:value(role).trim(),intro:value(intro).trim(),email:value(email).trim(),theme:value(theme)==='ink'?'ink':'paper',presentation:value(presentation)==='document'?'document':'showcase',headline:value(headline).trim(),pdfScope:value(pdfScope),oceanMotion:value(oceanMotion),designId:state.draft.designId||'',templateId:state.draft.templateId||'',...(state.draft.aiTheme?{aiTheme:structuredClone(state.draft.aiTheme)}:{}),projects:state.draft.projects.map(item=>({...item,features:[...(item.features||[])],languages:[...(item.languages||[])],gallery:(item.gallery||[]).map(image=>({...image}))}))}
  if(!validate)return draft
  if(draft.email&&!validEmail(draft.email))throw Error('공개 이메일 주소를 확인하세요.')
  if(draft.projects.length>40)throw Error('작품은 최대 40개까지 추가할 수 있습니다.')
  if(draft.projects.some(x=>!String(x.title||'').trim()))throw Error('작품 이름을 확인하세요.')
  if(draft.projects.some(x=>x.url&&!validRepo(x.url)))throw Error('작품 주소는 공개 GitHub 저장소 주소를 입력하세요.')
  if(draft.projects.some(x=>[x.evidenceUrl,x.readmeUrl].some(link=>link&&!validHttps(link))))throw Error('결과물과 README 링크는 HTTPS 주소로 입력하세요.')
  if(draft.projects.some(x=>x.cover&&!x.coverAlt?.trim()))throw Error('표지 이미지 대체 텍스트를 입력하세요.')
  if(draft.projects.some(x=>x.gallery.length>3||x.gallery.some(image=>!String(image.alt||'').trim())))throw Error('추가 이미지는 세 장까지이며 각 이미지의 대체 텍스트가 필요합니다.')
  if(draft.projects.some(x=>x.url&&uniqueDuplicate(x.url,draft.projects)))throw Error('같은 작품 주소가 두 번 들어 있습니다.')
  return draft
 }
 function draftChanged(){state.preview++;state.previewHtml=null;const large=preview.querySelector('.pf-enlarge');if(large)large.disabled=true;p.portfolio=collect(false);updateCandidateFreshness();wizard.refresh();const {canSave}=submission.refresh();mark();if(!canSave){clearTimeout(timer);$('#saved').textContent='입력 확인 필요'}schedulePreview()}
 function uniqueDuplicate(url,items){const key=String(url||'').replace(/\/$/,'').toLowerCase();return items.filter(x=>String(x.url||'').replace(/\/$/,'').toLowerCase()===key).length>1}
 async function savePortfolio(){const draft=collect();p.portfolio=draft;mark();await save();beep('포트폴리오를 저장했습니다.')}
 async function previewDraft(){
  if(!isCurrent())return
  const token=++state.preview,draft=collect(),example=!draft.projects.length
  if(example)draft.projects=[{title:'바다의 기록',summary:'해안에서 관찰한 생물을 사진과 날짜별로 정리하는 웹 도감입니다.',languages:['JavaScript','CSS']}]
  if(!preview.childElementCount)preview.append(E('p','pf-empty','미리보기 준비 중…'))
  let r;try{r=await api('api/portfolio-preview',{id:ownerId,portfolio:draft})}catch(error){if(!isCurrent()||token!==state.preview)return;throw error}if(!isCurrent()||token!==state.preview)return
  if(typeof r.html!=='string')throw Error('미리보기 응답을 확인할 수 없습니다.')
  const frame=E('iframe','pf-frame');frame.title='포트폴리오 미리보기';frame.setAttribute('sandbox',draft.presentation==='showcase'?'allow-scripts':'');frame.srcdoc=r.html;state.previewFrame=frame;state.previewHtml=r.html
  const large=btn('크게 보기',()=>{if(!isCurrent()||!state.previewHtml)return;const dialog=E('dialog','pf-large-preview');dialog.setAttribute('aria-label','포트폴리오 큰 미리보기');const bar=E('header','pf-large-head'),close=btn('닫기',()=>dialog.close(),'quiet'),wide=E('iframe');wide.title='포트폴리오 큰 미리보기';wide.setAttribute('sandbox',value(presentation)==='showcase'?'allow-scripts':'');wide.srcdoc=state.previewHtml;bar.append(E('h2','','포트폴리오 미리보기'),close);dialog.append(bar,wide);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();close.focus()},'quiet')
  large.classList.add('pf-enlarge')
  const toolbar=E('div','pf-device'),desktop=btn('PC',()=>sizePreview('pc'),'quiet'),mobile=btn('모바일',()=>sizePreview('mobile'),'quiet')
  toolbar.append(desktop,mobile,large)
  const caption=E('p','pf-help',example?'예시 화면입니다. 작품을 추가하면 내 내용으로 바뀝니다.':draft.presentation==='showcase'?'메뉴와 작품을 눌러 보세요. PDF는 제출 파일을 만들 때 포함됩니다.':'문서형은 움직임이 없는 읽기용 HTML입니다.')
  viewport.replaceChildren(frame);preview.replaceChildren(toolbar,caption,viewport)
  sizePreview(state.device)
 }
 const viewport=E('div','pf-viewport')
 function sizePreview(device='pc'){
  state.device=device
  const mobile=device==='mobile',frame=state.previewFrame
  if(!frame||!viewport.clientWidth||!viewport.clientHeight)return
  const width=mobile?390:1280,scale=Math.min(1,viewport.clientWidth/width,viewport.clientHeight/(mobile?740:650))
  frame.style.width=width+'px';frame.style.height=Math.min(mobile?844:1024,Math.floor(viewport.clientHeight/scale))+'px'
  frame.style.transform='translate(-50%, -50%) scale('+scale+')'
  preview.querySelectorAll('.pf-device button:not(.pf-enlarge)').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(mobile))))
 }
 const sizing=new ResizeObserver(()=>sizePreview(state.device));sizing.observe(viewport)
 root.dispose=()=>{clearTimeout(state.previewTimer);sizing.disconnect();state.preview++;state.previewHtml=null}
 function schedulePreview(){clearTimeout(state.previewTimer);state.previewTimer=setTimeout(()=>previewDraft().catch(e=>{if(isCurrent())preview.replaceChildren(E('p','pf-error',e.message))}),450)}
 async function exportPortfolio(format){
  if(state.exporting||job)return beep('다른 작업을 마친 뒤 다시 시도하세요.')
  const backup=format==='zip',bundle=format==='portfolio-bundle'
  if(!backup&&!state.draft.projects.length)throw Error('파일을 만들려면 작품을 하나 이상 추가하세요.')
  state.exporting=true
  try{
   if(backup)await save(true);else await savePortfolio()
   if(!isCurrent())return
   const ticket=await api('api/export',{id:ownerId,rev:p.rev,format})
   if(!isCurrent()){await api('api/cancel',{id:ticket.id});return}
   await watch(ticket,'포트폴리오 내보내기',async result=>{
    const done=modal(backup?'편집용 ZIP을 만들었습니다.':bundle?'제출용 ZIP을 만들었습니다.':'HTML 파일을 만들었습니다.','PORTFOLIO READY')
    const link=download(ownerId,result.name)
    link.classList.add('pf-ready-link')
    link.textContent=backup?'편집용 ZIP 저장':bundle?'포트폴리오-제출용.zip 저장':'제출용 HTML 저장'
    done.append(txt('아래 링크를 눌러 원하는 위치에 사본을 저장하세요.'),link,txt('프로젝트에 보관한 파일 · '+result.name),group(btn('계속 편집',()=>portfolioDialog('','',4),'quiet'),btn('홈으로',showHome,'quiet')))
   })
  }catch(error){
   if(!isCurrent()&&p.id===ownerId){
    const retry=modal('파일을 만들지 못했습니다.','PORTFOLIO READY')
    retry.append(txt(error.message),btn('제출 단계로 돌아가기',()=>portfolioDialog('','',4),'primary'))
   }else throw error
  }finally{state.exporting=false}
 }
 const previewButton=btn('미리보기 새로고침',previewDraft,'quiet'),saveButton=btn('작성 내용 저장',savePortfolio,'quiet','save'),exportButton=btn('제출용 HTML 만들기',()=>exportPortfolio('portfolio-html'),'primary','download'),bundleButton=btn('제출용 ZIP 만들기',()=>exportPortfolio('portfolio-bundle'),'quiet','download'),backupButton=btn('편집용 ZIP 만들기',()=>exportPortfolio('zip'),'quiet','save')
 function updatePresentation(){const showcase=value(presentation)==='showcase';headline.hidden=pdfScope.hidden=oceanMotion.hidden=motionHelp.hidden=bundleButton.hidden=!showcase;theme.hidden=showcase;aiThemeControls.hidden=!showcase}
 presentation.lastChild.addEventListener('change',drawDesign)
 presentationBox.addEventListener('input',()=>{updatePresentation();draftChanged()})
 const submission=makeSubmission({collect,exportButton,bundleButton,backupButton,go(step,key,index,imageIndex){
  wizard.go(step)
  let control
  if(key==='url')control=url.lastChild
  else if(key==='email')control=email.lastChild
  else if(key)control=works.querySelectorAll('.pf-project')[index]?.querySelectorAll('[data-key="'+key+'"]')[imageIndex]
  if(control){const fold=control.closest('details');if(fold)fold.open=true;control.focus();control.scrollIntoView({block:'center'})}
 }})
 const previousFiles=E('details','pf-exports'),fileList=E('div')
 previousFiles.append(E('summary','','이전에 만든 파일 다시 받기'),fileList)
 previousFiles.addEventListener('toggle',async()=>{
  if(!previousFiles.open)return
  fileList.replaceChildren(txt('파일 목록을 불러오는 중…'))
  try{
   const files=await api('api/exports?id='+encodeURIComponent(ownerId))
   if(!isCurrent())return
   const links=files.filter(x=>/-(portfolio-html\.html|portfolio-bundle\.zip|zip\.zip)$/.test(x.name)).map(x=>{
    const a=download(ownerId,x.name)
    const type=x.name.endsWith('.html')?'제출용 HTML':x.name.endsWith('-portfolio-bundle.zip')?'제출용 ZIP':'편집용 ZIP'
    a.textContent=type+' · '+x.name
    return a
   })
   fileList.replaceChildren(...(links.length?links:[txt('이 프로젝트에서 만든 파일이 없습니다.')]))
  }catch(error){fileList.replaceChildren(txt(error.message))}
 })
 submission.append(previousFiles)
 const initialStep=startAt||(initialDesignId||initialTemplateId?3:state.draft.projects.length?2:1)
 d.append(root)
 const wizard=mountWorkspace({root,source,profile,works,presentationBox,design,preview,previewButton,saveButton,submission,state,initialStep})
 $('#dismiss').setAttribute('aria-label','홈으로')
 root.blocked=()=>{if(submission.refresh().canSave)return false;wizard.go(4);return true}
 const jumps=E('div','pf-jumps')
 jumps.append(btn('Open Design 스타일',()=>designSearch.lastChild.focus(),'quiet','layout-grid'),btn('AI 테마 설계로 이동',()=>{
  if(aiThemePanel.hidden||aiThemeControls.hidden){beep(aiHint.textContent);return}
  aiBrief.lastChild.focus()
 },'quiet','sparkles'))
 presentationBox.before(jumps)
 const saveState=E('span','pf-save-state',$('#saved').textContent)
 saveState.setAttribute('role','status');root.querySelector('.pfw-footer-left').append(saveState)
 const saveObserver=new MutationObserver(()=>{ saveState.textContent=$('#saved').textContent})
 saveObserver.observe($('#saved'),{childList:true})
 const dispose=root.dispose;root.dispose=()=>{saveObserver.disconnect();dispose()}
 updatePresentation(); drawDesign()
 profile.addEventListener('input',draftChanged)
 works.addEventListener('input',draftChanged)
 renderAccount();renderWorks();loadPortfolioModels();schedulePreview()
 if(initialTemplateId){draftChanged();await save();if(!isCurrent())return}
 try{
  const list=await api('api/portfolio-designs')
  if(!isCurrent())return
  if(!Array.isArray(list))throw Error('스타일 목록을 확인할 수 없습니다.')
  state.designs=list.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string')
  if(initialDesignId&&!state.designTouched){
   if(state.designs.some(x=>x.id===initialDesignId)){state.draft.designId=initialDesignId;drawDesign();draftChanged();await save();if(!isCurrent())return}
   else designStatus.textContent='선택한 스타일을 찾지 못했습니다.'
  }
  drawDesign();if(initialDesignId&&!state.designs.some(x=>x.id===initialDesignId)&&!state.designTouched)designStatus.textContent='선택한 스타일을 찾지 못했습니다.';schedulePreview()
 }catch(error){if(isCurrent())designStatus.textContent='스타일을 불러오지 못했습니다. '+error.message}
}
