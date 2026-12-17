import {challengeStation} from './instruments.mjs'
import {challengeSkin} from './fixtures.mjs'
import {instrumentPanel,instrumentReport,meterText} from './instrument-panel.mjs'
import {wristPanel} from './wrist.mjs'
import {feedback,explain} from './feedback.mjs'
import {minSealHeight} from './dispenser.mjs'
import {industrialStation,jobs} from './industry.mjs'
import {industrialView} from './machinery.mjs'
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
 const s=t.source==='challenge'?challengeStation(mj,modelSource,t):Object.hasOwn(jobs,t.id)?industrialStation(mj,modelSource,t.id):t.family==='specimen'?specimen(mj,modelSource):station?(t.family==='gpu'?cardStation(mj,modelSource,t.id):
    carry(mj,modelSource,t.id==='cafe-offset'?'offset':'pair')):spawn(mj,modelSource,t.id)
 const angle=Math.PI/180
 const options={
   low:s.nozzle?minSealHeight:({pour:50,wipe:33,ink:32,insert:91,fold:20,drawer:30}[s.id]||20)/1000,
   high:s.id==='pour'?.25:.22,trigger:s.id==='seal',
   rotation:s.id==='pour'?[[-60*angle,60*angle],null,[-85*angle,85*angle]]:
     s.id==='insert'?[[-90*angle,90*angle]]:null,
   side:s.side??(s.cloth||s.tray?2:0),step:station?40:10
 }
 return {s,c:driver(s,options),skin:s.challenge?challengeSkin(s):s.industry?industrialView(s):s.sample?specimenSkin(s):station?(s.card?electronics(s):counter(s)):undefined}
}
const mm=v=>Math.round(v*1000)+' mm',pct=v=>(v*100).toFixed(1)+'%';
function metrics(s){
 if(s.challenge)return meterText(s,bi)
 const t=s.task,a=s.cloth;
 if(s.industry){
  const f=s.frame,h=s.history
  if(h.fault)return h.fault==='workpiece'?bi('工件偏离钳口','Workpiece shifted'):bi('超过负载限制','Load limit exceeded')
  if(s.industry.family==='vise')return bi('夹力 ','Clamp ')+f.press.toFixed(1)+' N · '+bi('进给 ','Travel ')+(Math.abs(f.travel)<.000005?0:f.travel*1e3).toFixed(2)+' mm'
  if(s.industry.family==='valve')return bi('阀角 ','Valve ')+f.angle.toFixed(1)+'° · '+bi('夹力 ','Grip ')+f.load.toFixed(1)+' N'
  return bi('压力 ','Force ')+f.load.toFixed(1)+' N · '+bi('行程 ','Travel ')+(f.travel*1e3).toFixed(1)+' mm'
 }
 if(s.sample)return bi('提起 ','Lift ')+mm(Math.max(0,s.frame.lift))+' · '+(s.frame.held?bi('两侧接触','Both sides in contact'):bi('未夹稳','No grip'))
 if(s.card){
   const f=s.frame
   return (f.held?bi('已夹住','Gripped'):bi('未夹持','Free'))+' · '+bi('入槽 ','Seated ')+(f.depth*1000).toFixed(1)+' mm · '+bi('倾斜 ','Tilt ')+f.lean.toFixed(1)+'°'
 }
 if(s.tray)return bi('托盘倾角 ','Tilt ')+s.frame.tilt.toFixed(1)+'° · '+bi('杯子移位 ','Cup shift ')+mm(s.frame.shift)
 switch(s.id){
 case 'pour':return !s.lifted?bi('水壶在桌上','Pitcher on the table'):
  s.flow>0||s.drops.length?bi('水正在流动','Water flowing'):bi('水流已停','Flow stopped');
 case 'fold':return bi('错位 ','Offset ')+mm(a.error)+' · '+bi('重合 ','Overlap ')+pct(a.coverage);
 case 'drawer':return bi('缝隙 ','Gap ')+mm(s.open)+' · '+bi('关合峰值 ','Peak ')+s.peak.toFixed(2)+' m/s';
 case 'wipe':return bi('已擦净 ','Cleaned ')+pct(s.clean)+(s.contact?bi(' · 接触中',' · Contact'):'');
 case 'insert':return bi('偏心 ','Offset ')+mm(s.offset)+' · '+bi('深度 ','Depth ')+mm(s.depth)+' · '+s.angle.toFixed(1)+'° · '+bi('底部 ','Seat ')+s.seatLoad.toFixed(1)+' N';
 case 'seal':return bi('覆盖 ','Covered ')+pct(s.coverage)+' · '+bi('出界 ','Outside ')+pct(s.waste)+bi(' · 断点 ',' · Gap ')+mm(s.gap)+' · '+
   (!s.nozzle.over?bi('板外','Off plate'):s.contact?bi('接触中','Contact'):bi('针尖间隙 ','Tip clearance ')+(s.nozzle.clearance*1000).toFixed(1)+' mm')
 default:return bi('覆盖 ','Covered ')+pct(s.coverage)+' · '+bi('出界 ','Outside ')+pct(s.waste)
 }
}
export function setup(root,t,{mj,T,modelSource,hardware},submit,retry,blind=false){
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
 s.blind=blind
 const vis=view(T,canvas,s,skin);
 const tabs=add(field,'div','','switch');
 function camera(i){
  vis.camera(i);wrist.restore();Array.from(tabs.children).slice(0,4).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
 }
 ;[bi('斜视','Oblique'),bi('俯视','Top'),bi('侧视','Side'),bi('全景','Room')].forEach((label,i)=>button(tabs,label,()=>camera(i),''));
 const wrist=wristPanel(field,tabs,bi,c,vis,add,button)
 camera(0);
 const tip=add(field,'div',bi('在画面上拖动，移动机械臂','Drag anywhere to move the arm'));tip.id='dragTip';
 const panel=add(root,'section');panel.id='panel';
 const heading=add(panel,'div');
 add(heading,'small',bi(...rooms[t.room])+'　/　'+bi(...skills[t.skills[0]]));
 if(c.dex&&!s.rig.groups[0].axes)add(heading,'small',bi('左臂为平行夹爪，右臂可逐指控制','Parallel on left · Fingers on right'))
 add(heading,'h1',t.title);add(heading,'p',t.rule);
 const meter=add(panel,'div');meter.id='metrics';
 const top=add(meter,'div','','row'),status=add(top,'b'),score=add(top,'span'),bar=add(meter,'progress');bar.max=100;
 const reading=add(meter,'p');
 const live=s.industry?add(meter,'p'):null
 if(id==='pour')reading.id='pourState'
 const notice=add(field,'div','','motion-note')
 notice.hidden=true;notice.setAttribute('role','status')
 const syncInstrument=s.challenge?instrumentPanel(s,panel,add,button,bi):null
 const controls=add(panel,'div')
 let playing=false,go,done=false,frame=0,paused=false
 const update=mount(controls,c,bi,canvas,vis.delta,(x,y)=>vis.dragAt(x,y),blind)
 canvas.addEventListener('pointerdown',()=>{if(!playing)tip.hidden=true})
 const help=add(panel,'details');help.className='tips'
 add(help,'summary',bi('操作提示','Tips'));add(help,'p',bi(...t.hint),'guide')
 const finish=button(panel,bi('提交本题','Submit task'),()=>{if(playing)retry();else submit(s.score,Math.round((performance.now()-begin)/1000),'universal',readings(s))},'btn primary');finish.id='submit'
 const agent=new URLSearchParams(location.search).get('agent')==='1'
 if(blind){
  tip.remove();help.remove();notice.remove();meter.remove()
  heading.querySelectorAll('small').forEach(el=>el.remove())
 }
 if(!blind&&!agent&&t.source==='motion'){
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
   if(s.history&&(s.history.stops!==stops||s.arms.some(a=>a.blocked))){stops=s.history.stops;update()}
   if(!blind){
    const state=feedback(s)
    status.textContent=playing?bi('演示','Demo'):s.passed?bi('已达到目标','Goal reached'):
      state.fault?(agent?bi('已判失败','Failed'):bi('本次未通过 · 可继续操作','Failed · Controls active')):state.blocked?bi('受阻 · 可退回','Blocked · Can retreat'):bi('进度','Progress')
    const note=playing?'':explain(state.notice,bi)
    if(note!==notice.textContent){
     notice.textContent=note;notice.hidden=!note
     if(note)tip.hidden=true
    }
    notice.dataset.level=state.fault?'fault':state.blocked?'blocked':'info'
    reading.textContent=metrics(s);score.textContent=s.score+' / 100';bar.value=s.score
    if(s.industry){
     const h=s.history,f=s.frame
     live.textContent=bi('峰值 ','Peak ')+h.peak.toFixed(1)+' N · '+(h.fault?bi('需重置','Reset required'):
      s.passed?bi('已稳定','Settled'):
      s.industry.family==='spring'&&!h.loaded?bi('保持 ','Hold ')+(h.held*.002).toFixed(2)+' / 0.40 s':
      s.industry.family==='spring'||(s.industry.family==='vise'?f.press>=5:f.angle>=82)?bi('撤手并等待','Withdraw and wait'):
      s.industry.family==='valve'&&f.held?bi('已夹住','Gripped'):
      f.mask?bi('接触中','Contact'):bi('未接触','No contact'))
    }
   }
   syncInstrument?.();update.measure?.();wrist.sync();vis.render();drawn=now
  }
  if(!done)frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick)
 return {pause(flag){if(flag===paused)return;paused=flag;cancelAnimationFrame(frame);if(!flag){last=performance.now();frame=requestAnimationFrame(tick)}},
 dispose(){cancelAnimationFrame(frame);vis.dispose();s.dispose()},get demo(){return playing}}
}

// Preserve engineering units when station and non-station trials share a CSV.
export function readings(s){
 const {reason,fault}=feedback(s)
 const outcome={reason,fault,...(s.history?{stops:s.history.stops}:{})}
 if(s.challenge)return {...outcome,...instrumentReport(s)}
 if(s.card)return {...outcome,depthMm:+(s.frame.depth*1000).toFixed(2),tiltDeg:+s.frame.lean.toFixed(2)}
 if(!s.industry)return outcome
 const f=s.frame,h=s.history,round=n=>Number(n.toFixed(3))
 const row={...outcome,peakForceN:round(h.peak)}
 switch(s.industry.family){
  case 'vise':return {...row,clampN:round(f.press),travelMm:round(1000*f.travel)}
  case 'valve':return {...row,valveDeg:round(f.angle)}
  case 'spring':return {...row,strokeMm:round(1000*(h.maxStroke||0)),holdMs:2*(h.longest||0)}
 }
}
