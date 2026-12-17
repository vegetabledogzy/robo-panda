// Layouts use millimetres, converted to SI at the boundary. Object shapes,
// transforms and the obstacle planner share one source of dimensions.
const sets={
 kitchen:['mug','mill','spoon','saucer','tin','jar'],
 home:['mug','book','pen','mobile','thermos','tin'],
 bench:['reel','parts','mobile','meter','driver'],
 factory:['parts','caliper','reel','driver','meter','parts'],
 lab:['samples','jar','pipette','journal','pen','jar'],
 art:['palette','rinse','brush','swatch','brush','jar'],
 laundry:['towels','peg','peg','reel','towels','peg']
}
const stock={
 wrench:['b',.102,.017,.013,.141],ratchet:['b',.092,.017,.033,.224],spanner:['b',.088,.024,.021,.213],
 mug:['c',.034,.034,.052,.138],book:['b',.066,.082,.01,.185],
 spoon:['b',.067,.013,.007,.029],pen:['b',.069,.005,.01,.013],
 towels:['b',.07,.052,.047,.18],peg:['b',.034,.006,.014,.006],
 palette:['b',.065,.041,.012,.071],brush:['b',.081,.005,.01,.01],
 swatch:['b',.054,.038,.002,.009],rinse:['c',.032,.032,.076,.126],
 samples:['b',.054,.031,.054,.135],pipette:['b',.079,.009,.018,.042],
 caliper:['b',.084,.019,.008,.097],
 mill:['c',.024,.024,.102,.13],tin:['c',.032,.032,.067,.112],
 saucer:['c',.048,.048,.017,.12],jar:['c',.029,.029,.082,.1],
 journal:['b',.065,.043,.013,.108],mobile:['b',.067,.033,.009,.153],
 reel:['c',.034,.034,.026,.073],parts:['b',.046,.032,.023,.08],
 meter:['b',.060,.033,.023,.14],driver:['b',.072,.011,.022,.062],
 thermos:['c',.03,.03,.134,.235]
}
function prop(key,i,[x,y,angle=0,z=0]){
 const [shape,a,b,h,mass]=stock[key]
 const yaw=angle*Math.PI/180
 const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw))
 const hx=shape==='c'?a+(key==='mug'?.024*s:0):a*c+b*s,hy=shape==='c'?a+(key==='mug'?.024*c:0):a*s+b*c
 return {name:'prop'+i,key,x:x*.001,y:y*.001,z:z*.001,yaw,a,b,h,mass,shape,hx,hy}
}
const apart=(a,b,gap)=>Math.abs(a.x-b.x)>a.hx+b.hx+gap||Math.abs(a.y-b.y)>a.hy+b.hy+gap
// Work out the footprints of all existing parts, including empty destinations
// and tilted tray walls, before choosing space for secondary belongings.
export function clearances(trial,items){
 return items.flatMap(b=>b.g.map(g=>{
   const [x,y]=trial.p[b.p],a=g.size[0],h=g.type==='box'?g.size[1]:a
   const c=Math.abs(Math.cos(g.angle||0)),s=Math.abs(Math.sin(g.angle||0))
   return {x:x+g.pos[0],y:y+g.pos[1],hx:c*a+s*h,hy:c*h+s*a}
 }))
}
function nearby(room,id,reserved,core){
 let seed=Array.from(id).reduce((k,x)=>Math.imul(k,31)+x.charCodeAt(0),137)
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const side=seed%2?1:-1
 const spots=[[84,206],[202,189],[10,-176],[237,-210],[136,-238],[-6,232],
   [106,274],[253,259],[-44,83],[264,-63],[23,-284],[310,-174],[319,55],
   [-87,-115],[-94,231],[353,227],[-97,-271],[315,-310],[354,-104],[125,356],[-105,11],[-68,337],[362,127],[357,-201],[360,-33],[-124,136],[-112,-212],[246,356],[171,-355],[18,-356],[-119,19]]
 const result=[],count=core?(id.startsWith('table-')?2:4+Math.floor(random()*2)):6
 const keys=sets[room]||sets.home
 for(let i=0;i<Math.min(count,keys.length);i++){
   const key=keys[i]
   for(const [u,v] of spots){
    const a=prop(key,result.length,[u+random()*29-14,v*side+random()*34-17,random()*38-19])
    if(a.h>.049&&a.x<.09&&Math.abs(a.y)>.218)continue
    if(Math.abs(a.y)+a.hy>.397||a.x-a.hx<-.156||a.x+a.hx>.412)continue
    if(reserved.some(b=>!apart(a,b,.038))||result.some(b=>!apart(a,b,.011)))continue
    if(core&&Math.abs(a.x-.125)<.115&&Math.abs(a.y)<.138)continue
    result.push(a);break
   }
 }
 return result
}
export const surroundings=(room,id,trial,items)=>nearby(room,id,clearances(trial,items),true)
export function propsFor(room,id,t={}){
 if(id==='twin')return [] // Camera frames supply the tabletop geometry.
 const at=(keys,points)=>points.map((p,i)=>prop(keys[i],i,p))
 const laid=(...rows)=>rows.map(([key,...p],i)=>prop(key,i,p))
 if(['vise-clamp','spring-test','valve-turn'].includes(id)){
  const tools=id==='vise-clamp'?['wrench','ratchet']:id==='spring-test'?['meter','driver']:['spanner','wrench']
  return laid([tools[0],116,237,-16],[tools[1],143,-259,11],['parts',310,165,6],['reel',302,-210,4])
 }
 if(id==='grasp-check'||id.startsWith('gpu'))return at(sets.bench,[[61,-297,9],[-103,-101,9],[316,264,-8],[87,315,5],[335,-204,-18]])
 if(id==='carry')return at(['mill','tin','journal','saucer','jar'],[[13,-358],[-93,125],[260,368,-6],[287,-368],[13,358]])
 if(id==='wipe'&&room==='home')return laid(['mug',224,-188,-5],['spoon',222,-264,8],['book',150,316,5],
  ['pen',-4,290,-8],['mobile',-127,74,5],['thermos',-121,-108,0])
 if(id==='ink')return laid(['palette',70,-299,-4],['rinse',-43,-292],['brush',222,-266,-2],
   ['brush',231,-296,-4],['swatch',151,296,8],['jar',4,311],['swatch',-105,83,86])
 if(id==='drawer'){
  const shift=(t.shift||0)*1000,sign=shift>0?-1:1
  const keys=sets[room]
  return at(keys,[[-46,shift-98,-5,123],[-51,shift+39,7,123],[183,248*sign,-9],
    [153,351*sign,4],[342,177*sign,3]])
 }
 if(id==='fold'&&room==='laundry')return laid(['towels',121,273,6],['peg',256,205,32],['peg',312,183,48],
    ['reel',-29,-239,0],['towels',147,-287,-5],['peg',270,-220,-19])
 const reserved=[]
 const area=(x,y,hx,hy)=>reserved.push({x,y,hx,hy})
 if(id==='pour'){
  area(.106,-.045,.161,.12);area(t.cx??.13,t.cy??.104,(t.rim||.037)+.019,(t.rim||.037)+.019)
 }else if(id==='fold')area(.114,0,(t.half||.15)+.021,(t.width||.18)+.11)
 else if(id==='seal')area(.124,0,.126,.2)
 else if(id==='insert'){
  area(t.ix??.131,t.iy??.052,.096,.123);area(.09,-.123,.045,.053)
 }else if(id==='wipe')area(.135,0,.17,.27)
 return nearby(room,t.id||id,reserved,false)
}
// A divided organizer moves with the drawer. Its contents are fixed in
// inserts. Their mass is included in the nominal drawer mass.
export function organizer(room){
 const rows=({
  home:[['journal',-64],['pen',-131],['mobile',103]],
  kitchen:[['spoon',-103],['spoon',-60],['spoon',-17],['spoon',101]],
  art:[['palette',-64],['brush',-124],['brush',91],['brush',124]],
  laundry:[['towels',-68],['peg',94],['peg',121]],
  lab:[['samples',-71],['pipette',-15],['pipette',98]],
  factory:[['caliper',-82],['parts',-16],['driver',106]]
 })[room]||[]
 return rows.map(([key,y],i)=>({...prop(key,i,[-36,y,0,17]),id:i,mounted:true}))
}
export function drawerInsert(room){
 const base='<geom type="box" size=".115 .165 .005" pos="-.05 0 .012" mass="0"/>'
 return base+organizer(room).map(({x,y,z,a,b,h})=>'<geom type="box" size="'+[a,b,h/2].join(' ')+'" pos="'+[x,y,z+h/2].join(' ')+'" mass="0"/>').join('')
}
// A ring foot, an open tapered bowl and a swept handle let small tools
// enter the ceramic cup. The proxy follows the scaled Tea Set profile.
function ceramicCup(mass){
 const part=(type,shape,m)=>'<geom type="'+type+'" '+shape+' mass="'+m+'" conaffinity="3" friction=".62 .003 .0002" solref=".006 1"/>'
 const tube=(from,to,r,m)=>part('capsule','fromto="'+[...from,...to].join(' ')+'" size="'+r+'"',m)
 const count=16
 let xml=part('cylinder','pos="0 0 .005" size=".019 .005"',mass*.32)
 for(let i=0;i<count;i++){
  const point=(j,r,z)=>[r*Math.cos(2*Math.PI*j/count),r*Math.sin(2*Math.PI*j/count),z]
  const lower=point(i,.016,.009),belly=point(i,.025,.024),lip=point(i,.032,.05)
  xml+=tube(lower,belly,.0028,mass*.24/count)+tube(belly,lip,.0025,mass*.33/count)
  xml+=tube(lip,point(i+1,.032,.05),.002,mass*.11/count)
 }
 const path=[[0,-.026,.017],[0,-.042,.025],[0,-.048,.039],[0,-.044,.045],[0,-.03,.044]]
 for(let i=1;i<path.length;i++)xml+=tube(path[i-1],path[i],.0032,.022/(path.length-1))
 return xml
}
// Compound profiles fitted in mm to the scaled tool meshes. Each part carries
// a fraction of the mass so the head shifts the centre of mass and inertia.
// Keep clearance around the narrow shafts, fork and box end.
function toolProfile(key,mass){
 let xml=''
 const mm=values=>values.map(n=>n*.001).join(' ')
 const part=(type,attrs,frac)=>{
  xml+='<geom type="'+type+'" '+attrs+' mass="'+mass*frac+'" conaffinity="3" friction=".49 .002 .0002" solref=".006 1"/>'
 }
 const block=(x,y,z,w,d,h,f)=>part('box','pos="'+mm([x,y,z])+'" size="'+mm([w/2,d/2,h/2])+'"',f)
 const rod=(a,b,r,f)=>part('capsule','fromto="'+mm([...a,...b])+'" size="'+r*.001+'"',f)
 if(key==='wrench'){
  block(3,0,3.6,152,12,6.6,.49)
  block(-77,0,3.5,14,27,7,.16)
  for(const sign of [-1,1])block(-90,sign*12,3.5,21,7,7,.08)
  const point=i=>[90+8.8*Math.cos(i*Math.PI/6),9*Math.sin(i*Math.PI/6),6.4+3*Math.cos(i*Math.PI/6)]
  for(let i=0;i<12;i++)rod(point(i),point(i+1),2.8,.19/12)
 }else if(key==='ratchet'){
  rod([-85,5.8,16.5],[37,5.8,16.5],7,.38)
  block(46,5,16.5,22,17,21,.12)
  part('cylinder','pos=".071 0 .0165" size=".016 .0165"',.50)
 }else if(key==='spanner'){
  rod([-78,-13,10.5],[14,-13,10.5],9,.31)
  block(-60,-13,10.5,21,18,21,.10)
  block(35,-7,10.5,42,29,15,.25)
  block(49,13,10.5,46,17,18,.18)
  block(62,-15,10.5,36,14,12,.16)
 }else if(key==='driver'){
  block(-49,0,11,44,19,22,.66)
  rod([-28,0,11],[3,0,11],7.6,.205)
  rod([7,0,11],[69,0,11],1.85,.12)
  block(69,0,11,6,5,2,.015)
 }
 return xml
}
export function propXML(list){
 return list.map(({name,key,x,y,z=0,yaw,shape,a,b,h,mass})=>{
  const geom=shape==='c'?'cylinder':'box'
  const size=shape==='c'?[a,h/2]:[a,b,h/2]
  const body='<body name="'+name+'" pos="'+[x,y,z+.00025].join(' ')+'" euler="0 0 '+yaw+'"><freejoint/>'
  const primitive='<geom type="'+geom+'" size="'+size.join(' ')+'" pos="0 0 '+h/2+'" mass="'+mass+'" conaffinity="3" friction=".62 .003 .0002" solref=".006 1"/>'
  return body+(key==='mug'?ceramicCup(mass):toolProfile(key,mass)||primitive)+'</body>'
 }).join('')
}
export function bindProps(mj,m,list){
 return list.map(o=>({...o,id:mj.mj_name2id(m,1,o.name)}))
}
export function attachBody(group,d,id){
 group.matrixAutoUpdate=false
 return ()=>{
  const p=d.xpos,r=d.xmat,i=id*9,j=id*3
  group.matrix.set(r[i],r[i+1],r[i+2],p[j],r[i+3],r[i+4],r[i+5],p[j+1],r[i+6],r[i+7],r[i+8],p[j+2],0,0,0,1)
  group.matrixWorldNeedsUpdate=true
 }
}
