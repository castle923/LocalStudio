'use strict'
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],E=(t,c='',v)=>{const el=document.createElement(t);if(c)el.className=c;if(v!=null)el.textContent=v;return el}
const svgNS='http://www.w3.org/2000/svg'
function icon(n){const s=document.createElementNS(svgNS,'svg'),u=document.createElementNS(svgNS,'use');s.setAttribute('class','ic');s.setAttribute('aria-hidden','true');u.setAttribute('href','icons.svg#'+n);s.append(u);return s}
function icons(el=document){el.querySelectorAll('[data-i]').forEach(x=>x.replaceWith(icon(x.dataset.i)))}
function beep(m){const el=$('#toast');($('#dialog').open?$('#dialog'):document.body).append(el);el.textContent=m;el.classList.add('visible');$('#footstate').textContent=m;clearTimeout(beep.timer);beep.timer=setTimeout(()=>el.classList.remove('visible'),4000)}
const fail=e=>{console.error(e.message||e);beep(e.message||e)}
const run=fn=>(...a)=>Promise.resolve().then(()=>fn(...a)).catch(fail)
const btn=(text,fn,cls='',ic)=>{const b=E('button',cls,text);if(ic)b.prepend(icon(ic));b.onclick=run(fn);return b}
const txt=(v='')=>E('p','hint',v)
function field(label,value,change,opt={}){
 const l=E('label','field');l.append(E('span','',label))
 const t=opt.items?E('select'):opt.area?E('textarea'):E('input')
 if(opt.items)for(const it of opt.items){const [v,name]=Array.isArray(it)?it:[it,it];const o=E('option','',name);o.value=v;t.append(o)}
 else if(!opt.area)t.type=opt.type||'text'
 for(const [key,v] of Object.entries(opt))if(['step','min','max','placeholder','rows'].includes(key))t[key]=v
 t.value=value??'';if(change)t.onchange=run(()=>change(t.type==='number'?Number(t.value):t.value))
 l.append(t);return l
}
const content=()=>$('#dialogbody')
function clearDialog(){$('#dismiss').setAttribute('aria-label','닫기');content().querySelector('.portfolio-dialog')?.dispose?.();content().replaceChildren()}
function modal(title,k='LOCALSTUDIO'){const d=$('#dialog');$('#dialogtitle').textContent=title;$('#dialogk').textContent=k;clearDialog();if(!d.open)d.showModal();return content()}
function group(...els){const v=E('div','row');v.append(...els);return v}
function grid(cls,...els){const v=E('div',cls);v.append(...els);return v}
const endModal=()=>$('#dialog').close()
async function api(url,data,opt){const res=await fetch(url,{cache:'no-store',...(data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-LocalStudio':'1'},body:JSON.stringify(data)}),...opt});const out=await res.json();if(!res.ok)throw Error(out.error||'요청이 실패했습니다.');return out}
const bin=(url,f)=>api(url,undefined,{method:'POST',headers:{'Content-Type':'application/octet-stream','X-LocalStudio':'1'},body:f})
const choose=(accept,fn,multiple=false)=>{const i=$('#picker');i.value='';i.accept=accept;i.multiple=multiple;i.onchange=run(()=>i.files.length?fn(multiple?[...i.files]:i.files[0]):null);i.click()}
let p,sel=0,t=0,panel='library',filter='design',query='',catalog=[],features={},formats=[],dirty=false,timer=0,playing=false,showingPoster=false,playStart=0,anim=0,lastDrawError='',drawing=false,again=false,audios=[],past=[],future=[],saving=Promise.resolve(),revLocal=0,job=null,page=0
const clone=x=>structuredClone(x),S=()=>p.scenes[sel],dur=()=>p.scenes.reduce((a,v)=>a+v.duration,0),startOf=i=>p.scenes.slice(0,i).reduce((a,v)=>a+v.duration,0)
const asset=f=>'asset?id='+encodeURIComponent(p.id)+'&file='+encodeURIComponent(f),tm=x=>{const n=Math.max(0,Number(x)||0);return String(Math.floor(n/60)).padStart(2,'0')+':'+(n%60).toFixed(1).padStart(4,'0')}
const kinds={design:'스타일',template:'디자인',motion:'모션',video:'영상',guide:'가이드',skill:'스킬',prompt:'프롬프트',plugin:'플러그인',reference:'코드 참고'}
const titles={library:['COLLECTION','라이브러리'],media:['PROJECT ASSETS','미디어'],script:['STORYBOARD','스토리'],ai:['LOCAL INFERENCE','로컬 AI'],project:['WORKSPACE','프로젝트']}
function history(){past.push(clone(p));if(past.length>60)past.shift();future=[]}
function change(fn,full=true){if(!p)return;stop();history();fn();mark();if(full)paint();else{timeline();draw()}}
function mark(){dirty=true;revLocal++;$('#saved').textContent='저장 중…';clearTimeout(timer);timer=setTimeout(()=>save(false).catch(fail),900)}
async function save(checkpoint=false){
 clearTimeout(timer)
 const perform=async()=>{if(!dirty&&!checkpoint)return p
 const stamp=revLocal,pid=p.id,sent=clone(p);sent.scenes.forEach(s=>delete s.artifact);const newer=await api('api/save',{project:sent,checkpoint});if(p.id===pid){p.rev=newer.rev;p.updated=newer.updated;if(stamp===revLocal){dirty=false;$('#saved').textContent='저장됨'}else{dirty=true}}return p}
 saving=saving.catch(()=>{}).then(perform).catch(error=>{$('#saved').textContent='저장 실패';throw error});return saving
}
function undo(back){const a=back?past:future,b=back?future:past;if(!a.length)return;stop();b.push(clone(p));const rev=p.rev;p=a.pop();p.rev=rev;sel=Math.min(sel,p.scenes.length-1);t=startOf(sel)+Math.min(1,S().duration/2);mark();paint()}
async function openP(next){stop();clearTimeout(timer);p=next;sel=0;showingPoster=true;t=Math.min(1.3,S().duration/2);past=[];future=[];dirty=false;$('#saved').textContent='저장됨';localStorage.setItem('last-project',p.id);paint()}
function switchPanel(v){panel=v;$$('.nav[data-panel]').forEach(b=>b.classList.toggle('active',b.dataset.panel===v));const [cap,title]=titles[v];$('#panelkicker').textContent=cap;$('#paneltitle').textContent=title;drawPanel()}
function paint(){if(!p)return;$('#projectname').textContent=p.name;$('#dims').textContent=p.width+' × '+p.height;$('#board').style.setProperty('--ratio',String(p.width/p.height));$('#undo').disabled=!past.length;$('#redo').disabled=!future.length;props();timeline();drawPanel();draw()}
async function draw(){
 if(drawing){again=true;return}drawing=true
 try{const s=S(),at=Math.max(0,t-startOf(sel)),sub=(p.captions||[]).find(c=>t>=c.start&&t<c.end)
 if(!window.StudioScene)throw Error('장면 렌더러를 불러오지 못했습니다.')
 await window.StudioScene.draw($('#preview'),sub?{...s,caption:sub.text}:s,at,asset,p.width,p.height)
 lastDrawError=''
 }catch(e){if(lastDrawError!==e.message){lastDrawError=e.message;fail(e)}}finally{drawing=false;if(again){again=false;requestAnimationFrame(draw)}}
}
function select(i,offset){showingPoster=offset==null;sel=Math.min(p.scenes.length-1,Math.max(0,i));t=startOf(sel)+(offset??Math.min(1.25,S().duration/2));paint()}
function move(d){if(sel+d<0||sel+d>=p.scenes.length)return;change(()=>{const [s]=p.scenes.splice(sel,1);sel+=d;p.scenes.splice(sel,0,s);t=startOf(sel)+Math.min(1,S().duration/2)})}
function add(duplicate=false){change(()=>{const s=clone(S());s.id=crypto.randomUUID();if(!duplicate){Object.assign(s,{title:'새 장면',body:'장면의 내용을 입력하세요.',caption:'',html:'',media:'',eyebrow:'SCENE   /   '+String(p.scenes.length+1).padStart(2,'0'),duration:5})}p.scenes.splice(++sel,0,s);t=startOf(sel)+Math.min(1,s.duration/2)})}
function timeUI(){const length=dur(),r=$('#playhead');$('#clock').textContent=tm(t);$('#length').textContent=tm(length);r.max=length;r.step=1/p.fps;r.value=t}
function timeline(){
 timeUI();$('#counts').textContent=p.scenes.length+' 장면';$('#audioinfo').textContent='오디오 '+p.audio.length+'  ·  자막 '+((p.captions||[]).length+p.scenes.filter(x=>x.caption).length)
 const sc=$('#scenes'),ru=$('#ruler');sc.replaceChildren();ru.replaceChildren();const px=Math.max(120,ru.clientWidth)/dur(),ticks=window.MotionTime.generateTicks(dur(),px,p.fps).major;ru.style.position='relative';for(const n of ticks.filter(x=>x<dur()-.01)){const label=E('span','',tm(n));label.style.cssText='position:absolute;left:'+(100*n/dur())+'%';ru.append(label)}
 p.scenes.forEach((s,i)=>{const b=btn('',()=>{stop();select(i)},'clip'+(i===sel?' on':''));b.style.setProperty('--ac',s.accent);b.style.setProperty('--sw',s.bg);b.style.flex=String(s.duration)+' 1 0';b.append(E('small','',String(i+1).padStart(2,'0')+'    ·    '+s.duration+'s'),E('b','',s.title));b.draggable=true;b.ondragstart=e=>e.dataTransfer.setData('text/x-scene',String(i));b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();const src=e.dataTransfer.getData('text/x-scene');if(!/^\d+$/.test(src)||!p.scenes[+src])return;change(()=>{const [s]=p.scenes.splice(+src,1);p.scenes.splice(i,0,s);sel=i;t=startOf(i)+.1})};sc.append(b)})
}
function seek(v){showingPoster=false;t=Math.max(0,Math.min(v,dur()));let at=0,n=0;for(n=0;n<p.scenes.length-1;n++){at+=p.scenes[n].duration;if(t<at)break}if(n!==sel){sel=n;props();timeline()}else timeUI();draw()}
function stop(){playing=false;cancelAnimationFrame(anim);for(const a of audios)a.el.pause();audios=[];$('#play')?.replaceChildren(icon('play'))}
function play(){if(playing){stop();return}if(showingPoster)seek(startOf(sel));else if(t>=dur()-.05)seek(0);playing=true;playStart=performance.now()-t*1000;$('#play').replaceChildren(icon('pause'));audios=p.audio.map(a=>({a,el:new Audio(asset(a.file)),started:false}))
 const step=()=>{if(!playing)return;const sec=(performance.now()-playStart)/1000;seek(sec)
 for(const it of audios){const {a,el}=it,local=sec-a.start;if(local>=0&&local<a.duration&&!it.started){it.started=true;el.currentTime=(a.offset||0)+local;el.volume=Math.min(1,a.volume??1);el.play().catch(()=>{})}else if(local>=a.duration&&!el.paused)el.pause()}
 if(sec>=dur())stop();else anim=requestAnimationFrame(step)};step()
}
function props(){
 const section=(name,...items)=>{const b=E('div','block');b.append(E('h3','',name),...items);return b}
 const s=S(),set=(k,v)=>change(()=>{s[k]=v},false),f=(k,label,opt)=>field(label,s[k],v=>set(k,v),opt)
 const colorFields=['bg','fg','accent'].map((k,i)=>f(k,['배경','문자','강조'][i],{type:'color'}))
 const more=E('details','block');more.append(E('summary','','위치 · 시간 · HTML'),btn('키프레임 편집',keyframes,'wide quiet'),grid('pair',f('x','가로 이동 %',{type:'number',min:-100,max:100}),f('y','세로 이동 %',{type:'number',min:-100,max:100})),grid('pair',f('scale','배율',{type:'number',min:.05,max:8,step:.05}),f('delay','모션 지연 (초)',{type:'number',min:0,step:.1})),f('easing','시간 곡선',{items:['ease-out','ease-in','ease-in-out','linear','ease']}),f('font','글꼴'),f('html','정적 HTML',{area:true}),txt('HTML은 안전한 텍스트·도형 서식으로 읽습니다. 스크립트와 외부 자원은 실행하지 않습니다.'))
 $('#props').replaceChildren(section('텍스트',...(s.artSource?[btn('원본 디자인 편집',artDialog,'wide quiet','file-text')]:[]),...((s.artSource||s.nativeRecipe)?[btn('일반 장면으로 변경',()=>change(()=>{delete s.nativeRecipe;delete s.webMotion;delete s.artSource;delete s.artifact;delete s.artValues}),'wide')]:[]),f('title','제목'),f('body','본문',{area:true,rows:2}),f('eyebrow','작은 제목')),section('구성',btn('레이어 · 색보정',layersDialog,'wide quiet','layers-3'),grid('pair',f('layout','레이아웃',{items:[['left','왼쪽'],['center','가운데'],['split','분할'],['poster','포스터']]}),f('duration','길이 (초)',{type:'number',min:.2,max:3600,step:.1})),grid('triple',...colorFields)),section('모션 · 자막',...(s.media && !s.artSource && !s.nativeRecipe && !/\.(mp4|webm|mov|m4v)$/i.test(s.media)?[field('이미지 움직임',s.mediaMotion||'none',v=>set('mediaMotion',v),{items:[['none','정지'],['orbit','회전과 확대']]})]:[]),...(s.artSource?[field('웹 화면 모션',s.webMotion||'auto',v=>set('webMotion',v),{items:[['auto','자동 (원본 동작 우선)'],['tour','페이지 둘러보기'],['reveal','제목·카드 등장'],['original','원본만 (동작이 없으면 정지)']]})]:[]),f('motion','등장 효과',{items:[...new Set(['fade','rise','slide','zoom','type','none',s.motion])].map(k=>[k,({fade:'서서히',rise:'떠오르기',slide:'밀기',zoom:'확대',type:'타이핑',none:'없음'})[k]||k])}),f('caption','장면 자막'),f('fit','미디어 맞춤',{items:[['contain','전체 표시'],['cover','채우기']]})),more,section('장면 관리',btn('재생 위치에서 분할',()=>{const cut=t-startOf(sel),s=S();if(cut<.2||s.duration-cut<.2)throw Error('장면의 시작과 끝에서 0.2초 이상 떨어진 위치를 선택하세요.');change(()=>{const b=clone(s);b.id=crypto.randomUUID();b.duration=s.duration-cut;b.mediaOffset=(s.mediaOffset||0)+cut;s.duration=cut;p.scenes.splice(sel+1,0,b);sel++;t=startOf(sel)+.01})},'wide quiet'),f('mediaOffset','영상 원본 시작 (초)',{type:'number',step:.1,min:0}),btn('삭제',()=>{if(p.scenes.length<=1)return beep('마지막 장면은 유지합니다.');change(()=>{p.scenes.splice(sel,1);sel=Math.max(0,sel-1);t=startOf(sel)+.1})},'danger','trash-2')))
}
function hash(s){let n=0;for(const c of String(s))n=(n*31+c.charCodeAt())>>>0;return n}
const tiles=[['#cdeb90','#213a29'],['#314643','#d6f2cd'],['#b3bddb','#414369'],['#deac94','#41302d'],['#bdccd2','#343d4b'],['#d3bbdf','#4b3851']]
function drawPanel(){
 const root=$('#panelbody');root.replaceChildren();if(!p)return
 if(panel==='library'){const input=E('input');input.placeholder='템플릿과 효과 검색';input.setAttribute('aria-label','라이브러리 검색');input.value=query;const search=E('div','search');search.append(icon('search'),input);const filters=E('div','filters');const box=E('div');root.append(search,filters,box)
  for(const [k,v] of Object.entries(kinds))filters.append(btn(v,()=>{filter=k;page=0;drawPanel()},filter===k?'sel':''))
  function result(){box.replaceChildren();const q=query.toLocaleLowerCase(),items=catalog.filter(x=>(!filter||x.kind===filter)&&(!q||(x.name+' '+x.description+' '+x.id).toLocaleLowerCase().includes(q)))
   const h=E('div','sect');h.append(E('span','',kinds[filter]+' 컬렉션'),E('span','tag',items.length));box.append(h);const cards=E('div','cards')
   for(const x of items.slice(page*24,page*24+24)){const seed=hash(x.id),b=btn('',()=>showRecipe(x),'card'),tile=E('div','tile t'+(seed%4),seed%4===0?'Aa':'');const co=x.palette?.length>=2?[x.palette[0],x.palette[2]||x.palette[1]]:tiles[seed%tiles.length];tile.style.setProperty('--tile',co[0]);tile.style.setProperty('--ink',co[1]);b.title=x.name;b.append(tile,E('b','',x.name),E('small','',kinds[x.kind]));cards.append(b)}box.append(cards);if(!items.length)box.append(txt('검색 결과가 없습니다. 다른 분류나 검색어를 사용해 보세요.'))
   if(items.length>24)box.append(group(btn('이전',()=>{page=Math.max(0,page-1);result()},'mini'),txt((page+1)+' / '+Math.ceil(items.length/24)),btn('다음',()=>{page=Math.min(Math.ceil(items.length/24)-1,page+1);result()},'mini')))
  }input.oninput=()=>{query=input.value;page=0;result()};result();return
 }
 if(panel==='media'){root.append(btn('미디어 가져오기',()=>pickMedia(),'primary','upload'),txt('사진·영상은 선택한 장면에 배치하고 음원은 트랙에 추가합니다.'))
  for(const a of p.assets){const b=btn(a.name,()=>assetMenu(a),'lineitem');if(a.type.startsWith('image/')){const im=E('img','miniature');im.src=asset(a.file);im.alt='';im.loading='lazy';b.prepend(im)}else b.prepend(icon(a.type.startsWith('audio/')?'audio-lines':'film'));root.append(b)}return
 }
 const action=(title,desc,fn,ic)=>{root.append(btn(title,fn,'command',ic),txt(desc))}
 if(panel==='script'){action('HTML · 대시보드 편집','HTML·CSS 문서와 로컬 표 데이터를 디자인합니다.',artDialog,'file-text');action('대본에서 장면 만들기','빈 줄로 나눈 단락을 개별 장면으로 편집합니다.',storyDialog,'notebook-pen');action('콘텐츠 그래프 편집','html-video의 원본 엔진으로 자료의 순서와 의존성을 검사해 장면을 만듭니다.',graphDialog,'layers-3');action('문서 또는 HTML 열기','대본, Markdown, 웹 저장본을 장면에 추가합니다.',()=>choose('.txt,.md,.html,.htm',readDoc),'file-text');action('로컬 폴더에서 자료 읽기','폴더의 README와 텍스트 자료를 선택해 대본으로 변환합니다.',pickFolder,'folder-open');action('웹 주소에서 읽기','직접 승인한 공개 HTTPS 주소의 텍스트를 가져옵니다.',urlDialog,'link');action('자막 편집','SRT/VTT를 가져오거나 시간별 자막을 수정합니다.',captionDialog,'captions');return}
 if(panel==='ai'){root.append(txt('이 PC에서만 처리합니다. 아래에서 모델 상태와 입력 방법을 확인하세요.'));for(const [a,title] of Object.entries(aiNames))action(title,features[a==='design'?'text':a]?.detail||'로컬 모델 상태 확인',()=>aiDialog(a),'sparkles');root.append(btn('상태 다시 확인',refreshAi,'wide'));return}
 action('프로젝트 열기','저장된 프로젝트·예제·ZIP을 엽니다.',projectsDialog,'folder-open');action('GitHub 취업 포트폴리오','공개 저장소에서 작품을 골라 제출용 HTML을 만듭니다.',()=>enterPortfolio(),'file-text');action('모션 그래픽 예제 재생','궤도 애니메이션과 웹 페이지 움직임을 재생합니다.',openMotionExample,'play');action('브랜드와 화면 크기', '프로젝트명, 화면 비율, FPS, 브랜드 정보를 편집합니다.',settings,'sliders-horizontal');action('버전 복구','이전 저장본을 다시 열 수 있습니다.',versions,'history');action('작업 메모','피드백과 작업 기록을 프로젝트에 보관합니다.',notes,'message-square');action('내보낸 파일','저장된 영상과 발표 자료를 다시 받습니다.',exportsDialog,'download')
}
async function showRecipe(x){x=await api('api/entry?id='+encodeURIComponent(x.id));const d=modal(x.name,kinds[x.kind]||'LIBRARY');d.append(txt(x.description||''));if(x.kind==='design'&&x.origin?.repo==='open-design'){const slug=x.origin.path.split('/')[1];d.append(btn('포트폴리오에 적용',()=>enterPortfolio(slug),'primary','file-text'))}if(x.kind==='template'&&x.origin?.repo==='open-design')d.append(btn('포트폴리오 구성에 사용',()=>enterPortfolio('',x.origin.path.split('/')[1]),'primary','file-text'));if(x.kind==='prompt')d.append(btn('로컬 AI에 프롬프트 넣기',()=>{aiDialog(x.action);const t=content().querySelector('textarea');if(t)t.value=x.document},'quiet','sparkles'));if(x.usage)d.append(txt(x.usage));if(x.license==='Hippocratic-2.1')d.append(txt('Animate.css © Daniel Eden · Hippocratic License 2.1. 사용 조건과 크레딧은 licenses/Animate-css.txt를 참고하세요.'));if(x.document){const detail=E('details');detail.append(E('summary','','원본 지침 읽기'),E('pre','doc',x.document));d.append(detail)}if(x.document&&['template','skill','plugin','guide'].includes(x.kind)){d.append(btn('이 지침으로 로컬 AI 대본 작성',()=>{aiDialog('story');const ta=content().querySelector('textarea');if(ta)ta.value='다음 디자인 참고 자료를 적용해 '+p.name+'의 대본을 작성하세요.\n\n'+x.document.slice(0,9000)},'quiet','sparkles'))}if(x.kind==='guide'&&x.beats?.length){d.append(btn('컷 구간을 편집 가능한 장면으로 추가',()=>appendScenes(x.beats.slice(0,70).map((b,i)=>({...S(),title:b.label||x.name,eyebrow:x.name,body:'',media:'',html:'',artSource:'',nativeRecipe:null,duration:Math.max(.2,Number(b.end)-Number(b.start)||3),guideSource:x.source}))), 'wide quiet','clapperboard'))}if(x.hasLayout||x.kind==='design'||x.kind==='video'||x.kind==='motion'&&['MIT','Apache-2.0','Hippocratic-2.1'].includes(x.license)){d.append(btn(x.hasLayout?'로컬에 있는 원본 HTML 추가':x.kind==='design'?'원본 디자인 구성요소 열기':x.kind==='video'?'원본 템플릿으로 장면 만들기':'원본 모션을 독립 장면으로 추가',async()=>{const s=await api('api/art',{recipe:x.id,scene:{...S(),title:x.name}});appendScenes([s])},'wide primary','film'))}if(x.source)d.append(txt('출처 · '+x.source));d.append(btn(x.applies?'스타일을 선택 장면에 적용':'참고 지침을 장면에 보관',async()=>{const s=await api('api/apply',{recipe:x.id,scene:S()});change(()=>{p.scenes[sel]=s});endModal();beep(x.applies?'선택한 장면에 적용했습니다.':'참고 지침을 보관했습니다.')},'primary','check'));if(x.kind==='guide'||x.kind==='skill')d.append(txt('참고 지침과 실행 가능한 효과의 차이는 적용 결과에 표시됩니다.'))}
