// Developer-only integration test. These use simulator state, never the blind input bridge.
// The motor targets go through stepMotion. No free object pose is scripted.
import assert from 'node:assert/strict';
import {simulator} from '../tools/runtime.mjs';
const s=await simulator();
for (let k of (process.argv.length>2?process.argv.slice(2).map(Number):Array.from({length:s.catalog.length-4},(_,i)=>i+4))) {
 const t=s.makeTrial(k,1);s.prepare(t);const {arms,stats}=s.state(),p=t.p.map(q=>q.slice());
 function pose(i,q,z,g,n){arms[i].goal.splice(0,3,q[0],q[1],z);arms[i].grip=g;for(let j=0;j<n;j++)s.advance()}
 function pick(i,z,j,y=0,up=.006,a=0){
  const to=p[j].slice();to[1]+=y;
  pose(a,p[i],.217,0,1250);pose(a,p[i],z,0,660);pose(a,p[i],z,1,300);pose(a,p[i],.22,1,640);pose(a,to,.22,1,1160);
  pose(a,to,z+up+.001,1,650);pose(a,to,z+up+.001,0,260);pose(a,to,.21,0,660)
 }
 function push(i,j,r){
  let x=p[i][0],y=p[i][1],direction=Math.sign(p[j][0]-x);
  pose(0,[x-direction*(r+.022),y],.19,1,1100);pose(0,[x-direction*(r+.022),y],.022,1,600);
  pose(0,[p[j][0]-direction*(r+.009),y],.022,1,730);
  pose(0,[p[j][0]-direction*(r+.03),y],.2,1,670);
 }
 const type=s.catalog[k].type;
 if(type==='object')pick(0,.026,3);
 if(type==='spatial')pick(0,.024,2,0,.008);
 if(type==='plate'||type==='cheese'||type==='stove')pick(0,.023,1,0,type==='stove'?.036:.008);
 if(type==='pair'){pick(0,.026,3,-.062);pick(1,.026,3,.062,.006,1)}
 if(type==='cups'||type==='bins'){pick(0,.03,2,0,type==='cups'?.008:.006);pick(1,.03,3,0,type==='cups'?.008:.006,1)}
 if(type==='stackTwo')pick(0,.026,1,0,.048);
 if(type==='lift'){pose(0,p[0],.215,0,900);pose(0,p[0],.025,0,600);pose(0,p[0],.025,1,300);pose(0,p[0],.18,1,700)}
 if(type==='press')for(let i of t.sequence){pose(0,p[i],.177,1,1080);pose(0,p[i],.031,1,530);pose(0,p[i],.177,1,550)}
 if(type==='align')for(let i=0;i<3;i++)pick(i,.026,i+3,0,0);
 if(type==='sort')for(let i=0;i<4;i++)pick(i,.022,4+(i>>1),i%2?.052:-.052,.006,i>>1);
 if(type==='pack'){pick(0,.027,2,-.061);pick(1,.024,2,.061,.006,1)}
 if(type==='pushT')push(0,1,.047);
 if(type==='pushPlate')push(0,1,.048);
 if(type==='sweep')for(let i=0;i<3;i++)push(i,3,.017);
 if(type==='dual'){
  const both=(z,g)=>{pose(0,[p[0][0],-.145],z,g,0);pose(1,[p[0][0],.145],z,g,900)};
  both(.22,0);both(.038,0);both(.038,1);both(.14,1);
 }
 if(type==="gate")push(0,1,.021);
 if(type==='detour'){
  const press=(x,y,dx,dy)=>{
   const a=Math.sign(dx),b=Math.sign(dy),q=[x-.052*a,y-.055*b];
   pose(0,q,.206,1,1000);pose(0,q,.022,1,620);
   pose(0,[x+dx-.030*a,y+dy-.036*b],.022,1,1030);
   pose(0,[x+dx-.047*a,y+dy-.058*b],.205,1,650)
  };
  press(.054,-.173,.17,0);press(.224,-.173,0,.346);press(.224,.173,-.17,0);
 }
 if(type==='turn'){
  pose(0,p[0],.21,0,1080);pose(0,p[0],.023,0,620);pose(0,p[0],.023,1,320);pose(0,p[0],.19,1,620);
  arms[0].goal[3]=Math.PI/2;pose(0,p[1],.19,1,1200);pose(0,p[1],.024,1,700);pose(0,p[1],.024,0,300);pose(0,p[1],.2,0,700)
 }
 if(type==='bridge'){p.push([.125,.149]);pick(0,.024,3,0,.062)}
 if(type==='unlock'){
  pose(0,p[2],.177,1,1080);pose(0,p[2],.031,1,530);pose(0,p[2],.177,1,550);
  pick(0,.025,1,0,.073);
 }
 if(type==="relay"){pick(0,.025,1,0,.022);pick(1,.047,2,0,.023,0)}
 const id=s.taskIds[k],v=s.verdict(true);
 console.log(id,v.score,v.reason);
 assert.equal(v.score,100,id);
 // Keep the geometry. Placements without a pickup instruction are outcome-based.
 if(['align','pair','sort','spatial','bins','cups','stackTwo','stove','bridge'].includes(type)||id==='tea-clear'){
  for(const item of stats.props)item.up=item.picked=false;
  assert.equal(s.verdict(true).score,100,id+' outcome-only placement');
 }
 // Withhold a required event or supporting contact.
 const a=stats.props[0];
 if(type==='gate'||type==='detour')stats.crossed=false;
 else if(['turn','plate','object','cheese'].includes(type)||id==='pack'){
  // A shorter genuine pickup is sufficient. A missing pickup is not.
  assert.equal(a.picked,true,id);
  a.up=false;
  assert.equal(s.verdict(true).score,100,id+' no minimum lift');
  a.picked=false;
 }
 else if(type==='bridge')a.rest=[1];
 else if(type==='unlock')stats.presses=0;
 else if(type==='relay')stats.stage=1;
 else if(type==='lift'||type==='dual')stats.hold=24;
 else if(type==='press')stats.presses--;
 else a.still=0;
 assert.ok(s.verdict(true).score<100,id+' missing prerequisite');
}
s.dispose();
