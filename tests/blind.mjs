// Validation only. No trajectories, hints, or action generation.
import assert from 'node:assert/strict';
import {tasks,deck,summarize,simulator as lockedApp} from '../agent/standard.mjs';
import {read,simulator} from '../tools/runtime.mjs';
const sim=await simulator();
const {catalog,taskIds,makeTrial,parseRun,drawTrial,objective,summary}=sim;
assert.equal(new Set(taskIds).size,48);
assert.deepEqual(tasks,taskIds);
const host=await lockedApp(Buffer.from(read('sim.html')));
assert.ok(host('lift','xyz','zh').includes("taskIds.indexOf('lift')"));
await assert.rejects(lockedApp(Buffer.from('modified')),/does not match/);
const rows=deck().map((id,i)=>({id,round:1,status:'graded',score:i===0?100:75}));
rows[1]={...rows[1],status:'agent-error',score:0};
assert.equal(summarize(rows,1).percent,2.08);
assert.throws(()=>summarize(rows.slice(0,-1),1));
assert.throws(()=>summarize([...rows.slice(1),rows[1]],1));
assert.deepEqual([0,1,2,3].map(n=>catalog.filter(c=>c.suite===n).length),[10,22,4,12]);
assert.equal(parseRun('?task=stack'),null);
const example=parseRun('?blind=1&seed=7&layout=fixed&task=stack&level=1&n=48');
assert.equal(example.seed,undefined);
assert.equal(example.task,undefined);
assert.equal(example.count,48);
assert.equal(example.pool,-1);
const names=['RoboDojo','LIBERO','robosuite','robo-panda'];
for(let n=0;n<50;n++){
 const session=parseRun('?blind=1&n=48');
 while(session.results.length<48){
  const t=drawTrial(session),c=catalog[t.k];
  assert.equal(t.level,3);
  assert.equal(sim.issue(t),'');
  assert.ok(objective(t).length>4);
  assert.ok(t.p.flat().every(Number.isFinite));
  session.results.push({id:c.id,suite:names[c.suite]});
 }
 assert.equal(new Set(session.results.map(r=>r.id)).size,48);
 assert.equal(new Set(session.results.slice(0,4).map(r=>r.suite)).size,4);
}
for(let k=0;k<48;k++){
 const t=makeTrial(k,3,true);
 sim.prepare(t);
 for(let j=0;j<320;j++)sim.advance();
 const {d,stats}=sim.state();
 assert.ok(Array.from(d.qpos).every(Number.isFinite));
 assert.equal(stats.bad,'',taskIds[k]);
 assert.equal(sim.verdict(true).score,0,taskIds[k]);
}
assert.deepEqual(summary([{score:100,moves:4,seconds:5},{score:50,moves:2,seconds:6}]),{count:2,pass:1,rate:50,avg:75,moves:6,seconds:11});
sim.dispose();
console.log('PASS 48 randomized scenes, no-op scores, draw without replacement and aggregate');
