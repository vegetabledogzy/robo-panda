// White-box feasibility tests. These reference motions read the layout and must
// never be used to report a visual agent's success rate.
import assert from 'node:assert/strict';
import { simulator } from '../tools/runtime.mjs';
const sim = await simulator();
assert.equal(sim.mj.mj_versionString(), '3.3.8');

for (const [k, name] of ['stack','swap','cover','tubes'].entries()) {
  for (const level of [1,2,3]) {
    for (let j=0; j<100; ++j) assert.equal(sim.issue(sim.makeTrial(k,level,true)),'');
  }
  sim.prepare(sim.makeTrial(k,1));
  const {trial,arms,stats} = sim.state();
  const p = trial.p;
  function pose(i,point,z,grip,steps) {
    arms[i].goal.splice(0,3,point[0],point[1],z);
    arms[i].grip = grip;
    for (let t=0;t<steps;++t) sim.advance();
  }
  const park = i => pose(i,sim.home(i),.206,0,1170);
  function carry(i,from,to,z,released=z) {
    pose(i,from,.221,0,1040);
    pose(i,from,z,0,580);
    pose(i,from,z,1,270);
    pose(i,from,.226,1,600);
    pose(i,to,.226,1,960);
    pose(i,to,released+.001,1,640);
    pose(i,to,released+.001,0,300);
    pose(i,to,.22,0,600);
  }
  function press(i) {
    pose(i,p[3],.18,1,890);
    pose(i,p[3],.031,1,600);
    assert.equal(stats.down,true);
    pose(i,p[3],.2,1,530);
    park(i);
  }
  for (let i=0;i<300;i++) sim.advance();
  assert.equal(sim.verdict().score,0);
  if (k===0) {
    carry(0,p[1],p[0],.026,.076);
    park(0);
    assert.equal(sim.verdict().score,20);
    carry(1,p[2],p[0],.026,.126);
    assert.notEqual(sim.verdict().score,100);
    park(1);
  } else if (k===1) {
    carry(0,p[0],p[2],.026); press(0);
    carry(1,p[1],p[0],.026); press(1);
    carry(0,p[2],p[1],.026); press(0);
    assert.equal(stats.presses,3);
  } else if (k===2) {
    for (const uncover of [false,true]) {
      for (const i of [0,1,2]) {
        const arm = Number(i===2);
        carry(arm,p[uncover?i:i+3],p[uncover?i+3:i],.081);
        park(arm);
      }
      assert.equal(stats.stage,uncover?6:3);
    }
  } else {
    for (const i of [0,1,2]) {
      const arm = Number(i===2);
      carry(arm,p[i],[p[3][0],p[3][1]+.09*(i-1)],.104);
      park(arm);
      assert.equal(sim.verdict().score,[20,40,100][i]);
    }
  }
  const result = sim.verdict();
  console.log(name, result, 'lifts', stats.lifts);
  assert.equal(result.score,100,result.reason);
  assert.equal(sim.atHome(0)&&sim.atHome(1),true);
  if (k===1) {
    press(1);
    assert.equal(sim.verdict().score,0,'Extra confirmation should fail');
  }
}
sim.dispose();
