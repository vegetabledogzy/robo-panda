// Draped short-sleeved shirt. PBD particles remain independent of the robot state.
// The shoulder seam rests against a grippy strip. The lower corners follow measured TCPs.
export function makeShirt(task){
 const vertices=[],triangles=[],edges=[],grid={},nx=20,ny=24;
 const active=(i,j)=>j>=5&&j<=19||!task.half&&i>=1&&i<=6;
 for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
  if(!active(i,j))continue;
  const x=.114+(i-10)*(task.half||.15)/10,y=(j-12)*(task.width||.105)/7,z=.003+.00065*Math.cos(i+j)*Math.sin(.5*j);
  const q={x,y,z,a:x,b:y,c:z,x0:x,y0:y,i,j,n:vertices.length,w:i===0?.006:1};
  vertices.push(q);grid[i*100+j]=q;
 }
 function edge(a,b,k){if(a&&b)edges.push([a,b,Math.hypot(a.x-b.x,a.y-b.y),k])}
 for(let q of vertices){
  let t=q.i*100+q.j,a=grid[t+100],b=grid[t+1],c=grid[t+101];
  if(a&&b&&c){triangles.push(q.n,a.n,b.n,a.n,c.n,b.n);edge(q,c,.68);edge(a,b,.68)}
  edge(q,a,.96);edge(q,b,.96);edge(q,grid[t+200],.032);edge(q,grid[t+2],.032);
 }
 const ends=[grid[nx*100+5],grid[nx*100+19]],shoulders=[grid[5],grid[19]];
 const state={vertices,triangles,ends,shoulders,held:[true,true],lift:0,crossed:false};
 state.step=tips=>{
  const {held}=state;
  for(const q of vertices){
   const friction=q.z<.004?.28:.969;
   const x=q.x,y=q.y,z=q.z;
   q.x+=(x-q.a)*friction;q.y+=(y-q.b)*friction;q.z+=(z-q.c)*.955-.00098;
   q.a=x;q.b=y;q.c=z;
   if(q.i===0){q.x=q.x0;q.y=q.y0;q.z=.003}
  }
  for(let round=0;round<8;round++){
   for(let j=0;j<2;j++){
    let q=ends[j];q.w=held[j]?0:1;
    if(held[j]){q.x=tips[j][0];q.y=tips[j][1];q.z=tips[j][2]-.012}
   }
   for(let i=0;i<edges.length;i++){
    const [p,q,rest,k]=edges[round%2?i:edges.length-1-i];
    let x=p.x-q.x,y=p.y-q.y,z=p.z-q.z;
    let d=Math.sqrt(x*x+y*y+z*z)||1e-7,f=k*(1-rest/d)/(p.w+q.w||1);
    p.x-=p.w*f*x;p.y-=p.w*f*y;p.z-=p.w*f*z;
    q.x+=q.w*f*x;q.y+=q.w*f*y;q.z+=q.w*f*z;
   }
   for(const q of vertices){
    q.z=Math.max(q.z,q.i>10&&q.x<.117?.008:.003);
    if(!q.i){q.x=q.x0;q.y=q.y0;q.z=.003}
   }
  }
  state.lift=Math.max(state.lift,Math.min(...ends.map(a=>a.z)));
  if(held.every(Boolean)&&ends.every(q=>q.x<.065))state.crossed=true;
  state.error=Math.max(...ends.map((p,j)=>Math.hypot(p.x-shoulders[j].x,p.y-shoulders[j].y)));
  state.flat=Math.max(...vertices.map(q=>q.z));
  state.diff=vertices.reduce((s,q)=>s+Math.abs(q.x-q.a)+Math.abs(q.y-q.b)+Math.abs(q.z-q.c),0)/vertices.length;
  let hit=0,n=0;
  for(const q of vertices)if(q.i>10){
   const a=grid[(20-q.i)*100+q.j];
   if(Math.hypot(a.x-q.x,a.y-q.y)<.035)hit++;n++;
  }
  state.coverage=hit/n;
 };
 return state;
}
