'use strict'
const $=id=>document.getElementById(id)
const shapes={
 field:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M12 5v14M2 9h3v6H2m20-6h-3v6h3"/><circle cx="12" cy="12" r="2.6"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 chart:'<path d="M4 20V10m6 10V4m6 16v-7m5 7V7"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.5 2.6C12 12.5 12 13 12 14m0 2.7v.1"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>',
 save:'<path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4M12 3v12m-5-5 5 5 5-5"/>',
 expand:'<path d="M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5"/>',
 left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',
 path:'<circle cx="5" cy="17" r="2.5"/><circle cx="19" cy="6" r="2.5"/><path d="M7.5 17H16a2.8 2.8 0 0 0 0-5.6H8A2.7 2.7 0 0 1 8 6h8.5"/>',
 map:'<path d="M5 19C-2 12 8 2 15 3s8 13 2 16-9 3-12 0Z"/><path d="M8 16c-4-4 3-11 7-9s3 8-1 10-5 0-6-1Z"/><circle cx="12.5" cy="12.5" r="1.5"/>',
 motion:'<path d="M2 7h12M5 12h6m-9 5h12m1-5h7m-4-4 4 4-4 4"/>',
 undo:'<path d="m8 4-5 5 5 5M3 9h11a5.5 5.5 0 0 1 0 11H9"/>',
 reset:'<path d="M3 11a9 9 0 1 1 2.5 7M3 5v6h6"/>',
 play:'<path d="M6 4Q6 2 8 3l13 8q1 1 0 2L8 21Q6 22 6 20Z" fill="currentColor" stroke="none"/>',
 pause:'<path fill="currentColor" stroke="none" d="M5 4h5v16H5zm9 0h5v16h-5z"/>',
 grab:'<path d="M9 13V5a1.5 1.5 0 0 0-3 0v10l-2-2c-2-2-4 0-2 2l5 6h10c2-2 3-4 3-7v-4a1.5 1.5 0 0 0-3 0v2-4a1.5 1.5 0 0 0-3 0v4-5a1.5 1.5 0 0 0-3 0v5"/>',
 close:'<path d="m6 6 12 12m0-12L6 18"/>',
 eye:'<path d="M2 12q10-15 20 0-10 15-20 0Z"/><circle cx="12" cy="12" r="3"/>',
 shuffle:'<path d="M3 6h3c6 0 6 12 12 12h3M3 18h3c2 0 3-2 4-3m4-6q1-3 5-3h2m-3-3 3 3-3 3m0 6 3 3-3 3"/>'
}
const icon=n=>'<svg width="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[n]+'</svg>'
document.querySelectorAll('[data-icon]').forEach(n=>n.innerHTML=icon(n.dataset.icon))
const {clips,roster}=TouchData,{evaluate,frameAt,decode,distance,velocity,clamp}=Tactics
const teams=['Bayern München','1. FC Köln']
const fmtTime=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0')
const percent=x=>Math.round(x*100)+'%'
const score=x=>x<.005?'&lt;1%':percent(x)
const nameOf=(r,i=0)=>roster[i<11?r.team:1-r.team][r.numbers[i]]
const field=$('field')
let idx,clip,frames,v,base,result,choice,focus=-1,time=18,layer='lanes',revealed=false,playing=false,expanded=false,rate=1,work,historyStack=[],drag=null,mode='board',animation=0
let toastTimer
function toast(msg){
 $('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>$('toast').hidden=true,2800)
}
const inFrame=()=>Math.abs(time-18)<.001
const edited=()=>historyStack.length>0
function state(){
 return {clip,frames,pos:inFrame()?work:frameAt(frames,time),time,analysis:inFrame()&&!playing,layer,choice,result,velocity:v,focus,edited:edited(),revealed}
}
function draw(){
 if(mode!=='board')return
 Pitch.draw(field,state())
}
function moveTime(){
 $('timeline').value=time;$('timeline').style.setProperty('--head',time*2.5+'%')
 $('time').innerHTML='<b>'+clip.half+'H</b>'+fmtTime(Math.max(0,clip.second+(time-20)*.16))
 $('timeline').setAttribute('aria-valuetext',((time-20)*.16).toFixed(2)+' seconds relative to the kick')
}
function take(index){
 pause();idx=clamp(index,0,clips.length-1)
 clip=clips[idx];frames=decode(clip);v=velocity(frames)
 work=structuredClone(frames[18]);base=result=evaluate(work,v)
 choice=result.rows[0].i;time=18;revealed=false;focus=-1;drag=null;historyStack=[];expanded=false
 $('counter').innerHTML='Pass '+(idx+1)+' <b>/ '+clips.length+'</b>'
 $('prev').disabled=idx===0;$('next').disabled=idx===clips.length-1
 $('carrier').textContent=nameOf(clip)
 $('shirt').innerHTML='<svg viewBox="0 0 52 50" fill="currentColor" aria-hidden="true"><path d="M18 3 6 8 1 20l9 5 4-5v26h24V20l4 5 9-5-5-12-12-5Q26 13 18 3Z"/><path d="M19 3q7 12 14 0M3 17l9 5m37-5-9 5" fill="none" stroke="#131d21" stroke-opacity=".46" stroke-width="2.2"/><text x="26" y="34" text-anchor="middle" fill="#141b20" font-size="17" font-weight="700" font-family="DM, sans-serif">'+clip.numbers[0]+'</text></svg>'
 document.documentElement.style.setProperty('--team',Pitch.club[clip.team])
 $('carrier').title=nameOf(clip)
 $('announce').textContent='Pass '+(idx+1)+', '+fmtTime(clip.second)+', '+nameOf(clip)
 update()
}
function restore(){
 pause();time=18;work=structuredClone(frames[18]);focus=-1;historyStack=[];result=base;choice=base.rows[0].i;revealed=false
 update()
}
function syncStatus(){
 const analysis=inFrame()&&!playing
 $('state').textContent=edited()?'Edited':!analysis?'Replay':revealed?'Revealed':'Pre-pass'
 $('state').classList.toggle('edited',edited())
 $('reset').disabled=!edited();$('undo').disabled=!edited()
 $('play').innerHTML=icon(playing?'pause':'play')
 $('play').title=playing?'Pause clip':edited()?'Restore and play original':'Play clip'
 $('play').setAttribute('aria-label',$('play').title)
 $('dragHint').innerHTML=analysis?
 (layer==='map'?'Brighter areas mark likelier targets':layer==='runs'?'0.85 s at current velocity':icon('grab')+'Drag players to test a change'):'Predictions fixed at the pre-pass frame'
 $('note').textContent=edited()?'Hypothetical positions. Velocities stay fixed. Playback restores the original move.':
 !analysis?'Replay shows recorded positions. Use the timeline marker to return to the prediction.':
 'Attacking left to right. Estimates use the frame 0.32 s before the inferred kick.'
 $('answer').hidden=!revealed
 if(revealed){
   const rank=base.rows.findIndex(o=>o.i===clip.outcome)+1
   $('answer').innerHTML=clip.outcome?'<b>Completed to '+nameOf(clip,clip.outcome)+'</b> · Ranked '+rank+' of 10.':'<b>Unsuccessful pass.</b> No teammate received it.'
 }
 $('reveal').innerHTML=edited()?icon('reset')+'Restore & reveal original':revealed?icon('undo')+'Back to prediction':icon('eye')+'Reveal actual pass'
 $('reveal').setAttribute('aria-pressed',String(revealed))
}
function ranking(){
 const change=result.completion-base.completion
 const test=Tactics.probe(work,choice)
 $('testLane').hidden=edited()||!test
 if(test)$('testLane').innerHTML=icon('path')+'Test #'+clip.numbers[test.k]+' '+(test.gap>6?'nearer':'in')+' the lane' 
 $('chance').textContent=percent(result.completion)
 $('chance').title='Original '+percent(base.completion)+' · Change '+(change*100).toFixed(1)+' percentage points'
 const list=result.rows.slice(0,expanded?10:4)
 if(!list.some(o=>o.i===choice))list[list.length-1]=result.rows.find(o=>o.i===choice)
 const active=document.activeElement?.dataset.option
 $('all').textContent=expanded?'Show less':'View all'
 $('all').setAttribute('aria-expanded',String(expanded))
 $('ranking').innerHTML=list.map(o=>'<button class="receiver" data-option="'+o.i+'" aria-pressed="'+(o.i===choice)+'"><span class="num">'+clip.numbers[o.i]+'</span><span class="rcopy"><span class="rline"><b>'+nameOf(clip,o.i)+'</b><strong>'+score(o.prob)+'</strong></span><span class="rbar"><i style="width:'+100*o.prob+'%"></i></span></span></button>').join('')
 if(active)$('ranking').querySelector('[data-option="'+active+'"]')?.focus({preventScroll:true})
 const o=result.rows.find(t=>t.i===choice),original=base.rows.find(t=>t.i===choice)
 const delta=100*(o.prob-original.prob)
 const sign=delta>0?'+':''
 $('choice').innerHTML='<h3>Lane to '+nameOf(clip,choice)+'</h3><div class="numbers">'+
 [['Length',o.dist.toFixed(1)+' m'],['Clearance',o.crowd.toFixed(1)+' m'],['Space',o.free.toFixed(1)+' m']].map(([key,val])=>'<div><span>'+key+'</span><strong>'+val+'</strong></div>').join('')+'</div>'+
 (edited()?'<p class="difference">From '+score(original.prob)+' to '+score(o.prob)+' ('+sign+delta.toFixed(1)+' pp)</p>':'')
}
$('testLane').onclick=()=>{
 const test=Tactics.probe(work,choice)
 if(!test)return
 pause();time=18;focus=-1
 historyStack.push(structuredClone(work))
 reposition(test.k,test.target)
 $('announce').textContent=nameOf(clip,test.k)+' moved toward the lane'
}
function update(){moveTime();ranking();syncStatus();draw()}
function pick(i){pause();time=18;focus=-1;choice=i;update()}
$('ranking').onclick=e=>{const btn=e.target.closest('button');if(btn)pick(+btn.dataset.option)}
$('all').onclick=()=>{expanded=!expanded;ranking()}
$('prev').onclick=()=>take(idx-1);$('next').onclick=()=>take(idx+1)
$('choose').onclick=()=>{location.hash='library'}
$('reset').onclick=restore
$('undo').onclick=()=>{
 if(!historyStack.length)return
 work=historyStack.pop();result=evaluate(work,v);update()
}
document.querySelectorAll('[data-layer]').forEach(btn=>btn.onclick=()=>{
 layer=btn.dataset.layer
 document.querySelectorAll('[data-layer]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
 pause();time=18;syncStatus();moveTime();draw()
})
$('reveal').onclick=()=>{
 const next=!revealed
 if(edited())restore()
 pause();time=18;revealed=next;focus=-1;update()
}
function pause(){
 cancelAnimationFrame(animation);playing=false
 if(clip){syncStatus();draw()}
}
function play(){
 if(playing){pause();return}
 if(edited())restore()
 if(time>=39.9)time=0
 focus=-1;playing=true;syncStatus();$('tip').hidden=true
 let last=performance.now()
 function loop(now){
   if(!playing)return
   const old=time
   time=Math.min(40,time+Math.max(0,now-last)*rate/160);last=now
   if((old<20&&time>=20)||old>=20&&!revealed){revealed=true;syncStatus()}
   moveTime();draw()
   if(time<40)animation=requestAnimationFrame(loop)
   else pause()
 }
 animation=requestAnimationFrame(loop)
}
$('play').onclick=play
$('speed').onclick=()=>{
 rate=rate===1?.5:rate===.5?2:1;$('speed').textContent=rate+'×'
}
$('decision').onclick=()=>{pause();time=18;revealed=false;focus=-1;update()}
$('timeline').oninput=e=>{
 const next=+e.target.value
 if(edited())restore()
 pause();focus=-1;time=next;revealed=time>=20;moveTime();syncStatus();draw()
}
const clipPos=(p,i)=>[clamp(p[0],.1,104.9),clamp(p[1],.1,67.9)]
function coords(e){
 const r=field.getBoundingClientRect()
 return [(e.clientX-r.left)*115/r.width-5,(e.clientY-r.top)*74/r.height-3]
}
function nearest(e){
 const p=coords(e),pos=inFrame()?work:frameAt(frames,time)
 const limit=Math.max(2.4,(e.pointerType==='touch'?22:12)*115/field.getBoundingClientRect().width)
 const d=pos.slice(0,22).map(t=>distance(p,t))
 return Math.min(...d)<=limit?d.indexOf(Math.min(...d)):-1
}
function tooltip(e,index){
 const r=field.getBoundingClientRect()
 $('tip').hidden=index<0
 if(index<0)return
 $('tip').textContent='#'+clip.numbers[index]+' '+nameOf(clip,index)+(index===0?' · Passer':'')
 const w=$('tip').offsetWidth
 $('tip').style.left=clamp(e.clientX-r.left-w/2,3,r.width-w-3)+'px'
 $('tip').style.top=clamp(e.clientY-r.top-55,3,r.height-32)+'px'
}
function reposition(i,p){
 if(i===0)work[22]=[work[22][0]+p[0]-work[0][0],work[22][1]+p[1]-work[0][1]]
 work[i]=p;revealed=false;result=evaluate(work,v)
 update()
}
field.onpointerdown=e=>{
 if(e.button!==0||playing||!inFrame()||drag)return
 const i=nearest(e)
 if(i<0)return
 const p=coords(e)
 field.setPointerCapture(e.pointerId)
 drag={i,p,origin:work[i].slice(),moved:false,id:e.pointerId}
 focus=i;draw()
}
field.onpointermove=e=>{
 if(drag&&drag.id===e.pointerId){
   const p=coords(e)
   if(!drag.moved&&distance(p,drag.p)<.38)return
   if(!drag.moved){historyStack.push(structuredClone(work));drag.moved=true}
   field.style.cursor='grabbing';$('tip').hidden=true
   reposition(drag.i,clipPos(drag.origin.map((x,k)=>x+p[k]-drag.p[k])))
 }else if(!playing){
   const i=nearest(e)
   field.style.cursor=i>=0&&inFrame()?'grab':'default'
   tooltip(e,i)
 }
}
field.onlostpointercapture=()=>{
 if(!drag)return
 const {i,moved}=drag;drag=null;field.style.cursor='default'
 if(!moved&&i>=1&&i<=10)pick(i)
 else if(moved){focus=-1;draw();$('announce').textContent=nameOf(clip,i)+' moved. Top receiver '+nameOf(clip,result.rows[0].i)}
}
field.onpointerleave=()=>{$('tip').hidden=true}
field.onkeydown=e=>{
 if(playing||!inFrame())return
 if(e.key==='['||e.key===']'){
   focus=(22+(focus<0?choice:focus)+(e.key===']'?1:-1))%22
   $('announce').textContent='Selected '+nameOf(clip,focus);draw();return
 }
 const move={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key]
 if(!move)return
 e.preventDefault();if(focus<0)focus=choice
 historyStack.push(structuredClone(work))
 reposition(focus,clipPos(work[focus].map((x,k)=>x+move[k]*(e.shiftKey?2:.5))))
}
field.onblur=()=>{focus=-1;draw()}
const pane=document.querySelector('.field')
function resized(){requestAnimationFrame(draw)}
new ResizeObserver(resized).observe(field)
function big(){
 if(document.fullscreenElement){document.exitFullscreen();return}
 if(pane.classList.contains('expanded')){pane.classList.remove('expanded');return}
 if(pane.requestFullscreen)pane.requestFullscreen().catch(()=>pane.classList.add('expanded'))
 else pane.classList.add('expanded')
}
$('expand').onclick=big
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')pane.classList.remove('expanded')
 if(mode!=='board'||$('modal').open||e.target.matches('button,input,select,a'))return
 if(e.code==='Space'){e.preventDefault();play()}
})
let page=0,filtered=[],cacheRanks=new Map()
function loadRank(i){
 if(!cacheRanks.has(i)){
   const f=decode(clips[i])
   cacheRanks.set(i,evaluate(f[18],velocity(f)).rows.findIndex(o=>o.i===clips[i].outcome)+1)
 }
 return cacheRanks.get(i)
}
const fold=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
function library(reset=false){
 if(reset)page=0
 const team=$('team').value,half=$('half').value,kind=$('outcome').value,query=fold($('player').value.trim())
 filtered=clips.map((r,i)=>i).filter(i=>{
   const r=clips[i]
   if(team!==''&&+team!==r.team||half!==''&&+half!==r.half||!fold(nameOf(r)).includes(query))return false
   if(kind==='hit')return loadRank(i)===1
   if(kind==='miss')return loadRank(i)>3
   return kind==='yes'?r.outcome>0:kind==='no'?r.outcome===0:true
 })
 const first=page*12,end=Math.min(filtered.length,first+12)
 $('earlier').disabled=page===0;$('later').disabled=end>=filtered.length
 $('random').disabled=!filtered.length
 $('range').textContent=filtered.length?(first+1)+'–'+end+' of '+filtered.length+' passes':'No passes match these filters.'
 $('clips').replaceChildren()
 for(let n=first;n<end;n++){
  const i=filtered[n],r=clips[i],frames=decode(r)
  const btn=document.createElement('button');btn.className='item'
  btn.innerHTML='<canvas aria-hidden="true"></canvas><b><span>'+nameOf(r)+'</span><span>'+r.half+'H · '+fmtTime(r.second)+'</span></b><small><span>'+teams[r.team]+'</span><span>Pass '+(i+1)+'</span></small>'
  btn.onclick=()=>openClip(i)
  $('clips').append(btn)
  Pitch.draw(btn.querySelector('canvas'),{pos:frames[18],clip:r,analysis:false},true,370)
 }
}
function openClip(i){take(i);location.hash='board'}
$('earlier').onclick=()=>{page--;library()}
$('later').onclick=()=>{page++;library()}
$('random').onclick=()=>{if(filtered.length)openClip(filtered[Math.floor(Math.random()*filtered.length)])}
for(const id of ['team','half','outcome','player'])$(id).oninput=()=>library(true)
function report(){
 const {receiver:a,nearest:b,linear:l,completion:c,matches,train,valid,temperature,epoch}=TouchModel.report
 const meter=(label,value,muted=false)=>'<div class="metric">'+label+'<strong>'+(value*100).toFixed(1)+'%</strong></div><div class="track '+(muted?'mute':'')+'"><i style="width:'+value*100+'%"></i></div>'
 $('report').innerHTML='<div class="pagetop"><div><div class="meta">Out-of-match evaluation</div><h1>Model report</h1></div><button class="outline" id="csv">'+icon('save')+'Export CSV</button></div>'+
 '<div class="reportgrid"><section class="pane prose"><h2>Who receives the pass?</h2><p>On '+a.n+' completed passes in the test match, the graph model ranked the actual receiver first '+a.first+' times. The nearest teammate rule got '+b.first+' right.</p>'+
 meter('Graph model · first choice',a.top1)+meter('Linear model · first choice',l.top1,true)+meter('Nearest teammate · first choice',b.top1,true)+meter('Graph model · top three',a.top3)+meter('Linear model · top three',l.top3,true)+meter('Three nearest teammates',b.top3,true)+
 '<p class="fine">The linear model uses the same candidate features. The graph model ranked '+(a.first-l.first)+' more receivers first and '+(a.three-l.three)+' more in the top three. Log loss was '+a.nll.toFixed(3)+' for the graph, '+l.nll.toFixed(3)+' for the linear model and '+b.nll.toFixed(3)+' for distance alone. Lower is better.</p></section>'+
 '<section class="pane prose"><h2>Will the pass be completed?</h2><p>A separate logistic model estimates the chance of any teammate receiving the ball. It uses all '+c.n+' test attempts, including failures.</p><h3>Brier score</h3><div class="metric">Logistic model<strong>'+c.brier.toFixed(4)+'</strong></div><div class="metric">Training completion rate<strong>'+c.base_brier.toFixed(4)+'</strong></div><p class="fine">This measures squared error in completion probability. Lower is better. The baseline always predicts '+percent(c.train_rate)+', the share of training passes completed.</p><h3>How to read an estimate</h3><p>Receiver scores assume a completed pass. They do not measure the success or tactical value of each route.</p></section></div>'+
 '<section class="pane prose tablepanel"><h2>Seven matches, split by fixture</h2><div class="scroll"><table><thead><tr><th>Split</th><th>Match</th><th>Attempts</th><th>Completed</th></tr></thead><tbody>'+
 [...matches].sort((a,b)=>['Train','Validation','Test'].indexOf(a.split)-['Train','Validation','Test'].indexOf(b.split)).map(m=>'<tr><td>'+m.split+'</td><td>'+m.clubs[1]+' vs '+m.clubs[0]+'</td><td>'+m.kept+'</td><td>'+m.completed+'</td></tr>').join('')+
 '</tbody></table></div><p class="fine">Only aligned, open-play passes in 11 v 11 situations are included. This excludes many events in matches with a sending-off. The five training matches contributed '+train+' completed passes and validation contributed '+valid+'. The test fixture was kept separate.</p></section>'+
 '<div class="reportgrid"><section class="pane prose"><h2>How the model works</h2><p>Each of the ten possible receivers gets a message from each defender. A shared neural network weighs proximity to the passing lane. Another network combines these messages with distance, direction, space and motion to rank teammates.</p>'+
 '<h3>Before contact</h3><p>The model sees two tracking samples taken 0.80 and 0.32 seconds before the estimated kick. Replays use movement on both sides of that instant. The recorded receiver is a label, never an input.</p><p class="fine">Validation selected epoch '+epoch+' and a softmax temperature of '+temperature.toFixed(3)+'.</p></section>'+
 '<section class="pane prose"><h2>Limits and sources</h2><p>The passer and event are known. Contact alignment uses nearby ball motion, including frames after the kick, so this is an offline analysis. One test match cannot establish performance across leagues. Dragged positions are hypothetical. The model cannot predict how other players would adapt.</p>'+
 '<h3>Data credit</h3><p>Deutsche Fußball Liga (DFL). <a href="https://doi.org/10.1038/s41597-025-04505-y" target="_blank" rel="noopener">Bassek, Rein, Weber and Memmert (2025)</a>. <a href="https://doi.org/10.6084/m9.figshare.28196177.v1" target="_blank" rel="noopener">IDSSE data</a> under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Excerpts aligned, rotated, downsampled and rounded. Team colours are illustrative.</p></section></div>'
 $('csv').onclick=()=>{
   const lines=['event,half,seconds,passer_shirt,actual_receiver_shirt,estimated_completion,predicted_receiver_shirt,conditional_score,actual_rank']
   for(const r of clips){
    const f=decode(r),pred=evaluate(f[18],velocity(f)),top=pred.rows[0]
    lines.push([r.id,r.half,r.second,r.numbers[0],r.outcome?r.numbers[r.outcome]:'',pred.completion.toFixed(7),r.numbers[top.i],top.prob.toFixed(7),r.outcome?loadRank(clips.indexOf(r)):''].join(','))
   }
   download(new Blob([lines.join('\r\n')],{type:'text/csv'}),'Touchline-test-passes.csv')
 }
}
function dialog(type){
 pause()
 const help=type==='help'
 $('content').innerHTML='<h2 id="modalHeading">'+(help?'Explore a passing decision':'Understanding the scores')+'</h2>'+
 (help?'<p>Each clip shows 6.4 seconds from Köln vs Bayern. The attacking team always moves to the right. Numbers match the recorded shirts.</p><h3>Pick a pass</h3><p>Choose a receiver in the list or on the pitch. The solid line highlights that route. Dashed lines show the next two alternatives. Play the clip to see the outcome. The small timeline marker restores the pre-pass view.</p>'+
 '<h3>Test a different position</h3><p>Drag any player at the pre-pass frame. The scores update as you move. Undo one change or reset all positions. Playing an edited clip restores the original tracking data.</p>'+
 '<h3>Keyboard controls</h3><p>Focus the pitch. Use [ and ] to select a player, then arrow keys to move 0.5 m. Hold Shift to move 2 m. Space plays or pauses.</p>':
 '<p>Completion estimates whether the next pass will reach any teammate. Receiver percentages rank the ten teammates assuming the pass succeeds. Rounding can affect the total.</p>'+
 '<h3>Lane measurements</h3><p>Length measures passer to receiver. Clearance measures the shortest defender distance to the pass segment. Space measures how far the receiver is from their nearest opponent.</p>'+
 '<h3>Reading the overlays</h3><p>Target map brightens the area around likely receivers. Movement projects current velocity for 0.85 seconds. These overlays help interpret the positions. They do not model interception or the value of a decision.</p>'+
 '<h3>What changes when you drag?</h3><p>The model recalculates geometry while keeping measured velocities fixed. The lane test moves the closest defender up to six metres toward the middle section of the selected route. The difference in percentage points (pp) shows the change in the selected receiver’s score.</p>')+
 '<a href="#report" id="fullReport">Read the model report</a>'
 $('fullReport').onclick=()=>$('modal').close()
 $('modal').showModal();$('modal').scrollTop=0
}
$('how').onclick=()=>dialog('help');$('explain').onclick=$('method').onclick=()=>dialog('prediction')
function download(file,name){
 const link=document.createElement('a');link.href=URL.createObjectURL(file);link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function exportBoard(){
 pause()
 const img=document.createElement('canvas'),board=document.createElement('canvas')
 img.width=1840;img.height=1430
 Pitch.draw(board,state(),false,1740)
 const ctx=img.getContext('2d');ctx.fillStyle='#101419';ctx.fillRect(0,0,img.width,img.height)
 ctx.fillStyle='#cefa62';ctx.font='italic 700 52px Mark, sans-serif';ctx.fillText('TOUCHLINE',50,78)
 ctx.fillStyle='#fff';ctx.font='bold 34px DM,sans-serif';ctx.fillText('1. FC Köln vs Bayern München',360,73)
 ctx.font='28px Code, monospace';ctx.textAlign='right';ctx.fillText('Pass '+(idx+1)+'   /   '+clip.half+'H '+fmtTime(clip.second),1790,74)
 ctx.drawImage(board,50,118)
 ctx.textAlign='left';ctx.font='bold 29px DM,sans-serif'
 ctx.fillText((edited()?'Edited scenario':inFrame()?'Decision frame':'Recorded replay')+'   ·   '+nameOf(clip)+'   ·   Completion '+percent(result.completion)+'   ·   Top receiver '+nameOf(clip,result.rows[0].i)+' '+percent(result.rows[0].prob)+' if completed',50,1300)
 ctx.fillStyle='#b8c5cb';ctx.font='22px DM,sans-serif'
 ctx.fillText('Nabil Al-Harethi   /   Data adapted from Deutsche Fußball Liga (DFL), Bassek et al. (2025), doi.org/10.1038/s41597-025-04505-y',50,1355)
 ctx.fillText('CC BY 4.0   ·   creativecommons.org/licenses/by/4.0/   ·   Data rotated, resampled and rounded. Estimates refer to the pre-pass frame.',50,1390)
 img.toBlob(blob=>{if(blob)download(blob,'Touchline-pass-'+(idx+1)+'.png');else toast('Image export unavailable in this browser.')},'image/png')
}
$('export').onclick=exportBoard
function route(){
 pause()
 mode=['library','report'].includes(location.hash.slice(1))?location.hash.slice(1):'board'
 for(const page of ['board','library','report']){
  $(page).hidden=mode!==page
  const a=document.querySelector('[data-page="'+page+'"]')
  if(page===mode)a.setAttribute('aria-current','page')
  else a.removeAttribute('aria-current')
 }
 $('export').hidden=mode!=='board'
 if(mode==='board')draw()
 if(mode==='report')report()
 if(mode==='library')library()
 window.scrollTo(0,0)
}
take(221);route()
window.addEventListener('hashchange',route)
document.fonts.ready.then(draw)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
