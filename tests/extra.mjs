// White-box feasibility and referee tests. The runner never exposes these
// object coordinates to a GUI agent. Use a fixed layout to keep CI repeatable.
import assert from 'node:assert/strict';
import {simulator} from '../tools/runtime.mjs';
import {desk} from '../extra/desk.mjs';

const kit=desk((zh,en)=>en,(a,b)=>(a+b)/2,list=>[...list]);
assert.deepEqual(kit.cases.map(c=>c.id),['desk-select','desk-sequence','desk-exchange','desk-cleanup']);
const sim=await simulator(kit);
function step(n){for(let i=0;i<n;i++)sim.advance()}
function move(i,to,startFloor=0,endFloor=.006){
  const {arms,stats}=sim.state();
  const from=stats.props[i].pos.slice(0,2),a=from[1]>0?1:0;
  const z=i===2?.024:.079,yaw=i===2?0:Math.PI/2;
  function pose(p,height,grip,n,angle=yaw){
    arms[a].goal.splice(0,4,p[0],p[1],height,angle);
    arms[a].grip=grip;
    step(n);
  }
  pose(from,.227,0,1190);
  pose(from,z+startFloor,0,670);
  pose(from,z+startFloor,1,320);
  pose(from,.224,1,680);
  pose(to,.224,1,1230);
  pose(to,z+endFloor+.0018,1,650);
  assert.equal(sim.verdict(true).score,0,'still held');
  pose(to,z+endFloor+.0018,0,250);
  assert.equal(sim.verdict(true).score,0,'not yet released for half a second');
  pose(to,.223,0,600);
  pose(sim.home(a),.223,0,1210,0);
}

try{
  for(const [index,c] of kit.cases.entries()){
    const t=sim.makeTrial(index+4,1);
    sim.prepare(t);
    step(350);
    const {stats,items,d}=sim.state();
    assert.equal(sim.verdict(true).score,0,'idle');
    assert.equal(stats.bad,'');
    const inspect=s=>kit.observe(t,s,items,d);
    // Counterexamples operate on snapshots only, never on the live scene.
    if(t.ordered){
      const early=structuredClone(stats);
      Object.assign(early.props[t.plan[1][0]],{held:true,rest:[],z:.012});
      inspect(early);
      assert.match(early.bad,/too soon/);
    }
    if(t.k!==7){
      const disturbed=structuredClone(stats);
      disturbed.props[2].pos[0]+=.009;
      inspect(disturbed);
      disturbed.props[2].pos[0]-=.009;
      inspect(disturbed);
      assert.match(disturbed.bad,/moved/);
    }
    if(t.k===6){
      const [[i,j],[a,b]]=t.plan;
      move(i,[.20,t.p[i][1]],.006,0);
      move(a,t.p[3+b],.006);
      move(i,t.p[3+j]);
    }else for(const [i,j] of t.plan)move(i,t.p[3+j]);
    assert.deepEqual(sim.verdict(true),{score:100,reason:''},c.id);
    for(const [i] of t.plan){
      for(const edit of [
        p=>p.lifted=false, p=>p.support=[], p=>p.pos[0]+=.055,
        p=>p.upright=.98, p=>p.still=0, p=>p.since=d.time-.49
      ]){
        const copy=structuredClone(stats);
        edit(copy.props[i]);
        inspect(copy);
        assert.equal(kit.judge(t,copy).score,0,c.id+' '+edit);
      }
    }
    console.log('PASS',c.id,'physical transfer and referee counterexamples');
  }
}finally{sim.dispose()}
