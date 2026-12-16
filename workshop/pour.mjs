// SI units in MuJoCo. The user interface and packet ledger use mL.
// Nominal simulation values, not measured calibration of a particular vessel.
export const vessels=Object.freeze({
 jugMass:.218,cupMass:.116,waterKgPerMl:.001,initialMl:240,
 lip:[.085,.049,.025],base:.004,rimHeight:.094,floor:.005,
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
export function pourScene(t){
 const x=t.cx??.13,y=t.cy??.104,r=t.rim??.037;
 // The jug is a mounted tool. Its weight acts on the wrist, and a separate
 // liquid body contributes a varying mass, inertia and center of mass.
 const load=name=>`<body name="${name}"><inertial pos="0 0 .01" mass=".001" diaginertia=".000001 .000001 .000001"/></body>`;
 const tool=`<body name="jug" pos="0 0 .103" quat="0 1 0 0">
  <inertial pos=".076 0 -.019" mass="${P.jugMass}" diaginertia=".00044 .00061 .00066"/>
  <geom type="cylinder" size=".048 .0435" pos=".085 0 -.0185" group="4" contype="2" conaffinity="4" friction=".36 .002 .0001" solref=".007 1"/>
  <geom type="capsule" fromto="0 0 .017 .009 0 -.043" size=".006" group="4" contype="2" conaffinity="4"/>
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
 return {tool,fixture}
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
 let last='',rim,up,previous;
 function loads(remaining,volume,angle){
  const sig=[remaining,volume,Math.round(angle*180/Math.PI)].join('/');
  if(sig===last)return;
  last=sig;
  const h=depthFor(r,volume),jh=remaining*1e-6/(Math.PI*.044**2);
  write(payload,remaining,.044,jh,.085,.018*Math.sin(angle),-.054+jh/2+.016*Math.sin(angle)**2);
  write(fill,volume,radius(r,P.floor+h*.5),h,0,0,P.floor+h/2);
  // Recompute model constants without changing the running state's pose or clock.
  mj.mj_setConst(m,scratch)
 }
 function reset(){
  last='';rim=up=previous=null;
  loads(P.initialMl,0,0)
 }
 function pose(s){
  const mat=d.xmat.subarray(cup*9,cup*9+9);
  const base=Array.from(d.xpos.subarray(cup*3,cup*3+3));
  up=[mat[2],mat[5],mat[8]];
  rim=base.map((v,i)=>v+P.rimHeight*up[i]);
  s.cup={base,rim,up,matrix:Array.from(mat),tilt:Math.acos(Math.min(1,Math.max(-1,up[2])))/deg};
  const mtx=d.xmat.subarray(jug*9,jug*9+9);
  const tilt=Math.max(0,Math.atan2(-mtx[7],mtx[8]));
  const heading=Math.atan2(mtx[3],mtx[0]);
  s.tilt=tilt/deg;s.heading=heading/deg;
  const offset=i=>P.lip[0]*mtx[i]+P.lip[1]*mtx[i+1]+P.lip[2]*mtx[i+2];
  s.lip=[0,1,2].map(i=>d.xpos[3*jug+i]+offset(i*3));
  return {tilt,heading}
 }
 function missed(s,p,ml){
  if(ml<=0)return;
  s.spill+=ml;if(s.splats.length<500)s.splats.push([p.x,p.y])
 }
 function step(s){
  const {tilt,heading}=pose(s);
  const [x,y,z]=s.lip;
  const threshold=33+(P.initialMl-s.remaining)*.105;
  s.flow=Math.min(s.remaining*100,Math.max(0,Math.sin((s.tilt-threshold)*deg))*105);
  if(s.flow>0){
   const ml=s.flow*.01,speed=.34+.11*Math.sin(tilt);
   s.remaining-=ml;
   s.drops.push({x,y,z,vx:-speed*Math.sin(heading),vy:speed*Math.cos(heading),vz:-.062,ml})
  }
  // Intersect each falling packet with the actual, possibly moving aperture.
  const height=(p,center,axis)=>(p.x-center[0])*axis[0]+(p.y-center[1])*axis[1]+(p.z-center[2])*axis[2];
  const maxDepth=P.rimHeight-r*Math.tan(Math.min(s.cup.tilt,89.9)*deg);
  const capacity=up[2]>.01?volumeAt(r,Math.max(P.floor,maxDepth)):0;
  if(s.volume>capacity){
   const excess=s.volume-capacity;s.volume=capacity;
   missed(s,{x:rim[0],y:rim[1]},excess)
  }
  const force=d.xfrc_applied.subarray(cup*6,cup*6+6);force.fill(0);
  for(let i=s.drops.length-1;i>=0;i--){
   const p=s.drops[i];
   const a=previous?height(p,previous.rim,previous.up):height(p,rim,up);
   p.vz-=P.gravity*.01;p.z+=p.vz*.01;p.x+=p.vx*.01;p.y+=p.vy*.01;
   const b=height(p,rim,up);
   if(a>=0&&b<0&&up[2]>.1){
    const f=-b/(a-b),hit=[p.x-.01*f*p.vx,p.y-.01*f*p.vy,p.z-.01*f*p.vz];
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
  previous={rim,up};loads(s.remaining,s.volume,tilt);
  s.payloadKg=P.jugMass+s.remaining*P.waterKgPerMl;
  s.receiverKg=P.cupMass+s.volume*P.waterKgPerMl;
  const miss=Math.abs((t.ml||120)-s.volume);
  return {value:1-miss/(t.ml||120)-s.spill/65,
    complete:miss<=(t.tol||12)&&s.spill<=5&&tilt<.08&&!s.drops.length&&up[2]>.995}
 }
 return {step,reset,dispose:()=>scratch.delete(),cupQpos:q,cup,jug,fill,payload}
}
