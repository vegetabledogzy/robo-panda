// All playback uses the same velocity-limited commands as dragging.
export function example(s){
 const t=s.task;
 const points=[],key=(dt,...a)=>points.push([(points.at(-1)?.[0]||0)+dt,...a]);
 key(0,...t.start,t.yaw??-36);
 if(s.id==='pour'){
  // Unscored playback sends the same position, closure and roll commands as the UI.
  const start=s.time,arm=s.arms[0]
  const hand=s.rig.id.split('-').at(-1),ur=s.rig.id.startsWith('ur5e')
  // Fingertip offsets in mm, closure, then the initial wrist offset from the receiver.
  const [dx,dy,dz,grip,off]=({
   dex3:[0,14,-5,1,28],
   dex5:[0,6,6,1,14],
   leap:[0,12,-7,.55,ur?5:12],
   allegro:ur?[-10,4,-3,1,15]:[0,4,-5,1,15]
  })[hand]||[0,0,0,1,t.ml<90?34:25]
  const x=.114+dx*.001,y=-.135+dy*.001,z=.124+dz*.001
  const stopAt=t.ml-(t.amount==='full'?11:t.ml>100?24:15)
  let returning=null,adjustX=0,adjustY=0
  return ()=>{
   const time=s.time-start
   const ramp=(a,b)=>{const u=Math.max(0,Math.min(1,(time-a)/(b-a)));return u*u*(3-2*u)}
   const approach=ramp(.05,.78),lower=ramp(.88,1.55),lift=ramp(2.4,3.3),move=ramp(3.45,5.45)
   arm.grip=time>=1.75?grip:0
   if(hand==='allegro'&&arm.grip&&!arm.angles){
    arm.angles={}
    for(const ax of s.rig.groups[0].axes){
     const add=/^(ff|mf|rf)j[12]$/.test(ax.name)?10:/^thj[23]$/.test(ax.name)?40:0
     if(add)arm.angles[ax.name]=ax.close+add*Math.PI/180
    }
   }
   if(returning===null&&(s.volume>=stopAt||s.volume>=t.minMl&&s.flow<4))returning=time
   // Only in this unscored example, trim the wrist position using the stream trajectory.
   const a=s.drops.at(-1)
   if(a&&returning===null&&time>6.7){
    const [cx,cy,cz]=s.cup.rim
    const flight=(a.vz+Math.sqrt(a.vz*a.vz+19.62*Math.max(0,a.z-cz)))/9.81
    const shift=(u,d)=>Math.max(-.036,Math.min(.036,u+Math.max(-.00016,Math.min(.00016,d*.013))))
    adjustX=shift(adjustX,cx-a.x-flight*a.vx)
    adjustY=shift(adjustY,cy-a.y-flight*a.vy)
   }
   const tilt=(t.ml<90?55:68)*ramp(5.65,6.95)*(returning===null?1:1-ramp(returning,returning+.95))
   s.command(t.start[0]+(x-t.start[0])*approach+((t.cx??.13)-x)*move+adjustX,
    t.start[1]+(y-t.start[1])*approach+((t.cy??.104)-off*.001-y)*move+adjustY,
    t.start[2]+(z-t.start[2])*lower+(.24-z)*lift,tilt)
   return (returning!==null&&time>returning+2.1)||time>19
  }
 }
 if(s.id==='fold'){
  const r=t.half||.15,y=-(t.width||.105);
  for(let i=1;i<=90;i++)key(.033,.114+(t.half?r:.136)*Math.cos(i*Math.PI/90),y,.024+r*Math.sin(i*Math.PI/90));
 }else if(s.id==='insert'){
  const x=t.ix??.131,y=t.iy??.052;
  key(1.6,x,y,.18,0);key(.35,x,y,.18,0);key(.96,x,y,.091,0)
 }else if(s.id==='drawer'){
  const x=(t.opening||.149)+.107,y=t.shift||0;
  key(.9,x,y,.066);key((x-.099)/.083,.099,y,.066);key(.35,.099,y,.066);key(.84,.22,y,.066)
 }else if(s.id==='wipe'){
  key(.62,.002,-.22,.10);key(.42,.002,-.22,.033);
  let y=-.22;
  for(let x of [.002,.058,.114,.17,.226,.27]){
   const low=t.id==='wipe'&&x>.12?-.024:-.22,high=t.id==='wipe'?.157:.22
   key(.28,x,y<0?low:high,.033);y=y<0?high:low;key(2.28,x,y,.033);
  }
  key(.3,.27,y,.10)
 }else{
  const path=s.path.slice(),h=s.id==='ink'?.036:.057;
  if(!['arc','wave','spiral'].includes(t.id))path.push(path[0]);
  key(.91,...path[0],.10);key(.43,...path[0],h);
  key(.15,...path[0],h,0,true);
  for(let i=1;i<path.length;i++)key(Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])/.152,...path[i],h,0,true);
  key(.21,...path.at(-1),h,0,true);key(.35,...path.at(-1),.11)
 }
 let i=0;
 return ()=>{
  while(i+1<points.length&&s.time>=points[i+1][0])i++;
  const p=points[i],q=points[i+1]||p,f=(s.time-p[0])/(q[0]-p[0]||1);
  if(s.id==='fold'&&s.time>3.32){
   if(s.cloth.held[0])s.release();
   if(s.time>3.52)s.command(p[1],p[2],.15)
  }
  else s.command(...[1,2,3,4].map(k=>(p[k]||0)*(1-f)+(q[k]||0)*f),!!p[5]);
  return s.time>points.at(-1)[0]+1.45
 }
}
