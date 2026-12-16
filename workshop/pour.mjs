// SI units in MuJoCo. The user interface and packet ledger use mL.
// Nominal simulation values, not measured calibration of a particular vessel.
export const vessels=Object.freeze({
 jugMass:.218,cupMass:.116,waterKgPerMl:.001,initialMl:240,
 jugRadius:.0355,jugBottom:-.056,jugRim:.025,jugWall:.0025,jugX:.085,
 dropMl:.045,wettingHead:.00023,base:.004,rimHeight:.094,floor:.005,
 wall:.0015,cupFriction:.48,coasterFriction:.73,gravity:9.81
});
const P=vessels,halfTurn=Math.PI,deg=Math.PI/180;
const cylinderInertia=(mass,r,h)=>{
 const i=mass*(3*r*r+h*h)/12;
 return [i,i,mass*r*r*.5]
};
const outer=(r,z)=>r*(.86+.14*(z-.001)/.093);
const radius=(r,z)=>outer(r,z)-P.wall;
export function volumeAt(r,z){
 const b=radius(r,P.floor),a=radius(r,z);
 return Math.max(0,z-P.floor)*Math.PI*(a*a+a*b+b*b)*1e6/3
}
export function depthFor(r,ml){
 const a=radius(r,P.floor),k=r*.14/.093;
 return Math.min(P.rimHeight-P.floor,(Math.cbrt(a*a*a+3*ml*1e-6*k/Math.PI)-a)/k)
}
// Integrate vertical chords in the downhill direction of the round jug.
// The free surface is a world-horizontal plane, measured from the base centre.
// A clipped section also works when one side of the cavity is completely dry.
const R=P.jugRadius,H=P.jugRim-P.jugBottom,area=Math.PI*R*R,dt=.01;
const strips=Array.from({length:80},(_,i)=>{
 const y=R*((i+.5)/40-1);
 return {y,w:Math.sqrt(R*R-y*y)}
});
const norm=area/strips.reduce((sum,p)=>sum+p.w,0);
for(const p of strips)p.w*=norm;
export function jugState(tilt,ml){
 // A released jug can roll past horizontal. Reflect the cylindrical
 // section about its midplane, but keep discharge at the physical rim.
 if(tilt>Math.PI/2){
  const flipped=jugState(Math.PI-tilt,ml)
  return {...flipped,level:flipped.level+H*Math.cos(tilt),
    head:ml>0?Math.max(0,flipped.level+R*Math.sin(tilt)):0,
    cz:P.jugBottom+P.jugRim-flipped.cz}
 }
 const S=Math.sin(tilt),C=Math.max(1e-8,Math.cos(tilt)),rim=C*H-S*R;
 const target=Math.max(0,Math.min(area*H,ml*1e-6));
 function section(level,moments=false){
  let v=0,y=0,z=0;
  for(const p of strips){
   const h=Math.min(H,Math.max(0,(level+p.y*S)/C)),dv=p.w*h;
   v+=dv;
   if(moments){y+=dv*p.y;z+=dv*h/2}
  }
  return moments?{cy:v?y/v:0,cz:P.jugBottom+(v?z/v:0)}:v
 }
 let level=C*target/area;
 if(level<R*S||level>rim){
  let a=-R*S,b=C*H+R*S;
  for(let i=0;i<23;i++){
   const mid=(a+b)/2;
   if(section(mid)<target)a=mid;else b=mid
  }
  level=(a+b)/2
 }
 return {level,head:Math.max(0,level-rim),...section(level,true)}
}
// Sweep normalized chords through the tapered cup. The disk weights sum to π.
// Integrating the varying radius analytically avoids stair steps at small tilts.
const chords=Array.from({length:48},(_,i)=>{
 const theta=(i+1)*Math.PI/49;
 return {u:Math.cos(theta),weight:2*Math.PI*Math.sin(theta)**2/49}
});
export function cupState(r,up,ml){
 const c=Math.max(0,up[2]),sn=Math.hypot(up[0],up[1]),H=P.rimHeight-P.floor;
 const b=radius(r,P.floor),k=r*.14/.093,rim=H*c-(r-P.wall)*sn;
 if(sn<.0001&&c>0){
  const h=Math.min(rim/c,depthFor(r,ml)),a=b+k*h;
  const z=h*(b*b+2*a*b+3*a*a)/(4*(b*b+a*b+a*a));
  return {level:h*c,capacity:volumeAt(r,P.floor+rim/c),cy:0,cz:P.floor+z}
 }
 if(rim<=-b*sn)return {level:-r,capacity:0,cy:0,cz:P.floor};
 function section(level,moment=false){
  let v=0,cy=0,cz=0;
  for(const {u,weight} of chords){
   const h=Math.max(0,Math.min(H,(level+b*sn*u)/(c-k*sn*u)));
   const t=k*h,dv=weight*h*(b*b+b*t+t*t/3);
   v+=dv;
   if(moment){
    const z=weight*h*h*(b*b/2+2*b*t/3+t*t/4);
    cy+=u*(b*dv+k*z);cz+=z
   }
  }
  return moment?{cy:v?cy/v:0,cz:P.floor+(v?cz/v:0)}:v*1e6
 }
 const capacity=section(rim);
 if(!ml)return {capacity,level:-b*sn,cy:0,cz:P.floor};
 let l=-b*sn,h=rim;
 for(let i=0;i<21;i++){
  const mid=(l+h)/2;
  if(section(mid)<ml)l=mid;else h=mid
 }
 return {capacity,level:h,...section(h,true)}
}
export function pourScene(t){
 const x=t.cx??.13,y=t.cy??.104,r=t.rim??.037;
 // The jug and receiver both have six free axes. A separate
 // liquid body contributes a varying mass, inertia and center of mass.
 const load=name=>`<body name="${name}"><inertial pos="0 0 .01" mass=".001" diaginertia=".000001 .000001 .000001"/></body>`;
 const pitcher=`<body name="jug" pos="1.3 -.5 .063">
  <freejoint/>
  <inertial pos=".076 0 -.019" mass="${P.jugMass}" diaginertia=".00044 .00061 .00066"/>
  <geom type="cylinder" size="${R+P.jugWall} .0435" pos="${P.jugX} 0 -.0185" group="4" contype="2" conaffinity="13" friction=".36 .002 .0001" solref=".007 1"/>
  <geom name="handle" type="box" size=".009 .007 .019" group="4" contype="2" conaffinity="13" priority="3" condim="4" friction="1.7 .009 .0001" solref=".004 1" solimp=".99 .999 .001"/>
  <geom type="capsule" fromto="0 0 .017 .048 0 .013" size=".006" group="4" contype="2" conaffinity="13"/>
  <geom type="capsule" fromto=".009 0 -.043 .048 0 -.04" size=".006" group="4" contype="2" conaffinity="13"/>
  ${load('jugWater')}
 </body>`;
 const contact=`group="4" contype="4" conaffinity="3" condim="4" friction="${P.cupFriction} .003 .0001" solref=".006 1" solimp=".94 .99 .001"`;
 const walls=[];
 for(let i=0;i<16;i++){
  const a=2*halfTurn*i/16;
  const pos=(j,z)=>[Math.cos(j)*(outer(r,z)-.0016),Math.sin(j)*(outer(r,z)-.0016),z].join(' ');
  walls.push(`<geom type="capsule" fromto="${pos(a,.004)} ${pos(a,.092)}" size=".0021" ${contact}/>`);
  walls.push(`<geom type="capsule" fromto="${pos(a,.092)} ${pos(a+halfTurn/8,.092)}" size=".002" ${contact}/>`)
 }
 const I=P.cupMass*(.45*r*r+.094**2/12);
 const fixture=`<geom name="coaster" type="cylinder" pos="${x} ${y} .002" size="${r+.016} .002" friction="${P.coasterFriction} .003 .0001" priority="1" group="4" contype="8" conaffinity="4" condim="4" solref=".005 1"/>
 <body name="receiver" pos="${x} ${y} .00408">
  <freejoint/>
  <inertial pos="0 0 .039" mass="${P.cupMass}" diaginertia="${I} ${I} ${P.cupMass*r*r*.77}"/>
  <geom type="cylinder" pos="0 0 .00245" size="${r*.86} .00245" ${contact}/>
  ${walls.join('\n')}
  ${load('cupWater')}
 </body>`;
 return {tool:'',fixture:fixture+pitcher}
}
export function pouring(mj,m,d,t){
 const id=name=>mj.mj_name2id(m,1,name);
 const cup=id('receiver'),jug=id('jug'),payload=id('jugWater'),fill=id('cupWater');
 const scratch=new mj.MjData(m),r=t.rim??.037;
 const q=m.jnt_qposadr[m.body_jntadr[cup]];
 const write=(body,ml,rad,height,x,y,z)=>{
  // A negligible dry residual keeps positive principal inertias at zero fill.
  const mass=Math.max(1e-7,ml*P.waterKgPerMl);
  m.body_mass[body]=mass;m.body_inertia.set(cylinderInertia(mass,rad,height),body*3);
  m.body_ipos.set([x,y,z],body*3)
 };
 let last='',rim,up,previous,credit=0;
 function loads(remaining,volume,water,dx=0,dy=1,glass=cupState(r,[0,0,1],0),gx=0,gy=1){
  const x=P.jugX+dx*water.cy,y=dy*water.cy;
  const sig=[remaining,volume,...[x,y,water.cz,glass.cy*gx,glass.cy*gy,glass.cz].map(n=>Math.round(n*1e5))].join('/');
  if(sig===last)return;
  last=sig;
  const h=depthFor(r,volume),jh=remaining*1e-6/area;
  write(payload,remaining,R,jh,x,y,water.cz);
  write(fill,volume,radius(r,P.floor+h*.5),h,gx*glass.cy,gy*glass.cy,glass.cz);
  // Recompute model constants without changing the running state's pose or clock.
  mj.mj_setConst(m,scratch)
 }
 // Initialize once, after homing the arm. No weld, position writes or
 // grasp flag during the episode. Only contacts transmit grip forces.
 const hand=id('Lhand'),joint=m.body_jntadr[jug];
 const motor=mj.mj_name2id(m,19,'LGRIP');
 // Tune the position servo for the silicone grip at the stock force limit.
 m.actuator_gainprm[motor*10]=-240;
 m.actuator_biasprm.set([240,-6000,-36],motor*10);
 function grasp(){
  const pos=m.jnt_qposadr[joint],vel=m.jnt_dofadr[joint];
  const [w,x,y,z]=d.xquat.subarray(hand*4,hand*4+4);
  d.qpos.set(d.site_xpos.subarray(0,3),pos);
  d.qpos.set([-x,w,z,-y],pos+3);
  d.qvel.fill(0,vel,vel+6);d.qacc_warmstart.fill(0,vel,vel+6);
  for(const i of [1,2]){
   const j=mj.mj_name2id(m,3,'Lfinger_joint'+i);
   d.qpos[m.jnt_qposadr[j]]=.0071;
   d.qvel[m.jnt_dofadr[j]]=0
  }
 }
 function reset(){
  last='';rim=up=previous=null;
  credit=0;loads(P.initialMl,0,jugState(0,P.initialMl))
 }
 function pose(s){
  const mat=d.xmat.subarray(cup*9,cup*9+9);
  const base=Array.from(d.xpos.subarray(cup*3,cup*3+3));
  up=[mat[2],mat[5],mat[8]];
  rim=base.map((v,i)=>v+P.rimHeight*up[i]);
  s.cup={base,rim,up,matrix:Array.from(mat),tilt:Math.acos(Math.min(1,Math.max(-1,up[2])))/deg};
  const mtx=d.xmat.subarray(jug*9,jug*9+9);
  const slope=Math.hypot(mtx[6],mtx[7]),tilt=Math.atan2(slope,mtx[8]);
  // Use the actual downhill point on the rim, including wrist tracking error.
  const dx=slope>1e-6?-mtx[6]/slope:0,dy=slope>1e-6?-mtx[7]/slope:1;
  const heading=Math.atan2(mtx[3],mtx[0]);
  s.tilt=tilt/deg;s.heading=heading/deg;s.downhill=[dx,dy];
  s.lip=[0,1,2].map(i=>d.xpos[3*jug+i]+P.jugX*mtx[i*3]+R*(dx*mtx[i*3]+dy*mtx[i*3+1])+P.jugRim*mtx[i*3+2]);
  const yaw=Math.atan2(mtx[3]*dx+mtx[4]*dy,mtx[0]*dx+mtx[1]*dy);
  return {tilt,dx,dy,yaw}
 }
 function missed(s,p,ml){
  if(ml<=0)return;
  s.spill+=ml;
  // Deposit locally. Moving the wrist cannot drag an earlier puddle.
  let patch=s.splats.find(q=>Math.hypot(q[0]-p.x,q[1]-p.y)<.014);
  if(!patch){patch=[p.x,p.y,0];s.splats.push(patch)}
  patch[2]+=ml
 }
 function step(s){
  const {tilt,dx,dy,yaw}=pose(s);
  const [x,y,z]=s.lip;
  let water=jugState(tilt,s.remaining);
  // Reduced-order lip discharge. Gravity supplies the speed. A narrow wetted
  // sector limits the sheet thickness. Capillary retention stops the tail.
  const head=water.head>P.wettingHead?water.head:0;
  const speed=Math.sqrt(2*P.gravity*head);
  const rate=.016*.46*Math.min(head,.007)*speed*1e6;
  s.flow=s.remaining>0?rate:0;
  if(!s.flow)credit=0;
  credit+=s.flow*dt;
  if(credit>=Math.min(P.dropMl,s.remaining)&&s.flow){
   const ml=Math.min(credit,s.remaining);
   const slip=Math.min(.45,speed*.87);
   const v=i=>previous?.wet?(s.lip[i]-previous.lip[i])/dt:0;
   s.drops.push({x,y,z,vx:slip*Math.cos(yaw)+v(0),vy:slip*Math.sin(yaw)+v(1),vz:v(2)-.035,
    ml,bead:rate*dt<P.dropMl,rate,born:s.ticks});
   credit=0;s.remaining-=ml;
   water=jugState(tilt,s.remaining)
  }
  s.level=water.level;
  // Intersect each falling packet with the actual, possibly moving aperture.
  const height=(p,center,axis)=>(p.x-center[0])*axis[0]+(p.y-center[1])*axis[1]+(p.z-center[2])*axis[2];
  const sn=Math.hypot(s.cup.matrix[6],s.cup.matrix[7]);
  const gx=sn?-s.cup.matrix[6]/sn:0,gy=sn?-s.cup.matrix[7]/sn:1;
  let glass=cupState(r,up,s.volume);
  const {capacity}=glass,initial=s.volume;
  if(s.volume>capacity){
   const excess=s.volume-capacity;s.volume=capacity;
   const low=i=>rim[i]+(r-P.wall)*(gx*s.cup.matrix[3*i]+gy*s.cup.matrix[3*i+1]);
   missed(s,{x:low(0),y:low(1)},excess)
  }
  const force=d.xfrc_applied.subarray(cup*6,cup*6+6);force.fill(0);
  for(let i=s.drops.length-1;i>=0;i--){
   const p=s.drops[i];
   const a=previous?height(p,previous.rim,previous.up):height(p,rim,up);
   const vz=p.vz-P.gravity*dt*.5;
   p.z+=vz*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vz-=P.gravity*dt;
   const b=height(p,rim,up);
   if(a>=0&&b<0&&up[2]>.1){
    const f=-b/(a-b),hit=[p.x-.01*f*p.vx,p.y-.01*f*p.vy,p.z-dt*f*vz];
    const delta=hit.map((v,j)=>v-rim[j]-f*((previous?.rim[j]??rim[j])-rim[j]));
    if(Math.hypot(...delta)<r-P.wall){
     const ml=Math.min(Math.max(0,capacity-s.volume),p.ml);
     s.volume+=ml;missed(s,p,p.ml-ml);s.drops.splice(i,1);
     // Momentum entering the cup over the next 10 ms. The receiving
     // mass is updated separately so its weight persists after impact.
     const k=ml*P.waterKgPerMl/.01;
     force[0]+=k*p.vx;force[1]+=k*p.vy;force[2]+=k*p.vz;
     continue
    }
   }
   if(p.z<.002){missed(s,p,p.ml);s.drops.splice(i,1)}
  }
  if(s.volume!==initial)glass=cupState(r,up,s.volume);
  s.cup.level=glass.level;s.cup.downhill=[gx,gy];
  previous={rim,up,lip:s.lip,wet:head>0};loads(s.remaining,s.volume,water,dx,dy,glass,gx,gy);
  s.payloadKg=P.jugMass+s.remaining*P.waterKgPerMl;
  s.receiverKg=P.cupMass+s.volume*P.waterKgPerMl;
  const miss=Math.abs((t.ml||120)-s.volume);
  return {value:1-miss/(t.ml||120)-s.spill/65,
    complete:miss<=(t.tol||12)&&s.spill<=5&&tilt<.08&&!s.drops.length&&up[2]>.995}
 }
 return {step,reset,grasp,dispose:()=>scratch.delete(),cupQpos:q,cup,jug,fill,payload}
}
