// Real pointer handlers, cameras, geometry and WASM physics. Stub only the DOM
// and rasterizer so this can run on machines without a display or GPU.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {root,read,archive} from '../tools/runtime.mjs';
import {perform} from '../agent/actions.mjs';

const {files}=archive();
mkdirSync(new URL('.local/',root),{recursive:true});
for (const name of ['engine','three']) writeFileSync(new URL('.local/'+name+'.mjs',root),files[name]);
const deps = await Promise.all(['engine','three'].map(n=>import(new URL('.local/'+n+'.mjs',root))));
const noop=()=>{},ctx=new Proxy({},{get:()=>noop});
const dom=new Map();
function element(id){
  return {id,firstElementChild:{getBoundingClientRect:()=>({width:200})},children:[],
    classList:{toggle:noop,add:noop},hidden:false,remove:noop,setPointerCapture:noop,style:{},getContext:()=>ctx,
    getBoundingClientRect:()=>({left:0,top:0,width:id==='horiz'?200:1000,height:id==='vert'?254:720,bottom:720}),
    clientWidth:1000,clientHeight:720,showModal:noop,close:noop};
}
const document={body:element('body'),createElement:element,querySelectorAll:()=>[],getElementById(id){
  if(!dom.has(id)) dom.set(id,element(id));
  return dom.get(id);
}};
class Renderer {
  shadowMap={};
  setPixelRatio(){} setScissorTest(){} setViewport(){} setScissor(){} clear(){} setSize(){}
  render(s,c){s.updateMatrixWorld();c.updateMatrixWorld();}
}
class Env {fromScene(){return {texture:null};} dispose(){}}
let pending;
const raf=f=>{pending=f;};
const body=read('sim.html').split('<script type="module">')[1].split('</script>')[0]
  .replace('const pack=await unpack();','const pack=files;')
  .replace('await Promise.all([load(pack.engine),load(pack.three)])','deps')
  .replace('T=graphics;', 'T={...graphics,WebGLRenderer:Renderer,PMREMGenerator:Env};')
  .replace('main().catch(failed)','');
const storage=new Map();
const memory={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)??null,removeItem:k=>storage.delete(k)};
const runTests=new Function('memory','files','deps','document','Renderer','Env','requestAnimationFrame','query',`
  const localStorage=memory,sessionStorage=memory,devicePixelRatio=1,window={addEventListener(){}},location={search:query||'?task=tubes&level=1&start=1'};
  ${body}
  return {main,layout,makeTrial,changeView,run,advance,render,$,verdict,
    screen:p=>vec(...p,0).project(cam),
    state:()=>({batch,mode,trial,d,m,stats,side,arms,fine,history})};
`);
const app=runTests(memory,files,deps,document,Renderer,Env,raf);
const {$,state}=app;
await app.main();
assert.equal(state().trial.k,3);
assert.equal(state().mode,'live');
function end(){
  $('finish').onclick();$('accept').onclick();assert.equal(state().mode,'done');
}
end();
async function drag(id,dx,dy,x=250,y=200) {
  const el=$(id);
  const event=()=>({currentTarget:el,clientX:x,clientY:y,pointerId:1,isPrimary:true,button:0,
    preventDefault:noop,stopPropagation:noop});
  let pressed=false;
  const mouse={
    move(u,v){x=u;y=v;if(pressed) el.onpointermove(event());},
    down(){pressed=true;el.onpointerdown(event());},
    up(){pressed=false;el.onpointerup(event());}
  };
  await perform(mouse,{type:'drag',x,y,toX:x+dx,toY:y+dy},noop);
}
for (let k=0;k<4;k++){
  await app.layout(app.makeTrial(k,1));
  assert.equal(state().mode,'setup');
  app.changeView(1);
  for(const [i,p] of state().trial.p.entries()) {
    const a=app.screen(p);
    await drag('field',7,-7,Math.round((a.x+1)*500),Math.round((1-a.y)*360));
    assert.notDeepEqual(state().trial.p[i],p);
  }
  app.run();pending(performance.now()+58);
  assert.equal(state().mode,'live');assert.equal(app.verdict().score,0);
  const {arms,d,stats,trial}=state(), positions=structuredClone(trial.p);
  const first=arms[0].goal.slice();
  await drag('field',18,9);
  const dist=arms[0].goal[1]-first[1];
  assert.ok(dist>0);
  $('fine').onclick();
  await drag('field',18,9);
  assert.ok(Math.abs(arms[0].goal[1]-first[1]-dist*1.2)<1e-7);
  await drag('rise',0,40);await drag('pinch',220,0);
  assert.ok(arms[0].goal[2]<first[2]);assert.equal(arms[0].grip,1);
  await drag('eye1',-18,-10);
  assert.equal(state().side,1);assert.equal(stats.moves,5);
  assert.deepEqual(trial.p,positions);
  for(let i=0;i<460;i++)app.advance();
  app.render();assert.ok(d.site_xpos[1]>first[1]);
  end();assert.equal(state().history.length,k+2);
  console.log('PASS layout, drag, fine mode, height, grip, wrist, judge',k+1);
}
state().d.delete();state().m.delete();

