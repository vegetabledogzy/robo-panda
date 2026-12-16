import {specimen,specimenSkin} from './specimen.mjs'
import {assemble} from './robots.mjs'
import {example} from './demo.mjs';
import {view} from './view.mjs';
import {spawn} from './engine.mjs';
import {rooms,skills} from './tasks.mjs';
import {driver,mount} from './hand.mjs'
import {create as carry} from './service/bench.mjs'
import {counter} from './service/counter.mjs'
import {cardStation} from './gpu.mjs'
import {electronics} from './graphics.mjs'

export function openTask(t,{mj,modelSource,hardware}){
 modelSource=assemble(modelSource,hardware)
 const station=t.source==='station'
 const s=t.family==='specimen'?specimen(mj,modelSource):station?(t.family==='gpu'?cardStation(mj,modelSource,t.id):
    carry(mj,modelSource,t.id==='cafe-offset'?'offset':'pair')):spawn(mj,modelSource,t.id)
 const angle=Math.PI/180
 const options={
   low:({pour:95,wipe:33,ink:32,seal:50,insert:92,fold:20,drawer:30}[s.id]||20)/1000,
   high:s.id==='pour'?.25:.22,trigger:s.id==='seal',
   rotation:s.id==='pour'?[[-60*angle,60*angle],null,[-85*angle,0]]:
     s.id==='insert'?[[-90*angle,90*angle]]:null,
   side:s.side??(s.cloth||s.tray?2:0),step:station?40:10
 }
 return {s,c:driver(s,options),skin:s.sample?specimenSkin(s):station?(s.card?electronics(s):counter(s)):undefined}
}
const mm=v=>Math.round(v*1000)+' mm',pct=v=>(v*100).toFixed(1)+'%',ml=v=>v.toFixed(1)+' mL';
function pourReading(s){
 return bi('实际腕角 ','Actual tilt ')+Math.round(s.tilt)+'°  ·  '+bi('流量 ','Flow ')+ml(s.flow)+'/s'
}
function metrics(s){
 const t=s.task,a=s.cloth;
 if(s.sample)return bi('提起 ','Lift ')+mm(Math.max(0,s.frame.lift))+' · '+(s.frame.held?bi('两侧接触','Both sides in contact'):bi('未夹稳','No grip'))
 if(s.card){
   const f=s.frame
   return (f.held?bi('已夹住','Gripped'):bi('未夹持','Free'))+' · '+bi('入槽 ','Seated ')+(f.depth*1000).toFixed(1)+' mm · '+bi('倾斜 ','Tilt ')+f.lean.toFixed(1)+'°'
 }
 if(s.tray)return bi('托盘倾角 ','Tilt ')+s.frame.tilt.toFixed(1)+'° · '+bi('杯子移位 ','Cup shift ')+mm(s.frame.shift)
 switch(s.id){
 case 'pour':return bi('杯内 ','In cup ')+ml(s.volume)+' · '+bi('洒出 ','Spill ')+ml(s.spill);
 case 'fold':return bi('错位 ','Offset ')+mm(a.error)+' · '+bi('重合 ','Overlap ')+pct(a.coverage);
 case 'drawer':return bi('缝隙 ','Gap ')+mm(s.open)+' · '+bi('关合峰值 ','Peak ')+s.peak.toFixed(2)+' m/s';
 case 'wipe':return bi('已擦净 ','Cleaned ')+pct(s.clean)+(s.contact?bi(' · 接触中',' · Contact'):'');
 case 'insert':return bi('偏心 ','Offset ')+mm(s.offset)+' · '+bi('深度 ','Depth ')+mm(s.depth)+' · '+s.angle.toFixed(1)+'°';
 default:return bi('覆盖 ','Covered ')+pct(s.coverage)+' · '+bi('出界 ','Outside ')+pct(s.waste)+(s.id==='seal'?bi(' · 断点 ',' · Gap ')+mm(s.gap):'')
 }
}
export function setup(root,t,{mj,T,modelSource,hardware},submit,retry){
 const {s,c,skin}=openTask(t,{mj,modelSource,hardware}),id=s.id;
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
 const vis=view(T,canvas,s,skin);
 const tabs=add(field,'div','','switch');
 function camera(i){
  vis.camera(i);Array.from(tabs.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
 }
 ;[bi('斜视','Oblique'),bi('俯视','Top'),bi('侧视','Side'),bi('全景','Room')].forEach((label,i)=>button(tabs,label,()=>camera(i),''));
 camera(0);
 const tip=add(field,'div',bi('在画面上拖动，移动机械臂','Drag anywhere to move the arm'));tip.id='dragTip';
 const panel=add(root,'section');panel.id='panel';
 const heading=add(panel,'div');
 add(heading,'small',bi(...rooms[t.room])+'　/　'+bi(...skills[t.skills[0]]));
 if(c.dex&&!s.move&&!s.cloth)add(heading,'small',bi('左臂装有固定工具，右臂可逐指控制','Fixed tool on left · Fingers on right'))
 add(heading,'h1',t.title);add(heading,'p',t.rule);
 const meter=add(panel,'div');meter.id='metrics';
 const top=add(meter,'div','','row'),status=add(top,'b'),score=add(top,'span'),bar=add(meter,'progress');bar.max=100;
 const reading=add(meter,'p');
 const remaining=id==='pour'?add(meter,'p'):null
 const live=id==='pour'?add(meter,'p'):null
 if(live)live.id='pourState'
 const controls=add(panel,'div')
 let playing=false,go,done=false,frame=0,paused=false
 const update=mount(controls,c,bi,canvas,(dx,dy)=>vis.delta(dx,dy))
 canvas.addEventListener('pointerdown',()=>{if(!playing)tip.hidden=true})
 const help=add(panel,'details');help.className='tips'
 add(help,'summary',bi('操作提示','Tips'));add(help,'p',bi(...t.hint),'guide')
 const finish=button(panel,bi('提交本题','Submit task'),()=>{if(playing)retry();else submit(s.score,Math.round((performance.now()-begin)/1000),'universal')},'btn primary');finish.id='submit'
 const agent=new URLSearchParams(location.search).get('agent')==='1'
 if(!agent&&t.source==='motion'){
  const demo=button(panel,bi('看演示（不计分）','Watch demo · unscored'),()=>{
   playing=true;s.reset();go=example(s);controls.hidden=help.hidden=true;tip.hidden=false;
   tip.textContent=bi('演示中 · 不计入结果','Demo · Excluded from results');
   finish.textContent=bi('自己试试','Try it');demo.hidden=true;camera(0)
  },'');demo.id='demo'
 }
 const begin=performance.now();let last=begin,budget=0,drawn=-Infinity,stops=0
 function tick(now){
  if(paused)return
  budget+=Math.min(.08,Math.max(0,(now-last)/1000));last=now
  while(budget>=.01&&!done){
   if(playing&&go()){done=true;tip.textContent=bi('演示结束 · 不计分','Demo complete · Unscored');break}
   s.step(5);budget-=.01
  }
  if(now-drawn>=(agent?64:32)||done){
   if(s.history?.stops>stops){stops=s.history.stops;update()}
   const problem=s.history&&(s.history.fault||s.history.lost||s.history.disturbed||s.history.dropped||s.history.strike)
   status.textContent=playing?bi('演示','Demo'):s.passed?bi('已达到目标','Goal reached'):problem?bi('请重试','Retry'):bi('进度','Progress')
   reading.textContent=metrics(s);score.textContent=s.score+' / 100';bar.value=s.score
   if(live){
    const air=s.drops.reduce((a,p)=>a+p.ml,0)
    remaining.textContent=bi('壶内 ','In jug ')+ml(s.remaining)+(air>.049?' · '+bi('空中 ','In flight ')+ml(air):'')
    live.textContent=pourReading(s)
   }
   update.measure?.();vis.render();drawn=now
  }
  if(!done)frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick)
 return {pause(flag){if(flag===paused)return;paused=flag;cancelAnimationFrame(frame);if(!flag){last=performance.now();frame=requestAnimationFrame(tick)}},
 dispose(){cancelAnimationFrame(frame);vis.dispose();s.dispose()},get demo(){return playing}}
}
