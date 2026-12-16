import {example} from './demo.mjs';
import {view} from './view.mjs';
import {spawn,clamp} from './engine.mjs';
import {rooms,skills} from './tasks.mjs';
const mm=v=>Math.round(v*1000)+' mm',pct=v=>(v*100).toFixed(1)+'%',ml=v=>v.toFixed(1)+' mL';
function metrics(s){
 const t=s.task,a=s.cloth;
 switch(s.id){
 case 'pour':return bi('杯内 ','In cup ')+ml(s.volume)+' · '+bi('洒出 ','Spill ')+ml(s.spill);
 case 'fold':return bi('错位 ','Offset ')+mm(a.error)+' · '+bi('重合 ','Overlap ')+pct(a.coverage);
 case 'drawer':return bi('缝隙 ','Gap ')+mm(s.open)+' · '+bi('关合峰值 ','Peak ')+s.peak.toFixed(2)+' m/s';
 case 'wipe':return bi('已擦净 ','Cleaned ')+pct(s.clean)+(s.contact?bi(' · 接触中',' · Contact'):'');
 case 'insert':return bi('偏心 ','Offset ')+mm(s.offset)+' · '+bi('深度 ','Depth ')+mm(s.depth)+' · '+s.angle.toFixed(1)+'°';
 default:return bi('覆盖 ','Covered ')+pct(s.coverage)+' · '+bi('出界 ','Outside ')+pct(s.waste)+(s.id==='seal'?bi(' · 断点 ',' · Gap ')+mm(s.gap):'')
 }
}
export function setup(root,t,{mj,T,modelSource},submit,retry){
 const s=spawn(mj,modelSource,t.id),id=s.id;
 function add(parent,tag,value,cls){
  const el=document.createElement(tag);if(value)el.textContent=value;
  if(cls)el.className=cls;parent.append(el);return el
 }
 function button(parent,label,fn,cls='btn'){
  const el=add(parent,'button',label,cls);el.onclick=fn;return el
 }
 root.replaceChildren();root.className='';
 const field=add(root,'section');field.id='field';
 const canvas=add(field,'canvas');canvas.setAttribute('aria-label',bi('拖动机械臂','Drag the arm'));
 const vis=view(T,canvas,s);
 const tabs=add(field,'div','','switch');
 function camera(i){
  vis.camera(i);Array.from(tabs.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
 }
 ;[bi('斜视','Oblique'),bi('俯视','Top'),bi('侧视','Side')].forEach((label,i)=>button(tabs,label,()=>camera(i),''));
 camera(0);
 const tip=add(field,'div',bi('在画面上拖动，移动机械臂','Drag anywhere to move the arm'));tip.id='dragTip';
 const panel=add(root,'section');panel.id='panel';
 const heading=add(panel,'div');
 add(heading,'small',bi(...rooms[t.room])+'　/　'+bi(...skills[t.skills[0]]));
 add(heading,'h1',t.title);add(heading,'p',t.rule);
 const meter=add(panel,'div');meter.id='metrics';
 const top=add(meter,'div','','row'),status=add(top,'b'),score=add(top,'span'),bar=add(meter,'progress');bar.max=100;
 const reading=add(meter,'p');add(panel,'p',bi(...t.hint),'guide');
 const controls=add(panel,'div');controls.id='controls';
 const row=()=>add(controls,'div','','row');
 let [x,y,z]=t.start,angle=id==='insert'?(t.yaw??-36):0,valve=false,drag,slow=false,playing=false,go,done=false,frame=0,paused=false;
 const act=()=>{if(!playing&&!released())s.command(x,y,z,angle,valve)};
 function released(){return s.cloth&&!s.cloth.held[0]}
 function slider(title,min,max,initial,unit,change){
  const line=row();add(line,'span',title);const value=add(line,'b');
  const range=add(controls,'input');range.type='range';range.setAttribute('aria-label',title);
  range.min=min;range.max=max;range.step=1;
  const set=n=>{range.value=n;value.textContent=n+unit};
  set(initial);range.oninput=()=>{set(+range.value);change(+range.value);act()};
  return set
 }
 function move(dx,dy){
  x=clamp(x+dx,-.057,.303);
  y=id==='fold'?t.start[1]:clamp(y+dy,-.272,.277);act()
 }
 canvas.onpointerdown=e=>{
  if(playing||released())return;
  canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.pointerId];tip.hidden=true
 };
 canvas.onpointermove=e=>{
  if(!drag||drag[2]!==e.pointerId||playing||released())return;
  const f=slow?.2:1;
  move(...vis.delta((e.clientX-drag[0])*f,(e.clientY-drag[1])*f));
  drag=[e.clientX,e.clientY,e.pointerId]
 };
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>drag=null;
 const low={wipe:33,ink:32,seal:50,insert:92,fold:20}[id];
 let height;
 if(low){
  height=slider(bi('高度','Height'),low,220,Math.round(z*1000),' mm',n=>z=n/1000);
  const buttons=row();
  for(const [label,h] of [[id==='ink'?bi('落笔','Brush down'):id==='fold'?bi('放低','Lower'):id==='seal'?bi('降至槽口','To groove'):bi('压下','Press'),({wipe:33,ink:36,seal:57,insert:93,fold:24})[id]],[bi('抬起','Lift'),id==='fold'?Math.round((t.half||.15)*1000):id==='insert'?180:107]]){
   button(buttons,label,()=>{height(h);z=h/1000;act()})
  }
 }
 if(id==='pour'){
  const line=row(),hold=button(line,bi('按住倾倒','Hold to pour'),null);
  hold.style.touchAction='none';hold.oncontextmenu=e=>e.preventDefault();
  function pour(a){angle=a;act();hold.setAttribute('aria-pressed',String(a>0))}
  hold.onpointerdown=e=>{hold.setPointerCapture(e.pointerId);pour(74)};
  hold.onlostpointercapture=hold.onpointerup=hold.onpointercancel=()=>pour(0);
  hold.onkeydown=e=>{if([' ','Enter'].includes(e.key))pour(74)};hold.onkeyup=hold.onblur=()=>pour(0);
  button(line,bi('扶正','Upright'),()=>pour(0))
 }
 if(id==='insert')slider(bi('手腕角度','Wrist'),-90,90,angle,'°',n=>angle=n);
 if(id==='seal'){
  const flow=button(row(),bi('打开出胶','Open valve'),()=>{valve=!valve;flow.setAttribute('aria-pressed',String(valve));flow.textContent=valve?bi('停止出胶','Close valve'):bi('打开出胶','Open valve');act()})
 }
 if(id==='fold')button(row(),bi('松开两角','Release corners'),()=>{s.release();for(const c of controls.querySelectorAll('button,input'))c.disabled=true});
 const line=row(),fine=button(line,bi('微调 ×0.2','Fine ×0.2'),()=>{slow=!slow;fine.setAttribute('aria-pressed',String(slow))});
 for(const [sign,dx,dy] of [['←',0,-1],['↑',-1,0],['↓',1,0],['→',0,1]]){
  if(id==='fold'&&dy)continue;
  const b=button(line,sign,()=>{const step=slow?.001:.01;move(dx*step,dy*step)});
  b.style.padding='8px 5px';b.title=bi('点动 10 mm，微调 1 mm','Jog 10 mm or 1 mm in fine mode')
 }
 const finish=button(panel,bi('提交本题','Submit task'),()=>{if(playing)retry();else submit(s.score,Math.round((performance.now()-begin)/1000),'drag')},'btn primary');finish.id='submit';
 const demo=button(panel,bi('看演示（不计分）','Watch demo · unscored'),()=>{
  if(playing){retry();return}
  playing=true;s.reset();go=example(s);controls.hidden=true;tip.hidden=false;
  tip.textContent=bi('演示中 · 不计入结果','Demo · Excluded from results');
  finish.textContent=bi('自己试试','Try it');demo.hidden=true;camera(0)
 },'');demo.id='demo';
 const begin=performance.now();let last=begin,budget=0;
 function tick(now){
  if(paused)return;
  budget+=Math.min(.08,Math.max(0,(now-last)/1000));last=now;
  while(budget>=.01&&!done){
   if(playing&&go()){done=true;tip.textContent=bi('演示结束 · 不计分','Demo complete · Unscored');break}
   s.step(5);budget-=.01
  }
  status.textContent=playing?bi('演示','Demo'):s.passed?bi('已达到目标','Goal reached'):bi('进度','Progress');
  reading.textContent=metrics(s);score.textContent=s.score+' / 100';bar.value=s.score;
  vis.render();if(!done)frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick);
 return {pause(flag){if(flag===paused)return;paused=flag;cancelAnimationFrame(frame);if(!flag){last=performance.now();frame=requestAnimationFrame(tick)}},
 dispose(){cancelAnimationFrame(frame);vis.dispose();s.dispose()},get demo(){return playing}}
}
