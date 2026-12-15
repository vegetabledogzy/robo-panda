// Checkpoints are local to this browser. Neither the report nor the URL carries the trial state.
const batch=parseRun(location.search);
const prefix='pd:blind:2:',tabKey=prefix+'current';
const fields=['qpos','qvel','act','ctrl','mocap_pos','mocap_quat','qacc_warmstart'];
let alarm=null,stageClock=0,slot='',savedAt=0;
const counters=()=>({seconds:0,resets:0,pauses:0,restores:0,moves:0,lifts:0,losses:0,sim:0});
let round=counters();
const sameScreen=()=>batch&&mode==='live';
const elapsedTime=()=>round.seconds+(sameScreen()?(performance.now()-stageClock)/1000:0);
function timeText(time){
 const s=Math.max(0,Math.ceil(time));
 return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}
function checkpoint(){
 if(!batch||!['paused','live'].includes(mode))return false;
 try{
  const state=Object.fromEntries(fields.map(k=>[k,Array.from(d[k]||[])]));
  const data={batch,trial,state,stats,arms,time:d.time,tick,side,view,fine,
    round:{...round,seconds:elapsedTime()},updated:Date.now()};
  localStorage.setItem(prefix+slot,JSON.stringify(data));
  savedAt=performance.now();return true;
 }catch{return false}
}
function startSession(params){
 let key=params.get('resume'),snap=null;
 try{
  if(!key&&performance.getEntriesByType('navigation')[0]?.type==='reload')key=sessionStorage.getItem(tabKey);
  if(/^[0-9a-f]{32}$/.test(key||''))snap=JSON.parse(localStorage.getItem(prefix+key));
 }catch{}
 if(snap&&snap.batch.protocol===protocol&&snap.batch.results.length<snap.batch.count){
  slot=key;Object.assign(batch,snap.batch);
  prepare(snap.trial);
  for(const k of fields){
   const v=snap.state[k];
   if(!Array.isArray(v)||!v.every(Number.isFinite)||v.length!==(d[k]?.length||0))throw Error('存档与当前仿真版本不兼容');
   if(v.length)d[k].set(v);
  }
  d.time=snap.time;mj.mj_forward(m,d);
  ({stats,arms,tick,side,view,fine,round}=snap);
  round.restores++;
 }else{
  if(params.has('resume')){
   $('info').textContent='这份本地进度已结束或无法读取。';
   const a=document.createElement('a');a.href='bench.html';a.textContent='回到测评大厅';a.style.color='#63f2c7';
   $('loading').appendChild(a);return;
  }
  slot=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
  prepare(drawTrial(batch));
 }
 try{sessionStorage.setItem(tabKey,slot)}catch{}
 construct();rebuild();run(true,true);
}
function startClock(){
 const seq=batch.results.length+1;
 $('progress').textContent='盲测　'+seq+' / '+batch.count;
 $('finish').textContent=seq===batch.count?'提交并查看结果':'提交本题';
 $('roundTools').hidden=false;
 const update=()=>{
  if(!sameScreen())return;
  const elapsed=elapsedTime();
  $('watch').textContent=batch.limit?timeText(batch.limit-elapsed):timeText(Math.floor(elapsed));
  if(batch.limit&&elapsed>=batch.limit)finishBlind(true);
  else if(performance.now()-savedAt>4000){savedAt=performance.now();checkpoint()}
 };
 stageClock=performance.now();
 clearInterval(alarm);alarm=setInterval(update,200);update();checkpoint();
}
function hold(kind){
 if(!sameScreen())return;
 if(batch.limit&&elapsedTime()>=batch.limit){finishBlind(true);return}
 round.seconds=elapsedTime();round.pauses++;
 mode='paused';runId++;clearInterval(alarm);drag=null;
 $('mode').textContent='已暂停';
 const reset=kind==='reset',exit=kind==='exit';
 $('holdTitle').textContent=reset?'复位本题？':exit?'退出盲测？':'已暂停';
 $('holdText').textContent=reset?'同一场景重新开始，保留用时和动作数。复位后本题首试记 0 分，重试成绩单独显示。':
  exit?'保存后可从本机大厅继续。提前交卷会结束本组，当前题记 0 分，未完成的整组单独标记。':'仿真和计时已暂停。继续后从当前姿态恢复，暂停次数会写入报告。';
 const saved=checkpoint();
 $('storageWarning').hidden=saved;
 $('abort').hidden=!exit;
 $('applyHold').hidden=!reset&&!exit||exit&&!saved;
 $('applyHold').textContent=reset?'确认复位':'保存并退出';
 $('applyHold').onclick=()=>{
  if(exit){if(checkpoint())location.href='bench.html';else $('storageWarning').hidden=false;return}
  if(!reset||mode!=='paused')return;
  $('hold').close();
  accumulate();round.resets++;
  parked=null;prepare(trial);rebuild();run(true);
 };
 $('hold').showModal();
}
function accumulate(){
 for(const k of ['moves','lifts','losses'])round[k]+=stats[k];
 round.sim+=tick;
}
$('resume').onclick=()=>{if(mode==='paused'){$('hold').close();run(true,true)}};
$('hold').oncancel=e=>{e.preventDefault();$('resume').onclick()};
$('pause').onclick=()=>hold('pause');
$('resetRound').onclick=()=>hold('reset');
$('leave').onclick=()=>hold('exit');
$('abort').onclick=()=>{if(mode==='paused'){$('hold').close();finishBlind(false,true)}};
document.addEventListener?.('visibilitychange',()=>{if(document.hidden&&sameScreen())hold('pause')});
window.addEventListener('pagehide',()=>{if(sameScreen())hold('pause');else checkpoint()});
async function nextBlind(){
 mode='loading';drag=null;side=0;fine=false;view=0;round=counters();
 $('loading').hidden=false;$('info').textContent='抽取新场景…';
 await new Promise(resolve=>setTimeout(resolve,22));
 try{
  prepare(drawTrial(batch));rebuild();run(true);
  if(mode==='live')$('loading').hidden=true;
 }catch(e){failed(e)}
}
function finishBlind(expired=false,aborted=false){
 if(!aborted&&(!sameScreen()||(!expired&&drag)))return;
 const elapsed=elapsedTime();
 expired=expired||!!(batch.limit&&elapsed>=batch.limit);
 mode='done';drag=null;runId++;clearInterval(alarm);
 const result=verdict(true),c=catalog[trial.k],time=expired?batch.limit:elapsed;
 accumulate();
 const row={n:batch.results.length+1,suite:suites[c.suite],id:c.id,name:c.title,
  goal:objective(trial)+(trial.k===0?' 底至顶 '+trial.order.map(i=>labels[i]).join(' → '):''),
  score:aborted||round.resets?0:result.score,retryScore:round.resets&&!aborted?result.score:null,
  seconds:Math.round(time*10)/10,simSeconds:round.sim/500,moves:round.moves,lifts:round.lifts,losses:round.losses,
  pauses:round.pauses,resets:round.resets,restores:round.restores,
  end:aborted?'提前交卷':expired?'到时':'手动',result:aborted?'未完成':(round.resets?'重试 · ':'')+(result.reason||'通过')};
 batch.results.push(row);
 if(!aborted&&batch.results.length<batch.count)nextBlind();
 else{
  batch.complete=!aborted;
  batch.version='2.0.0';batch.engine='MuJoCo '+mj.mj_versionString();
  try{localStorage.removeItem(prefix+slot);sessionStorage.removeItem(tabKey)}catch{}
  report();
 }
}
function report(){
 $('mode').textContent='已交卷';$('finish').hidden=$('roundTools').hidden=true;
 const rows=batch.results,s=summary(rows);
 batch.uninterrupted=batch.complete&&rows.every(r=>!(r.resets||r.pauses||r.restores));
 const bySuite=Object.fromEntries(suites.filter(name=>rows.some(r=>r.suite===name))
  .map(name=>[name,summary(rows.filter(r=>r.suite===name))]));
 $('score').textContent=s.pass+' / '+s.count+' 通过';
 $('overview').textContent=(batch.complete?(batch.uninterrupted?'连续完成':'含中断或重试'):'提前交卷 · 共 '+batch.count+' 题')+
   '　首试通过率 '+s.rate+'%　均分 '+s.avg+'　用时 '+s.seconds+' 秒　动作 '+s.moves+' 次';
 const table=$('scores');table.replaceChildren();
 for(const cells of [['题目','任务集','首试','重试','秒','动作','暂停','复位','读档','结束','判定'],
  ...rows.map(r=>[r.n+'　'+r.name,r.suite,r.score,r.retryScore??'—',r.seconds,r.moves,r.pauses,r.resets,r.restores,r.end,r.result])]){
  const tr=table.insertRow();
  for(const v of cells){const td=tr.insertCell();td.textContent=v}
 }
 const download=format=>{
  const keys=Object.keys(rows[0]);
  const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  const meta=['protocol','version','engine','operator','limit','pool','count','complete','uninterrupted'];
  const csv=[[...meta,...keys],...rows.map(r=>[...meta.map(k=>batch[k]),...keys.map(k=>r[k])])]
    .map(r=>r.map(quote).join(',')).join('\r\n');
  const payload=format==='csv'?'\uFEFF'+csv:JSON.stringify({...batch,summary:s,bySuite},null,2);
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([payload],{type:format==='csv'?'text/csv;charset=utf-8':'application/json'}));
  link.download='Panda-Dojo-'+Date.now()+'.'+format;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
 };
 $('csv').onclick=()=>download('csv');$('json').onclick=()=>download('json');
 $('again').onclick=()=>{location.href='index.html?'+new URLSearchParams({blind:1,n:batch.count,by:batch.operator,pool:batch.pool,limit:batch.limit})};
 $('report').oncancel=e=>e.preventDefault();
 $('report').showModal();
}
