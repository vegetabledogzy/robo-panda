// One row per rigid body, followed by the fixed fixtures. XY coordinates are in metres.
function liteLayout(t,mix){
 const c=catalog[t.k],type=c.type;
 const front=[.204,-.172],middle=[.204,0],right=[.204,.172];
 const slots=[front,middle,right],far=[.016,0],left=[.015,-.15],blue=[.015,.15];
 let p;
 switch(type){
 case 'gate':p=[[.026,0],[.224,0],[.125,-.08],[.125,.08]];break;
 case 'detour':p=[[.054,-.173],[.054,.173],[.067,0]];break;
 case 'turn':p=[[.12,-.16],[.12,.16]];break;
 case 'bridge':p=[[.125,-.154],[.064,.149],[.186,.149]];break;
 case 'unlock':p=[[.194,-.169],[.044,.139],[.206,.085]];break;
 case 'relay':p=[[.17,-.192],[.037,0],[.19,.186]];break;
 case 'object':case 'pair':p=[...slots,far];break;
 case 'plate':case 'stove':case 'cheese':p=[[.19,-.123],[.03,.103]];break;
 case 'cups':case 'bins':p=[[.21,.131],[.21,-.131],left,blue];break;
 case 'spatial':{
  const sets={
   center:[[.12,0],[.21,-.204],[.04,.17]],
   beside:[[.18,-.116],[.212,.197],[.02,-.107]],
   between:[[.078,0],[.214,-.123],[.078,-.183],[.078,.183]],
   cookie:[[.187,-.133],[.203,.185],[.02,.096],[.035,-.135]]
  };
  p=sets[c.relation];break;
 }
 case 'align':p=[middle,right,front,[.02,-.172],[.02,0],[.02,.172]];break;
 case 'sort':p=[[.209,-.225],[.21,.075],[.21,-.075],[.21,.225],left,blue];break;
 case 'pack':p=[[.21,-.109],[.21,.109],far];break;
 case 'press':p=[[.126,-.124],[.126,.124]];break;
 case 'pushT':p=[[.035,-.03],[.211,-.03]];break;
 case 'sweep':p=[[.025,-.11],[.025,0],[.025,.11],[.204,0]];break;
 case 'pushPlate':p=[[.24,.025],[.104,.025],[-.018,.025]];break;
 case 'lift':p=[[.141,-.094]];break;
 case 'dual':p=[[.137,0]];break;
 case 'stackTwo':p=[[.19,-.13],[.043,.092]];break;
 default:throw Error('Unknown task');
 }
 t.p=p.map(q=>q.slice());
 if(type==='press')t.sequence=mix?shuffled([0,1,+(random()<.5)]):[0,1,0];
 if(type==='object')t.others=(mix?shuffled(pantry.map((_,i)=>i).filter(i=>i!==c.pick)):[(c.pick+4)%10,(c.pick+7)%10]).slice(0,2);
 if(!mix)return;
 // Keep relational instructions true and leave clearance around both grippers.
 const shift=rand(-.029,.029),mirror=random()<.5?-1:1;
 if(c.suite===3&&!c.variant){
  const dx=rand(-.013,.013),dy=type==='gate'?rand(-.124,.124):shift;
  for(const q of t.p){q[0]+=dx;q[1]=q[1]*mirror+dy}
  if(type==='turn'||type==='relay'||type==='unlock')t.p[0][0]=rand(.081,.2);
  return;
 }
 if(['plate','stove','cheese','stackTwo','lift','press'].includes(type)){
  const slots=shuffled([rand(-.24,-.084),rand(.084,.24)]);
  t.p.forEach((q,i)=>{q[0]=rand(.022,.222);q[1]=slots[i]});
  return;
 }
 if(type==='dual'){t.p[0]=[rand(.045,.22),rand(-.073,.073)];return}
 if(['object','pair','align','sort','pack','cups','bins'].includes(type)){
   if(random()<.5)t.p.forEach(q=>q[0]=.233-q[0]);
   if(['cups','bins'].includes(type)&&random()<.5)[t.p[0],t.p[1]]=[t.p[1],t.p[0]];
 }
 if(type==='pushT'&&random()<.5)t.p.reverse();
 if(type==='pushT'||type==='pushPlate')t.p.forEach(q=>q[1]=rand(-.11,.11));
 if(['object','pair','align','sort','pack'].includes(type)){
  const n=type==='sort'?4:type==='pack'?2:3;
  t.p.splice(0,n,...shuffled(t.p.slice(0,n)));
 }
 for(const q of t.p){
  q[0]+=rand(-.009,.009);
  q[1]=(['cups','bins'].includes(type)?1:mirror)*q[1]+shift+rand(-.008,.008);
 }
 if(['pushT','pushPlate','sweep'].includes(type)){
  if(type==='sweep') t.p.slice(0,3).forEach((q,i)=>q[1]=t.p[3][1]+(i-1)*.11);
  else for(const q of t.p)q[1]=t.p[0][1];
 }
}
function liteSpecs(t,body,box,cyl){
 const def=catalog[t.k],type=def.type,W='#f5f3e6',D='#344553',M='#6aeed3';
 const bodies=[];
 const add=(kind,z,c,dyn=true)=>{const b=body(kind,idx++,z,c,dyn);bodies.push(b);return b};
 let idx=0;
 function cube(color,h=.024){
  const a=add('cube',h,color);
  box(a,[h,h,h],[0,0,0],.049,color,'block');
  box(a,[h*.49,.002,.0002],[0,0,h],0,W,'ink',false);
 }
 function food(i){
  const [, , ,color,shape]=pantry[i],stripe=[W,'#4086ee',W,'#ffcc46',W,'#ffcc46','#f3443c',W,W,'#37b96c'][i];
  const H=({box:.048,bottle:.081,carton:.075,can:.059})[shape],b=add('food',0,color);
  if(shape==='box'||shape==='carton'){
   box(b,[.025,.021,H/2],[0,0,H/2],.048,color,'block');
   box(b,[.0254,.0214,.005],[0,0,H*.53],0,stripe,'ink',false);
   box(b,[.023,.004,.0003],[0,0,H],0,stripe,'ink',false);
  }else if(shape==='bottle'){
   cyl(b,.021,.031,.031,.039,color,'solid');cyl(b,.012,.0095,.0715,.009,stripe,'cap');
   cyl(b,.0214,.003,.028,0,stripe,'ink',false);
  }else{
   cyl(b,.022,H/2,H/2,.044,color,'solid');cyl(b,.0224,.005,H*.5,0,stripe,'ink',false);
   cyl(b,.018,.0004,H,0,stripe,'ink',false);
  }
 }
 function rim(b,r,z,h,c,mass=0,n=16){
  for(let j=0;j<n;j++){
   const a=j*2*Math.PI/n;
   box(b,[.003,r*Math.tan(Math.PI/n)+.0005,h],[Math.cos(a)*r,Math.sin(a)*r,z],mass/n,c,'solid',mass>0);
   b.g.at(-1).angle=a;
  }
 }
 function bowl(color='#29313f',cup=false){
  const b=add('bowl',0,color),r=cup?.022:.026,h=cup?.059:.044;
  cyl(b,r+.002,.004,.004,.026,color,'solid');
  rim(b,r,(h+.008)/2,(h-.008)/2,color,.027);
  rim(b,r,h,.0015,cup?'#47778a':'#b8d4e0');
 }
 function basket(color='#b4c5d3',wide=.122){
  const b=add('box',0,color,false);
  box(b,[.069,wide,.003],[0,0,.003],1,color,'shell');
  for(const s of [-1,1]){
   box(b,[.004,wide,.009],[s*.065,0,.015],1,color,'shell');
   box(b,[.061,.004,.009],[0,s*(wide-.004),.015],1,color,'shell');
  }
 }
 function plate(){
  const b=add('plate',0,W,false);cyl(b,.066,.004,.004,1,W,'solid');
  rim(b,.06,.009,.001,'#86bdd7');
 }
 function burner(){
  const b=add('stove',0,D,false);
  box(b,[.056,.075,.017],[0,0,.017],1,D,'shell');
  cyl(b,.047,.001,.035,1,'#1c2d36','solid');
  rim(b,.04,.0365,.0006,'#ff9966');
 }
 const target=()=>add('mark',0,M,false);
 function mark(b,w,h,x=0,y=0,color=M){
  box(b,[w,h,.0002],[x,y,.0003],0,color,'ink',false);
 }
 function zone(w,h,color=M){
  const b=target();
  for(const a of [-1,1]){mark(b,w,.0018,0,a*h,color);mark(b,.0018,h,a*w,0,color)}
 }
 // Only the props differ from these tasks' existing templates.
 switch(def.variant&&type!=='pair'?def.id:type){
 case 'condiments':
  food(2);food(4);basket(colors[1],.075);basket(colors[0],.075);break;
 case 'place-setting':
  bowl();bowl('#ffc92f',true);plate();plate();break;
 case 'tea-clear':
  bowl(W,true);bowl('#ffc92f',true);basket();break;
 case 'shape-sort':
  for(let i=0;i<2;i++)cyl(add('can',0,W),.019,.019,.019,.047,W,'solid');
  cube(W,.019);cube(W,.019);basket('#ffcb3b',.103);basket(colors[1],.103);break;
 case 'shelf':
  for(const i of [0,5,8])food(i);
  for(const i of [0,5,8])zone(.037,.037,pantry[i][3]);break;
 case 'gate':case 'detour':{
  cube('#ff952e',.021);zone(.04,.04);
  const post=(w,h)=>box(add('obstacle',0,D,false),[w,h,.029],[0,0,.029],.5,'#93a8b9','shell');
  if(type==='gate'){post(.016,.019);post(.016,.019)}else post(.077,.016);
  break;
 }
 case 'turn':case 'bridge':{
  const beam=type==='bridge',length=beam?.093:.068;
  const b=add('beam',.02,'#ffaf30');
  box(b,[length,.018,.02],[0,0,0],.068,b.color,'block');
  for(const s of [-1,1])box(b,[.003,.017,.0003],[s*(length-.012),0,.02],0,W,'ink',false);
  if(beam)for(let i=0;i<2;i++){
   box(add('pier',0,D,false),[.020,.045,.031],[0,0,.031],.28,'#88b6c7','shell');
  }else zone(.028,.078);
  break;
 }
 case 'relay':case 'unlock':{
  cube(colors[2]);
  const block=(c,h)=>{const b=add('stage',0,c,false);
   box(b,[.052,.053,h/2],[0,0,h/2],.3,c,'shell');
   box(b,[.014,.002,.0003],[0,0,h+.0001],0,W,'ink',false)};
  if(type==='unlock'){
   block('#29c9ae',.073);
   const b=add('button',.036,'#ffcb3b',false);
   cyl(b,.038,.01,0,.057,b.color,'solid');cyl(b,.022,.0005,.0101,0,W,'ink',false);
  }else{block('#ffd150',.022);block('#29c9ae',.045)}
  break;
 }
 case 'object':food(def.pick);t.others.forEach(food);basket();break;
 case 'pair':def.pair.forEach(food);food(8);basket();break;
 case 'spatial':bowl();bowl();plate();
  if(def.relation==='cookie')box(add('cookie',0,'#e8873a',false),[.044,.054,.031],[0,0,.031],1,'#e8873a','shell');
  if(def.relation==='between')cyl(add('ramekin',0,'#a0694f',false),.039,.024,.024,1,'#a0694f','solid');
  break;
 case 'plate':bowl();plate();break;
 case 'stove':bowl();burner();break;
 case 'cheese':{
  food(1);const b=add('dish',0,D,false);cyl(b,.069,.004,.004,1,D,'solid');rim(b,.066,.016,.008,D,1);break;
 }
 case 'cups':bowl(W,true);bowl('#ffc92f',true);plate();plate();break;
 case 'bins':food(7);food(5);basket(colors[2],.075);basket(colors[0],.075);break;
 case 'pushPlate':{
  const b=add('disc',0,W);cyl(b,.048,.013,.013,.065,W,'solid');rim(b,.042,.026,.001,'#88a8bc');
  rim(target(),.058,.0005,.0003,M);burner();break;
 }
 case 'press':for(const c of ['#ffc451',colors[2]]){
  const b=add('button',.036,c,false);
  cyl(b,.038,.01,0,.057,c,'solid');cyl(b,.025,.0005,.0102,0,W,'ink',false);
 }break;
 case 'align':colors.forEach(c=>cube(c));colors.forEach(c=>zone(.037,.037,c));break;
 case 'sort':for(const i of [0,0,2,2])cube(colors[i],.019);
  basket(colors[0],.103);basket(colors[2],.103);break;
 case 'pack':cyl(add('can',0,'#ffcf35'),.021,.028,.028,.048,'#ffcf35','solid');cube(colors[2],.021);basket();break;
 case 'sweep':colors.forEach(c=>cube(c,.017));zone(.048,.154);break;
 case 'pushT':{
  const b=add('tee',.017,'#be8aff');
  box(b,[.016,.078,.017],[-.031,0,0],.058,b.color,'block');
  box(b,[.04,.017,.017],[.025,0,0],.05,b.color,'block');
  const a=target();mark(a,.018,.08,-.031);mark(a,.041,.019,.025);
  break;
 }
 case 'lift':cube(colors[0]);break;
 case 'stackTwo':cube(colors[0]);cube(colors[1]);break;
 case 'dual':{
  const b=add('tray',0,D);box(b,[.061,.103,.006],[0,0,.006],.061,'#79a5b4','shell');
  for(let j=0;j<2;j++){
   const s=sign(j);
   box(b,[.021,.031,.005],[0,.118*s,.01],.012,D,'shell');
   box(b,[.017,.016,.026],[0,.145*s,.035],.019,j?colors[2]:colors[1],'block');
  }break;
 }
 }
 // Use flat feet for small cylinders. Smooth cylinder-to-cylinder contact can
 // oscillate between opposing normals even when the object has come to rest.
 for(const b of bodies){
  if(['button','disc'].includes(b.kind))continue;
  for(const g of [...b.g]){
   if(!g.collide||g.type!=='cylinder')continue;
   const [r,h]=g.size,z=g.pos[2];
   if((b.dynamic||b.kind==='dish'||b.kind==='plate')&&z-h>.0001)continue;
   if(b.kind==='stove'&&z<.033)continue;
   const flat=['bowl','dish','plate','stove'].includes(b.kind);
   g.collide=false;
   const v=r*(b.dynamic ? .687 : .71);
   box(b,[v,v,h],[0,0,z],0,g.color,'collision',true);
   if(!flat)cyl(b,r,h-.001,z+.001,0,g.color,'collision',true);
  }
 }

}

