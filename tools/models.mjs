// Export standard layouts from the same engine and task definitions as the UI.
import { mkdirSync, writeFileSync } from 'node:fs';
import { root, read, simulator } from './runtime.mjs';
const sim = await simulator();
const full=process.argv.includes('--full');
const names = full?sim.taskIds:sim.taskIds.slice(0,4);
if(full)mkdirSync(new URL('.local/mjcf/',root),{recursive:true});
const values = a => Array.from(a,v=>Number(v.toFixed(10))).join(' ');
for (const [k,name] of names.entries()) {
  sim.prepare(sim.makeTrial(k,1));
  const {d,trial,items} = sim.state();
  const key = '<keyframe><key name="home" qpos="'+values(d.qpos)+'" mpos="'+
    values(d.mocap_pos)+'" mquat="'+values(d.mocap_quat)+'"/></keyframe>';
  let marks = '';
  function mark(pos, size, color, type='box') {
    marks += '<geom type="'+type+'" size="'+values(size)+'" pos="'+values(pos)+
      '" rgba="'+color+'" contype="0" conaffinity="0" group="1"/>\n';
  }
  for(const i of [0,1]) {
    const [x,y] = sim.home(i);
    mark([x,y,.00015],[.052,.0001],i?'0.24 0.51 1 1':'0.12 0.87 0.68 1','cylinder');
  }
  if (k===1) for (const [i,p] of trial.p.slice(0,3).entries())
    mark([...p,.00015],[.05,.05,.0001],i===2?'0.1 0.6 0.45 1':'0.42 0.55 0.69 1');
  const xml = sim.sceneXML(trial,items,true)
    .replace('<worldbody>', '<worldbody>\n'+marks)
    .replace('type="plane"', 'rgba=".15 .21 .24 1" type="plane"')
    .replace('</mujoco>',key+'</mujoco>\n')
    .replaceAll('><geom','>\n<geom').replaceAll('><body','>\n<body');
  const path = (full?'.local/mjcf/':'tools/models/')+name+'.xml';
  if(process.argv.includes('--check')) {
    if(read(path)!==xml) throw Error(path+' needs regeneration');
  } else writeFileSync(new URL(path,root),xml);
  console.log(name, d.qpos.length, 'positions',d.mocap_pos.length/3,'targets');
}
sim.dispose();
