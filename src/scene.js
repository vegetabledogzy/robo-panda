const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296,rand=(a,b)=>a+(b-a)*random();
const shuffled=a=>{a=a.slice();for(let i=a.length-1;i;i--){let j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const colors=['#f14943','#27bd88','#398afa'],labels=[bi('红',"Red"),bi('绿',"Green"),bi('蓝',"Blue")],sign=i=>i===0?-1:1;
const tasks=catalog.map(c=>[c.title,suites[c.suite]+' / '+c.group,c.rule,c.type==='classic'?bi('拖动物件并留出抓取空间。',"Drag the objects apart to leave room for grasping."):bi('保留任务的空间关系，使用随机布置切换场景。',"Shuffle to vary the layout while preserving spatial relations.")]);
let mode='boot',trial,drag=null,side=0,view=0,fine=false,clock=0,stats,arms,items,modelSource='',modelText='',tick=0;
const low=.022,high=.255,dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]),same=(a,b)=>a.every((v,i)=>v===b[i]);
const home=i=>[.066,sign(i)*.306,.206,0,0,0];
function makeTrial(k,level,shuffle=false){
 const varied=level>=2;
 const t={k,level,order:shuffle?shuffled([0,1,2]):[0,1,2],gain:level===3?[rand(.73,1.28),rand(.73,1.28),rand(.8,1.2)]:[1,1,1],
 yaw:varied?rand(-.24,.24):-.105,angle:varied?rand(.85,1.1):.948,zoom:varied?rand(.96,1.04):1,
 density:varied?rand(.84,1.24):1,mu:varied?rand(1.32,1.96):1.72,unit:varied?rand(.94,1.055):1};
 if(k>=4){liteLayout(t,shuffle);return t}
 const positions=[
 [[.188,-.161],[.056,.026],[.198,.168]],
 [[.102,-.174],[.102,.174],[.042,0],[.233,0]],
 [[.040,-.178],[.040,0],[.040,.178],[.218,-.178],[.218,0],[.218,.178]],
 [[.201,-.172],[.201,0],[.201,.172],[.028,0]]
 ];
 t.p=positions[k].map(p=>[...p]);
 if(shuffle){
  for(let n=0;n<140;n++){
   if(k===0||k===1)t.p=positions[k].map(()=>[rand(-.002,.248),rand(-.251,.251)]);
   if(k===2)t.p=[...shuffled(positions[k].slice(0,3)),...positions[k].slice(3)].map(([x,y])=>[x+rand(-.036,.036),y+rand(-.053,.053)]);
   if(k===3)t.p=[...shuffled([-.18,0,.18]).map(y=>[rand(.16,.249),y+rand(-.048,.048)]),[rand(-.008,.053),rand(-.125,.125)]];
   if(!issue(t))break;
   if(n===139)t.p=shuffled(positions[k].slice(0,3)).concat(positions[k].slice(3))
  }
 }
 return t
}
function issue(t){
 if(t.k>=4)return "";
 const p=t.p;
 for(let i=0;i<p.length;i++)for(let j=0;j<i;j++){
  const dx=Math.abs(p[i][0]-p[j][0]),dy=Math.abs(p[i][1]-p[j][1]);
  if(t.k===2&&i<3&&dy<.108)return bi('请拉开色块的左右距离，给杯子留出空间。',"Leave more space between the blocks for the cups.");
  const [a,b]=t.k===3&&i===3?[.086,.181]:t.k===2?[.116,.134]:t.k===1?[.108,.118]:[.079,.102];
  if(dx<a&&dy<b)return bi('物件太近，请稍微分开后再开始。',"Move the objects further apart before starting.")
 }
 return ''
}
const str=a=>a.map(x=>Number(x.toFixed(7))).join(' ');
// Each dynamic prop is a free rigid body. Visual-only trim has no collision.
function specs(t){
 const result=[],u=t.unit;
 function body(kind,p,z,color,dynamic=true){
  const b={kind,p,z,color,dynamic,g:[]};result.push(b);return b
 }
 function shape(b,type,size,pos,mass,color,style='solid',collide=true){
  b.g.push({type,size,pos,mass:mass*t.density,color,style,collide})
 }
 const box=(b,s,p,m,c,style,col)=>shape(b,'box',s,p,m,c,style,col);
 const cyl=(b,r,h,z,m,c,style,col)=>shape(b,'cylinder',[r,h],[0,0,z],m,c,style,col);
 if(t.k>=4){liteSpecs(t,body,box,cyl);return result}
 if(t.k<=2){
  const h=(t.k===2?.017:.025)*u;
  for(let i=0;i<(t.k===1?2:3);i++){
   const c=colors[t.k===1?i*2:i],b=body('block',i,h,c);
   box(b,[h,h,h],[0,0,0],t.k===2?.033:.055,c,'block');
   for(let j=0;j<2;j++)box(b,j?[h*.44,.0014,.00018]:[.0014,h*.44,.00018],[0,0,h+.0001],0,'#fffaf1','ink',false)
  }
 }
 if(t.k===1){
  const b=body('button',3,.036,'#ffbc22',false);
  cyl(b,.036,.009,0,.057,'#ffbb19','cap');cyl(b,.025,.0003,.0091,0,'#ffdd61','ink',false)
 }
 if(t.k===2){
  for(let i=3;i<6;i++){
   const b=body('cup',i,0,'#e2e5eb'),a=.046,r=.004,h=.026;
   for(let s of [-1,1]){
    box(b,[r,a,h],[s*(a-r),0,h],.013,'#c7d5e9','shell');
    box(b,[a-2*r,r,h],[0,s*(a-r),h],.013,'#c7d5e9','shell')
   }
   box(b,[a,a,.004],[0,0,.056],.026,'#edf2fa','shell');
   box(b,[.018,.018,.021],[0,0,.081],.014,'#617393','block');
   box(b,[.011,.0015,.00018],[0,0,.1021],0,'#f5f9ff','ink',false)
  }
 }
 if(t.k===3){
  for(let i=0;i<3;i++){
   const c=['#ff8152','#16bdb2','#9072ea'][i],b=body('tube',i,0,c);
   cyl(b,.014*u,.041,.041,.031,'#a6c8d9','tube');
   cyl(b,.0165,.003,.083,.003,'#394a69','band');
   box(b,[.018,.018,.018],[0,0,.104],.011,c,'block');
   cyl(b,.009,.0003,.1221,0,'#fff5dd','ink',false)
  }
  const rack=body('rack',3,0,'#688398',false);
  for(const s of [-1,1])box(rack,[.008,.135,.032],[s*.030,0,.032],1,'#577598','shell');
  for(let i=0;i<4;i++)box(rack,[.022,.023,.032],[0,(i-1.5)*.09,.032],1,'#839cb5','shell');
 }
 return result
}
function sceneXML(t,props,bake=false){
 let xml='';
 for(const [i,o] of props.entries()){
  const slide=o.kind==='button';
  // The web app places props in setProps(). Native MJCF also needs the initial XY.
  const xy=bake ? str(t.p[o.p]) : '0 0';
  if(slide)xml+='<body name="base'+(t.k<4?'':i)+'" mocap="true" pos="'+xy+' .036">';
  xml+='<body name="p'+i+'" '+(!o.dynamic&&!slide?'mocap="true" ':'')+'pos="'+(slide?'0 0':xy)+' '+(slide?0:o.z+.00015)+'">';
  if(o.dynamic)xml+='<freejoint/>';
  if(slide)xml+='<joint type="slide" axis="0 0 -1" range="0 .016" stiffness="520" damping="7" solreflimit=".005 1"/>';
  for(const g of o.g){
   const rgb=g.color.slice(1).match(/../g).map(v=>parseInt(v,16)/255);
   const rotation=g.angle?' quat="'+str([Math.cos(g.angle/2),0,0,Math.sin(g.angle/2)])+'"':'';
   const paint=g.style==='collision'?' group="3" rgba="0 0 0 0"':bake?' rgba="'+str(rgb)+' 1"':'';
   xml+='<geom'+paint+rotation+' type="'+g.type+'" size="'+str(g.size)+'" pos="'+str(g.pos)+'" mass="'+g.mass+'" '+(g.collide?'condim="4" friction="1 .004 .0001" solref=".005 1"':'contype="0" conaffinity="0"')+'/>'
  }
  xml+='</body>'+(slide?'</body>':'')
 }
 return modelSource.replace('_SCENE_',xml).replaceAll('1.7 .005 .0001',t.mu+' .005 .0001')
}
