// All playback uses the same velocity-limited commands as dragging.
export function example(s){
 const t=s.task;
 const points=[],key=(dt,...a)=>points.push([(points.at(-1)?.[0]||0)+dt,...a]);
 key(0,...t.start,t.yaw??-36);
 if(s.id==='pour'){
  // Example only. This position/angle sequence is excluded from submission.
  const heading=t.variant?0:10,rad=heading*Math.PI/180;
  const x=(t.cx||.13)-.085*Math.cos(rad)+.084*Math.sin(rad);
  const y=(t.cy||.104)-.085*Math.sin(rad)-.084*Math.cos(rad);
  let returning=null;
  return ()=>{
   const f=(a,b)=>{const u=Math.max(0,Math.min(1,(s.time-a)/(b-a)));return u*u*(3-2*u)};
   const u=f(.10,.81),target=t.ml||120;
   if(returning===null&&s.volume>=target*1.08-31.5)returning=s.time;
   const tilt=Math.round(76*f(1.81,2.41)*(returning===null?1:1-f(returning,returning+.46)));
   const height=Math.round(219-26*f(.96,1.23))/1000;
   s.command(t.start[0]+u*(x-t.start[0]),t.start[1]+u*(y-t.start[1]),height,tilt,false,Math.round(heading*f(1.37,1.58)));
   return (returning!==null&&s.time>returning+1.8)||s.time>10
  }
 }
 if(s.id==='fold'){
  const r=t.half||.15,y=-(t.width||.105);
  for(let i=1;i<=90;i++)key(.033,.114+(t.half?r:.136)*Math.cos(i*Math.PI/90),y,.024+r*Math.sin(i*Math.PI/90));
 }else if(s.id==='insert'){
  const x=t.ix??.131,y=t.iy??.052;
  key(1.6,x,y,.18,0);key(.35,x,y,.18,0);key(.96,x,y,.093,0)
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
