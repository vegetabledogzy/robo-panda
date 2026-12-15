// White-box referee regressions, never scored as visual agent runs.
import assert from 'node:assert/strict';
import {simulator} from '../tools/runtime.mjs';
const sim=await simulator();
function setup(name,edit=()=>{}){
 const t=sim.makeTrial(sim.taskIds.indexOf(name),1);
 edit(t);sim.prepare(t);
 return sim.state();
}
function advance(n){for(let i=0;i<n;i++)sim.advance()}
function expect(score,label){
 for(const blind of [true,false]){
  const verdict=sim.verdict(blind);
  assert.equal(verdict.score,score,label+' '+verdict.reason);
  assert.equal(Boolean(verdict.reason),score!==100,label+' reason');
 }
}
// Reproduce the failure with the actual gripper, no free-body pose writes.
for(const offset of [-.032,.032,0,-.061]){
 const {arms,trial,stats}=setup('bridge');
 const p=trial.p;
 const dest=[(p[1][0]+p[2][0])/2+offset,p[1][1]];
 function pose(point,z,g,n){
  arms[0].goal.splice(0,3,...point,z);arms[0].grip=g;advance(n);
 }
 pose(p[0],.217,0,1250);pose(p[0],.024,0,660);pose(p[0],.024,1,300);
 pose(p[0],.22,1,640);pose(dest,.22,1,1160);pose(dest,.087,1,650);
 expect(0,'beam still held');
 pose(dest,.087,0,260);pose(dest,.21,0,660);
 const a=stats.props[0];
 const dx=Math.round(10000*(a.pos[0]-(p[1][0]+p[2][0])/2))/10;
 assert.ok(a.still>=23);
 if(offset===-.061){
  assert.deepEqual(a.support,[1]);
  expect(0,'balanced on one pier');
  assert.match(sim.verdict(true).reason,/仅一个/);
 }else{
  assert.deepEqual([...a.support].sort(),[1,2]);
  if(offset)assert.ok(Math.abs(dx)>22);
  expect(100,'both piers under load');
  // A grazing contact without load must not be enough, even with old stability.
  const support=a.support;a.support=[1];
  expect(0,'second contact unloaded');
  a.support=support;
  stats.bridgeStill=22;
  expect(75,'dual contact not yet stable');
  advance(10);expect(100,'stable for 23 samples');
  a.robot=true;expect(0,'arm contact');
 }
 console.log('bridge',dx,'mm from center, supported by',a.support.length,'pier(s)');
}
// Controlled input fixtures below test geometric and history boundaries.
// MuJoCo still resolves the contacts. These are not feasibility trajectories.
function place(state,i,point,height=0,yaw=0){
 const {d,items}=state,b=items[i];
 d.qpos.set([...point,b.z+height+.0001,Math.cos(yaw/2),0,0,Math.sin(yaw/2)],b.q);
 d.qvel.fill(0,b.v,b.v+6);
}
{
 const s=setup('bridge');
 place(s,0,[.125,.149],.062);advance(350);expect(100,'no mandatory lift path');
 place(s,0,[.064,.149],.062);advance(350);expect(0,'one support resets timer');
 assert.equal(s.stats.bridgeStill,0);
 place(s,0,[.125,.149],.062);advance(120);expect(75,'no old timer credit');
 advance(300);expect(100,'dual support reestablished');
}
{
 const s=setup('align'),p=s.trial.p;
 for(let i=0;i<3;i++)place(s,i,p[i+3]);
 advance(350);expect(100,'correct placement without a 3 cm pickup');
 assert.equal(s.stats.lifts,0);
 place(s,0,[p[3][0]+.012,p[3][1]],0,Math.PI/4);
 advance(350);expect(66,'rotated corner outside the mark');
}
{
 const s=setup('breakfast'),p=s.trial.p;
 for(let i=0;i<2;i++)place(s,i,[p[3][0],p[3][1]+(i?-.054:.054)],.006);
 advance(350);expect(100,'both cartons supported by basket');
 place(s,2,[p[2][0]+.035,p[2][1]]);
 advance(350);expect(0,'pudding moved');
}
{
 const s=setup('bowl-plate');
 place(s,0,s.trial.p[1],.008);advance(350);
 expect(0,'explicit pickup required');
 s.stats.props[0].picked=true;expect(100,'legitimate pickup without 3 cm minimum');
}
for(const x of [-.05,.18]){
 const s=setup('detour');
 place(s,0,[x,-.06]);advance(50);
 place(s,0,[x,-.005]);advance(20);
 assert.ok(!s.stats.crossed,'approach alone is insufficient');
 place(s,0,[x,.025]);advance(20);
 assert.ok(s.stats.crossed,'either end is valid');
 place(s,0,s.trial.p[1]);advance(350);expect(100,'detour around either end');
}
{
 const s=setup('gate');
 place(s,0,[.07,.18]);advance(50);place(s,0,[.19,.18]);advance(50);
 place(s,0,s.trial.p[1]);advance(350);expect(0,'bypassing the gate');
}
sim.dispose();
console.log('PASS physical support, stable release, explicit pickups, footprint and route regressions');
