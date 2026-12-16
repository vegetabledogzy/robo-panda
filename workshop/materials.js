import {ceramics} from './scans.js';
import {prints} from './prints.js';


// Decorative meshes use millimetres. Their parents get the live MuJoCo geom
// transforms. Original meshes stay in the picking list and the physics is untouched.
export function studio(T,scene,table,pantry){
 const asset=ceramics(T),tex=prints(T),steel='#c2c9ce',cream='#fff8e9';
 function draw(parent,geometry,finish,x=0,y=0,z=0){
  const opt=typeof finish==='string'?{color:finish}:finish;
  const mat=new T.MeshStandardMaterial({roughness:.42,metalness:.015,envMapIntensity:.45,...opt});
  // The pinned Three.js r151 bundle uses legacy color management.
  if(opt.color&&!T.ColorManagement.enabled)mat.color.convertSRGBToLinear();
  const obj=new T.Mesh(geometry,mat);
  obj.position.set(x/1000,y/1000,z/1000);obj.castShadow=obj.receiveShadow=true;
  parent.add(obj);
  return obj;
 }
 const satin=(color,roughness=.25)=>({color,roughness,envMapIntensity:.66});
 const metal=(color=steel)=>({color,roughness:.29,metalness:.8,envMapIntensity:.96});
 function box(parent,size,center,finish,radius=0){
  const dimensions=size.map(n=>n/1000);
  if(radius){
   // Additional edge rings keep the silhouette and the flat gripping faces.
   const rounded=new T.BoxGeometry(...dimensions,6,6,6);
   const {position:p,normal:n}=rounded.attributes;
   const core=size.map(s=>s/2-radius);
   for(let j=0;j<p.count;j++){
    const a=[p.getX(j),p.getY(j),p.getZ(j)];
    const offset=a.map((v,k)=>Math.sign(v)*Math.max(0,Math.round(Math.abs(v)*6000/size[k])-1)/2);
    const d=new T.Vector3(...offset).normalize();
    p.setXYZ(j,...a.map((v,k)=>(Math.sign(v)*core[k]+radius*d.getComponent(k))/1000));
    n.setXYZ(j,d.x,d.y,d.z);
    if(finish.map)rounded.attributes.uv.setXY(j,p.getY(j)/dimensions[1]+.5,.5-p.getX(j)/dimensions[0]);
   }
   return draw(parent,rounded,finish,...center);
  }
  return draw(parent,new T.BoxGeometry(...dimensions),finish,...center);
 }
 function spin(parent,profile,finish){
  const geo=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r/1000,h/1000)),64);
  geo.rotateX(Math.PI/2);geo.rotateZ(-Math.PI/2);
  // Bake the occlusion of the foot and interior into the revolved profile.
  if(profile.some(p=>p.length===3)){
   const ao=Array.from({length:geo.attributes.position.count},(_,i)=>profile[i%profile.length][2]??1);
   geo.setAttribute('color',new T.Float32BufferAttribute(ao.flatMap(v=>[v,v,v]),3));
   finish={...finish,vertexColors:true};
  }
  return draw(parent,geo,finish);
 }
 function cyl(parent,r,z,h,finish,x=0,y=0){
  const g=new T.CylinderGeometry(r/1000,r/1000,h/1000,64);
  g.rotateX(Math.PI/2);g.rotateZ(-Math.PI/2);
  return draw(parent,g,finish,x,y,z);
 }
 function lip(parent,r,z,w,finish){
  return draw(parent,new T.TorusGeometry(r/1000,w/1000,8,64),finish,0,0,z);
 }
 function top(parent,z,r,map){
  const obj=draw(parent,new T.CircleGeometry(r/1000,64),{map,roughness:.39},0,0,z);
  obj.rotation.z=Math.PI/2;obj.castShadow=false;
 }
 function cap(parent,r,z,h,color){
  const plastic=satin(color,.35);
  const geo=new T.CylinderGeometry(r/1000,r/1000,h/1000,112);
  const v=geo.attributes.position;
  for(let j=0;j<v.count;j++){
   const x=v.getX(j),y=v.getZ(j),a=Math.atan2(x,y);
   const k=1-.029*(1-Math.cos(a*56))*.5;
   v.setXYZ(j,x*k,v.getY(j),y*k);
  }
  geo.computeVertexNormals();geo.rotateX(Math.PI/2);
  draw(parent,geo,plastic,0,0,z);
  lip(parent,r-.55,z+h/2-.24,.5,plastic);
  lip(parent,r*.75,z+h/2,.22,plastic);
 }
 function printBox(parent,i,color,w,l,h){
  for(let j=0;j<4;j++){
   const side=j%2,theta=j*Math.PI/2,dist=((side?l:w)/2+.055);
   const map=tex.pack(i,color,side?'side':'front');
   const g=new T.PlaneGeometry(((side?w:l)-2)/1000,(h-2)/1000);
   g.rotateX(Math.PI/2);g.rotateZ(theta+Math.PI/2);
   draw(parent,g,{map,roughness:.53},Math.cos(theta)*dist,Math.sin(theta)*dist,h/2).castShadow=false;
  }
  const g=new T.PlaneGeometry((l-2)/1000,(w-2)/1000);
  g.rotateZ(Math.PI/2);
  draw(parent,g,{map:tex.pack(i,color,'top'),roughness:.53},0,0,h+.055).castShadow=false;
 }
 function grocery(parent,i){
  const [,,,,shape]=pantry[i],color=tex.palette[i],tin=metal();
  if(shape==='box'||shape==='carton'){
   const carton=shape==='carton',h=carton?73:48;
   box(parent,[50,42,h],[0,0,h/2],color,1.15);
   printBox(parent,i,color,50,42,h);
   if(carton){
    for(const s of [-1,1]){
     const a=box(parent,[30,.38,.18],[13*s,0,h+.22],'#d6e5de');
     a.rotation.z=s*.72;
    }
    box(parent,[1.25,40,.45],[0,0,h+.3],cream);
    const closure=new T.Group();parent.add(closure);closure.position.set(.011,-.008,h/1000);
    cyl(closure,10,.2,.45,cream);cap(closure,8.5,1.15,1.6,i===9?'#218643':cream);
   }else box(parent,[.4,39,.18],[-16,0,h+.23],cream);
  }else if(shape==='bottle'){
   const lid=i===3?'#dea832':cream;
   spin(parent,[[0,0],[18,0],[20,1],[21,3],[21,52],[20.7,56],[19,59],[14,61.6],[11,62],[11,68],[0,68]],satin(color));
   cyl(parent,21.15,28,40,{map:tex.wrap(i,color),roughness:.42});
   for(const z of [5,51,53])lip(parent,20.75,z,.45,satin(color));
   cyl(parent,11.8,66,3,lid);cap(parent,12,74.7,12.6,lid);
  }else if(i===8){
   spin(parent,[[0,0],[18.9,0],[20.5,2],[21.8,53],[22,57],[0,57]],satin(color));
   cyl(parent,21.86,29,49,{map:tex.wrap(i,color),roughness:.36});
   lip(parent,21.5,57.8,1,cream);cyl(parent,22,58,.8,cream);
   top(parent,58.5,21.2,tex.pack(i,color,'top'));
  }else{
   cyl(parent,21.65,29.5,57,tin);
   cyl(parent,22,29.5,52,{map:tex.wrap(i,color),roughness:.5});
   for(const z of [1,58])lip(parent,21.45,z,.96,tin);
   for(const r of [17.6,18.8])lip(parent,r,58.1,.36,tin);
   cyl(parent,9,58.09,.16,metal('#7c8287'),-4);
   const tab=lip(parent,5.6,58.55,.72,metal('#eef3f5'));tab.scale.x=1.56;tab.position.x=.004;
   cyl(parent,1.7,58.6,.7,tin);
  }
 }
 function china(parent,b){
  const kind=b.kind,cup=kind==='bowl'&&b.g[0].size[0]<.026;
  if(cup||kind==='plate'||kind==='ramekin'){
   const wood=kind==='ramekin',{geo,map}=asset(cup?'cup':wood?'wood':'plate');
   draw(parent,geo,{map,color:cup&&b.color==='#ffc92f'?'#ffcc69':'#ffffff',roughness:wood?.49:.225,envMapIntensity:wood?.33:.57});
   return;
  }
  if(kind==='disc'){
   spin(parent,[[0,2],[28,2],[29,.1],[33,.1],[34,3,.5],[40,5,.72],[46,10],[47.7,14],[48,24],[47.6,26],[46,26.5],[44,25],[42,18],[39,13],[35,10],[29,9],[0,9]],satin('#f4f1e8'));
   lip(parent,47.7,24.9,.48,satin('#356283'));return;
  }
  const dish=kind==='dish';
  const r=dish?69:29,h=dish?24:44;
  const foot={color:'#a4967f',roughness:.83};
  const profile=dish?[[0,.8],[40,.8],[42,0],[45,0],[46,2,.52],[56,4,.64],[62,7,.84],[67,14],[69,22],[68.7,24],[67.4,24.5],[65,24],[64,22],[62,16,.8],[60,12,.68],[53,9,.68],[42,8,.76],[0,8,.82]]:
   [[0,1.9],[13.4,1.9],[14.5,.5],[16.6,.5],[17.3,1.8,.48],[17.7,3,.51],[19.8,4,.61],[22,5.2,.68],
    [24.4,7.5,.74],[26.5,10.3,.8],[27.8,14.4,.92],[28.45,18],[28.76,22],[28.91,29],[29,36],[29.2,41],
    [29.1,43.2],[28.6,44],[27.9,44.36],[27.1,44.2],[26.6,43.6],[26.4,42.7],[26.1,38,.94],[25.8,30,.74],
    [25.2,23,.67],[24.2,19,.65],[22.1,14.6,.59],[19,11.7,.58],[15.3,9.7,.64],[10,8.5,.66],[0,8,.71]];
  spin(parent,profile,{map:tex.glaze,roughness:.236,metalness:.055,envMapIntensity:.52});
  lip(parent,r-(dish?1.8:1.2),h+.06,.44,satin('#a99065',.31));
  lip(parent,r+.06,h-2,.22,satin('#674b32',.33));
  if(!dish){
   lip(parent,15.6,.8,.8,foot);
   for(let j=0;j<5;j++)lip(parent,28.8+.05*j,26+j*2.75,.17,satin('#393e3e',.25));
  }
 }
 const stains={'#f14943':'#9e3929','#398afa':'#2b577c','#27bd88':'#2d6858','#be8aff':'#725679','#ff952e':'#bd6328','#ffaf30':'#b47631'};
 function fitting(group,b){
   for(const g of b.g){
    if(g.type!=='box')continue;
    const s=g.size.map(q=>q*2000),p=g.pos.map(q=>q*1000);
    const painted=stains[g.color],mark=g.style==='ink';
    const surface=mark?'#ebe6d3':painted?{map:tex.wood,color:painted,roughness:.46}:
      b.kind==='cup'?satin(g.color,.36):{color:g.color,metalness:.39,roughness:.35};
    const o=box(group,s,p,surface,Math.min(1.55,...s.map(v=>v*.2)));
    if(painted){
     const u=o.geometry.attributes.uv,po=o.geometry.attributes.position;
     for(let k=0;k<po.count;k++)u.setXY(k,.31+6*po.getX(k)+2*po.getZ(k),.34+6*po.getY(k)+6*po.getZ(k));
     o.material.color.multiply(new T.Color(1.47,2.1,3.33));
    }
   }
 }
 function decorate(group,b){
  switch(b.kind){
   case 'food':grocery(group,pantry.findIndex(row=>row[3]===b.color));break;
   case 'cookie':
    box(group,[88,108,62],[0,0,31],b.color,2);printBox(group,10,b.color,88,108,62);break;
   case 'block':case 'cube':case 'tee':case 'beam':case 'pier':case 'obstacle':case 'stage':case 'rack':case 'tray':case 'cup':
    fitting(group,b);break;
   case 'can':{
    const handle=group;group=new T.Group();handle.add(group);group.position.z=b.g[0].pos[2];
    const [r,h]=b.g[0].size.map(x=>x*1000);
    const enamel=satin(b.color==='#ffcf35'?'#ba8b29':'#efeee8',.34);
    cyl(group,r,0,h*2-1.2,enamel);if(b.color==='#ffcf35')cyl(group,r+.07,0,h*1.78,{map:tex.wrap(11,b.color),roughness:.43});for(const t of [-1,1])lip(group,r-.65,(h-.65)*t,.65,metal());
    cyl(group,r-.5,h-.35,.55,metal());lip(group,r-4,h,.28,metal());
    const tab=lip(group,r*.23,h+.2,.51,metal());tab.scale.y=1.65;
    break;
   }
   case 'stove':{
    box(group,[112,150,34],[0,0,17],satin('#293239',.28),3.5);
    cyl(group,47,35,2,metal('#373b3e'));
    for(let i=0;i<5;i++)lip(group,23+i*4,36.02,.42,satin('#b87342'));
    lip(group,40,36.2,.61,satin('#d89560'));
    for(let i=0;i<2;i++)cyl(group,4,34,.3,i?'#b94a33':'#d2ccc2',38,54-110*i);
    break;
   }
   case 'button':{
    const r=b.g[0].size[0]*1000,c=b.color==='#398afa'?'#285d87':'#d39620';
    cyl(group,r-3,-21,33,metal('#38434d'));
    cyl(group,r,0,18,satin(c));lip(group,r-1,9,1,satin(c));cyl(group,r-1,9.36,1.1,satin(c));
    lip(group,r-5,9.94,.23,satin('#674520'));
    cyl(group,r*.58,10,.3,satin('#ebe7d6'));break;
   }
   case 'ramekin':case 'dish':case 'plate':case 'bowl':case 'disc':china(group,b);break;
   case 'tube':{
    const r=b.g[0].size[0]*1000;
    cyl(group,r,41,82,{map:tex.tube,transparent:true,roughness:.16,envMapIntensity:.65});
    for(const z of [2,79])lip(group,r-.6,z,.6,satin('#c0e8ec'));
    cyl(group,16.5,83,6,metal('#626c7c'));
    box(group,[36,36,36],[0,0,104],satin(b.color,.36),2.6);
    for(const s of [-1,1])for(let j=-3;j<=3;j++){
     box(group,[.5,1.4,24],[17.97*s,j*4,104],satin(b.color));
     box(group,[1.4,.5,24],[j*4,17.97*s,104],satin(b.color));
    }
    cyl(group,10.5,122.05,.25,cream);lip(group,11.8,122,.38,satin(b.color));break;
   }
   case 'box':{
    const l=b.g[0].size[1]*2000,poly=satin(stains[b.color]||'#aeb9be',.46);
    box(group,[138,l,6],[0,0,3],poly,2.4);
    for(const s of [-1,1]){
     box(group,[8,l,23],[s*65,0,12],poly,2.6);box(group,[128,8,23],[0,s*(l/2-4),12],poly,2.6);
     box(group,[8.3,l-3,3],[s*65,0,22.4],poly,1.3);
     box(group,[128,8.3,3],[0,s*(l/2-4),22.4],poly,1.3);
     box(group,[45,1.2,4.5],[0,s*(l/2-.3),14],'#536172',.52);
    }
    for(let i=-4;i<=4;i++){
     const rib=box(group,[2,l-25,.72],[i*12,0,6.2],poly,.33);
     rib.castShadow=rib.receiveShadow=false;
    }
    break;
   }
   default:return false;
  }
  return true;
 }
 // A light oak edge, machined underframe and inset non-slip work mat.
 // Keep the contact surface at z=0, all mounting points and home rings fixed.
 const original=table.children.find(o=>o.material.map);
 const base=table.children.find(o=>o.geometry.parameters?.width===1.15);
 for(const o of [original,base]){
  table.remove(o);o.geometry.dispose();o.material.map?.dispose();o.material.dispose();
 }
 box(table,[1250,1610,61],[-50,0,-68],metal('#24333f'),12);
 box(table,[1276,1640,40],[-50,0,-21],{map:tex.wood,color:"#dfcdba",roughness:.48},9);
 const surface=new T.Shape();
 surface.moveTo(-.446,-.36);surface.lineTo(.446,-.36);
 surface.quadraticCurveTo(.48,-.36,.48,-.326);surface.lineTo(.48,.326);
 surface.quadraticCurveTo(.48,.36,.446,.36);surface.lineTo(-.446,.36);
 surface.quadraticCurveTo(-.48,.36,-.48,.326);surface.lineTo(-.48,-.326);
 surface.quadraticCurveTo(-.48,-.36,-.446,-.36);
 const topGeo=new T.ShapeGeometry(surface),uv=topGeo.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/.96+.5,uv.getY(i)/.72+.5);
 const pad=draw(table,topGeo,{map:tex.mat,roughness:.86,envMapIntensity:.24},22,0,-.12);
 pad.rotation.z=Math.PI/2;pad.castShadow=false;
 for(const light of scene.children)if(light.isDirectionalLight){
  light.intensity=light.castShadow?1.18:.81;
  if(light.castShadow){light.shadow.bias=-.00008;light.shadow.normalBias=.00038}
 }
 scene.add(new T.HemisphereLight(0xfff7ef,0xbcc6ce,.47));
 scene.background.set('#b4c5ce');
 const shadows=[];
 function finish(items,m,parts){
  const lookup=new Map(parts);
  shadows.length=0;
  for(const b of items){
   const id=m.body_geomadr[b.id],anchor=lookup.get(id);
   if(!anchor||b.kind==='mark')continue;
   const group=new T.Group();
   if(decorate(group,b)){
    // Body-local origin relative to the first (axis-aligned) render geom.
    group.position.fromArray(b.g[0].pos).negate();
    anchor.add(group);
    b.g.forEach((g,i)=>{
     const obj=lookup.get(id+i);
     if(obj){obj.material.visible=false;obj.castShadow=false}
    });
   }else{
    b.g.forEach((g,i)=>{
     const obj=lookup.get(id+i);
     if(!obj||g.style==='ink')return;
     const mat=obj.material;
     if(['block','cube','beam','tee','pier'].includes(b.kind)){
      mat.map=tex.wood;mat.color.set(g.color).convertSRGBToLinear().multiply(new T.Color(1.25,1.93,3.63));
      const {position:p,uv}=obj.geometry.attributes;
      for(let v=0;v<p.count;v++)uv.setXY(v,2*p.getX(v)+p.getY(v)+.23,p.getY(v)+1.7*p.getZ(v)+.31);
      mat.roughness=.43;mat.metalness=.02;
     }else if(b.kind==='stove'||b.kind==='rack'){
      mat.color.convertSRGBToLinear();mat.metalness=.44;mat.roughness=.32;mat.envMapIntensity=.68;
     }else{mat.roughness=.35}
    });
   }
   const bounds=new T.Box3().setFromObject(group);
   const size=bounds.isEmpty()?b.g[0].size.map(v=>v*2):bounds.getSize(new T.Vector3()).toArray();
   const x=size[0],y=size.length===3?size[1]:x;
   const shade=new T.Mesh(new T.PlaneGeometry(x*1.54,y*1.54),new T.MeshBasicMaterial({
    map:tex.soft,transparent:true,depthWrite:false,color:0x121416,toneMapped:false
   }));
   anchor.parent.add(shade);shadows.push({b,shade});
  }
 }
 finish.shade=d=>{
  for(const {b,shade} of shadows){
   const i=b.id*3,j=i*3,dz=Math.max(0,d.xpos[i+2]-b.z);
   shade.position.set(d.xpos[i],d.xpos[i+1],.00003);
   shade.rotation.z=Math.atan2(d.xmat[j+3],d.xmat[j]);
   shade.material.opacity=.49*Math.exp(-dz*52);
   shade.visible=dz<.08;
  }
 };
 finish.decorate=decorate;return finish;
}