dom.clear();
const blind=runTests(memory,files,deps,document,Renderer,Env,raf,'?blind=1&n=3&seed=42&task=tubes');
const lines=[];
$('scores').replaceChildren=noop;
$('scores').insertRow=()=>{const row=[];lines.push(row);return {insertCell(){const v={};row.push(v);return v}}};
await blind.main();
for(let i=0;i<3;i++){
 const start=Date.now();
 while(blind.state().mode==='loading'&&Date.now()-start<15000)await new Promise(r=>setTimeout(r,40));
 assert.equal(blind.state().mode,'live');
 assert.equal(blind.state().history.length,0);
 for(const id of ['instructions','nav','history','edit'])assert.ok($(id).hidden);
 assert.equal($('brief').textContent,'任务目标');
 assert.equal(blind.state().batch.results.length,i);
 assert.equal(lines.length,0);
 pending(performance.now()+58);
 $('finish').onclick();
}
assert.equal(lines.length,4);
assert.equal(blind.state().mode,'done');
assert.equal(blind.state().batch.version,'2.2.1');
assert.ok(blind.state().batch.results.every(row=>row.judgeVersion===blind.state().batch.version));
assert.equal($('score').textContent,'0 / 3 通过');
assert.ok(!/layout|gain|density|seed|positions/.test(JSON.stringify(blind.state().batch)));
blind.state().d.delete();blind.state().m.delete();
console.log('PASS blind handoff, only final report, scores and parameter redaction');

const launch=query=>runTests(memory,files,deps,document,Renderer,Env,raf,query);
const x=launch('?blind=1&n=1&pool=3');
await x.main();
const pos=a=>Array.from(a.state().d.qpos);
const start=pos(x);
await drag('field',32,14);
for(let j=0;j<152;j++)x.advance();
const active=pos(x),original=structuredClone(x.state().trial);
assert.notDeepEqual(active,start);
$('pause').onclick();
pending(performance.now()+80);
assert.equal(x.state().mode,'paused');
assert.deepEqual(pos(x),active);
$('resume').onclick();$('leave').onclick();
assert.equal($('storageWarning').hidden,true);
$('applyHold').onclick();
const id=storage.get('pd:blind:2:current');
assert.equal(id.length,32);
const y=launch('?blind=1&resume='+id);
await y.main();
assert.deepEqual(y.state().trial,original);
assert.deepEqual(pos(y),active);
assert.deepEqual(y.state().arms,x.state().arms);
assert.equal(y.state().d.time,x.state().d.time);
for(let j=0;j<60;j++){x.advance();y.advance()}
assert.equal(y.state().stats.bad,'');
assert.ok(pos(y).every((v,i)=>Math.abs(v-pos(x)[i])<1e-7));
$('resetRound').onclick();$('applyHold').onclick();
assert.deepEqual(y.state().trial,original);
assert.deepEqual(pos(y),start);
$('finish').onclick();
const row=y.state().batch.results[0];
assert.equal(row.judgeVersion,'2.2.1');
assert.match(row.result,/复位后首试记 0 分，重试/);
assert.equal(row.resets,1);assert.equal(row.pauses,3);assert.equal(row.restores,1);
assert.equal(row.moves,1);assert.equal(row.score,0);assert.equal(row.retryScore,0);
assert.equal(y.state().batch.uninterrupted,false);
assert.equal(storage.has('pd:blind:2:'+id),false);
const z=launch('?blind=1&n=4');
await z.main();
$('leave').onclick();$('abort').onclick();
assert.equal(z.state().batch.complete,false);assert.equal(z.state().batch.results.length,1);
assert.equal(z.state().batch.results[0].score,0);
for(const a of [x,y,z]){a.state().d.delete();a.state().m.delete()}
console.log('PASS pause, checkpoint, continuation, same-scene reset, early exit and scoring');