// The referee sees contacts and object state. No part of this feedback drives the hands.
function observeLite(hits,x){
 const t=catalog[trial.k].type,a=stats.props[0];
 if(t==='bridge'){
  const both=supportedBy(a,1)&&supportedBy(a,2);
  stats.bridgeStill=both&&a.still&&!a.rest.includes(-1)?(stats.bridgeStill||0)+1:0;
  return;
 }
 if(t==='gate'||t==='detour'){
  if(a.z>.012)stats.bad=bi('必须沿桌面移动。',"Keep the object on the table.");
  // Interpolate the actual crossing, not a visit to a strip near the barrier.
  const gate=t==='gate',axis=gate?0:1,across=1-axis;
  const center=trial.p[2],from=stats.previousBlock||trial.p[0],to=a.pos;
  const u=from[axis]-center[axis],v=to[axis]-center[axis];
  if((u<0&&v>=0)||(u>0&&v<=0)){
   const x=from[across]+(to[across]-from[across])*u/(u-v);
   if(gate){
    if(x>Math.min(center[1],trial.p[3][1])&&x<Math.max(center[1],trial.p[3][1]))stats.crossed=true;
    else stats.bad=bi('没有从门内穿过。',"The block missed the gate.");
   }else if(Math.abs(x-center[0])>items[2].g[0].size[0])stats.crossed=true;
  }
  stats.previousBlock=to.slice(0,2);
 }
 if(t==='unlock'){
  const travel=x[items[2].q];
  if(!stats.presses&&(dist(a.pos,trial.p[0])>.014||a.z>.012))stats.bad=bi('按钮释放前物件已移动。',"The object moved before the button was released.");
  if(!stats.down&&travel>.011){
   if(stats.presses)stats.bad||=bi('重复按下了黄钮。',"The yellow button was pressed more than once.");
   stats.down=true;stats.confirmed=false
  }
  if(stats.down&&hits[2])stats.confirmed=true;
  if(stats.down&&travel<.0035){
    stats.down=false;stats.presses++;
    if(!stats.confirmed||stats.presses>1)stats.bad=bi('按键次数或接触不符。',"Invalid press count or contact.");
  }
 }
 if(t==='relay'){
  if(!stats.stage&&a.still>=15&&pickedUp(a)&&supportedBy(a,1)&&dist(a.pos,trial.p[1])<.025&&Math.abs(a.z-.022)<.004)stats.stage=1;
  if(stats.stage===1&&a.held&&!a.rest.length&&a.z>.023)stats.stage=2;
 }
 if(t==='press'){
  for(let i=0;i<2;i++){
   const h=stats.props[i],down=x[items[i].q];
   if(down>.011&&!h.down){h.down=true;h.valid=!!hits[i]}
   if(h.down&&hits[i])h.valid=true;
   if(down<.0035&&h.down){
    h.down=false;
    if(!h.valid||i!==trial.sequence[stats.presses]||stats.props[1-i].down)stats.bad=bi('按键顺序或次数有误。',"Incorrect button order or count.");
    stats.presses++;
   }
  }
  return;
 }
 if(t==='lift'||t==='dual'){
  const ok=t==='dual'?hits[0]===15&&stats.handleMask===15&&a.upright>.988&&a.z>=.060:a.held&&a.z>=.080;
  const j=items[0].v,v=d.qvel;
  stats.hold=ok&&!a.rest.length&&Math.hypot(v[j],v[j+1],v[j+2])<.018&&Math.hypot(v[j+3],v[j+4],v[j+5])<.20?(stats.hold||0)+1:0;
 }
 for(const [i,b] of items.entries()){
  if(!b.dynamic)continue;
  const s=stats.props[i];
  if((t==='pushT'||t==='pushPlate'||t==='sweep')&&s.z>.012)stats.bad=bi('物件被抬离了桌面。',"The object left the table.");
  if(((t==='spatial'&&i===1)||(t==='object'&&i>0)||(t==='pair'&&i===2)||(t==='stackTwo'&&i===1))&&
   (dist(s.pos,trial.p[i])>.023||s.z>.015||s.upright<.94))stats.bad=bi('需要留在原位的物件发生了移动。',"An object that should stay in place moved.");
 }
}
// Older saved attempts only recorded the 3 cm lift flag.
function pickedUp(a){return a.picked??a.up}
function judgeBridge(a){
 const fail=(zh,english,score=0)=>({score,reason:bi(zh,english)});
 if(a.robot||a.held)return fail('机械臂仍在接触横梁。','The arm is still touching the beam.');
 if(a.rest.includes(-1))return fail('横梁仍接触桌面。','The beam is touching the table.');
 const count=Number(!!supportedBy(a,1))+Number(!!supportedBy(a,2));
 if(count===0)return fail('两个桥墩均未承重。','Neither pier is supporting the beam.');
 if(count===1)return fail('仅一个桥墩承重。','Only one pier is supporting the beam.');
 if(!a.still||!(stats.bridgeStill>=23&&stats.stable>=23)){
  return fail('两墩已承重，但松手后尚未持续稳定。','Both piers bear weight, but the released beam has not stayed stable.',75);
 }
 return {score:100,reason:''};
}
function judgeLite(){
 const c=catalog[trial.k],t=c.type,p=trial.p,s=stats.props;
 if(stats.bad)return {score:0,reason:stats.bad};
 if(t==='press'){
  const n=trial.sequence.length;
  const pass=stats.presses===n&&!s.some(h=>h.down||h.robot);
  return {score:pass?100:Math.min(75,Math.floor(75*stats.presses/n)),reason:pass?'':bi('按键序列未完成。',"Button sequence incomplete.")};
 }
 if(c.holding){
  const pass=stats.hold>=25&&s[0].rest.length===0;
  return {score:pass?100:0,reason:pass?'':bi('提交时未保持稳定夹持或高度不足。',"The grip was unstable or the object was too low at submission.")};
 }
 if(!s[0].pos)return {score:0,reason:bi('尚未初始化。',"Not initialized.")};
 if(t==='bridge')return judgeBridge(s[0]);
 // An outcome-only goal must not require a particular lift trajectory.
 const ready=(i,z=0)=>(items[i].kind==='cube'||s[i].upright>.975)&&Math.abs(s[i].z-z)<.004&&s[i].still>=12;
 const at=(i,j,z=.008,r=.033)=>ready(i,z)&&supportedBy(s[i],z>0?j:-1)&&dist(s[i].pos,p[j])<r;
 const inside=(i,j)=>{
  const bin=items[j],floor=bin.g[0];
  // Use the actual inside faces. A wall, another prop or the rim alone
  // cannot satisfy the floor height and upward support tests.
  const xWall=bin.g[1],yWall=bin.g[2];
  const inBounds=(wall,axis)=>Math.abs(s[i].pos[axis]-p[j][axis])<Math.abs(wall.pos[axis])-wall.size[axis];
  return ready(i,floor.pos[2]+floor.size[2])&&supportedBy(s[i],j)&&inBounds(xWall,0)&&inBounds(yWall,1);
 };
 // Zone lines are visual only. Compare the rotated box footprint to the marked edges.
 const inZone=(i,j)=>{
  if(!ready(i)||!supportedBy(s[i],-1))return false;
  const dims=items[i].g[0].size,R=d.xmat,base=9*items[i].id;
  return [0,1].every(axis=>{
   const extent=dims.reduce((sum,r,k)=>sum+Math.abs(R[base+3*axis+k])*r,0);
   const side=items[j].g[axis===0?1:0];
   return Math.abs(s[i].pos[axis]-p[j][axis])+extent<=Math.abs(side.pos[axis])+side.size[axis];
  });
 };
 const onPlate=(i,j)=>at(i,j,.008,items[j].g[0].size[0]);
 let goals=[];
 switch(t){
 case 'gate':case 'detour':goals=[!!stats.crossed&&inZone(0,1)];break;
 case 'turn':{
  const j=items[0].q,q=d.qpos;
  const axisX=1-2*(q[j+5]**2+q[j+6]**2);
  goals=[pickedUp(s[0])&&at(0,1,0,.013)&&Math.abs(axisX)<.14];break;
 }
 case 'unlock':goals=[stats.presses===1&&!stats.down&&!s[2].robot,stats.presses===1&&pickedUp(s[0])&&at(0,1,.073,.024)];break;
 case 'relay':goals=[stats.stage>=1,stats.stage===2&&at(0,2,.045,.024)];break;
 case 'object':goals=[pickedUp(s[0])&&inside(0,3)];break;
 case 'pair':goals=[inside(0,3),inside(1,3)];break;
 case 'spatial':goals=[onPlate(0,2)];break;
 case 'plate':goals=[pickedUp(s[0])&&at(0,1)];break;
 case 'cheese':goals=[pickedUp(s[0])&&at(0,1,.008,items[1].g[0].size[0])];break;
 case 'stove':goals=[at(0,1,.036,.022)];break;
 case 'cups':goals=[onPlate(0,2),onPlate(1,3)];break;
 case 'bins':goals=[inside(0,2),inside(1,3)];break;
 case 'pack':goals=[0,1].map(i=>(c.variant||pickedUp(s[i]))&&inside(i,2));break;
 case 'align':goals=[0,1,2].map(i=>c.id==='shelf'?at(i,i+3,0,.017):inZone(i,i+3));break;
 case 'sort':goals=[0,1,2,3].map(i=>inside(i,4+(i>>1)));break;
 case 'stackTwo':goals=[ready(0,.048)&&supportedBy(s[0],1)&&supportedBy(s[1],-1)&&dist(s[0].pos,s[1].pos)<.016&&ready(1)];break;
 case 'sweep':goals=[0,1,2].map(i=>inZone(i,3));break;
 case 'pushPlate':goals=[at(0,1,0,.017)];break;
 case 'pushT':goals=[at(0,1,0,.018)&&Math.abs(d.qpos[items[0].q+6])<.092];break;
 }
 const n=goals.filter(Boolean).length;
 let score=goals.length?Math.floor(100*n/goals.length):0;
 let reason=score===100?'':bi('就位 ',"In place ")+n+' / '+goals.length+bi('，检查目标、位置、朝向和稳定性。',". Check the target, position, orientation and stability.");
 if(score<100){
  const props=s.filter((_,i)=>items[i].dynamic);
  const gripRequired=['object','plate','cheese','turn','unlock'].includes(t)||c.id==='pack';
  if((t==='gate'||t==='detour')&&!stats.crossed)reason=t==='gate'?bi('未穿过窄门。','The block did not cross the gate.'):bi('未绕过隔板。','The block did not pass the barrier.');
  else if(t==='unlock'&&!stats.presses)reason=bi('尚未完整按放黄钮。','The yellow button was not pressed and released.');
  else if(t==='relay'&&stats.stage<2)reason=stats.stage?bi('未检测到第二次夹起。','The second pickup was not detected.'):bi('未在第一站松开放稳。','The block did not settle at the first stop.');
  else if(props.some(a=>a.robot))reason=bi('机械臂仍在接触物件。','The arm is still touching an object.');
  else if(gripRequired&&(c.id==='pack'?props.some(a=>!pickedUp(a)):!pickedUp(s[0])))reason=bi('未检测到对目标物的有效夹起。','A required pickup was not detected.');
  else if(props.some(a=>a.still<12))reason=bi('物件仍在移动或缺少支撑。','An object is moving or unsupported.');
  else if(['object','bins','sort','pack','pair'].includes(t))reason=bi('在指定容器内放稳的物件数 ','Objects settled inside the correct container ')+n+' / '+goals.length;
 }
 if(score===100&&stats.stable<23){score=75;reason=bi('松手后物件尚未停稳。',"Objects have not settled after release.")}
 return {score,reason};
}
