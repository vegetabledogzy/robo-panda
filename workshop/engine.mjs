import {judgePour} from './volume.mjs'
import {bindDispenser,dispenserScene,minSealHeight} from './dispenser.mjs'
import {actuate} from './robots.mjs'
import {pourScene,pouring,vessels} from './pour.mjs';
import {tasks} from './tasks.mjs';
import {makeShirt} from './cloth.mjs';
export const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),deg=Math.PI/180;
const L=(x,y,z)=>[x,y,z,0,0,0], dist=(x,y)=>Math.hypot(x,y);
const box=(p,s,more='')=>'<geom type="box" pos="'+p.join(' ')+'" size="'+s.join(' ')+'" group="4" solref=".006 1" '+more+'/>';
export function track(kind,task={}){
 let points=[];
 if(task.id==='wave'){
  for(let i=0;i<=144;i++)points.push([.112+.066*Math.sin(i*Math.PI/36),-.185+.37*i/144])
 }else if(task.id==='spiral'){
  for(let i=0;i<=188;i++){const a=i*.051,r=.122-i*.00052;points.push([.124-r*Math.sin(a),-r*Math.cos(a)])}
 }else if(['eight','leaf','arc'].includes(task.id)){
  for(let i=0;i<=200;i++){
   const a=i*Math.PI/100;
   points.push(task.id==='eight'?[.118+.067*Math.sin(a*2),-.159*Math.cos(a)]:
    task.id==='leaf'?[.117+.079*Math.sin(a)*Math.abs(Math.sin(a)),-.15*Math.cos(a)]:[.189-.146*Math.sin(a/2),-.163*Math.cos(a/2)])
  }
 }else if(kind==='ink'){
  for(let a=0;a<160;a++)points.push([.13-.117*Math.sin(a*Math.PI/80),-.117*Math.cos(a*Math.PI/80)]);
 }else{
  for(let q=0;q<4;q++){
   const x=.124+(q===0||q===3?-(task.rx||.067):(task.rx||.067)),y=(q<2?-1:1)*(task.ry||.141);
   // Corner arcs are joined with equally spaced straight samples below.
   for(let j=0;j<=8;j++){
    let ang=[Math.PI,1.5*Math.PI,0,Math.PI/2][q]+j*Math.PI/16;
    points.push([x+.026*Math.cos(ang),y+.026*Math.sin(ang)])
   }
  }
  const arcs=points;points=[];
  arcs.forEach((p,i)=>{let q=arcs[(i+1)%arcs.length],n=Math.ceil(dist(q[0]-p[0],q[1]-p[1])/.0055);
   for(let j=0;j<n;j++)points.push([p[0]+(q[0]-p[0])*j/n,p[1]+(q[1]-p[1])*j/n])})
 }
 return points
}
import {propsFor,propXML,bindProps,drawerInsert} from './props.mjs'
export function sceneXML(source,id,task={}){
 let tool='',fixture='';
 if(id==='pour'){
  ({tool,fixture}=pourScene(task));
  // Reduce tangential drift at the loaded handle without welding it.
  source=source.replace(/impratio="[^"]*"/,'impratio="75"')
 }
 if(id==='drawer'){
  fixture='<body name="drawer" pos="0 '+(task.shift||0)+' 0"><joint name="slide" type="slide" axis="1 0 0" damping="3.6" frictionloss="1.15" range="0 .155" solreflimit=".005 1"/>'+box([.071,0,.057],[.009,.175,.052],'mass=".48" friction=".65 .001 .0001"')+'</body>';
  fixture=fixture.replace('</body>',drawerInsert(task.room)+'</body>')
  const shift=task.shift||0
  fixture+='<geom type="box" pos="-.082 '+shift+' .116" size=".14 .1925 .007"/>'
  for(const sign of [-1,1])fixture+='<geom type="box" pos="-.085 '+(shift+sign*.184)+' .055" size=".1415 .006 .055"/>'
  tool=box([0,0,.125],[.022,.023,.016]);
 }
 if(id==='insert'){
  tool=box([0,0,.149],[.013,.006,.03],'name="keyBit"');
  const x=task.ix??.131,y=task.iy??.052,c=task.clearance||.004,h=.024,z=.04;
  for(let s of [-1,1]){
   fixture+=box([x+.049*s,y,z],[.036-c,.105,h]);
   fixture+=box([x,y+.0575*s,z],[.021-c,.0515-c,h])
  }
  fixture+=box([x,y,.008],[.081,.105,.008],'name="keySeat"');
 }
 if(id==='wipe')tool=box([0,0,.135],[.035,.053,.008],'friction=".23 .001 .0001"');
 if(id==='ink')tool='<geom type="sphere" name="nib" pos="0 0 .142" size=".003" group="4" friction=".12 .001 .0001"/>';
 if(id==='seal')({source,tool,fixture}=dispenserScene(source));
 return source.replace('<site name="LTCP"',tool+'<site name="LTCP"').replace('_SCENE_',fixture+propXML(propsFor(task.room,id,task)))
}
export function spawn(mj,source,key){
 const task=tasks.find(t=>t.id===key),id=task?.kind;
 if(!task)throw Error('Unknown scene');
 mj.FS.writeFile('/working/workshop.xml',sceneXML(source,id,task));
 const m=mj.MjModel.loadFromXML('/working/workshop.xml'),d=new mj.MjData(m);
 const rig=actuate(mj,m,d,source)
 const arms=[0,1].map(i=>({now:L(.191104787488,i?.243:-.243,.03747977135),goal:L(.077,i?.304:-.304,.224),grip:.57}));
 function mocap(i,a){
 const p=a.now,cz=Math.cos(p[3]/2),sz=Math.sin(p[3]/2),cy=Math.cos(p[4]/2),sy=Math.sin(p[4]/2),cx=Math.cos(p[5]/2),sx=Math.sin(p[5]/2);
 const w=cz*cy*cx+sz*sy*sx,x=cz*cy*sx-sz*sy*cx,y=cz*sy*cx+sz*cy*sx,z=sz*cy*cx-cz*sy*sx;
 const q=d.mocap_quat,l=i*4;q[l]=w;q[l+1]=x;q[l+2]=y;q[l+3]=z;
 const u=d.mocap_pos,r=i*3;
 u[r]=p[0]+.206*(x*z+w*y);u[r+1]=p[1]+.206*(y*z-w*x);u[r+2]=p[2]+.103*(1-2*(x*x+y*y));
 rig.drive(i,a)
}
function stepMotion(){
 for(let i=0;i<2;i++){
  const a=arms[i],p=a.now,g=a.goal;
  const dist=Math.hypot(g[0]-p[0],g[1]-p[1],g[2]-p[2]);
  const f=Math.min(.042,.00051/(dist||1e-9));
  for(let j=0;j<3;j++)p[j]+=(g[j]-p[j])*f;
  for(let j=3;j<6;j++)p[j]+=clamp((g[j]-p[j])*.04,-.0024,.0024);
  mocap(i,a)
 }
 mj.mj_step(m,d)
}

 const tips=()=>[Array.from(d.site_xpos.slice(0,3)),Array.from(d.site_xpos.slice(3,6))];
 const drawer=id==='drawer'?m.jnt_qposadr[mj.mj_name2id(m,3,'slide')]:-1;
 const nozzle=id==='seal'?bindDispenser(mj,m,d):null
 const toolBody=nozzle?.body??mj.mj_name2id(m,1,'Lhand')
 const bit=id==='insert'?mj.mj_name2id(m,5,'keyBit'):-1
 const seat=id==='insert'?mj.mj_name2id(m,5,'keySeat'):-1
 const fluid=id==='pour'?pouring(mj,m,d,task):null;
 const drawerSpeed=drawer<0?-1:m.jnt_dofadr[mj.mj_name2id(m,3,'slide')];
 const s={id,m,d,task,arms,rig,fluid,nozzle,props:bindProps(mj,m,propsFor(task.room,id,task)),dispose(){fluid?.dispose();d.delete();m.delete()},tips};
 const main=arms[0];
 function reset(){
  fluid?.reset();mj.mj_resetData(m,d);rig.reset();
  // Park the vessel outside the workspace during the arm homing sequence.
  if(fluid)for(const body of [fluid.cup,fluid.jug])d.qpos[m.jnt_qposadr[m.body_jntadr[body]]]+=1;
  for(const p of s.props)d.qpos[m.jnt_qposadr[m.body_jntadr[p.id]]]+=1
  for(let j=0;j<2;j++){
   const a=arms[j];a.digits=a.curls=a.angles=null;a.now=L(.191104787488,j?.243:-.243,.03747977135);a.goal=L(.04,j?.343:-.277,.222);a.grip=nozzle&&!j?.74:id==='fold'?.96:fluid?0:(j&&rig.dex?0:.57)
  }
  mj.mj_forward(m,d);
  for(let i=0;i<810;i++)stepMotion();
  main.goal=L(task.start[0],task.start[1],.21);
  if(fluid)arms[1].goal=L(.26,.34,.18);
  if(id==='fold')arms[1].goal=L(task.start[0],task.width||.105,.21);
  if(id==='insert')main.goal[3]=(task.yaw??-36)*deg;
  for(let i=0;i<1100;i++)stepMotion();
  main.goal[2]=task.start[2];if(id==='fold')arms[1].goal[2]=task.start[2];
  if(drawer>=0)d.qpos[drawer]=task.opening||.149;
  for(let i=0;i<590;i++)stepMotion();
  for(const p of s.props){
   const j=m.body_jntadr[p.id],q=m.jnt_qposadr[j],v=m.jnt_dofadr[j]
   d.qpos.set(m.qpos0.subarray(q,q+7),q);d.qvel.fill(0,v,v+6);d.qacc_warmstart.fill(0,v,v+6)
  }
  if(fluid){
   for(const body of [fluid.cup,fluid.jug]){
    const j=m.body_jntadr[body],q=m.jnt_qposadr[j],v=m.jnt_dofadr[j]
    d.qpos.set(m.qpos0.subarray(q,q+7),q);d.qvel.fill(0,v,v+6);d.qacc_warmstart.fill(0,v,v+6)
   }
   mj.mj_forward(m,d);
   for(let k=0;k<100;k++)stepMotion()
  }
  Object.assign(s,{ticks:0,time:0,passed:false,stable:0,score:0,lifted:false,liftTicks:0,spill:0,volume:0,remaining:vessels.initialMl,drops:[],splats:[],valve:false,tilt:0,heading:0,flow:0,carry:0,
    marks:[],outside:0,inTrack:0,total:0,gap:0,coverage:0,prev:null,peak:0,smear:0,contact:false,depth:0,angle:36,cloth:id==='fold'?makeShirt(task):null});
  if(id==='ink'||id==='seal'){
   s.path=track(id,task);s.visited=new Uint8Array(s.path.length)
  }
  if(id==='wipe'){
   s.dirt=[];let seed=747;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
   for(const [x,y,r] of task.spots||[[.082,-.108,.05],[.15,.028,.063],[.087,.135,.041]]){
    for(let i=0;i<630;i++){
     const a=rand()*Math.PI*2,u=r*(i<345&&task.id!=='rings'?Math.sqrt(rand()):.88+.14*rand())*(1+.11*Math.sin(4*a));
     s.dirt.push([x+Math.cos(a)*u*.83,y+Math.sin(a)*u,1,.001+rand()*.004])
    }
   }
   s.clean=0;s.dirtyVersion=0
  }
  step(5);s.time=0;s.ticks=0;return s
 }
 function step(n=5){
  for(let i=0;i<n;i++){
   stepMotion();s.ticks++;
   if(s.ticks%5===0){s.time=s.ticks*.002;evaluate()}
  }
 }
 function evaluate(){
  const tcp=tips();nozzle?.measure();
  const [x,y,z]=nozzle?.tip??tcp[0];
  s.tcp=tcp;s.contact=false;s.seatLoad=0;
  let fingerOnJug=false;
  const c=d.contact;
  for(let k=0;k<d.ncon;k++){
    const h=c.get(k),isTool=fluid?(m.geom_bodyid[h.geom1]===fluid.jug||m.geom_bodyid[h.geom2]===fluid.jug):((m.geom_group[h.geom1]===4&&m.geom_bodyid[h.geom1]===toolBody)||(m.geom_group[h.geom2]===4&&m.geom_bodyid[h.geom2]===toolBody));
    if(fluid&&isTool&&h.efc_address>=0&&d.efc_force[h.efc_address]>.02){
     const other=m.geom_bodyid[h.geom1]===fluid.jug?h.geom2:h.geom1
     if(rig.indexOf(m.geom_bodyid[other])>=0)fingerOnJug=true
    }
    const clampContact=nozzle?.mountContact(h.geom1,h.geom2)
    const tableContact=h.geom1===0||h.geom2===0
    if(bit>=0&&h.efc_address>=0&&((h.geom1===bit&&h.geom2===seat)||(h.geom2===bit&&h.geom1===seat)))
     s.seatLoad+=Math.abs(h.frame[2])*Math.max(0,d.efc_force[h.efc_address])
    if(isTool&&!clampContact&&(!['wipe','ink'].includes(id)||tableContact)&&h.efc_address>=0&&d.efc_force[h.efc_address]>.001)s.contact=true;
    h.delete()
  }c.delete();
  let complete=false,v=0;
  if(id==='pour'){
   s.contact=fingerOnJug
   fluid.step(s)
   // Observe an actual pickup by either hand. Never attach the free body.
   s.liftTicks=fingerOnJug&&d.xpos[3*fluid.jug+2]>.092?s.liftTicks+1:0
   if(s.liftTicks>=5)s.lifted=true
   const result=judgePour(s)
   v=result.value;complete=result.complete
  }else if(id==='wipe'){
   if(s.contact&&z<.043&&s.prev){
    const move=dist(x-s.prev[0],y-s.prev[1]);
    if(move>.00002){
     for(const p of s.dirt)if(Math.abs(x-p[0])<.035&&Math.abs(y-p[1])<.053&&p[2]>0)p[2]=Math.max(0,p[2]-move*37);
     s.clean=1-s.dirt.reduce((u,p)=>u+p[2],0)/s.dirt.length;s.dirtyVersion++;
    }
   }
   s.prev=[x,y];v=s.clean;complete=v>=.95&&z>.063;
  }else if(id==='fold'){
   const a=s.cloth;a.step(tcp);
   v=.35*a.coverage+.35*clamp(1-a.error/.30,0,1)+.2*clamp(a.lift/.12,0,1)+(!a.held.some(Boolean)?.1:0);
   complete=a.crossed&&a.lift>.065&&!a.held.some(Boolean)&&a.error<.03&&a.flat<.038&&a.diff<.0006&&a.coverage>.87
  }else if(id==='drawer'){
   s.open=Math.max(0,d.qpos[drawer]);s.speed=Math.max(0,-d.qvel[drawerSpeed]);
   if(s.open<.027)s.peak=Math.max(s.peak,s.speed);
   v=1-s.open/(task.opening||.149)-(s.peak>(task.maxSpeed||.24)?.35:0);complete=s.open<.004&&s.peak<=(task.maxSpeed||.24)&&x>.142&&!s.contact
  }else if(id==='insert'){
   // Project the actual leading face of the key into the socket frame.
   // The shallowest corner determines depth. Side-wall loads do not count.
   const r=d.geom_xmat,p=d.geom_xpos,o=9*bit,j=3*bit,clearance=task.clearance||.004
   const dx=p[j]+.030*r[o+2]-p[3*seat],dy=p[j+1]+.030*r[o+5]-p[3*seat+1]
   s.angle=Math.abs(Math.atan2(r[o+3],r[o]))/deg
   s.offset=dist(dx,dy)
   s.depth=.048
   for(const u of [-.013,.013])for(const w of [-.006,.006]){
    const inside=Math.abs(dx+u*r[o]+w*r[o+1])<=.013+clearance+.0002&&
                 Math.abs(dy+u*r[o+3]+w*r[o+4])<=.006+clearance+.0002
    const tip=p[j+2]+u*r[o+6]+w*r[o+7]+.030*r[o+8]
    s.depth=inside?Math.min(s.depth,Math.max(0,.064-tip)):0
   }
   v=.28*clamp(1-s.offset/.125,0,1)+.14*clamp(1-s.angle/45,0,1)+.58*s.depth/.048;
   complete=s.angle<=5&&s.depth>=.044&&s.offset<.0052&&s.seatLoad>.05
  }else{
   const ink=id==='ink',write=ink?s.contact&&z<.046:s.valve&&nozzle.ready&&!s.contact;
   const width=ink?clamp(.004+(.043-main.goal[2])*.45,.003,.011):.005;
   s.drawing=write;
   if(write){
    const move=s.prev?dist(x-s.prev[0],y-s.prev[1]):.001;
    if(!ink||move>.00006){
     const cost=ink?move:Math.max(.00055,move);
     let nearest=1;
     for(let i=0;i<s.path.length;i++){
      const p=s.path[i],r=dist(p[0]-x,p[1]-y);nearest=Math.min(r,nearest);
      if(r<width+.004)s.visited[i]=1
     }
     s.total+=cost;
     if(nearest>(ink?.014:.009))s.outside+=cost;
     if(!ink&&move<.0002)s.smear+=.01;
     if(!s.prev||move>.00006)s.marks.push([x,y,width,!!s.prev])
    }
    s.prev=[x,y]
   }else {s.prev=null;if(!ink&&s.valve){s.total+=.001;s.outside+=.001}}
   s.coverage=s.visited.reduce((v,e)=>e+v,0)/s.visited.length;
   let n=0,g=0;
   for(let i=0;i<2*s.visited.length;i++){if(s.visited[i%s.visited.length])n=0;else n++;g=Math.max(g,n)}
   s.gap=Math.min(g,s.visited.length)*(ink?.0046:.00538);
   s.waste=s.total?s.outside/s.total:0;v=s.coverage*(1-s.waste);
   complete=ink?s.coverage>=.94&&s.waste<=.1&&!write:s.coverage>=.97&&s.waste<.08&&s.gap<.012&&!s.valve&&s.smear<2.5
  }
  s.stable=complete?s.stable+1:0;
  s.passed=s.stable>=30;s.score=s.passed?100:clamp(Math.floor(100*v),0,99)
 }
 function release(){if(!s.cloth)return;for(let i=0;i<2;i++){s.cloth.held[i]=false;arms[i].grip=0}}
 function command(x,y,z,angle=0,valve=false,heading=0){
   // Manual setpoints persist until a new command. Limit the same workspace
   // for demos, the GUI and external callers. No aim, dose or return macro.
   if(nozzle)z=Math.max(minSealHeight,z);
   if(id==='pour'){
    z=clamp(z,.05,.25);angle=clamp(angle,-85,85);heading=clamp(heading,-60,60)
   }
   main.goal=[x,y,z,id==='insert'?angle*deg:id==='pour'?heading*deg:0,0,id==='pour'?-angle*deg:0];
   if(id==='fold')arms[1].goal=L(x,y+(task.width||.105)*2,z);
   s.valve=valve
 }
 Object.assign(s,{step,reset,release,command});return reset()
}
