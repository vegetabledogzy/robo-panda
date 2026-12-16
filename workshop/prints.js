// Original print artwork and tileable surface finishes. All dimensions here are pixels.
export function prints(T,room='bench'){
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
 const names=['Soup','Cheddar','Herbs','BBQ','Tomato','Tomatoes','Butter','Milk','Pudding','Orange','Cookies','Corn'];
 const sub=['TOMATO & BASIL','MATURE CHEESE','SALAD DRESSING','SMOKED SAUCE','KETCHUP','WHOLE PEELED','UNSALTED','WHOLE MILK','BLACKCURRANT','ORANGE JUICE','OAT & RYE','SWEET CORN'];
 const palette=['#c76321','#e6b654','#4b744a','#603728','#ad382b','#b73623','#d69d25','#245d84','#725371','#d66b22','#94592f','#c79423'];
 const band=['#fff1d9','#234269','#efe9d5','#e8b544','#fff0d8','#f0c15b','#a62f23','#f2eedf','#f6f1de','#315542','#efd5aa','#f9ebc4'];
 const quantity=['400 g','200 g','230 ml','260 ml','300 ml','400 g','200 g','500 ml','125 g','500 ml','300 g','250 g'];
 function pack(i,color,face){
  return paint('pack'+i+face,512,512,c=>{
   const paper='#f5f0e1',bg=palette[i],strip=band[i],dark=[1,6,9].includes(i),ink=dark?paper:i===3||i===5?'#492316':bg;
   function text(label,x,y,size,clr=paper,style='600',font='Helvetica Neue, Arial',w=468){
    c.fillStyle=clr;c.font=style+' '+size+'px '+font;c.textAlign='center';c.textBaseline='middle';c.fillText(label,x,y,w);
   }
   function rule(y,cl=paper,x=32){c.fillStyle=cl;c.fillRect(x,y,512-x*2,1.4)}
   c.fillStyle=bg;c.fillRect(0,0,512,512);
   const gr=c.createLinearGradient(0,0,512,0);
   gr.addColorStop(0,'#1a120d2f');gr.addColorStop(.04,'#fffaf310');gr.addColorStop(.86,'#fffbf101');gr.addColorStop(1,'#29170923');
   c.fillStyle=gr;c.fillRect(0,0,512,512);
   if(face==='side'){
    text(sub[i],256,45,27);rule(70);
    c.fillStyle=paper;c.fillRect(35,91,442,201);
    text('Nutrition',156,119,33,'#302f28','700');
    for(let j=0;j<5;j++){
     const y=148+j*27;
     rule(y,'#504d42',44);
     text(['Energy','Fat','Carbohydrate','Protein','Salt'][j],150,y+14,19,'#413b31','500');
     for(let k=0;k<2;k++)text(['120 kJ','2.3 g','4.5 g','3.2 g','0.1 g'][j],311+k*96,y+13,17,'#413b31','400');
    }
    c.fillStyle=paper;c.fillRect(144,321,224,153);c.fillStyle='#252729';
    for(let x=161;x<353;x+=4+Math.floor(noise()*5))c.fillRect(x,334,1+Math.floor(noise()*4),104);
    text('5  923015  114028',256,455,18,'#252729');
   }else if(face==='top'){
    if(i===8){
     circle(c,256,256,238,strip);circle(c,256,256,228,bg);
     text('Pudding',256,243,93,strip,'italic 700','Georgia',390);text(sub[i],256,318,19);
    }else{
     rule(35);rule(472);text('LOT  21 A     /     09:42',256,419,22,paper,'500','Menlo');text(sub[i],256,71,22);
    }
   }else{
    rule(34);rule(93);
    text(['PANTRY','DAIRY','GARDEN','PANTRY','PANTRY','PANTRY','DAIRY','DAIRY','DAIRY','ORCHARD','BAKERY','PANTRY'][i].split('').join('  '),256,64,24);
    c.fillStyle=strip;c.fillRect(0,122,512,152);rule(114,strip,0);rule(281,strip,0);
    text(names[i],256,196,[1,5,8,10].includes(i)?103:128,ink,'bold','Georgia',454);
    text(sub[i],256,323,25);
    c.save();c.translate(256,397);c.strokeStyle=paper;c.lineWidth=1.55;
    if(i===9||i===4||i===5||i===0){
     c.beginPath();c.arc(0,0,39,0,7);c.stroke();
     if(i===9)for(let j=0;j<10;j++){
      c.rotate(Math.PI/5);c.beginPath();c.moveTo(0,-6);c.lineTo(7,-32);c.quadraticCurveTo(-1,-35,-10,-32);c.closePath();c.stroke();
     }
     for(let j=0;j<2;j++){c.rotate(.64);c.beginPath();c.ellipse(0,-47,5,16,-.2,0,7);c.stroke()}
    }else{
     for(let j=-2;j<=2;j++){
      c.save();c.rotate(.36*j);c.beginPath();c.moveTo(0,36);c.quadraticCurveTo(-4,7,0,-38);c.stroke();
      for(let k=0;k<6;k++)for(const a of [-1,1]){c.beginPath();c.ellipse(4*a,6-7*k,2.4,6,a*.58,0,7);c.stroke()}
      c.restore();
     }
    }
    c.restore();rule(447);text(quantity[i],256,475,24,paper,'500');
   }
   const d=c.getImageData(0,0,512,512);
   for(let j=0;j<d.data.length;j+=4){
    const t=14*(noise()-.5);
    for(let k=0;k<3;k++)d.data[j+k]+=t;
   }
   c.putImageData(d,0,0);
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
  const cloth=room==='kitchen'||room==='home'
  c.fillStyle=({kitchen:'#ada68e',home:'#8f9f96',art:'#526957',lab:'#668486',factory:'#506369'})[room]||'#405560'
  c.fillRect(0,0,w,h)
  if(cloth){
   c.globalAlpha=.105
   for(let x=0;x<w;x+=4){
    c.fillStyle=x%8?'#fffae8':'#3d3726';c.fillRect(x,0,2,h);c.fillRect(0,x,w,1.5)
   }
   c.globalAlpha=1
   c.strokeStyle='#d8d5ba';c.lineWidth=4
   for(const x of [55,67,w-55,w-67]){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
   c.setLineDash([7,5]);c.lineWidth=2;c.strokeRect(14,14,w-28,h-28)
   return
  }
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
  for(let k=0;k<68;k++){
   const x=noise()*w-w*.5,y=noise()*h-h*.5
   c.lineWidth=.65;c.strokeStyle=k%2?'#ffffff32':'#15252135'
   c.beginPath();c.moveTo(x,y);c.lineTo(x+noise()*120,y+noise()*41-20);c.stroke()
  }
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
 const glaze=paint('glaze',1024,512,(c,w,h)=>{
  c.fillStyle='#30363a';c.fillRect(0,0,w,h);
  for(let y=0;y<h;y++){
   const b=Math.sin(y*.7)+.6*Math.sin(y*1.53)+noise();
   c.fillStyle='rgba(180,175,159,'+(.029+.018*b)+')';c.fillRect(0,y,w,1)
  }
  for(let i=0;i<9200;i++)circle(c,w*noise(),h*noise(),.18+noise()**4*1.33,i%3?'#11191d83':'#eac78968');
 });
 return {pack,wrap,wood,mat,soft,tube,glaze,palette};
}

