import {glassLight} from './daylight.mjs'
import {depthFor,vessels} from './pour.mjs';
// Rendering only. Volumes, hits, tool poses and spill still come from the task.
export function liquid({T,s,renderer,scene,cam,tool,put,r,x,y,daylightOn}){
 const vec=(...a)=>new T.Vector3(...a), tau=Math.PI*2;
 const under=new T.WebGLRenderTarget(4,4,{depthBuffer:true}),viewport=new T.Vector2(),windowOrigin=new T.Vector2();
 const axis=vec(),center=vec(x,y,.009),clock={value:0},drive={value:0};
 const materials=Array.from({length:7},(_,k)=>new T.ShaderMaterial({
  uniforms:{under:{value:under.texture},viewport:{value:viewport},windowOrigin:{value:windowOrigin},kind:{value:k},axis:{value:axis},center:{value:center},when:clock,strength:drive},
  depthWrite:k===2,transparent:true,side:T.DoubleSide,
  vertexShader:`varying vec3 N,P;varying vec2 tex;
    void main(){vec4 p=modelMatrix*vec4(position,1.);P=p.xyz;N=mat3(modelMatrix)*normal;
    tex=uv;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`uniform sampler2D under;
uniform vec2 viewport,windowOrigin;
uniform float kind;
uniform float when;
uniform float strength;
uniform vec3 axis;
uniform vec3 center;
varying vec3 P,N;
varying vec2 tex;
float band(float x,float a,float w,float blur) {
 return 1.-smoothstep(w,w+blur,abs(x-a));
}
${daylightOn?glassLight():`vec3 studio(vec3 r) {
 float h=r.z;
 vec3 base=mix(vec3(.034,.053,.067),vec3(.57,.58,.55),smoothstep(-.32,.50,h));
 base=mix(base,vec3(.64,.43,.28),1.-smoothstep(-.43,-.24,h));
 float right=band(r.y,.78,.070,.055)*(1.-smoothstep(.12,.7,r.x));
 float left=band(r.y,-.62,.136,.043)*smoothstep(-.24,.12,r.z);
 float strip=band(r.x,.57,.029,.015)*smoothstep(-.31,.05,h);
 float rail=band(r.y,.23,.016,.015)*smoothstep(-.6,-.07,-r.x);
 float key=band(r.x,-.55,.19,.08)*band(r.z,.72,.19,.09);
 float dark=band(r.y,.53,.115,.03)*smoothstep(-.58,-.17,h);
 return base*(1.-dark*.94)+vec3(1.,.966,.88)*(3.4*left+6.*strip+3.2*key)+vec3(.79,.93,1.)*(6.*right+7.*rail);
}`}
void main() {
 vec3 v=normalize(axis), n=normalize(N);
 if(dot(n,v)<0.) n=-n;
 vec2 uv=(gl_FragCoord.xy-windowOrigin)/viewport;
 vec2 ns=(viewMatrix*vec4(n,0.)).xy;
 float nv=clamp(dot(n,v),.0,1.);
 float f=pow(1.-nv,4.);
 vec3 refl=studio(reflect(-v,n));
 vec3 color;
 float alpha=1.;
 if(kind<.5){
  // Thin glass, the second contour and reflections are most visible at grazing angles.
  vec3 sky=studio(reflect(-v,vec3(-n.x,-n.y,n.z)));
  vec3 back=texture2D(under,clamp(uv-ns*.018,.001,.999)).rgb;
  color=mix(back*vec3(.88,.97,.96),refl+.11*sky,.12+.65*f);
  alpha=.16+.52*f+min(.39,refl.g*.138);
  ${daylightOn?`
  // Broad reflections outline the wall without hiding the water level.
  color+=.043*sky+vec3(.12,.14,.14)*band(abs(ns.x),.89,.022,.092);
  alpha+=.10*abs(ns.x);`:''}
 } else if(kind<1.5){
  // Air/water boundary with Fresnel reflections from softboxes.
  vec3 b=texture2D(under,clamp(uv-ns*.062,.002,.998)).rgb;
  vec3 pool=b*vec3(.73,.90,.94)+vec3(.009,.017,.019);
  color=mix(pool,refl*vec3(.84,.93,1.),.14+.68*f);
  color+=vec3(.01,.048,.049)+.05*max(dot(n,normalize(vec3(-1.,.1,.7))),0.);
  float gl=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.81,.33,.48)))),32.);
  color+=vec3(.47,.80,.83)*gl;
  alpha=.85;
 } else if(kind<2.5){
  // Two refractions through the moving stream, with a thin reflected edge.
  vec3 enter=refract(-v,n,.7502);
  vec3 other=normalize(n-2.*dot(n,enter)*enter);
  vec3 exitRay=refract(enter,-other,1.333);
  vec2 bent=(viewMatrix*vec4(exitRay+v,0.)).xy;
  vec3 b=texture2D(under,clamp(uv+bent*vec2(.118,.15),.003,.997)).rgb;
  vec3 l=studio(exitRay);
  float stripe=band(nv,.815,.031,.061)+band(nv,.42,.038,.05);
  float flutter=.5+.5*sin(P.z*970.+when*25.+sin(P.z*421.+when*19.)*2.+n.x*5.);
  vec3 light=mix(b,vec3(.43,.71,.81),.43+.23*flutter);
  float edge=band(nv,.47+.084*flutter,.028,.075);
  color=mix(light,vec3(.015,.043,.052),.67*edge+.42*stripe);
  color=mix(color,refl,.077+.64*f);
  color+=vec3(.98,1.,1.)*(.89*band(nv,.947-.018*flutter,.012,.035)+.48*band(nv,.63,.018,.039));
  color*=.83+.21*flutter;
  color=mix(color,b*vec3(.9,1.,1.04),.105);
  alpha=.85;
 } else if(kind<3.5){
  // View through the water column and the far wall of the glass.
  float y=(P.z-center.z);
  vec2 off=ns*vec2(.063,.079)*(1.1-.6*nv);
  vec3 b=texture2D(under,clamp(uv-off,.002,.998)).rgb;
  vec3 tr=studio(normalize(-v+vec3(2.25*ns.x*ns.x,.3*ns.x,.27)));
  float c=.5+.5*cos(P.y*473.+sin(when*6.+P.z*49.)*.58+P.z*79.);
  color=b*vec3(.69,.86,.91)+.052*tr+vec3(.023,.046,.044)*strength*c;
  color+=vec3(.045,.085,.094)*band(nv,.61,.092,.17);
  color=mix(color,refl,.039+.53*f);
  color*=.61+.39*smoothstep(.009,.017,P.z);
  ${daylightOn?'color+=vec3(.18,.21,.23)*band(y,-.001,.00028,.00148);':'color+=.11*band(y,-.001,.00014,.0011);'}
  float thin=sin(P.y*328.+P.z*103.+strength*sin(when*4.-P.z*107.))*.5+.5;
  float floorLight=1.-smoothstep(.007,.024,P.z);
  color+=vec3(.096,.15,.14)*floorLight*pow(thin,2.);
  color+=vec3(.31,.39,.42)*band(nv,.80+.055*thin,.005,.043)*floorLight;
  alpha=.91;
 }else if(kind<4.5){
  color=.28*refl+vec3(.009,.021,.027)+vec3(.71,.92,1.)*(f+.91*pow(max(.0,dot(n,normalize(vec3(1.,-.52,.74)))),16.));
  alpha=.89;
 }else if(kind<5.5){
  vec3 b=texture2D(under,clamp(uv-ns*.029,.001,.998)).rgb;
  color=vec3(.023,.033,.034)+b*.41+min(refl,vec3(1.35))*(.17+.29*f)+.19*band(nv,.72,.05,.095);
  ${daylightOn?`
  // At screen resolution the rim covers just a few pixels. A broad glint
  // avoids alternating hot and dark samples as the rim moves.
  float edgeLight=.5+.5*cos(6.283185*tex.y+.7);
  color=b*.37+vec3(.091,.115,.118)+.091*min(refl,vec3(1.1));
  color+=vec3(.19,.21,.22)*(.5+.5*cos(12.56637*tex.x+.9))+.038*edgeLight;
  alpha=.74;`:'alpha=.69;'}
 }else{
  vec2 local=tex*2.-1.;
  float phi=atan(local.y,local.x);
  float dist=length(local)+.067*sin(5.*phi)+.032*sin(9.*phi+3.)+.024*sin(14.*phi);
  if(dist>.85)discard;
  float border=smoothstep(.73,.85,dist);
  vec3 normal=normalize(vec3(local*border*.4,1.));
  vec3 b=texture2D(under,uv-.003*local*border).rgb;
  vec3 sheen=studio(reflect(-v,normal));
  color=b*vec3(.44,.51,.56)+sheen*(.053+.34*border)+.31*band(dist,.805,.005,.019);
  alpha=.89*(1.-smoothstep(.82,.85,dist));
 }
 gl_FragColor=vec4(color,alpha);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
}`
 }));
 function obj(g,k,order,parent=scene){
  const m=put(g,materials[k],0,0,0,parent);
  m.castShadow=m.receiveShadow=m.frustumCulled=false;m.renderOrder=order;m.layers.set(1);return m
 }
 const group=new T.Group(),origin=vec(x,y,vessels.base),frame=new T.Matrix4();
 scene.add(group);
 const cyl=(a,b,h)=>new T.CylinderGeometry(a,b,h,128,1,true).rotateX(Math.PI/2);
 const rad=z=>r*(.86+.14*(z-.005)/.093);
 const glass=obj(cyl(r,.86*r,.093),0,18);glass.position.set(x,y,.0515);
 const ring=(a,w,h,k=5,order=19)=>{
  const m=obj(new T.TorusGeometry(a,w,16,144),k,order);m.position.set(x,y,h);group.add(m);return m
 };
 ring(r-.00025,daylightOn?.00123:.00092,.098);
 ring(.86*r,.00126,.00615,5,4);
 ring(.86*r-.0012,.00075,.009,5,4);
 const floor=obj(new T.CircleGeometry(.86*r,128),0,3);floor.position.set(x,y,.0085);
 const {jugX:J,jugRadius:jr,jugBottom:jb,jugRim:jt,jugWall:jw}=vessels;
 const jrOut=jr+jw;
 const jug=obj(cyl(jrOut,jrOut,jt-jb+.006),0,18,tool);
 jug.position.set(J,0,(jt+jb-.006)/2);
 const bottom=obj(new T.CircleGeometry(jrOut,96),0,3,tool);
 bottom.position.set(J,0,jb-.004);
 for(const [z,rad,w] of [[jt,jr+jw/2,.00125],[jb-.004,jrOut-.0016,.0016],[jb,jr,.00065]]){
  obj(new T.TorusGeometry(rad,w,12,112),5,19,tool).position.set(J,0,z)
 }
 function graduations(parent,x0,y0,z0,a,b,h,depth,max){
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=768;
  const g=canvas.getContext('2d');
  g.strokeStyle='#232827';g.lineWidth=8;
  g.font='600 58px Helvetica,Arial,sans-serif';g.textAlign='left';g.textBaseline='middle';
  for(let ml=10;ml<=max;ml+=10){
   const d=depth(ml);if(d>h-.006)break;
   const z=(1-d/h)*768,w=ml%50===0?111:ml%20===0?63:38;
   g.fillStyle='#252928';g.fillRect(135-w,z-6,w+4,12);
   g.fillStyle='#f5f4ef';g.fillRect(137-w,z-3,w,6);
   if(ml%50===0){g.strokeText(String(ml),151,z);g.fillText(String(ml),151,z)}
  }
  const ink=new T.CanvasTexture(canvas);ink.encoding=T.sRGBEncoding;ink.anisotropy=4;
  const scale=put(new T.CylinderGeometry(a+.00018,b+.00018,h,48,1,true,1.00,1.24).rotateX(Math.PI/2),
    new T.MeshBasicMaterial({map:ink,transparent:true,depthWrite:false,side:T.DoubleSide}),x0,y0,z0+h/2,parent);
  scale.castShadow=scale.receiveShadow=false;scale.layers.set(1);scale.renderOrder=21
 }
 const byVolume=ml=>depthFor(r,ml);
 if(typeof s.task.amount==='number')graduations(group,x,y,.005,r,.86*r,.093,ml=>.004+byVolume(ml),300);
 const grid=(u,v)=>new T.PlaneGeometry(1,1,u,v);
 function surface(m,nu,nv,fn){
  const a=m.geometry.attributes.position;
  let k=0;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)a.setXYZ(k++,...fn(i/nu,j/nv));
  a.needsUpdate=true;m.geometry.computeVertexNormals()
 }
 // Use the solver's plane for both the liquid surface and its boundary
 // against the glass. Tilt may expose the bottom or submerge part of the lip.
 function column(parent,cx,cy,z0,z1,b,a,name){
  const side=obj(grid(112,1),3,5,parent),top=obj(grid(40,56),1,8,parent);
  const foot=obj(new T.CircleGeometry(b,96),3,4,parent);
  foot.position.set(cx,cy,z0)
  const line=obj(grid(112,1),5,10,parent),cap=obj(grid(16,20),1,9,parent);
  top.name=name+'-surface';side.name=name+'-liquid';
  const height=z1-z0,k=(a-b)/height;
  return (ml,angle,down,level,ripple)=>{
   const inverted=name==='jug'&&angle>Math.PI/2
   if(inverted)level-=height*Math.cos(angle)
   const S=Math.sin(angle),C=name==='jug'?Math.max(1e-8,Math.abs(Math.cos(angle))):Math.cos(angle),[dx,dy]=down
   const heightAt=z=>z0+(inverted?height-z:z)
   if(name==='jug')foot.position.z=heightAt(0)
   top.visible=side.visible=line.visible=ml>1e-5&&C>0;
   foot.visible=side.visible&&level>=b*S;
   cap.visible=false;
   if(!side.visible)return;
   const edge=(i,j,trace)=>{
    const q=tau*i,u=Math.cos(q),v=Math.sin(q),t=S*(dx*u+dy*v);
    const den=C-k*t;
    let z=den>0?Math.max(0,Math.min(height,(level+b*t)/den)):height;
    const start=den<0&&level+b*t<0?Math.min(height,(level+b*t)/den):0;
    z=trace?Math.max(start,z-.00056*(1-j)):start+(z-start)*j;
    return [cx+u*(b+k*z),cy+v*(b+k*z),heightAt(z)]
   }
   surface(side,112,1,(i,j)=>edge(i,j,false));
   surface(line,112,1,(i,j)=>edge(i,j,true));
   const chord=(m,l,h,n,p,cover)=>{
    m.visible=h>l;
    if(!m.visible)return;
    surface(m,n,p,(i,j)=>{
     const y=l+(h-l)*(.5-.5*Math.cos(Math.PI*j));
     const z=cover?height:Math.max(0,Math.min(height,(level+S*y)/C)),rad=b+k*z;
     const x=(2*i-1)*Math.sqrt(Math.max(0,rad*rad-y*y)),u=x*dy+y*dx,v=y*dy-x*dx;
     const dz=cover||!ripple?0:ripple(cx+u,cy+v,Math.max(0,rad-Math.hypot(x,y)));
     return [cx+u,cy+v,heightAt(Math.min(height,Math.max(0,z+dz)))]
    })
   }
   const D=b*C+k*level;
   const lo=Math.max(-a,-D/(C+k*S),S>1e-7?-level/S:-a);
   const rim=S>1e-7?(height*C-level)/S:a;
   const hi=Math.min(a,C>k*S?D/(C-k*S):a,rim);
   chord(top,lo,hi,40,56,false);
   if(rim<a)chord(cap,Math.max(-a,rim),a,16,20,true)
  }
 }
 const source=column(tool,J,0,jb,jt,jr,jr,'jug');
 const receiver=column(group,x,y,.009,.098,rad(.009)-vessels.wall,r-vessels.wall,'cup');
 const jet=obj(grid(20,36),2,7);jet.name='stream';
 const ball=new T.SphereGeometry(1,14,10),beads=[],pools=[],bubbles=[];
 function bead(list,i,k,parent=scene){return list[i]??=obj(ball,k,11,parent)}
 group.add(glass,floor);
 let prevTime=-1,impact=-1,prevFill=0,hitX=x,hitY=y;
 const sat=u=>Math.max(0,Math.min(1,u));
 function update(){
  const {time:t,tilt,volume,drops}=s;
  if(t<prevTime||s.ticks===0){impact=-1;prevFill=0;hitX=x;hitY=y}
  prevTime=t;clock.value=t;
  const m=s.cup.matrix,base=s.cup.base;
  frame.set(m[0],m[1],m[2],0,m[3],m[4],m[5],0,m[6],m[7],m[8],0,0,0,0,1);
  group.quaternion.setFromRotationMatrix(frame);
  group.position.set(...base).sub(origin.clone().applyQuaternion(group.quaternion));
  const local=p=>group.worldToLocal(p.clone());
  const H=byVolume(volume),h=.009+H,R=rad(h)-vessels.wall;center.z=base[2]+h-vessels.base;
  source(s.remaining,tilt*Math.PI/180,s.downhill,s.level);
  for(const list of [beads,bubbles,pools])for(const o of list)o.visible=false;
  for(const [i,[px,py,ml]] of s.splats.entries()){
   const wet=pools[i]??=obj(new T.PlaneGeometry(2,2),6,1);
   wet.position.set(px,py,.00026);wet.rotation.z=i*2.4;
   const spread=Math.sqrt(ml*1e-6/(.0028*Math.PI));
   wet.scale.set(spread*1.35,spread*1.07,1);wet.visible=true
  }
  if(volume>prevFill)impact=t;
  prevFill=volume;
  const A=sat(1-(t-impact)*2.4)*sat(H/.003);
  drive.value=A;
  const line=drops.filter(p=>!p.bead);
  const pouring=s.flow*.01>=vessels.dropMl&&line.length&&line.at(-1).born===s.ticks;
  const trace=pouring?[vec(...s.lip)]:[];
  let count=0;
  for(let i=drops.length-1;i>=0;i--){
   const p=drops[i];
   if(!p.bead&&(line.length>1||pouring))trace.push(vec(p.x,p.y,p.z));
   else{
    const o=bead(beads,count++,2);
    o.name='drop';o.position.set(p.x,p.y,p.z);
    const rad=Math.cbrt(.75*p.ml*1e-6/Math.PI);
    o.scale.set(.93*rad,.93*rad,1.16*rad);o.visible=true
   }
  }
  const first=line[0],near=first&&local(vec(first.x,first.y,first.z));
  if(near&&near.z<.116&&near.z>.087&&Math.hypot(near.x-x,near.y-y)<r-vessels.wall&&s.cup.tilt<5){
   const v=-first.vz;
   const flight=(Math.sqrt(v*v+2*vessels.gravity*Math.max(0,near.z-h))-v)/vessels.gravity;
   // Show only the continuation of a stream that is currently crossing the opening.
   if(trace.length>1)for(let j=1;j<=8;j++){
    const u=flight*j/8,p=local(vec(first.x+first.vx*u,first.y+first.vy*u,first.z+first.vz*u-vessels.gravity*u*u/2));
    const q=Math.hypot(p.x-x,p.y-y),bound=rad(Math.min(.098,p.z))-.003;
    if(q>bound){p.x=x+(p.x-x)*bound/q;p.y=y+(p.y-y)*bound/q}
    hitX=p.x;hitY=p.y;trace.push(group.localToWorld(p))
   }
  }
  jet.visible=trace.length>=2;
  if(jet.visible){
   const curve=new T.CatmullRomCurve3(trace);
   const a=jet.geometry.attributes.position;
   let k=0;
   for(let j=0;j<=36;j++){
    const v=j/36,q=curve.getPoint(v),d=curve.getTangent(v);
    const along=vec(1,0,0),across=vec().crossVectors(d,along).normalize();
    along.crossVectors(across,d).normalize();
    const p=line[Math.max(0,line.length-1-Math.round(v*(trace.length-1)))];
    const speed=Math.max(.03,Math.hypot(p.vx,p.vy,p.vz));
    const radius=Math.sqrt(p.rate*1e-6/(Math.PI*speed));
    for(let i=0;i<=20;i++){
     const u=i/20*tau,w=radius*(1+.035*Math.cos(2*u+v*28-t*15));
     const pt=q.clone().addScaledVector(along,Math.cos(u)*w).addScaledVector(across,Math.sin(u)*w);
     a.setXYZ(k++,pt.x,pt.y,pt.z)
    }
   }
   a.needsUpdate=true;jet.geometry.computeVertexNormals()
  }
  receiver(volume,s.cup.tilt*Math.PI/180,s.cup.downhill,s.cup.level,(u,v,d)=>{
   const dist=Math.hypot(u-hitX,v-hitY);
   return .00062*Math.exp(-d*1200)+A*sat(d/.004)*(
    .0013*Math.sin(dist*615-t*21)*Math.exp(-dist*37)-.003*Math.exp(-dist*dist/2.7e-5))
  });
  if(A>.01)for(let i=0;i<16;i++){
   const life=(t*(1.26+(i%9)*.12)+i*.61803)%1,th=i*2.4+life*1.5;
   const dist=.0025+.012*life*(.48+.52*(i%7)/6);
   const bx=hitX+dist*Math.cos(th),by=hitY+dist*Math.sin(th);
   if(Math.hypot(bx-x,by-y)>R-.002)continue;
   const o=bead(bubbles,i,4,group);
   o.scale.setScalar((.00042+.00071*(i%11)/10)*Math.sqrt(A)*Math.sin(life*Math.PI)**.45);
   o.position.set(bx,by,h-(1-life)*Math.min(.018,H*.68));o.visible=true
  }
 }
 let inset
 function background(camera=cam,rect){
  renderer.getDrawingBufferSize(viewport)
  windowOrigin.set(0,0)
  if(rect){
   const ratio=renderer.getPixelRatio()
   windowOrigin.set(Math.floor(rect.x*ratio),Math.floor(rect.y*ratio))
   viewport.set(Math.floor(rect.w*ratio),Math.floor(rect.h*ratio))
  }
  const scale=Math.min(.8,840/Math.max(viewport.x,viewport.y))
  const target=rect&&!rect.full?(inset??=new T.WebGLRenderTarget(4,4,{depthBuffer:true})):under
  for(const mat of materials)mat.uniforms.under.value=target.texture
  target.setSize(Math.ceil(viewport.x*scale),Math.ceil(viewport.y*scale))
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=!rect||rect.full
  axis.copy(camera.getWorldDirection(vec())).negate()
  camera.layers.disable(1)
  renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null)
  camera.layers.enable(1)
 }
 return {update,background,dispose(){under.dispose();inset?.dispose()}}
}
