const bodyId=name=>mj.mj_name2id(m,1,name);
let fingerIds,partIds,parked;
function compile(t){
 items=specs(t);
 const xml=sceneXML(t,items);
 if(xml!==modelText){
  const fs=mj.FS;fs.writeFile('/working/model.xml',xml);
  const next=mj.MjModel.loadFromXML('/working/model.xml');
  if(!next||next.nmesh!==67||next.nu!==8)throw Error(bi('双臂模型加载失败',"Could not load the two-arm model."));
  if(d)d.delete();if(m)m.delete();m=next;d=new mj.MjData(m);modelText=xml;
  parked=null
 }
 fingerIds=['Lleft_finger','Lright_finger','Rleft_finger','Rright_finger'].map(bodyId);partIds=[];
 for(let i=0;i<items.length;i++){
  let b=items[i],id=bodyId('p'+i),j=m.body_jntadr[id];
  b.id=id;partIds[id]=i;
  if(!b.dynamic)b.slot=3*m.body_mocapid[b.kind==='button'?m.body_parentid[id]:id];
  if(j>=0){b.q=m.jnt_qposadr[j];b.v=m.jnt_dofadr[j]}
 }
}
function setProps(){
 for(let b of items){
  let p=trial.p[b.p];
  if(b.dynamic){d.qpos.set([...p,b.z+.00014,1,0,0,0],b.q);d.qvel.fill(0,b.v,b.v+6)}
  else d.mocap_pos.set([...p,b.z],b.slot)
 }
 mj.mj_forward(m,d)
}
function prepare(t){
 trial=t;compile(t);
 mj.mj_resetData(m,d);
 arms=[0,1].map(i=>({now:[.191104787488,sign(i)*.243,.03747977135,0,0,0],goal:home(i),grip:0}));
 if(!parked){
  for(const b of items){
   if(b.dynamic)d.qpos.set([.6+b.p*.13,-.55,b.z+.00014,1,0,0,0],b.q);
   else d.mocap_pos.set([.73+.23*b.p,.43,b.z],b.slot)
  }
  mj.mj_forward(m,d);
  for(let i=0;i<790;i++)stepMotion();
  parked=d.qpos.slice(0,24)
 }else{
  d.qpos.set(parked);arms.forEach((a,i)=>{a.now=home(i);mocap(i,a)})
 }
 setProps();
 for(let i=0;i<95;i++)stepMotion();
 tick=0;stats=initialStats()
}
// Change the wrist attitude around the tool center, in Z-Y-X order.
function mocap(i,a){
 const p=a.now,cz=Math.cos(p[3]/2),sz=Math.sin(p[3]/2),cy=Math.cos(p[4]/2),sy=Math.sin(p[4]/2),cx=Math.cos(p[5]/2),sx=Math.sin(p[5]/2);
 const w=cz*cy*cx+sz*sy*sx,x=cz*cy*sx-sz*sy*cx,y=cz*sy*cx+sz*cy*sx,z=sz*cy*cx-cz*sy*sx;
 const q=d.mocap_quat,l=i*4;q[l]=w;q[l+1]=x;q[l+2]=y;q[l+3]=z;
 const u=d.mocap_pos,r=i*3;
 u[r]=p[0]+.206*(x*z+w*y);u[r+1]=p[1]+.206*(y*z-w*x);u[r+2]=p[2]+.103*(1-2*(x*x+y*y));
 d.ctrl[i*4]=a.grip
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
function advance(){
 stepMotion();tick++;
 if(tick%10===0)observe()
}
