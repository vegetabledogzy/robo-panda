// The referee only observes physics. No pose, target or contact is sent back to either controller.
function initialStats(){
 return {moves:0,begin:performance.now(),lifts:0,regrips:0,losses:0,recovered:0,down:false,presses:0,first:-1,stage:0,bad:'',stable:0,
  left:trial.p.slice(0,3).map((_,i)=>i).sort((a,b)=>trial.p[a][1]-trial.p[b][1]),under:[-1,-1,-1],
  props:items.map(()=>({held:false,free:0,still:0,up:false,transfer:false,raised:false,grabs:0}))}
}
function contacts(){
 const touched=items.map(()=>0);
 if(trial.k<4&&arms.every((a,i)=>a.grip<.05&&d.qpos[7+12*i]>.038))return touched;
 const c=d.contact,ids=m.geom_bodyid;
 for(let j=0;j<d.ncon;j++){
  let hit=c.get(j),a=ids[hit.geom1],b=ids[hit.geom2];hit.delete();
  let f=fingerIds.indexOf(a),g=fingerIds.indexOf(b);
  if(f>=0&&partIds[b]!=null)touched[partIds[b]]|=1<<f;
  if(g>=0&&partIds[a]!=null)touched[partIds[a]]|=1<<g
 }
 c.delete();return touched
}
function observe(){
 const st=stats,p=trial.p,v=d.qvel,x=d.qpos,hits=contacts();
 let settled=true;
 for(let [i,b] of items.entries()){
  if(!b.dynamic)continue;
  const s=st.props[i],q=b.q,j=b.v;
  s.pos=[x[q],x[q+1],x[q+2]];s.z=x[q+2]-b.z;s.upright=1-2*(x[q+4]**2+x[q+5]**2);
  const pinched=(hits[i]&3)===3||(hits[i]&12)===12;
  if(pinched)s.hand=(hits[i]&3)===3?0:1;
  if(!pinched&&s.held&&s.raised&&s.z>.03&&arms[s.hand].grip>.72&&!s.lost){
   s.lost=true;st.losses++;s.waiting=true
  }
  if(!pinched&&s.waiting&&s.free>5)s.waiting=false;
  if(pinched&&s.lost){
   if(s.waiting)st.losses--;else if(s.z>.03)st.recovered++;
   if(s.waiting||s.z>.03)s.lost=s.waiting=false
  }
  if(pinched&&!s.held&&s.free>=3){if(s.grabs&&s.up)st.regrips++;s.grabs++}
  s.held=pinched;s.free=hits[i]?0:s.free+1;
  if(pinched&&s.z>.030){
   if(!s.raised)st.lifts++;
   s.raised=s.up=s.transfer=true
  }
  if(s.free>5)s.raised=false;
  const quiet=Math.hypot(v[j],v[j+1],v[j+2])<.011&&Math.hypot(v[j+3],v[j+4],v[j+5])<.17;
  s.still=quiet&&!hits[i]?s.still+1:0;
  if(!s.still)settled=false
 }
 st.stable=settled?st.stable+1:0;
 if(trial.k>=4){observeLite(hits,x);return}
 if(trial.k===1){
  const travel=x[items[2].q];
  if(!st.down&&travel>.011){
   st.down=true;st.confirmed=hits[2]!==0;st.snapshot=st.props.slice(0,2).map(s=>s.still>=5&&Math.abs(s.z)<.004&&s.upright>.98?p.slice(0,3).findIndex(point=>dist(s.pos,point)<.022):-1)
  }
  if(st.down&&hits[2])st.confirmed=true;
  if(st.down&&travel<.0035){
   st.down=false;st.presses++;
   let snap=st.snapshot;
   if(st.stage===0)st.first=snap.indexOf(2);
   const f=st.first,other=1-f,who=st.stage===1?other:f;
   const orders=[[2,other],[2,f],[other,f]];
   if(st.presses>3)st.bad||='多按了确认钮。';
   else if(!st.confirmed||f<0||!same([snap[f],snap[other]],orders[st.stage])||!st.props[who].transfer)st.bad||='第 '+st.presses+' 次按键时，搬运顺序、提起高度或落点不符合要求。';
   else st.stage++;
   for(const s of st.props)s.transfer=false
  }
 }
 if(trial.k===2){
  let props=st.props;
  for(let i=0;i<3;i++){
   const b=props[i],u=st.under[i];
   if(dist(b.pos,p[i])>.022||b.z>.012)st.bad||='色块被移出了原位。';
   if(u<0&&st.stage<3){
    const j=props.findIndex((c,k)=>k>=3&&c.up&&c.upright>.987&&Math.abs(c.z)<.003&&c.still>=7&&dist(c.pos,b.pos)<.021);
    if(j>=0){
     if(i!==st.left[st.stage])st.bad||='盖杯时没有按从左到右的顺序。';
     st.under[i]=j;st.stage++
    }
   }else if(u>=3){
    const c=props[u];
    if(c.z>.042||dist(c.pos,b.pos)>.052){
     if(st.stage<3||i!==st.stage-3||!c.held)st.bad||='提前揭杯，或揭杯顺序不是红、绿、蓝。';
     st.under[i]=-2;st.stage++
    }
   }
  }
 }
}
function atHome(i){
 const r=3*i,x=d.site_xpos;
 return Math.hypot(x[r]-home(i)[0],x[r+1]-home(i)[1])<.052&&x[r+2]>.16&&d.qpos[i*12+7]>.036&&arms[i].grip<.075
}
function verdict(blind=false){
 if(trial.k>=4)return judgeLite();
 const s=stats,props=s.props,p=trial.p,k=trial.k;
 let reason=s.bad,score=0;
 if(!props[0].pos)return {score,reason:'场景尚未停稳。'};
 if(k===0){
  const [a,b,c]=trial.order.map(i=>props[i]),h=items[0].z;
  function layer(t,u){return t.up&&t.still>10&&t.upright>.98&&dist(t.pos,u.pos)<.016&&Math.abs(t.z-u.z-2*h)<.004}
  if(a.upright>.98&&dist(a.pos,p[trial.order[0]])<.022&&Math.abs(a.z)<.004&&layer(b,a))score=layer(c,b)?100:20;
  if(score<100)reason='按色序在底块原位堆叠，对齐每一层，松开后等它站稳。'
 }else if(k===1){
  const placed=props.slice(0,2).every((a,i)=>dist(a.pos,p[1-i])<.022&&Math.abs(a.z)<.004&&a.upright>.98);
  if(!reason&&s.stage===3&&!s.down&&s.presses===3&&placed)score=100;
  else reason||='有效确认 '+s.stage+' / 3。每次搬运后要完整按下再松开，最后让两块互换。'
 }else if(k===2){
  if(!reason)score=[0,0,0,5,15,30,100][s.stage]||0;
  if(score===100&&!props.slice(3).every(c=>Math.abs(c.z)<.004&&c.upright>.98&&props.slice(0,3).every(b=>dist(b.pos,c.pos)>.075)))score=30;
  if(score<100)reason||='需先从左到右盖好，再按红、绿、蓝揭杯，杯口朝下放回空处。'
 }else{
  const used=new Set();
  for(let c of props.slice(0,3)){
   const slot=[-1,0,1].find(j=>dist(c.pos,[p[3][0],p[3][1]+j*.09])<.0115);
   if(slot!==undefined&&c.upright>.995&&Math.abs(c.z)<.004&&c.still>12&&c.up)used.add(slot)
  }
  score=[0,20,40,100][used.size];if(score<100)reason='已插稳 '+used.size+' / 3 支。试管需要直立到底，松开后能独立站稳。'
 }
 if(score===100){
  if(s.stable<23)reason='物件尚未停稳，或指尖仍在接触物件。';
  else if(!blind&&(!atHome(0)||!atHome(1)))reason='任务物件已就位。两只夹爪还需完全张开，抬高并回到各自圆环上方。';
  if(reason)score=[20,0,30,40][k]
 }
 return {score,reason}
}
