import {judgePour} from './volume.mjs'
// Feedback is read-only. Scores, stops and recovery are decided by the
// simulator. A snapshot explains a submission, including an unfinished one.
const messages={
 dry:['枪头液量不足或未浸入液面','Tip empty or outside the liquid'],
 capacity:['超过枪头容量','Tip capacity exceeded'],
 'miss-well':['排液位置偏离孔口','Missed the well opening'],
 excess:['分液量超标或进错孔','Overfilled or incorrect well'],
 channel:['探针脱离槽道','Probe left the channel'],
 strike:['碰到工装或工件','Fixture or part collision'],
 'lift-key':['换键前未抬起','Tool did not lift between presses'],
 sequence:['编号未隐藏或按错顺序','Digits visible or wrong sequence'],
 diagnosis:['漏测或隔离通道错误','Missing reading or wrong channel'],
 diverter:['不应在此时分流','Mistimed diversion'],
 missed:['漏掉了橙色包裹','Missed orange parcel'],
 alignment:['磁头未对准物品','Magnet off target'],
 landing:['释放位置不合适','Release outside the seat'],
 order:['大盘压在小盘上','Larger disc on a smaller disc'],
 'move-limit':['超过七步','Move budget exhausted'],
 signal:['接收时机或接近速度不合规','Check signal and approach speed'],
 interlock:['违反设备联锁顺序','Interlock violated'],
 'card-impact':['显卡碰撞力超限','Card contact force exceeded the limit'],
 'card-tilt':['显卡倾斜超过 24°','Card tilted beyond 24°'],
 'edge-touch':['夹爪碰到金手指','Gripper touched the edge contacts'],
 'card-lost':['显卡未坐稳就已松脱','Card lost before seating'],
 'missed-grip':['没夹住顶部夹块，松开后重新对准','Missed the top block. Open and realign.'],
 'partial-grip':['只有单侧接触，先松开再对准','One-sided contact. Open and realign.'],
 'no-grip':['未夹住顶部夹块','Top block not gripped'],
 'not-lifted':['显卡尚未脱离原槽','Card has not cleared its original slot'],
 'not-aligned':['尚未在目标槽上方对齐','Not aligned above the target slot'],
 'rim-contact':['卡边顶到槽口，先抬起再对齐','Card caught on the slot. Lift and realign.'],
 'not-seated':['尚未完全入槽','Card not fully seated'],
 'not-released':['已入槽，松开后抬手','Seated. Release and lift away.'],
 'not-clear':['机械臂尚未撤离','Arm has not cleared the workpiece'],
 'settling':['等待稳定','Waiting for the assembly to settle'],
 'cup-shift':['杯子受碰撞、倾斜或移位','Cup struck, tilted or displaced'],
 'tray-lost':['托盘未落稳就已松脱','Tray released before landing'],
 'hard-landing':['托盘落下过重','Hard tray landing'],
 'rail-hit':['撞到挡条，冲击超限','Rail impact exceeded the limit'],
 'tray-grip':['两侧把手未同时夹稳','Both handles must be held'],
 'tray-carry':['尚未托稳越过挡条','Tray has not cleared the rail under control'],
 'tray-seat':['托盘未在垫上放稳','Tray not seated on the mat'],
 'overload':['超过负载限制','Load limit exceeded'],
 'workpiece':['工件偏离钳口','Workpiece shifted'],
 'clamp':['夹紧力或有效行程不足','Insufficient clamping force or travel'],
 'valve':['阀门转角或夹持行程不足','Insufficient rotation under grip'],
 'spring':['未达到规定的压力和保持时间','Required pressure hold not met'],
 'spill':['洒出的水太多了','Too much water spilled'],
 'no-lift':['还没有拿起装水的杯子','The pitcher has not been picked up'],
 'volume':['杯里的水量和目标相差较多','Water level too far from the requested amount'],
 'upright':['杯子倾斜过大','A vessel is tipped over'],
 'pouring':['还在倒水','Water is still flowing'],
 'drawer-speed':['关合速度过快','Drawer closed too fast'],
 'drawer-gap':['抽屉未关到位','Drawer still open'],
 'coverage':['覆盖不足','Insufficient coverage'],
 'off-track':['出界比例过高','Too much material outside the path'],
 'pooling':['局部堆胶过多','Excessive pooling'],
 'line-gap':['胶线断点过长','Gap in the bead is too long'],
 'withdraw':['工具未停或尚未撤离','Tool still active or in contact'],
 'key-fit':['位置、角度或底部接触未达标','Check alignment, angle and seat contact'],
 'cloth':['布料未对齐、未松开或未放稳','Cloth not aligned, released and settled'],
 'unfinished':['尚未满足全部条件','Task incomplete']
}
export function explain(code,bi){
 if(!code)return ''
 if(code.startsWith('blocked-')){
  const [,side,axis,dir]=code.split('-')
  const arm=side==='L'?bi('左臂','Left arm'):bi('右臂','Right arm')
  const back=axis+(dir==='pos'?'−':'+')
  return bi(arm+'受阻，已停。可用 '+back+' 退回',arm+' blocked. Back out with '+back+'.')
 }
 return bi(...(messages[code]||messages.unfinished))
}
function fault(s){
 const h=s.history
 if(s.challenge)return h.fault
 if(s.card)return h.reason
 if(s.tray)return h.strike?'rail-hit':h.disturbed?'cup-shift':h.dropped?'hard-landing':h.lost?'tray-lost':null
 if(s.industry)return h.fault
 if(s.id==='pour'&&judgePour(s).reason==='spill')return 'spill'
 if(s.id==='drawer'&&s.peak>(s.task.maxSpeed||.24))return 'drawer-speed'
 if(s.id==='seal'&&s.smear>=2.5)return 'pooling'
}
function incomplete(s){
 const h=s.history,f=s.frame
 if(s.card){
  if(f.rim&&h.cleared&&!f.onTarget&&(!f.over||f.depth<.006))return 'rim-contact'
  if(h.seated&&f.onTarget)return f.held?'not-released':!f.withdrawn?'not-clear':'settling'
  if(!f.held){
   if(f.mask)return 'partial-grip'
   if(s.arms.some((a,i)=>a.grip>.6&&!s.rig.released(i)))return 'missed-grip'
   return 'no-grip'
  }
  if(!h.cleared)return 'not-lifted'
  if(!h.aligned||!f.over)return 'not-aligned'
  return 'not-seated'
 }
 if(s.tray)return !h.grasped?'tray-grip':!h.across?'tray-carry':!h.landed||!f.onMat?'tray-seat':!f.clear?'not-clear':'settling'
 if(s.industry){
  if(s.industry.family==='vise'&&(h.engaged<=31||f.press<5))return 'clamp'
  if(s.industry.family==='valve'&&(h.engaged<=1.08||f.angle<82||f.angle>90.1))return 'valve'
  if(s.industry.family==='spring'&&!h.loaded)return 'spring'
  return !f.clear?'not-clear':'settling'
 }
 switch(s.id){
  case 'pour':return judgePour(s).reason||'settling'
  case 'drawer':return s.open>=.027?'drawer-gap':s.stable?'settling':'withdraw'
  case 'wipe':return s.clean<.95?'coverage':s.stable?'settling':'withdraw'
  case 'fold':return s.stable?'settling':'cloth'
  case 'insert':return s.stable?'settling':'key-fit'
  case 'seal':case 'ink':{
   const ink=s.id==='ink'
   if(ink?s.waste>.1:s.waste>=.08)return 'off-track'
   if(s.coverage<(ink?.94:.97))return 'coverage'
   if(!ink&&s.gap>=.012)return 'line-gap'
   return s.stable?'settling':'withdraw'
  }
 }
 return 'unfinished'
}
export function feedback(s){
 if(s.passed)return {reason:'',fault:'',notice:''}
 const failure=fault(s)||''
 const arm=s.arms.findIndex(a=>a.blocked)
 const b=s.arms[arm]?.blocked
 const blocked=b?['blocked',arm?'R':'L','XYZ'[b.axis],b.sign>0?'pos':'neg'].join('-'):''
 const reason=failure||blocked||incomplete(s)
 const notice=failure||blocked||(['rim-contact','missed-grip','partial-grip','not-released','not-clear'].includes(reason)?reason:'')
 return {fault:failure,reason,notice,blocked}
}
