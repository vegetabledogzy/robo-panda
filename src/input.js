$('instructions').onclick=()=>$('manual').showModal();
$('gotIt').onclick=()=>$('manual').close();
const levels=[bi('标准',"Standard"),bi('物理扰动',"Physics"),bi('未知手感',"Unknown gains")],descs=[bi('固定镜头、质量、摩擦和拖动灵敏度。适合先熟悉双臂操作。',"Fixed camera, mass, friction and drag sensitivity. Use this mode to learn the controls."),bi('随机改变镜头、质量和指尖摩擦。积木或试管尺寸也会变化。',"Camera, mass and finger friction vary. Some blocks and tubes also change size."),bi('加入物理扰动，并随机改变平移与升降灵敏度。先短拖试探手感。',"Drag sensitivity varies as well. Try a short movement first.")];
const angles=[Math.PI*.5,Math.PI/5,Math.PI/5];
const buttons=(id,action)=>Array.from($(id).children).forEach((el,i)=>el.onclick=()=>action(i));
const chosen=(id,n)=>Array.from($(id).children).forEach((el,i)=>el.classList.toggle('active',n===i));
const shades=o=>o.map(i=>'<span><i style="background:'+colors[i]+'"></i>'+labels[i]+'</span>').join('<em>→</em>');
if(!batch)$('taskPicker').innerHTML=suites.map((name,j)=>'<optgroup label="'+name+(j===3?'':' Lite')+'">'+catalog.map((c,i)=>c.suite===j?'<option value="'+i+'">'+c.title+' · '+c.group+'</option>':'').join('')+'</optgroup>').join('');
$('orderSelect').innerHTML=['012','021','102','120','201','210'].map(v=>'<option value="'+v+'">'+[...v].map(j=>labels[j]).join(' → ')+'</option>').join('');
$('rotations').innerHTML=[bi('偏航',"Yaw"),bi('俯仰',"Pitch"),bi('滚转',"Roll")].map((s,i)=>'<span>'+s+'</span><div class="track" id="angle'+i+'"><div class="rail"><div class="handle" id="knob'+i+'">↔</div></div></div>').join('');
function message(){
 const error=issue(trial);
 $('message').textContent=error;$('start').disabled=!!error
}
function changeView(i){
 view=i;chosen('views',i);resizeScene();render()
}
// The two panels command the same bounded, rate-limited MuJoCo target.
// Only the drag panel maps screen pixels through the randomized pointer gains.
const jogSteps=[1,5,10,50];
const workspaceBounds=[[-.041,.302],[-.361,.361],[low,high]];
const jogKeys=[
 ['xMinus',0,-1],['xPlus',0,1],['yMinus',1,-1],['yPlus',1,1],['zMinus',2,-1],['zPlus',2,1]
];
let panelMode=new URLSearchParams(runQuery).get('panel')==='xyz'?'xyz':'drag',jogStep=10;
function countMove(){
 if(!batch)stats.panel=!stats.panel||stats.panel===panelMode?panelMode:'mixed';
 stats.moves++;
}
function updateJog(){
 const arm=arms[side];
 for(const [id,axis,direction] of jogKeys){
  const edge=workspaceBounds[axis][direction>0?1:0];
  $(id).disabled=direction*(edge-arm.goal[axis])<=1e-9;
 }
 $('jawOpen').disabled=arm.grip===0;
 $('jawClose').disabled=arm.grip===1;
}
function chooseStep(mm){
 jogStep=mm;
 for(const n of jogSteps)$('mm'+n).ariaPressed=String(n===mm);
}
function jogging(){return mode==='live'&&panelMode==='xyz'&&!drag}
for(const n of jogSteps)$('mm'+n).onclick=()=>{if(jogging())chooseStep(n)};
for(const [id,axis,direction] of jogKeys)$(id).onclick=()=>{
 if(!jogging()||$(id).disabled)return;
 const g=arms[side].goal;
 g[axis]=clamp(g[axis]+direction*jogStep/1000,...workspaceBounds[axis]);
 countMove();bars();
};
for(const [id,grip] of [['jawOpen',0],['jawClose',1]])$(id).onclick=()=>{
 if(!jogging()||arms[side].grip===grip)return;
 arms[side].grip=grip;countMove();bars();
};
function syncPanel(){
 const xyz=panelMode==='xyz',live=mode==='live';
 if(mode==='setup')$('desc').textContent=xyz&&trial.level===3?
  bi('镜头和物理条件随机变化。XYZ 按键始终按所选毫米步长移动目标。','Camera and physics vary. XYZ buttons always step the target in millimeters.'):descs[trial.level-1];
 $('panelSwitch').hidden=!!batch;
 $('dragPanel').ariaPressed=String(!xyz);
 $('xyzPanel').ariaPressed=String(xyz);
 document.body.classList.toggle('xyz',xyz&&live);
 $('rise').hidden=!live||xyz;
 $('jog').hidden=$('jawKeys').hidden=!xyz;
 $('jawHint').hidden=xyz;
 $('fine').textContent=xyz?bi('手腕微调 × 0.2','Fine wrist × 0.2'):bi('微调 × 0.2','Fine × 0.2');
 if(xyz)chooseStep(jogStep);
}
$('panelSwitch').onpointerdown=e=>e.stopPropagation();
for(const name of ['drag','xyz'])$(name+'Panel').onclick=()=>{
 if(batch||drag||panelMode===name||!['setup','live'].includes(mode))return;
 panelMode=name;$('panel').scrollTop=0;syncPanel();
 if(mode==='live'){selectArm(side);resizeScene();render()}
};
$('panel').onscroll=()=>{if(['live','paused','done'].includes(mode)){resizeScene();render()}};
function config(){
 mode='setup';$('uiLang').hidden=false;drag=null;side=0;fine=false;
 for(const n of ['edit','history'])$(n).hidden=false;
 for(const n of ['panel','rise','finish'])$(n).hidden=true;
 $('mode').textContent=bi('布置场景',"Setup");$('hint').textContent=trial.k<4?bi('左键拖动物件布置场景，切到俯视更容易对齐',"Drag objects to place them. Use the top view to align."):bi('随机布置可更换场景，点击开始后控制机械臂',"Shuffle the layout, then start to control the arms.");
 const t=trial,[title,en,rule,help]=tasks[t.k];
 $('taskPicker').value=String(t.k);chosen('levels',t.level-1);
 for(const b of $('nav').children)b.disabled=false;
 $('title').textContent=title;$('over').textContent=en.toUpperCase();$('num').textContent=String(t.k+1).padStart(2,'0')+' / '+tasks.length;
 $('summary').textContent=objective(t);$('explain').textContent=help;
 $('sequence').hidden=t.k!==0;$('swatches').innerHTML=shades(t.order);$('orderSelect').value=t.order.join('');
 syncPanel();message();rebuild();changeView(view);$('loading').hidden=true
}
async function layout(t,resetView=false){
 if(!['setup','done'].includes(mode))return;
 drag=null;mode='loading';if(resetView)view=0;
 $('loading').hidden=false;$('info').textContent=bi('布置工作台…',"Setting up the table…");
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
 if(panelMode==='xyz')updateJog();
 const h=(g[2]-low)/(high-low)*100+'%',q=a.grip*100+'%';
 $('vknob').style.bottom=h;$('vfill').style.height=h;$('hknob').style.left=q;$('hfill').style.width=q;
 for(let j=0;j<3;j++)$('knob'+j).style.left=50+g[j+3]/angles[j]*50+'%'
}
function selectArm(i){
 side=i;chosen('arms',side);
 for(let j of [0,1])$('eye'+j).classList.toggle('active',side===j);
 $('mode').textContent=(batch?bi('盲测中  /  ',"Blind  /  "):bi('练习中  /  ',"Practice  /  "))+(i===0?bi('左臂',"Left arm"):bi('右臂',"Right arm"));
 $('hint').textContent=(side?bi('右臂',"Right arm"):bi('左臂',"Left arm"))+bi('　·　拖动画面平移　·　竖条升降　·　横条开合'," · Drag to move · Vertical for height · Horizontal for grip");
 if(panelMode==='xyz'){
  if(batch)$('mode').textContent+=bi('　·　XYZ 点动',' · XYZ jog');
  $('hint').textContent=bi('俯视图中 X+ 向下，Y+ 向右　·　Z+ 抬升','Top view · X+ down · Y+ right · Z+ up');
  if(!batch&&trial.k<4)$('hint').textContent+=bi('　·　验收前张开双爪，抬回圆环上方',' · Finish with open hands above the rings');
 }
 $('fine').classList.toggle('active',fine);bars()
}
buttons('arms',selectArm);
$('fine').onclick=()=>{fine=!fine;selectArm(side)};
$('zero').onclick=()=>{if(mode==='live'){arms[side].goal.splice(3,3,0,0,0);countMove();bars()}};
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
  if(panelMode==='xyz'&&['xy','wrist','z'].includes(type))return;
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
 if(!drag.changed&&mode==='live')countMove();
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
  a.goal[0]=clamp(g[0]-s*u+c*v,...workspaceBounds[0]);
  a.goal[1]=clamp(g[1]+c*u+s*v,...workspaceBounds[1])
 }else if(type==='z')a.goal[2]=clamp(g[2]-dy*(high-low)*amp*trial.gain[2]/span,...workspaceBounds[2]);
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
  $('uiLang').hidden=true;for(let b of $('nav').children)b.disabled=true;
  $('edit').hidden=$('history').hidden=true;
  $('panel').hidden=$('finish').hidden=false;syncPanel();
  $('brief').textContent=batch?bi('任务目标',"Task goal"):tasks[trial.k][0];$('rule').textContent=objective(trial);
  if(!batch)$('helpText').textContent=trial.k<4?bi('完成后双爪张开，抬高并回到各自圆环上方。',"Finish with both hands open, raised above their home rings."):bi('按本题目标验收。放置后应脱离物件并等待稳定。',"Follow the goal. Release placed objects and let them settle.");
  $('target').hidden=trial.k!==0;$('target').innerHTML=trial.k?'':bi('底 → 顶　',"Base → top  ")+shades(trial.order);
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
const key='robo-panda-local-v1';let history=[],persist=true;
if(!batch)try{history=JSON.parse(localStorage.getItem(key)||localStorage.getItem('panda-dojo-local-v1')||'[]');if(!Array.isArray(history))history=[]}catch{persist=false}
function save(r){
 const st=stats,rec={judgeVersion,panel:st.panel||panelMode,layout:JSON.stringify(trial),date:new Date().toISOString(),task:trial.k,level:trial.level,score:r.score,seconds:Math.round((performance.now()-st.begin)/1000),moves:st.moves,lifts:st.lifts,losses:st.losses,recovered:st.recovered,reason:r.reason};
 history.push(rec);
 try{localStorage.setItem(key,JSON.stringify(history))}catch{persist=false}
 return rec
}
$('finish').onclick=()=>{
 if(batch){finishBlind();return}
 if(mode!=='live'||drag)return;
 $('heading').textContent=bi('由布置者验收',"Review this attempt");$('detail').textContent=bi('请确认物件已经停稳，双爪完全张开并抬高，分别回到左右圆环上方。确认后本轮结束并记录结果。',"Check that all objects have settled and both hands are open and raised above their home rings. Confirm to finish and log this attempt.");
 if(trial.k>=4)$('detail').textContent=bi('将依据本题目标验收。确认后结束本轮并记录结果。',"Check the current state against the goal and record this attempt.");
 $('back').textContent=bi('继续操作',"Continue");$('accept').textContent=bi('确认结束',"Finish");$('judge').showModal()
};
$('judge').oncancel=e=>{if(mode==='done')e.preventDefault()};
$('back').onclick=()=>{$('judge').close();if(mode==='done')layout(trial)};
$('accept').onclick=()=>{
 if(mode==='done'){$('judge').close();run();return}
 if(mode!=='live')return;
 const r=verdict(),rec=save(r);mode='done';$('mode').textContent=bi('本轮结束',"Finished");
 $('heading').textContent=(r.score===100?bi('完成任务',"Task complete"):bi('本轮未通过',"Not passed"))+'　'+r.score+' / 100';
 $('detail').textContent=(r.reason||(trial.k<4?bi('物件已停稳，双爪已张开并回到起点。',"Objects settled and both hands returned open to their home position."):bi('已满足本题的验收条件。',"The task requirements were met.")))+bi('\n\n用时 ',"\n\nTime ")+rec.seconds+bi(' 秒　操作 '," s · Moves ")+rec.moves+bi(' 次　抓起 '," · Lifts ")+rec.lifts+bi(' 次\n滑落 ',"\nSlips ")+rec.losses+bi(' 次　重新夹起 '," · Recoveries ")+rec.recovered+bi(' 次',"")+(persist?'':bi('\n当前浏览器仅支持本页记录，请及时导出。',"\nStorage is unavailable. Export your results now."));
 $('back').textContent=bi('返回布置',"Back to setup");$('accept').textContent=bi('同场重试',"Retry layout")
};
const ratio=(a,b)=>b?Math.round(100*a/b)+'%':'—';
$('history').onclick=()=>{
 if(mode!=='setup')return;
 const totals=$('totals'),log=$('log');totals.replaceChildren();log.replaceChildren();
 for(let i=0;i<tasks.length;i++){
  if(i>=4&&!history.some(r=>r.task===i))continue;
  let rows=history.filter(r=>r.task===i),success=rows.filter(r=>r.score===100).length,card=document.createElement('div');
  card.innerHTML=tasks[i][0]+'<b>'+ratio(success,rows.length)+'</b>'+success+' / '+rows.length+bi(' 次通过'," passed");totals.appendChild(card)
 }
 const table=document.createElement('table');log.appendChild(table);
 for(let row of [[bi('任务',"Task"),bi('难度',"Difficulty"),bi('得分',"Score"),bi('用时',"Time"),bi('操作',"Moves"),bi('滑落恢复',"Recoveries")],...history.slice().reverse().map(r=>[tasks[r.task][0],levels[r.level-1],r.score,r.seconds+bi(' 秒'," s"),r.moves,r.recovered+' / '+r.losses])]){
  const tr=table.insertRow();
  for(let name of row){let cell=document.createElement(row[0]===bi('任务',"Task")?'th':'td');cell.textContent=name;tr.appendChild(cell)}
 }
 const loss=history.reduce((s,r)=>s+r.losses,0),recovery=history.reduce((s,r)=>s+r.recovered,0);
 $('about').textContent=(history.length?bi('共 ',"Total ")+history.length+bi(' 轮，滑落恢复率 '," trials · Recovery rate ")+ratio(recovery,loss)+bi('。保持夹紧时物件在空中脱离，随后重新夹起算一次恢复。',". A recovery means regrasping an object in the air after a slip with the gripper closed."):bi('还没有验收记录。建议每关随机布置 20 轮，每次验收都会单独记录。',"No results yet. Try 20 random layouts per task. Each attempt is logged separately."))+'\n'+(persist?bi('记录保存在当前浏览器中，导出含本轮初始布局和扰动参数。',"Records stay in this browser. Practice exports include the initial layout and physics parameters."):bi('记录仅在本次打开期间保留，请及时导出。',"Session only. Export before leaving."));
 $('export').disabled=!history.length;$('records').showModal()
};
$('dismiss').onclick=()=>$('records').close();
$('export').onclick=()=>{
 const rows=[[bi('验收时间 UTC',"Reviewed UTC"),bi('关卡',"Task"),bi('难度',"Difficulty"),bi('得分',"Score"),bi('用时秒',"Time (s)"),bi('操作次数',"Move count"),bi('提起次数',"Lifts"),bi('夹紧时滑落',"Slips"),bi('再次夹起',"Recoveries"),bi('结果',"Result"),bi('本轮布局与参数 JSON',"Layout and parameters (JSON)"),bi('裁判版本',"Judge version"),bi('移动方式',"Movement")],...history.map(r=>[r.date,tasks[r.task][0],levels[r.level-1],r.score,r.seconds,r.moves,r.lifts,r.losses,r.recovered,r.reason||bi('成功',"Success"),r.layout||'',r.judgeVersion||'legacy',r.panel||'drag'])];
 const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 let a=document.createElement('a');a.href=url;a.download='robo-panda-'+Date.now()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
};
window.addEventListener('resize',()=>{if(['setup','live','paused','done'].includes(mode)){resizeScene();render()}});
async function unpack(){
 if(typeof DecompressionStream==='undefined')throw Error(bi('请使用新版 Safari 或 Chrome 打开此文件',"Open this file in a recent version of Safari or Chrome."));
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
 console.error(e);mode='error';$('loading').hidden=false;$('mode').textContent=bi('已停止',"Stopped");$('info').textContent=bi('未能运行，请在新版 Chrome 中打开并启用 WebGL。',"Could not start. Try a recent Chrome browser with WebGL enabled. ")+String(e?.message||e).slice(0,145)
}
async function main(){
 const pack=await unpack();
 $('info').textContent=bi('加载双臂模型与材质…',"Loading arms and materials…");
 const [engine,graphics]=await Promise.all([load(pack.engine),load(pack.three)]);T=graphics;
 mj=await engine.default();const fs=mj.FS;
 fs.mkdir('/working');fs.mount(mj.MEMFS,{root:'.'},'/working');fs.mkdir('/working/assets');
 for(const [path,data] of Object.entries(pack))if(path.startsWith('assets/'))fs.writeFile('/working/'+path,data);
 modelSource=new TextDecoder().decode(pack['model.xml']);
 $('info').textContent=bi('初始化关节、碰撞与工作台…',"Initializing joints, collisions and table…");
 await new Promise(r=>setTimeout(r,25));
 // Optional launch settings select the initial scene. They never set the pose or the score.
 const params = new URLSearchParams(runQuery);
 if(batch){
  document.body.classList.add('blind');$('uiLang').hidden=true;$('meter').hidden=false;
  $('nav').hidden=$('edit').hidden=$('history').hidden=$('instructions').hidden=true;
  startSession(params);
  if(mode==='live')$('loading').hidden=true;
  return;
 }
 $('start').firstChild && ($('start').firstChild.textContent=bi('开始练习',"Start practice"));
 const task = taskIds.indexOf(params.get('task'));
 const level = Number(params.get('level'));
 prepare(makeTrial(Math.max(0, task), [1,2,3].includes(level) ? level : 1, params.get('shuffle')==='1'));
 construct(); config();
 if (params.get('start')==='1') run(true)
}
main().catch(failed)
