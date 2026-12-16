// Passive manufacturing fixtures. All dimensions in metres, forces in N.
// Rigid contacts, joint losses, the spring and screw constraint are solved in
// MuJoCo. No button, waypoint or wrist angle directly drives these mechanisms.
import {station} from './station.mjs'
export const jobs={
 'vise-clamp':{family:'vise',room:'factory',skill:'joint',start:[.190,-.136,.178],
 title:['台钳夹紧工件','Clamp a workpiece'],
 rule:['转动台钳手柄，两侧夹力达到 5 N，单侧不超过 160 N，撤手后保持 0.5 秒。','Turn the vise handle. Avoid peaks above 160 N. Keep ≥5 N on both faces for 0.5 s after withdrawing.'],
 hint:['闭合左爪，降到手柄球头左侧。向右推，夹紧后向左撤回，再抬起。','Close the left fingers. Lower beside the upper knob. Push right, back away to the left and lift.']},
 'valve-turn':{family:'valve',room:'factory',skill:'joint',start:[.12,-.088,.161],
 title:['旋转手阀','Turn a quarter-turn valve'],
 rule:['夹住阀柄转到 82–90°，夹力不超过 85 N。松手抬起，确认角度保持。','Grip the handle and turn it to 82–90°. Stay under 85 N. Release and lift. The valve must stay open.'],
 hint:['俯视对准横柄中心，降低后夹紧。用偏航转腕，等阀柄跟上再松开。','Center over the handle from above. Lower, close and turn Yaw. Wait for the measured angle before letting go.']},
 'spring-test':{family:'spring',room:'bench',skill:'precision',start:[.12,-.088,.16],
 title:['弹簧回弹检测','Test a spring plunger'],
 rule:['保持 14–22 N 压力 0.4 秒，然后抬起检查回弹。超过 30 N 判失败。','Hold 14–22 N for 0.4 s. Lift and check the return. Stay below 30 N.'],
 hint:['合拢夹爪，对准压帽中心。接触后用 2 mm 步长缓慢压下，保持后抬起。','Close the fingers and center on the cap. After contact, use 2 mm steps. Hold and withdraw.']}
}
const pi=Math.PI,deg=180/pi
export const vice={origin:[.031,-.016,.006],scale:.7,slide:.02065,shaft:[.19753,-.0020055,.077104],pitch:.008,phase:.49,
 fixed:.108*.7,moving:.116*.7,stock:.02535,bed:.154*.7}
