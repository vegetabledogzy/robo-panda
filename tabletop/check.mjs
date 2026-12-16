// Physics regression fixtures. These scripts never participate in agent evaluations.
import assert from 'node:assert/strict';
import {simulator} from '../tools/runtime.mjs';
import {goals,install} from './scene.mjs';

const sim=await simulator(api=>install({...api,rand:(a,b)=>(a+b)/2,shuffled:xs=>xs.slice()}));
function step(n){for(let j=0;j<n;j++)sim.advance()}
try{
  for(const id of goals){
    const k=sim.taskIds.indexOf(id),t=sim.makeTrial(k,1);
    sim.prepare(t);step(300);
    const {arms,items,stats}=sim.state();
    assert.equal(items.length,t.start+5);
    assert.equal(stats.bad,'');
    assert.equal(sim.verdict(true).score,0);
    function pick(i,z,j,dy=0,up=.006,side=0){
      const from=t.p[i],to=[t.p[j][0],t.p[j][1]+dy];
      function move(p,h,g,n){
        arms[side].goal.splice(0,3,p[0],p[1],h);
        arms[side].grip=g;step(n);
      }
      move(from,.217,0,1250);move(from,z,0,660);move(from,z,1,300);
      move(from,.22,1,640);move(to,.22,1,1160);
      move(to,z+up+.001,1,650);move(to,z+up+.001,0,260);move(to,.21,0,660);
    }
    switch(id){
      case 'breakfast':pick(0,.026,3,-.062);pick(1,.026,3,.062,.006,1);break;
      case 'place-setting':case 'condiments':{
        const h=id==='place-setting'?.008:.006;
        pick(0,.03,2,0,h);pick(1,.03,3,0,h,1);break;
      }
      case 'tea-clear':pick(0,.027,2,-.061);pick(1,.024,2,.061,.006,1);break;
      case 'space-cookie':pick(0,.024,2,0,.008);break;
      case 'shelf':for(let i=0;i<3;i++)pick(i,.026,i+3,0,0);break;
    }
    step(500);
    assert.deepEqual(sim.verdict(true),{score:100,reason:''},id);
    console.log('Physical transfer',id,'PASS');
  }
}finally{sim.dispose()}

// Draw fresh edge objects and tasks repeatedly, including the two mirrored orientations.
const varied=await simulator(install);
try{
  for(const id of goals){
    for(let i=0;i<3;i++){
      const t=varied.makeTrial(varied.taskIds.indexOf(id),3,true);
      varied.prepare(t);
      for(let j=0;j<260;j++)varied.advance();
      const {stats}=varied.state();
      assert.equal(stats.bad,'',id);
      assert.ok(stats.props.slice(t.start).every(s=>s.still&&s.rest.includes(-1)),id);
      assert.equal(varied.verdict(true).score,0);
      const copy=structuredClone(stats);
      copy.props[t.start].pos[1]+=.025;
      install({bi:(zh,en)=>en}).observe(t,copy);
      assert.match(copy.bad,/moved/);
    }
    console.log('Support and disturbance checks',id,'PASS');
  }
}finally{varied.dispose()}
