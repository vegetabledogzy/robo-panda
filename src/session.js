// Blind sessions stay in memory. The only durable artifact is an optional final report.
const batch=parseRun(location.search);
let alarm=null,stageClock=0;
const sameScreen=()=>batch&&mode==='live';
function timeText(time){
 const s=Math.max(0,Math.ceil(time));
 return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}
function startClock(){
 const seq=batch.results.length+1;
 $('progress').textContent='盲测　'+seq+' / '+batch.count;
 $('finish').textContent=seq===batch.count?'提交并查看结果':'提交本题';
 const update=()=>{
  if(!sameScreen())return;
  const elapsed=(performance.now()-stageClock)/1000;
  $('watch').textContent=batch.limit?timeText(batch.limit-elapsed):timeText(Math.floor(elapsed));
  if(batch.limit&&elapsed>=batch.limit)finishBlind(true);
 };
 stageClock=performance.now();
 clearInterval(alarm);alarm=setInterval(update,200);update();
}
async function nextBlind(){
 mode='loading';drag=null;side=0;fine=false;view=0;
 $('loading').hidden=false;$('info').textContent='抽取新场景…';
 await new Promise(resolve=>setTimeout(resolve,22));
 try{
  prepare(drawTrial(batch));rebuild();run(true);
  if(mode==='live')$('loading').hidden=true;
 }catch(e){failed(e)}
}
function finishBlind(expired=false){
 if(!sameScreen()||(!expired&&drag))return;
 const elapsed=(performance.now()-stageClock)/1000;
 expired=expired||!!(batch.limit&&elapsed>=batch.limit);
 mode='done';drag=null;runId++;clearInterval(alarm);
 const result=verdict(true),c=catalog[trial.k],time=expired?batch.limit:elapsed;
 // A deadline scores the current physical state. Failure to click Submit is not a bonus.
 const row={n:batch.results.length+1,suite:suites[c.suite],id:c.id,name:c.title,
  goal:objective(trial)+(trial.k===0?' 底至顶 '+trial.order.map(i=>labels[i]).join(' → '):''),
  score:result.score,seconds:Math.round(time*10)/10,moves:stats.moves,lifts:stats.lifts,losses:stats.losses,
  end:expired?'到时':'手动',result:result.reason||'通过'};
 batch.results.push(row);
 if(batch.results.length<batch.count)nextBlind();
 else report();
}
function report(){
 $('mode').textContent='已交卷';$('finish').hidden=true;
 const rows=batch.results,s=summary(rows);
 $('score').textContent=s.pass+' / '+s.count+' 通过';
 $('overview').textContent='通过率 '+s.rate+'%　均分 '+s.avg+'　用时 '+s.seconds+' 秒　动作 '+s.moves+' 次';
 const table=$('scores');table.replaceChildren();
 for(const cells of [['题目','任务集','分数','秒','动作','结束','判定'],...rows.map(r=>[r.n+'　'+r.name,r.suite,r.score,r.seconds,r.moves,r.end,r.result])]){
  const tr=table.insertRow();
  for(const v of cells){const td=tr.insertCell();td.textContent=v}
 }
 const download=format=>{
  const keys=Object.keys(rows[0]);
  const quote=v=>'"'+String(v).replaceAll('"','""')+'"';
  const csv=[['protocol','operator','limit',...keys],...rows.map(r=>[protocol,batch.operator,batch.limit,...keys.map(k=>r[k])])]
    .map(r=>r.map(quote).join(',')).join('\r\n');
  const payload=format==='csv'?'\uFEFF'+csv:JSON.stringify({...batch,summary:s},null,2);
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([payload],{type:format==='csv'?'text/csv;charset=utf-8':'application/json'}));
  link.download='Panda-Dojo-'+Date.now()+'.'+format;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
 };
 $('csv').onclick=()=>download('csv');$('json').onclick=()=>download('json');
 $('again').onclick=()=>location.reload();
 $('report').oncancel=e=>e.preventDefault();
 $('report').showModal();
}
