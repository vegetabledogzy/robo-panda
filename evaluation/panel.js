const $=id=>document.getElementById(id);
let config,arm=0,gain=.5,busy=false,finished=false,start=null;
function bi(zh,en){return config?.lang==='zh'?zh:en}
function button(parent,name,action,id){
  const el=document.createElement('button');el.textContent=name;el.id=id;
  el.onclick=action;$(parent).append(el);
}
function highlight(id,index){
  [...$(id).children].forEach((b,i)=>b.classList.toggle('on',i===index));
}
function init(c){
  config=c;document.documentElement.lang=c.lang;
  $('task').textContent=bi('任务目标','Task goal');
  $('armLabel').textContent=bi('控制对象','Active control');
  $('gainLabel').textContent=bi('移动幅度','Motion');
  $('mode').textContent=bi('逐步仿真 · 等待操作时暂停','Stepped simulation · pauses between inputs');
  $('goal').textContent=c.goal;
  $('hint').textContent=c.drag?bi('拖动画面平移。主视角下，X+ 朝前景，Y+ 向右，Z+ 抬升。','Drag to translate. In Overview, X+ moves toward you, Y+ right and Z+ up.'):
    bi('点击面板控制。每次操作后观察物体和夹爪。','Use the panel and watch the camera after each action.');
  const titles={agentview:bi('主视角','Overview'),frontview:bi('前方','Front'),
    sideview:bi('侧面','Side'),birdview:bi('俯视','Top')};
  c.views.forEach((view,i)=>{
    const label=titles[view]||view.replace(/robot(\d+)_(eye_in_hand|robotview)/,(_,n,k)=>
      (k==='eye_in_hand'?bi('腕部 ','Wrist '):bi('臂侧 ','Arm '))+(Number(n)+1));
    button('views',label,()=>{if(!busy){highlight('views',i);send({op:'view',view})}},'view'+i);
  });
  highlight('views',0);
  c.arms.forEach((name,i)=>button('arms',(i+1)+' · '+name,()=>{arm=i;highlight('arms',i);showGrip()},'arm'+i));
  if(c.arms.length>1)button('arms',bi('同步','Sync'),()=>{
    arm='all';highlight('arms',c.arms.length);showGrip();
  },'sync');
  highlight('arms',0);
  [bi('微调','Fine'),bi('标准','Normal'),bi('大步','Large')].forEach((s,i)=>
    button('scale',s,()=>{gain=[.12,.5,1][i];highlight('scale',i)},'scale'+i));
  if(c.discrete){$('scale').hidden=true;$('gainLabel').hidden=true}
  highlight('scale',1);
  c.axes.forEach((name,i)=>{
    for(const sign of c.discrete?[1]:[-1,1]){
      const title=name==='Grip'?(sign>0?bi('夹紧','Close'):bi('张开','Open')):name+(c.discrete?'':sign>0?' +':' −');
      button('motions',title,()=>send({op:'axis',arm,i,value:sign*(name==='Grip'||c.discrete?1:gain)}),'key'+i+(sign>0?'p':'m'));
    }
  });
  $('settle').textContent=bi('等待物体停稳','Let objects settle');
  $('settle').hidden=c.discrete;
  $('settle').onclick=()=>send({op:'settle'});
  $('finish').textContent=bi('提交并查看结果','Submit & view result');
  $('finish').onclick=()=>send({op:'finish'});
}
function showGrip(){
  const i=config.axes.indexOf('Grip');
  if(i>=0)for(const s of [-1,1])$('key'+i+(s>0?'p':'m')).classList.toggle('on',arm==='all'?config.grip.every(v=>v===s):config.grip[arm]===s);
}
async function send(event){
  if(busy||finished)return;
  busy=true;document.body.dataset.ready='no';$('status').textContent=bi('正在执行…','Moving…');
  try{
    const r=await fetch('/ui',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event)});
    if(!r.ok)throw Error(await r.text());
    const v=await r.json();
    if(!config)init(v.config);
    if(v.jpeg){$('screen').src='data:image/jpeg;base64,'+v.jpeg;await $('screen').decode()}
    config.grip=v.grip;showGrip();
    $('counter').textContent=bi('控制步 ','Control steps ')+v.steps+' / '+config.steps;
    finished=v.done;
    $('status').textContent=finished?bi('已结束','Finished'):bi('可以操作','Ready');
    if(finished){
      $('result').textContent=v.success==null?bi('累计奖励 ','Return ')+v.reward.toFixed(3):v.success?bi('通过','Passed'):bi('未通过','Not passed');
      document.querySelectorAll('button,select').forEach(el=>el.disabled=true);
    }
    document.body.dataset.ready=finished?'done':'yes';
  }catch(error){$('status').textContent=error.message;document.body.dataset.ready='error'}
  finally{busy=false}
}
$('screen').onpointerdown=e=>{
  if(!config?.drag||busy||finished)return;
  start=[e.clientX,e.clientY];$('screen').setPointerCapture(e.pointerId);
};
$('screen').onpointercancel=()=>start=null;
$('screen').onpointerup=e=>{
  if(!start)return;
  const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;
  const scale=gain/Math.max(60,Math.hypot(dx,dy));
  if(Math.hypot(dx,dy)>2)send({op:'drag',arm,x:dy*scale,y:dx*scale});
};
send({op:'start'});
