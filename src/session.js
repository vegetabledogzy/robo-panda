// Checkpoints are local to this browser. Neither the report nor the URL carries the trial state.
const batch=parseRun(runQuery);
// A downloaded single-file copy can still return to the public lobby.
function lobbyURL(){
 const single=location.protocol==='file:'&&!location.pathname.endsWith('/sim.html');
 return (single?'https://vegetabledogzy.github.io/robo-panda/':'')+'bench.html?lang='+locale;
}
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
  const data={batch,trial,state,stats,arms,time:d.time,tick,side,view,fine,jogStep,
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
  // The run, not the resume URL, owns the panel. Old saves used drag.
  panelMode=snap.batch.panel==='xyz'?'xyz':'drag';
  if(jogSteps.includes(snap.jogStep))jogStep=snap.jogStep;
  // Preserve coverage for in-progress runs saved under the previous name.
  for(const r of batch.results){
   if(r.suite==='Panda Dojo')r.suite=suites[3];
   r.judgeVersion??='legacy';
  }
  prepare(snap.trial);
  for(const k of fields){
   const v=snap.state[k];
   if(!Array.isArray(v)||!v.every(Number.isFinite)||v.length!==(d[k]?.length||0))throw Error(bi('存档与当前仿真版本不兼容',"This checkpoint is incompatible with the current simulator."));
   if(v.length)d[k].set(v);
  }
  d.time=snap.time;mj.mj_forward(m,d);
  ({stats,arms,tick,side,view,fine,round}=snap);
  round.restores++;
 }else{
  if(params.has('resume')){
   $('info').textContent=bi('这份本地进度已结束或无法读取。',"This checkpoint is unavailable or the run has ended.");
   const a=document.createElement('a');a.href=lobbyURL();a.textContent=bi('回到测评大厅',"Back to lobby");a.style.color='#63f2c7';
   $('loading').appendChild(a);return;
  }
  slot=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
  prepare(drawTrial(batch));
 }
 batch.panel=panelMode;
 try{sessionStorage.setItem(tabKey,slot)}catch{}
 construct();rebuild();run(true,true);
}
function startClock(){
 const seq=batch.results.length+1;
 $('progress').textContent=bi('盲测　',"Blind  ")+seq+' / '+batch.count;
 $('finish').textContent=seq===batch.count?bi('提交并查看结果',"Submit & view results"):bi('提交本题',"Submit task");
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
 $('mode').textContent=bi('已暂停',"Paused");
 const reset=kind==='reset',exit=kind==='exit';
 $('holdTitle').textContent=reset?bi('复位本题？',"Reset this task?"):exit?bi('退出盲测？',"Exit blind test?"):bi('已暂停',"Paused");
 $('holdText').textContent=reset?bi('同一场景重新开始，保留用时和动作数。复位后本题首试记 0 分，重试成绩单独显示。',"Restart the same layout. Time and moves carry over. The first attempt scores zero. The retry score is separate."):
  exit?bi('保存后可从本机大厅继续。提前交卷会结束本组，当前题记 0 分，未完成的整组单独标记。',"Save to resume in this browser. Ending early closes the run and gives this task zero points. The report is marked incomplete."):bi('仿真和计时已暂停。继续后从当前姿态恢复，暂停次数会写入报告。',"Simulation and timer paused. Resume from the same pose. Pauses are recorded in the report.");
 const saved=checkpoint()&&location.protocol!=='file:';
 $('storageWarning').hidden=saved;
 $('abort').hidden=!exit;
 $('applyHold').hidden=!reset&&!exit||exit&&!saved;
 $('applyHold').textContent=reset?bi('确认复位',"Reset task"):bi('保存并退出',"Save & exit");
 $('applyHold').onclick=()=>{
  if(exit){if(checkpoint())location.href=lobbyURL();else $('storageWarning').hidden=false;return}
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
 $('loading').hidden=false;$('info').textContent=bi('抽取新场景…',"Drawing a new scene…");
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
 const row={n:batch.results.length+1,judgeVersion,suite:suites[c.suite],id:c.id,name:c.title,
  goal:objective(trial)+(trial.k===0?bi(' 底至顶 '," Base to top ")+trial.order.map(i=>labels[i]).join(' → '):''),
  score:aborted||round.resets?0:result.score,retryScore:round.resets&&!aborted?result.score:null,
  seconds:Math.round(time*10)/10,simSeconds:round.sim/500,moves:round.moves,lifts:round.lifts,losses:round.losses,
  pauses:round.pauses,resets:round.resets,restores:round.restores,
  end:aborted?bi('提前交卷',"Ended early"):expired?bi('到时',"Time limit"):bi('手动',"Manual"),result:aborted?bi('未完成',"Incomplete"):(round.resets?bi('复位后首试记 0 分，重试 · ',"First score 0 after reset. Retry · "):'')+(result.reason||bi('通过',"Passed"))};
 batch.results.push(row);
 if(!aborted&&batch.results.length<batch.count)nextBlind();
 else{
  batch.complete=!aborted;
  batch.language=locale;batch.version=judgeVersion;batch.engine='MuJoCo '+mj.mj_versionString();
  try{localStorage.removeItem(prefix+slot);sessionStorage.removeItem(tabKey)}catch{}
  report();
 }
}
function report(){
 $('mode').textContent=bi('已交卷',"Submitted");$('finish').hidden=$('roundTools').hidden=true;
 const rows=batch.results,s=summary(rows);
 batch.uninterrupted=batch.complete&&rows.every(r=>!(r.resets||r.pauses||r.restores));
 const bySuite=Object.fromEntries(suites.filter(name=>rows.some(r=>r.suite===name))
  .map(name=>[name,summary(rows.filter(r=>r.suite===name))]));
 $('report').querySelector?.('a')?.setAttribute('href',lobbyURL());
 $('score').textContent=s.pass+' / '+s.count+bi(' 通过'," passed");
 $('overview').textContent=(batch.complete?(batch.uninterrupted?bi('连续完成',"Uninterrupted"):bi('含中断或重试',"Interrupted or retried")):bi('提前交卷 · 共 ',"Ended early · ")+batch.count+bi(' 题'," tasks planned"))+
   bi('　首试通过率 '," · First-attempt pass rate ")+s.rate+bi('%　均分 ',"% · Mean ")+s.avg+bi('　用时 '," · Time ")+s.seconds+bi(' 秒　动作 '," s · Moves ")+s.moves+bi(' 次',"");
 if(batch.panel==='xyz')$('overview').textContent+=bi('　·　XYZ 点动',' · XYZ jog');
 const table=$('scores');table.replaceChildren();
 for(const cells of [[bi('题目',"Task"),bi('任务集',"Suite"),bi('首试',"First"),bi('重试',"Retry"),bi('秒',"Sec"),bi('动作',"Moves"),bi('暂停',"Pauses"),bi('复位',"Resets"),bi('读档',"Resumes"),bi('结束',"End"),bi('判定',"Verdict")],
  ...rows.map(r=>[r.n+'　'+r.name,r.suite,r.score,r.retryScore??'—',r.seconds,r.moves,r.pauses,r.resets,r.restores,r.end,r.result])]){
  const tr=table.insertRow();
  for(const v of cells){const td=tr.insertCell();td.textContent=v}
 }
 const download=format=>{
  const keys=Object.keys(rows[0]);
  const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  const meta=['protocol','version','engine','language','operator','limit','pool','count','complete','uninterrupted','panel'];
  const csv=[[...meta,...keys],...rows.map(r=>[...meta.map(k=>batch[k]),...keys.map(k=>r[k])])]
    .map(r=>r.map(quote).join(',')).join('\r\n');
  const payload=format==='csv'?'\uFEFF'+csv:JSON.stringify({...batch,summary:s,bySuite},null,2);
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([payload],{type:format==='csv'?'text/csv;charset=utf-8':'application/json'}));
  link.download='robo-panda-'+Date.now()+'.'+format;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
 };
 $('csv').onclick=()=>download('csv');$('json').onclick=()=>download('json');
 $('again').onclick=()=>{const url=new URL(location.href);
  url.search='';url.hash=new URLSearchParams({lang:locale,blind:1,n:batch.count,by:batch.operator,pool:batch.pool,limit:batch.limit});
  if(batch.panel==='xyz')url.hash+='&panel=xyz';
  if(location.search)location.replace(url);else{location.hash=url.hash;location.reload()}};
 $('report').oncancel=e=>e.preventDefault();
 $('report').showModal();
}
