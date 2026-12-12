'use strict'
icons()
const bind=(id,fn)=>{$('#'+id).onclick=run(fn)}
bind('go-home',showHome);bind('portfolio',()=>enterPortfolio());bind('projects',projectsDialog);bind('play',play);bind('earlier',()=>move(-1));bind('later',()=>move(1));bind('plus',()=>add());bind('duplicate',()=>add(true));bind('save',async()=>{await save(true);beep('저장했습니다.')});bind('undo',()=>undo(true));bind('redo',()=>undo(false));bind('export',exportDialog);bind('help',helpDialog);bind('dismiss',async()=>{await dismissView()});$('#dialog').addEventListener('cancel',e=>{e.preventDefault();run(dismissView)()});bind('sound',audioDialog);bind('subs',captionDialog)
bind('showprops',()=>document.body.classList.add('show-props'));bind('hideprops',()=>document.body.classList.remove('show-props'));bind('scaleview',()=>{document.body.classList.toggle('wideview');requestAnimationFrame(draw)})
for(const b of $$('.nav[data-panel]'))b.onclick=()=>switchPanel(b.dataset.panel)
$('#playhead').oninput=e=>{stop();seek(+e.target.value)}
document.addEventListener('keydown',e=>{if(!p||onHome()&&!$('#dialog').open)return;const edit=['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();e.target.blur?.();save(true).then(()=>beep('저장했습니다.')).catch(fail);return}
 if(onHome()||$('#dialog').open||edit)return
 if(e.ctrlKey&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();undo(e.key.toLowerCase()==='z'&&!e.shiftKey)}
 else if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play()}
 else if((e.key==='.'||e.key===',')&&!e.ctrlKey){e.preventDefault();stop();seek(window.MotionTime.stepFrameTime(t,e.key==='.'?1:-1,p.fps))}
 else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();stop();select(sel+(e.key==='ArrowRight'?1:-1))}
})
new ResizeObserver(()=>{if(p)draw()}).observe($('#board'))
window.prepareClose=()=>{if(job){beep('진행 중인 작업을 먼저 완료하거나 취소해 주세요.');return false}document.activeElement?.blur?.();if(!dirty)return true;window.closeStatus='waiting';save().then(()=>window.closeStatus=dirty?'failed':'ready').catch(e=>{window.closeStatus='failed';fail(e)});return null}
window.addEventListener('pagehide',stop)
;(async()=>{
 await showHome()
 try{catalog=await api('api/catalog');drawPanel()}catch(e){beep('라이브러리 읽기 실패 · '+e.message)}
 await refreshAi()
})().catch(fail)
