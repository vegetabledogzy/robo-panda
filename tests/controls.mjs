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
assert.equal(blind.state().batch.panel,'drag');
assert.equal($('panelSwitch').hidden,true);
assert.equal($('rise').hidden,false);
assert.equal($('jog').hidden,true);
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
// Check the public schema, not substrings in localized instructions such as "again".
function checkReport(batch){
 const keys=(item,names)=>assert.deepEqual(Object.keys(item).sort(),names.split(' ').sort());
 keys(batch,'protocol count pool limit operator results panel complete language version engine uninterrupted');
 for(const row of batch.results){
  keys(row,'n judgeVersion suite id name goal score retryScore seconds simSeconds moves lifts losses pauses resets restores end result');
  for(const v of Object.values(row))assert.ok(v===null||['string','number'].includes(typeof v));
 }
}
checkReport(blind.state().batch);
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
const oldSave=JSON.parse(storage.get('pd:blind:2:'+id));
delete oldSave.batch.panel;delete oldSave.jogStep;
storage.set('pd:blind:2:'+id,JSON.stringify(oldSave));
const y=launch('?blind=1&panel=xyz&resume='+id);
await y.main();
assert.equal(y.state().batch.panel,'drag');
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

// Button-level regression. Resolve a complete pickup through the same controllers
// as the visible panel. No direct object, gripper pose or trial state writes.
const jog=launch('?practice=1&task=lift&start=1&panel=xyz&lang=zh');
await jog.main();
const click=id=>$(id).onclick();
const settle=n=>{for(let j=0;j<n;j++)jog.advance()};
const closeTo=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
const {arms:pair,stats:actions}=jog.state();
assert.equal($('rise').hidden,true);
assert.equal($('jog').hidden,false);
assert.equal($('mm10').ariaPressed,'true');
const before=structuredClone(pair);
await drag('field',90,10);await drag('eye1',-90,70);await drag('rise',0,27);
assert.equal(jog.state().side,1);
assert.deepEqual(pair,before);
assert.equal(actions.moves,0);
click('mm5');click('xPlus');closeTo(pair[1].goal[0],before[1].goal[0]+.005);
assert.deepEqual(pair[0],before[0]);
click('xMinus');await drag('eye0',-25,30);
assert.equal(jog.state().side,0);
function step(key,mm,count=1){
 click('mm'+mm);
 const start=actions.moves;
 for(let i=0;i<count;i++)click(key);
 assert.equal(actions.moves,start+count);
}
jog.changeView(2);
step('xPlus',50);step('xPlus',10,2);step('xPlus',5);
step('yPlus',50,4);step('yPlus',10);step('yPlus',1,2);
settle(1250);
jog.changeView(1);
step('zMinus',50,3);step('zMinus',10,3);step('zMinus',1);
settle(660);click('jawClose');settle(300);
step('zPlus',50,3);settle(800);
assert.equal(jog.verdict(true).score,100,'lift from button clicks');
assert.equal(jog.verdict(false).score,100);
click('jawOpen');assert.equal(pair[0].grip,0);
await drag('pinch',65,0);closeTo(pair[0].grip,.325);
await drag('angle0',12,0);const yaw0=pair[0].goal[3];assert.ok(yaw0>0);
click('fine');await drag('angle0',12,0);closeTo(pair[0].goal[3],yaw0*1.2);
const y0=pair[0].goal[1];step('yMinus',10);closeTo(pair[0].goal[1],y0-.01);
await drag('angle1',10,0);await drag('angle2',-10,0);
assert.ok(pair[0].goal[4]>0&&pair[0].goal[5]<0);
click('zero');assert.deepEqual(pair[0].goal.slice(3),[0,0,0]);
step('zPlus',50,2);assert.equal(pair[0].goal[2],.255);
assert.equal($('zPlus').disabled,true);
const atLimit=actions.moves;
click('zPlus');assert.equal(actions.moves,atLimit);
const atSwitch=structuredClone(pair);
click('dragPanel');assert.equal($('rise').hidden,false);
click('zMinus');assert.deepEqual(pair,atSwitch);
await drag('field',20,0);assert.notDeepEqual(pair,atSwitch);
const moved=structuredClone(pair);
click('xyzPanel');assert.deepEqual(pair,moved);
assert.equal($('mm50').ariaPressed,'true');
assert.equal(actions.panel,'mixed');
jog.state().d.delete();jog.state().m.delete();
console.log('PASS XYZ pickup, all steps and axes, grip, wrist, bounds and panel switching');

const locked=launch('?blind=1&n=1&panel=xyz&lang=en');
await locked.main();
assert.equal($('panelSwitch').hidden,true);
assert.equal(locked.state().batch.panel,'xyz');
click('dragPanel');assert.equal($('jog').hidden,false);
click('mm5');click('yPlus');closeTo(locked.state().arms[0].goal[1],-.301);
click('pause');click('xMinus');assert.equal(locked.state().stats.moves,1);
const resumeKey=storage.get('pd:blind:2:current');
const savedJog=launch('?blind=1&resume='+resumeKey+'&panel=drag&lang=en');
await savedJog.main();
assert.equal(savedJog.state().batch.panel,'xyz');
assert.equal($('mm5').ariaPressed,'true');
click('yPlus');closeTo(savedJog.state().arms[0].goal[1],-.296);
click('resetRound');click('applyHold');
assert.equal($('jog').hidden,false);
assert.equal($('mm5').ariaPressed,'true');
click('finish');
const report=savedJog.state().batch;
assert.equal(report.results[0].moves,2);assert.equal(report.panel,'xyz');
checkReport(report);
for(const a of [locked,savedJog]){a.state().d.delete();a.state().m.delete()}
console.log('PASS fixed blind panel, simulation-only movement, checkpoint, reset and reporting');
