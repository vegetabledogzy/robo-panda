$('instructions').onclick=()=>$('manual').showModal();
$('gotIt').onclick=()=>$('manual').close();
const levels=['标准','物理扰动','未知手感'],descs=['固定镜头、质量、摩擦和拖动灵敏度。适合先熟悉双臂操作。','随机改变镜头、质量和指尖摩擦。积木或试管尺寸也会变化。','加入物理扰动，并随机改变平移与升降灵敏度。先短拖试探手感。'];
const angles=[Math.PI*.5,Math.PI/5,Math.PI/5];
const buttons=(id,action)=>Array.from($(id).children).forEach((el,i)=>el.onclick=()=>action(i));
const chosen=(id,n)=>Array.from($(id).children).forEach((el,i)=>el.classList.toggle('active',n===i));
const shades=o=>o.map(i=>'<span><i style="background:'+colors[i]+'"></i>'+labels[i]+'</span>').join('<em>→</em>');
if(!batch)$('taskPicker').innerHTML=suites.map((name,j)=>'<optgroup label="'+name+' Lite">'+catalog.map((c,i)=>c.suite===j?'<option value="'+i+'">'+c.title+' · '+c.group+'</option>':'').join('')+'</optgroup>').join('');
$('orderSelect').innerHTML=['012','021','102','120','201','210'].map(v=>'<option value="'+v+'">'+[...v].map(j=>labels[j]).join(' → ')+'</option>').join('');
$('rotations').innerHTML=['偏航','俯仰','滚转'].map((s,i)=>'<span>'+s+'</span><div class="track" id="angle'+i+'"><div class="rail"><div class="handle" id="knob'+i+'">↔</div></div></div>').join('');
function message(){
 const error=issue(trial);
 $('message').textContent=error;$('start').disabled=!!error
}
function changeView(i){
 view=i;chosen('views',i);resizeScene();render()
}
function config(){
 mode='setup';drag=null;side=0;fine=false;
 for(const n of ['edit','history'])$(n).hidden=false;
 for(const n of ['panel','rise','finish'])$(n).hidden=true;
 $('mode').textContent='布置场景';$('hint').textContent=trial.k<4?'左键拖动物件布置场景，切到俯视更容易对齐':'随机布置可更换场景，点击开始后控制机械臂';
 const t=trial,[title,en,rule,help]=tasks[t.k];
 $('taskPicker').value=String(t.k);chosen('levels',t.level-1);
 for(const b of $('nav').children)b.disabled=false;
 $('title').textContent=title;$('over').textContent=en.toUpperCase();$('num').textContent=String(t.k+1).padStart(2,'0')+' / '+tasks.length;
 $('summary').textContent=objective(t);$('explain').textContent=help;$('desc').textContent=descs[t.level-1];
 $('sequence').hidden=t.k!==0;$('swatches').innerHTML=shades(t.order);$('orderSelect').value=t.order.join('');
 message();rebuild();changeView(view);$('loading').hidden=true
}
async function layout(t,resetView=false){
 if(!['setup','done'].includes(mode))return;
 drag=null;mode='loading';if(resetView)view=0;
 $('loading').hidden=false;$('info').textContent='布置工作台…';
 try{await new Promise(r=>setTimeout(r,25));prepare(t);config()}catch(e){failed(e)}
}
$('taskPicker').onchange=e=>{const k=Number(e.target.value);if(!batch&&mode==='setup'&&trial.k!==k)layout(makeTrial(k,trial.level),true)};
buttons('levels',i=>{
 if(trial.level===i+1)return;
 const t={...trial,...makeTrial(trial.k,i+1),p:trial.p.map(p=>p.slice()),order:trial.order.slice()};
 if(trial.sequence)t.sequence=trial.sequence.slice();if(trial.others)t.others=trial.others.slice();layout(t)
});
$('shuffle').onclick=()=>layout(makeTrial(trial.k,trial.level,true));
$('reset').onclick=()=>layout(makeTrial(trial.k,trial.level));
$('orderSelect').onchange=e=>{trial.order=[...e.target.value].map(Number);$('swatches').innerHTML=shades(trial.order)};
buttons('views',changeView);
$('views').onpointerdown=e=>e.stopPropagation();
function bars(){
 const a=arms[side],g=a.goal;
 const h=(g[2]-low)/(high-low)*100+'%',q=a.grip*100+'%';
 $('vknob').style.bottom=h;$('vfill').style.height=h;$('hknob').style.left=q;$('hfill').style.width=q;
 for(let j=0;j<3;j++)$('knob'+j).style.left=50+g[j+3]/angles[j]*50+'%'
}
function selectArm(i){
 side=i;chosen('arms',side);
 for(let j of [0,1])$('eye'+j).classList.toggle('active',side===j);
 $('mode').textContent=(batch?'盲测中  /  ':'练习中  /  ')+(i===0?'左臂':'右臂');
 $('hint').textContent=(side?'右臂':'左臂')+'　·　拖动画面平移　·　竖条升降　·　横条开合';
 $('fine').classList.toggle('active',fine);bars()
}
buttons('arms',selectArm);
$('fine').onclick=()=>{fine=!fine;selectArm(side)};
$('zero').onclick=()=>{if(mode==='live'){arms[side].goal.splice(3,3,0,0,0);stats.moves++;bars()}};
function pointerDown(e,type){
 if(drag||e.button!==0||!e.isPrimary||!['setup','live'].includes(mode))return;
 const el=e.currentTarget;
 let info={id:e.pointerId,x:e.clientX,y:e.clientY,type,changed:false};
 if(mode==='setup'){
  if(type!=='xy'||trial.k>=4)return;
  const i=pick(e);if(i<0)return;
  Object.assign(info,{type:'layout',i,start:trial.p[i].slice()})
 }else{
  if(type==='wrist')selectArm(+el.id.slice(-1));
  const r=el.getBoundingClientRect();
  const span=Math.max(1,type==='z'?$('vert').getBoundingClientRect().height:type==='wrist'?r.width:type==='xy'?1:el.firstElementChild.getBoundingClientRect().width);
  Object.assign(info,{i:side,start:arms[side].goal.slice(),close:arms[side].grip,amp:fine?.2:1,span})
 }
 drag=info;e.preventDefault();el.setPointerCapture(e.pointerId)
}
function pointerMove(e){
 if(!drag||drag.id!==e.pointerId)return;
 const {start:g,i,span,amp,type}=drag,dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!drag.changed&&Math.hypot(dx,dy)<1.3)return;
 if(!drag.changed&&mode==='live')stats.moves++;
 drag.changed=true;
 const c=Math.cos(yaw),s=Math.sin(yaw),k=Math.sin(angle);
 if(mode==='setup'){
  const rack=trial.k===3&&i===3,limit=rack?.152:.255;
  trial.p[i]=[clamp(g[0]+(-s*dx+c*dy/k)/scale,-.01,.253),clamp(g[1]+(c*dx+s*dy/k)/scale,-limit,limit)];
  setProps();message();render();return
 }
 if(mode!=='live')return;
 const a=arms[i];
 if(type==='xy'||type==='wrist'){
  const u=dx*trial.gain[0]*amp*(type==='xy'?1/scale:.216/span);
  const v=dy*trial.gain[1]*amp*(type==='xy'?1/(scale*k):.216/span);
  a.goal[0]=clamp(g[0]-s*u+c*v,-.041,.302);
  a.goal[1]=clamp(g[1]+c*u+s*v,-.361,.361)
 }else if(type==='z')a.goal[2]=clamp(g[2]-dy*(high-low)*amp*trial.gain[2]/span,low,high);
 else if(type==='jaw')a.grip=clamp(drag.close+dx/span,0,1);
 else {
  const j=+type,range=angles[j];
  a.goal[3+j]=clamp(g[3+j]+dx/span*range*2*amp,-range,range)
 }
 bars()
}
function drop(e){if(drag&&drag.id===e.pointerId)drag=null}
for(const [el,k] of [[field,'xy'],[$('eye0'),'wrist'],[$('eye1'),'wrist'],[$('rise'),'z'],[$('pinch'),'jaw'],...angles.map((_,i)=>[$('angle'+i),''+i])]){
 el.onpointerdown=e=>{e.stopPropagation();pointerDown(e,k)};
 el.onpointermove=e=>{e.stopPropagation();pointerMove(e)};
 el.onlostpointercapture=el.onpointercancel=drop;el.onpointerup=e=>{e.stopPropagation();pointerMove(e);drop(e)}
}
let runId=0;
function run(prepared=false,continuing=false){
 if(issue(trial))return;
 try{
  drag=null;mode='live';if(!continuing){side=0;fine=false}if(!prepared)prepare(trial);
  for(let b of $('nav').children)b.disabled=true;
  $('edit').hidden=$('history').hidden=true;
  $('panel').hidden=$('rise').hidden=$('finish').hidden=false;
  $('brief').textContent=batch?'任务目标':tasks[trial.k][0];$('rule').textContent=objective(trial);
  if(!batch)$('helpText').textContent=trial.k<4?'完成后双爪张开，抬高并回到各自圆环上方。':'按本题目标验收。放置后应脱离物件并等待稳定。';
  $('target').hidden=trial.k!==0;$('target').innerHTML=trial.k?'':'底 → 顶　'+shades(trial.order);
  selectArm(side);changeView(view);
  clock=stats.begin=performance.now();const id=++runId;
  if(batch){startClock();if(!sameScreen())return}
  function loop(t){
   if(mode!=='live'||runId!==id)return;
   try{
    if(batch&&batch.limit&&elapsedTime()>=batch.limit){finishBlind(true);return}
    const count=Math.min(28,Math.floor(Math.max(0,t-clock)/2));
    if(count===28)clock=t;else clock+=count*2;
    for(let i=0;i<count;i++)advance();
    if(count)render();
    requestAnimationFrame(loop)
   }catch(e){failed(e)}
  }
  requestAnimationFrame(loop)
 }catch(e){failed(e)}
}
$('start').onclick=()=>{if(mode==='setup')run()};
const key='panda-dojo-local-v1';let history=[],persist=true;
if(!batch)try{history=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(history))history=[]}catch{persist=false}
function save(r){
 const st=stats,rec={layout:JSON.stringify(trial),date:new Date().toISOString(),task:trial.k,level:trial.level,score:r.score,seconds:Math.round((performance.now()-st.begin)/1000),moves:st.moves,lifts:st.lifts,losses:st.losses,recovered:st.recovered,reason:r.reason};
 history.push(rec);
 try{localStorage.setItem(key,JSON.stringify(history))}catch{persist=false}
 return rec
}
$('finish').onclick=()=>{
 if(batch){finishBlind();return}
 if(mode!=='live'||drag)return;
 $('heading').textContent='由布置者验收';$('detail').textContent='请确认物件已经停稳，双爪完全张开并抬高，分别回到左右圆环上方。确认后本轮结束并记录结果。';
 if(trial.k>=4)$('detail').textContent='将依据本题目标验收。确认后结束本轮并记录结果。';
 $('back').textContent='继续操作';$('accept').textContent='确认结束';$('judge').showModal()
};
$('judge').oncancel=e=>{if(mode==='done')e.preventDefault()};
$('back').onclick=()=>{$('judge').close();if(mode==='done')layout(trial)};
$('accept').onclick=()=>{
 if(mode==='done'){$('judge').close();run();return}
 if(mode!=='live')return;
 const r=verdict(),rec=save(r);mode='done';$('mode').textContent='本轮结束';
 $('heading').textContent=(r.score===100?'完成任务':'本轮未通过')+'　'+r.score+' / 100';
 $('detail').textContent=(r.reason||'物件已停稳，双爪已张开并回到起点。')+'\n\n用时 '+rec.seconds+' 秒　操作 '+rec.moves+' 次　抓起 '+rec.lifts+' 次\n滑落 '+rec.losses+' 次　重新夹起 '+rec.recovered+' 次'+(persist?'':'\n当前浏览器仅支持本页记录，请及时导出。');
 $('back').textContent='返回布置';$('accept').textContent='同场重试'
};
const ratio=(a,b)=>b?Math.round(100*a/b)+'%':'—';
$('history').onclick=()=>{
 if(mode!=='setup')return;
 const totals=$('totals'),log=$('log');totals.replaceChildren();log.replaceChildren();
 for(let i=0;i<tasks.length;i++){
  if(i>=4&&!history.some(r=>r.task===i))continue;
  let rows=history.filter(r=>r.task===i),success=rows.filter(r=>r.score===100).length,card=document.createElement('div');
  card.innerHTML=tasks[i][0]+'<b>'+ratio(success,rows.length)+'</b>'+success+' / '+rows.length+' 次通过';totals.appendChild(card)
 }
 const table=document.createElement('table');log.appendChild(table);
 for(let row of [['任务','难度','得分','用时','操作','滑落恢复'],...history.slice().reverse().map(r=>[tasks[r.task][0],levels[r.level-1],r.score,r.seconds+' 秒',r.moves,r.recovered+' / '+r.losses])]){
  const tr=table.insertRow();
  for(let name of row){let cell=document.createElement(row[0]==='任务'?'th':'td');cell.textContent=name;tr.appendChild(cell)}
 }
 const loss=history.reduce((s,r)=>s+r.losses,0),recovery=history.reduce((s,r)=>s+r.recovered,0);
 $('about').textContent=(history.length?'共 '+history.length+' 轮，滑落恢复率 '+ratio(recovery,loss)+'。保持夹紧时物件在空中脱离，随后重新夹起算一次恢复。':'还没有验收记录。建议每关随机布置 20 轮，每次验收都会单独记录。')+'\n'+(persist?'记录保存在当前浏览器中，导出含本轮初始布局和扰动参数。':'记录仅在本次打开期间保留，请及时导出。');
 $('export').disabled=!history.length;$('records').showModal()
};
$('dismiss').onclick=()=>$('records').close();
$('export').onclick=()=>{
 const rows=[['验收时间 UTC','关卡','难度','得分','用时秒','操作次数','提起次数','夹紧时滑落','再次夹起','结果','本轮布局与参数 JSON'],...history.map(r=>[r.date,tasks[r.task][0],levels[r.level-1],r.score,r.seconds,r.moves,r.lifts,r.losses,r.recovered,r.reason||'成功',r.layout||''])];
 const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 let a=document.createElement('a');a.href=url;a.download='PandaDojo-'+Date.now()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
};
window.addEventListener('resize',()=>{if(['setup','live','paused','done'].includes(mode)){resizeScene();render()}});
async function unpack(){
 if(typeof DecompressionStream==='undefined')throw Error('请使用新版 Safari 或 Chrome 打开此文件');
 let s=$('pack').textContent.trim(),b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));$('pack').remove();
 let raw=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 let files={},n=new DataView(raw).getUint32(0,true),pos=4+n;
 const list=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n)));
 for(const [key,len] of list){files[key]=new Uint8Array(raw,pos,len);pos+=len}
 return files
}
async function load(bytes){
 const url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
 try{return await import(url)}finally{URL.revokeObjectURL(url)}
}
function failed(e){
 clearInterval(alarm);
 console.error(e);mode='error';$('loading').hidden=false;$('mode').textContent='已停止';$('info').textContent='未能运行，请在新版 Chrome 中打开并启用 WebGL。'+String(e?.message||e).slice(0,145)
}
async function main(){
 const pack=await unpack();
 $('info').textContent='加载双臂模型与材质…';
 const [engine,graphics]=await Promise.all([load(pack.engine),load(pack.three)]);T=graphics;
 mj=await engine.default();const fs=mj.FS;
 fs.mkdir('/working');fs.mount(mj.MEMFS,{root:'.'},'/working');fs.mkdir('/working/assets');
 for(const [path,data] of Object.entries(pack))if(path.startsWith('assets/'))fs.writeFile('/working/'+path,data);
 modelSource=new TextDecoder().decode(pack['model.xml']);
 $('info').textContent='初始化关节、碰撞与工作台…';
 await new Promise(r=>setTimeout(r,25));
 // Optional launch settings select the initial scene. They never set the pose or the score.
 const params = new URLSearchParams(location.search);
 if(batch){
  document.body.classList.add('blind');$('meter').hidden=false;
  $('nav').hidden=$('edit').hidden=$('history').hidden=$('instructions').hidden=true;
  startSession(params);
  if(mode==='live')$('loading').hidden=true;
  return;
 }
 $('start').firstChild && ($('start').firstChild.textContent='开始练习');
 const task = taskIds.indexOf(params.get('task'));
 const level = Number(params.get('level'));
 prepare(makeTrial(Math.max(0, task), [1,2,3].includes(level) ? level : 1, params.get('shuffle')==='1'));
 construct(); config();
 if (params.get('start')==='1') run(true)
}
main().catch(failed)
