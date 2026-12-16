import {actuate} from './robots.mjs'
import {propsFor,propXML,bindProps} from './props.mjs'
const cap=(v,l,h)=>Math.max(l,Math.min(h,v)),sides=[-1,1]
export function station(mj,xml,id,room,start,build,crossReach=-.084){
  const list=propsFor(room,id)
  mj.FS.writeFile('/working/station.xml',xml.replace('</worldbody>',propXML(list)+'</worldbody>'))
  const m=mj.MjModel.loadFromXML('/working/station.xml'),d=new mj.MjData(m)
  const body=name=>mj.mj_name2id(m,1,name),geom=name=>mj.mj_name2id(m,5,name)
  const arms=sides.map(()=>({}))
  const props=bindProps(mj,m,list)
  const s={m,d,id,rig:actuate(mj,m,d,xml),task:{room},arms,crossReach,props,tilt:0}
  const {all,observe,idle,judge}=build({s,m,d,body,geom})
  const initial=[...all,...props.map(o=>o.id)]
  function stop(){
    for(const a of arms){
      a.goal=a.now.slice()
      a.wrist=a.orientation.slice()
      a.velocity.fill(0)
    }
  }
  function integrate(speed,live=false){
    if(live){
      // Stop advancing both setpoints on unexpected tracking error. A
      // position servo should not keep driving deeper into a blocked part.
      const error=arms.some((a,i)=>a.now.some((v,j)=>Math.abs(v-d.site_xpos[3*i+j])>.009))
      if(error && arms.some(a=>a.goal.some((v,j)=>Math.abs(v-a.now[j])>.0001))){
        stop()
        s.history.stops++
      }
    }
    for(const [i,a] of arms.entries()){
      const delta=a.goal.map((v,j)=>v-a.now[j]),len=Math.hypot(...delta)
      // Accelerate, then brake as the target approaches. No object tracking.
      const v=Math.min(speed,Math.sqrt(2*1.5*len),len*100)
      const dv=delta.map((x,j)=>x*v/(len||1)-a.velocity[j])
      const k=Math.min(1,.003/(Math.hypot(...dv)||1))
      for(let j=0;j<3;j++){
        a.velocity[j]+=k*dv[j];a.now[j]+=.002*a.velocity[j]
        d.mocap_pos[3*i+j]=a.now[j]+(j===2?.103:0)
      }
      const q=a.orientation
      for(let j=0;j<3;j++)q[j]+=cap(a.wrist[j]-q[j],-.0024,.0024)
      if(q.some(Boolean)||d.mocap_quat[4*i]!==1){
        const [ca,cb,cc]=q.map(v=>Math.cos(v/2)),[sa,sb,sc]=q.map(v=>Math.sin(v/2))
        const w=ca*cb*cc+sa*sb*sc,x=ca*cb*sc-sa*sb*cc,y=ca*sb*cc+sa*cb*sc,z=sa*cb*cc-ca*sb*sc
        d.mocap_quat.set([w,x,y,z],4*i)
        d.mocap_pos[3*i]+=.206*(x*z+w*y)
        d.mocap_pos[3*i+1]+=.206*(y*z-w*x)
        d.mocap_pos[3*i+2]-=.206*(x*x+y*y)
      }
      s.rig.drive(i,a)
    }
    mj.mj_step(m,d)
  }
  function step(count=1){
    for(let i=0;i<count;i++){
      integrate(s.speed,true)
      s.tcp=[Array.from(d.site_xpos.subarray(0,3)),Array.from(d.site_xpos.subarray(3,6))]
      s.frame=observe()
      judge(s.history,s.frame)
      s.score=s.history.passed?100:0
      s.passed=s.history.passed
      s.ticks++
    }
    return s
  }
  function reset(){
    mj.mj_resetData(m,d);s.rig.reset()
    arms.forEach((a,i)=>Object.assign(a,{now:[.191104787488,sides[i]*.243,.03747977135],
      goal:[.06,sides[i]*.304,.218],velocity:[0,0,0],grip:0,digits:null,curls:null,angles:null,wrist:[0,0,0],orientation:[0,0,0]}))
    // Keep the free bodies off the arm homing path. Only reset writes qpos.
    for(const i of initial)d.qpos[m.jnt_qposadr[m.body_jntadr[i]]]+=1
    mj.mj_forward(m,d)
    for(let k=0;k<850;k++)integrate(.205)
    arms.forEach((a,i)=>a.goal=start(i,s.rig))
    for(let k=0;k<700;k++)integrate(.205)
    for(const i of initial){
      const q=m.jnt_qposadr[m.body_jntadr[i]],v=m.jnt_dofadr[m.body_jntadr[i]]
      d.qpos.set(m.qpos0.subarray(q,q+7),q)
      d.qvel.fill(0,v,v+6);d.qacc_warmstart.fill(0,v,v+6)
    }
    mj.mj_forward(m,d)
    for(let k=0;k<160;k++)integrate(.09)
    Object.assign(s,{speed:.09,history:idle(),ticks:0,frame:null})
    return step()
  }
  function move(which,axis,amount){
    if(![0,1,2].includes(which)||![0,1,2].includes(axis)||!Number.isFinite(amount))throw Error('Invalid jog')
    const range=[[-.087,.334],[-.315,crossReach],[.024,.235]][axis]
    const active=which===2?[0,1]:[which]
    let dx=amount
    for(const i of active){
      const [lo,hi]=axis===1&&i===1?[-range[1],-range[0]]:range,g=arms[i].goal[axis]
      dx=cap(dx,lo-g,hi-g)
    }
    for(const i of active)arms[i].goal[axis]+=dx
    return dx
  }
  function grip(which,fraction){
    if(![0,1,2].includes(which)||!Number.isFinite(fraction))throw Error('Invalid grip')
    arms.forEach((a,i)=>{if(which===2||which===i){a.grip=cap(fraction,0,1);a.digits=a.curls=a.angles=null}})
  }
  return Object.assign(s,{reset,step,move,grip,stop,dispose(){d.delete();m.delete()}}).reset()
}
