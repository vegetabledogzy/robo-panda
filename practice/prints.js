// Original print artwork and tileable surface finishes. All dimensions here are pixels.
export function prints(T){
 const cache=new Map();
 function paint(key,w,h,draw,repeat=false){
  if(cache.has(key))return cache.get(key);
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');
  draw(c,w,h);
  const map=new T.CanvasTexture(canvas);
  map.encoding=T.sRGBEncoding;map.anisotropy=4;
  if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping;
  cache.set(key,map);
  return map;
 }
 function circle(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
 }
 function type(c,label,x,y,size,color,width=500){
  c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
  c.font='900 '+size+'px Arial, sans-serif';c.fillText(label,x,y,width);
 }
 const names=['SOUP','CHEESE','HERB','BBQ','KETCHUP','TOMATO','BUTTER','MILK','PUDDING','ORANGE','COOKIES'];
 const accents=['#fff7df','#1f64bb','#fffdf2','#ffce38','#fffcec','#ffce38','#d73735','#fffdf4','#fffaea','#159150','#ffe7ba'];
 const inks=['#982f15','#fff6d9','#156542','#6a2118','#be231b','#aa2111','#fff6d9','#164baa','#60258c','#fff8e7','#692910'];
 function art(c,i){
  const white='#fff8e7',green='#197c43';
  if(i===7){
   c.fillStyle=white;c.beginPath();c.moveTo(0,-94);c.bezierCurveTo(-20,-63,-72,-17,-70,15);
   c.bezierCurveTo(-66,103,66,103,70,15);c.bezierCurveTo(72,-17,20,-63,0,-94);c.fill();
   c.strokeStyle='#89cff5';c.lineWidth=10;c.beginPath();c.arc(0,15,47,.45,1.55);c.stroke();
  }else if(i===9){
   circle(c,0,0,88,'#ed620a');circle(c,0,0,80,white);
   for(let j=0;j<8;j++){
    c.rotate(Math.PI/4);c.beginPath();c.moveTo(8,3);c.arc(0,0,71,.05,.73);
    c.fillStyle=j%3?'#ff9b0c':'#ffb715';c.fill();
   }
  }else if(i===8){
   c.fillStyle='#ffe9a4';c.beginPath();c.moveTo(-52,-46);c.lineTo(52,-46);c.lineTo(76,49);
   c.quadraticCurveTo(0,85,-76,49);c.closePath();c.fill();
   c.fillStyle='#a34928';c.beginPath();c.ellipse(0,-45,54,19,0,0,7);c.fill();
   circle(c,0,-71,21,'#ef3737');
  }else if(i===1||i===6){
   c.fillStyle='#fff8c0';c.fillRect(-80,-53,160,106);
   c.fillStyle='#ffc23a';c.fillRect(-80,-13,160,66);
   if(i===1)for(const [x,y] of [[-52,12],[5,31],[53,12]])circle(c,x,y,15,'#dc841e');
  }else if(i===10){
   circle(c,0,0,84,'#854225');circle(c,0,-6,80,'#ffcf84');
   for(const [x,y] of [[-45,-20],[10,-52],[47,8],[-30,39],[0,0],[18,52]])circle(c,x,y,12,'#713423');
  }else if(i===0){
   circle(c,0,0,86,white);circle(c,0,0,68,'#de4721');
   for(let a=0;a<3;a++){c.rotate(2.094);circle(c,0,29,15,'#ffcf79')}
   circle(c,0,0,12,green);
  }else if(i===3||i===2){
   for(let a=-1;a<=1;a++){
    c.save();c.rotate(a*.7);c.fillStyle=i===2?'#e4f9ab':'#ff8226';c.beginPath();c.ellipse(0,-12,32,82,0,0,7);c.fill();c.restore();
   }
  }else{
   circle(c,0,12,80,'#a31c13');circle(c,0,4,79,'#ff4637');circle(c,-30,-18,17,'#ffaca0');
  }
  if([9,4,5].includes(i)){
   c.fillStyle=green;c.beginPath();c.ellipse(30,-76,41,17,-.48,0,7);c.fill();
  }
 }
 function pack(i,color,face){
  return paint('pack'+i+face,512,512,c=>{
   const ink=inks[i],band=accents[i];
   c.fillStyle=color;c.fillRect(0,0,512,512);
   if(face==='top'){
    c.fillStyle=band;c.fillRect(0,204,512,104);
    circle(c,256,256,177,band);circle(c,256,256,147,color);
    c.save();c.translate(256,252);c.scale(1.37,1.37);art(c,i);c.restore();
    if(i===8)type(c,'PUDDING',256,427,44,ink);
    return;
   }
   if(face==='side'){
    c.fillStyle=band;c.fillRect(0,178,512,118);
    type(c,names[i],256,240,59,ink,435);
    c.fillStyle='#fff9e8';c.fillRect(100,324,312,144);
    c.fillStyle='#15293d';
    for(let x=122;x<388;x+=7+(x%5))c.fillRect(x,340,1+x%6,93);
    type(c,'0  102826  0148',256,448,22,'#142733');
    return;
   }
   c.fillStyle='#ffffff32';c.fillRect(0,18,512,5);
   c.fillStyle='#00000019';c.fillRect(0,484,512,9);
   c.fillStyle=band;
   c.beginPath();c.moveTo(0,151);c.quadraticCurveTo(252,114,512,151);c.lineTo(512,282);c.quadraticCurveTo(246,258,0,282);c.fill();
   type(c,names[i],256,208,102,ink,475);
   type(c,'•  P A N D A   /   K I T C H E N  •',256,87,25,i===1?'#794608':'#fffbea',403);
   c.save();c.translate(256,376);
   if(i===7||i===9)c.scale(1.36,.82);
   if(i===8||i===0||i===5)c.scale(1.26,.88);
   art(c,i);c.restore();
  });
 }
 function wrap(i,color){
  return paint('wrap'+i,1024,512,(c)=>{
   const front=pack(i,color,'front').image,side=pack(i,color,'side').image;
   for(let a=-1;a<4;a++)c.drawImage(a%2?side:front,384+a*256,0,256,512);
  });
 }
 // Deterministic texture grain never consumes the task sampler's random stream.
 let seed=52189;
 function noise(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const wood=paint('grain',1536,1024,(c,w,h)=>{
  const data=c.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const t=x*Math.PI*2/w,lane=Math.floor(y/64),offset=31*lane;
   const r=y+offset+2.7*Math.sin(2*t+.024*y+lane)+.87*Math.cos(4*t+.062*y);
   const bands=6*Math.sin(lane*8.5)+3*Math.cos(.142*r+.32*Math.sin(t*3)+.12*r);
   const l=bands+3.2*Math.sin(.39*r)+2.4*Math.sin(r*2.37)+16*(noise()-.5)-(y%64===0?15:0);
   const k=(x+y*w)*4;
   data.data[k]=218+l;data.data[k+1]=177+l;data.data[k+2]=129+l;data.data[k+3]=255;
  }
  c.putImageData(data,0,0);
  for(let j=0;j<12000;j++){
   c.fillStyle=noise()>.55?'#68321b20':'#fffbed35';
   c.fillRect(noise()*w,noise()*h,3+noise()*42,.35+noise());
  }
 },true);
 const mat=paint('mat',1536,1152,(c,w,h)=>{
  c.fillStyle='#3a5260';c.fillRect(0,0,w,h);
  const pixels=c.getImageData(0,0,w,h);
  for(let i=0;i<pixels.data.length;i+=4){
   const n=(noise()-.5)*11;
   for(let j=0;j<3;j++)pixels.data[i+j]+=n;
  }
  c.putImageData(pixels,0,0);
  c.translate(w/2,h/2);
  for(const [inset,line] of [[10,'#253c48'],[14,'#708996'],[28,'#253c48']]){
   c.beginPath();c.roundRect(-w/2+inset,-h/2+inset,w-2*inset,h-2*inset,52-inset);
   c.lineWidth=2;c.strokeStyle=line;c.stroke();
  }
  for(let x=-8;x<=8;x++)for(let y=-6;y<=6;y++)circle(c,x*80,y*80,1.7,'#8296a2');
  for(let j=-62;j<=62;j++)for(const s of [-1,1]){
   c.fillStyle=j%5?'#81919a':'#bbccce';c.fillRect(10*j,s*510,1.4,s*(j%5?8:16));
  }
  type(c,'r o b o   /   p a n d a',0,542,18,'#bed0ce');
 });
 const soft=paint('contact',128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);
  for(const [u,a] of [[0,.92],[.54,.76],[.75,.45],[.9,.08],[1,0]])g.addColorStop(u,'rgba(0,0,0,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,128,128);
 });
 const tube=paint('glass',512,512,c=>{
  const g=c.createLinearGradient(0,0,0,512);
  for(const [u,v] of [[0,'#bcd8e0'],[.36,'#e0f1f4'],[.37,'#72cada'],[.38,'#e1ffff'],[.39,'#54bcca'],[1,'#207497']])g.addColorStop(u,v);
  c.fillStyle=g;c.fillRect(0,0,512,512);
  c.clearRect(0,0,512,186);
  c.globalAlpha=.34;c.fillRect(0,0,512,186);c.globalAlpha=1;
  c.fillStyle='#ffffff48';c.fillRect(198,1,7,505);c.fillRect(327,0,3,508);
  for(let x=-115;x<513;x+=256)for(let i=0;i<18;i++){
   c.fillStyle='#f9ffff';c.fillRect(x+83,440-i*21,i%4?29:54,4);
   if(!(i%4))type(c,String(1+i/4),x+155,440-i*21,23,'white');
  }
 });
 return {pack,wrap,wood,mat,soft,tube};
}