const V=vice
const shape=(name,type,p,size,more='')=>'<geom group="4" name="'+name+'" type="'+type+'" pos="'+p.join(' ')+'" size="'+size.join(' ')+'" friction=".68 .003 .0002" solref=".005 1" solimp=".97 .999 .0003" '+more+'/>'
const fixture='contype="2" conaffinity="1"'
const box=(name,p,size)=>shape(name,'box',p,size,fixture)
const disk=(name,p,r,h)=>shape(name,'cylinder',p,[r,h],fixture)
function vise(){
 const x=V.fixed,face=V.moving,z=V.bed,w=V.stock
 const bed=box('guide',[(x+face+V.slide)/2,0,z-.005],[.019,.039,.005])
 const chassis=box('viseBase',[0,0,.038],[.071,.069,.038])+box('column',[.028,0,.074],[.043,.041,.032])
 const land=box('fixedFace',[x-.011,0,z+.012],[.011,.045,.012])
 const jaw=box('movingFace',[face+.011,0,z+.012],[.011,.045,.012])+box('slideBody',[.105,0,.06],[.024,.041,.044])
 // Both faces are separate collision geoms. Stock is a free six-DOF body.
 return '<body name="mount" pos="'+V.origin.join(' ')+'">'+chassis+bed+land+
 '<body name="jaw" pos="'+V.slide+' 0 0"><joint name="travel" type="slide" axis="-1 0 0" range="-.002 .003" damping="3" armature=".05"/>'+
 '<inertial pos=".064 0 .063" mass="1.4" diaginertia=".004 .011 .01"/>'+jaw+
 '<body name="handle" pos="'+V.shaft.map(u=>u*V.scale).join(' ')+'" euler="'+V.phase+' 0 0">'+
 '<joint name="shaft" type="hinge" axis="-1 0 0" range="-.18 1.42" frictionloss=".11" damping=".025" armature=".0006" solreffriction=".004 1" solimpfriction=".999 .9999 .0001"/>'+
 '<inertial pos="0 0 .022" mass=".132" diaginertia=".00037 .00037 .00003"/>'+
 disk('bar',[0,0,.035],.0041,.065)+shape('knob','sphere',[0,0,.099],[.0062],fixture)+
 shape('tail','sphere',[0,0,-.029],[.0062],fixture)+shape('hub','capsule',[0,0,0],[.010,.004],'quat=".707 0 .707 0" '+fixture)+
 '</body></body></body>'+
 '<body name="stock" pos="'+[V.origin[0]+x+w/2+.00042,V.origin[1],V.origin[2]+z+.0201].join(' ')+'"><freejoint/>'+
 shape('billet','box',[0,0,0],[w/2,.033,.020],'mass=".177"')+'</body>'
}
function valve(){
 return '<body name="mount" pos=".12 -.048 0">'+box('panel',[0,0,.008],[.099,.124,.008])+
 disk('housing',[0,0,.045],.039,.029)+disk('dial',[0,0,.078],.06,.0035)+disk('collar',[0,0,.086],.023,.006)+
 shape('tube','cylinder',[0,0,.045],[.018,.105],'quat=".707 .707 0 0" '+fixture)+
 [-1,1].map(k=>shape('flange'+(k+1),'cylinder',[0,.099*k,.045],[.027,.010],'quat=".707 .707 0 0" '+fixture)).join('')+
 '<body name="handle" pos="0 0 .121"><joint name="turn" axis="0 0 1" range="0 1.57079633" damping=".026" frictionloss=".042" armature=".0008" solreflimit=".004 1"/>'+
 '<inertial pos="0 0 -.004" mass=".182" diaginertia=".00004 .00019 .00019"/>'+
 box('lever',[0,0,0],[.049,.011,.015])+disk('stem',[0,0,-.022],.009,.009)+'</body></body>'
}
function spring(){
 return '<body name="mount" pos=".12 -.048 0">'+box('panel',[0,0,.009],[.102,.108,.009])+
 disk('housing',[0,0,.034],.041,.016)+disk('guide',[0,0,.058],.011,.024)+
 '<body name="handle" pos="0 0 .106"><joint name="stroke" type="slide" axis="0 0 -1" range="0 .026" stiffness="1200" springref="-.0014715" damping="7" solreflimit=".004 1"/>'+
 '<inertial pos="0 0 -.008" mass=".18" diaginertia=".00008 .00008 .0001"/>'+
 disk('cap',[0,0,0],.029,.007)+disk('stem',[0,0,-.026],.008,.022)+'</body></body>'
}
export function industrialStation(mj,source,id){
 const t=jobs[id],isVise=t.family==='vise',isValve=t.family==='valve'
 let xml=source.replace('_SCENE_',isVise?vise():isValve?valve():spring())
 if(isVise)xml=xml.replace('</equality>','<joint joint1="travel" joint2="shaft" polycoef="0 '+V.pitch/(2*pi)+' 0 0 0" solref=".004 1" solimp=".999 .9999 .0001"/></equality>')
 // Longer open fingers need clearance above the fixtures during homing.
 const start=(i,rig)=>{
  if(i)return [.026,.277,.217]
  const goal=[...t.start]
  if(rig.dex)goal[2]+=.04
  return goal
 }
 return station(mj,xml,id,t.room,start,({s,m,d,body,geom})=>{
  const handle=body('handle'),mount=body('mount'),jaw=isVise?body('jaw'):null,stock=isVise?body('stock'):null
  const ids=m.geom_bodyid,q=m.jnt_qposadr[m.body_jntadr[handle]],v=m.jnt_dofadr[m.body_jntadr[handle]]
  const jawQ=isVise?m.jnt_qposadr[m.body_jntadr[jaw]]:0
  const faces=isVise?[geom('fixedFace'),geom('movingFace')]:[]
  const touch=new Set((isVise?['bar','knob']:isValve?['lever']:['cap']).map(geom))
  s.industry={family:t.family,handle,mount,jaw,stock}
  function observe(){
   const ctx=d.contact,forces=d.efc_force
   let mask=0,load=0,contact=false,partTouch=false
   const compression=[0,0]
   for(let j=0;j<d.ncon;j++){
    const h=ctx.get(j),a=h.geom1,b=h.geom2,row=h.efc_address,nz=h.frame[2]
    h.delete()
    if(row<0||forces[row]<1e-5)continue
    const f=forces[row]
    if(isVise&&(ids[a]===stock||ids[b]===stock)){
     const other=ids[a]===stock?b:a,k=faces.indexOf(other)
     if(k>=0)compression[k]+=f
     if(s.rig.indexOf(ids[other])>=0)partTouch=true
    }
    if(ids[a]!==handle&&ids[b]!==handle)continue
    const target=ids[a]===handle?a:b,other=target===a?b:a
    if(ids[other]===mount||ids[other]===jaw)continue
    const finger=s.rig.indexOf(ids[other])
    contact=true
    if(finger<0||!touch.has(target))continue
    mask|=1<<finger
    load+=f*(isVise||isValve?1:Math.max(0,target===a?nz:-nz))
   }
   ctx.delete()
   const press=Math.min(...compression)
   const clear=!contact&&!partTouch&&s.tcp.every(p=>p[2]>(isVise?.172:.145))
   const centered=!isVise||(Math.abs(d.xpos[stock*3+1]-V.origin[1])<.004&&d.xmat[stock*9+8]>.997)
   return {mask,load,contact,clear,centered,press,compression,partTouch,held:(mask&3)===3||(mask&12)===12,
    pos:d.qpos[q],angle:d.qpos[q]*deg,rate:d.qvel[v],travel:isVise?d.qpos[jawQ]:d.qpos[q]}
  }
  const idle=()=>({stops:0,stable:0,held:0,peak:0,engaged:0,loaded:false,passed:false,fault:false})
  function judge(h,f){
   let valid=false
   if(isVise){
    if(f.mask&&f.load>.08)h.engaged=Math.max(h.engaged,f.angle)
    h.peak=Math.max(h.peak,...f.compression)
    if(h.peak>160||!f.centered)h.fault=h.peak>160?'overload':'workpiece'
    valid=h.engaged>31&&f.press>=5&&f.clear&&Math.abs(f.rate)<.04
   }else if(isValve){
    if(f.held&&f.load>1){
     if(h.last!=null)h.engaged+=Math.min(.01,Math.max(-.01,f.pos-h.last))
     h.last=f.pos
    }else h.last=null
    h.peak=Math.max(h.peak,f.load)
    if(h.peak>85)h.fault='overload'
    valid=h.engaged>1.08&&f.angle>=82&&f.angle<=90.1&&f.clear&&Math.abs(f.rate)<.04
   }else{
    h.peak=Math.max(h.peak,f.load)
    h.maxStroke=Math.max(h.maxStroke||0,f.travel)
    if(f.load>30||f.travel>.025)h.fault='overload'
    const ok=f.mask&&f.load>=14&&f.load<=22&&f.travel>=.011&&f.travel<=.019&&Math.abs(f.rate)<.003
    h.held=ok?h.held+1:0
    h.longest=Math.max(h.longest||0,h.held)
    if(h.held>=200)h.loaded=true
    valid=h.loaded&&f.clear&&Math.abs(f.travel)<.0005&&Math.abs(f.rate)<.003
   }
   h.stable=valid&&!h.fault?h.stable+1:0
   h.passed=h.stable>=250
  }
  return {all:stock?[stock]:[],idle,observe,judge}
 },.177)
}
