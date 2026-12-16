// All playback uses the same velocity-limited commands as dragging.
export function example(s){
 const t=s.task;
 const points=[],key=(dt,...a)=>points.push([(points.at(-1)?.[0]||0)+dt,...a]);
 key(0,...t.start,t.yaw??-36);
 if(s.id==='pour'){
  const x=(t.cx||.13)-.085,y=(t.cy||.104)-.084;
  let end=0;
  return ()=>{
   if(!end&&s.volume>=(t.ml||120)-(27-.082*(t.ml||120)))end=s.time;
   s.command(x,y,.193,s.time>1.4&&!end?74:0);
   return end&&s.time>end+1.7||s.time>10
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
   key(.28,x,y,.033);y=-y;key(2.28,x,y,.033);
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
  if(s.id==='fold'&&s.time>3.32){if(s.cloth.held[0])s.release()}
  else s.command(...[1,2,3,4].map(k=>(p[k]||0)*(1-f)+(q[k]||0)*f),!!p[5]);
  return s.time>points.at(-1)[0]+1.45
 }
}
