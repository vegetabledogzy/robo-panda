// Shared schedule and grader for the parallel host and the unranked web preview.
// Freeze the entire shipped app, including MuJoCo, the models and the physical referee.
export const standard = 'robo-panda-parallel-1';
export const appHash = '625e60da1e71767be157fd18b7cc1e3e08c0ffa7275fb3d62448ba0c9faaba99';
export const limit = 300, budget = 500;
const suites = {
  RoboDojo: 'stack swap cover tubes push-t sweep align sort pack press',
  LIBERO: 'obj-soup obj-cheese obj-dressing obj-bbq obj-ketchup obj-tomato obj-butter obj-milk obj-pudding obj-juice space-center space-beside space-between space-cookie bowl-plate bowl-stove plate-push cheese-bowl pair-soup-tomato pair-cheese-butter pair-soup-cheese cups',
  robosuite: 'lift stack-two dual-lift bins',
  'robo-panda': 'gate detour turn bridge unlock relay breakfast condiments place-setting tea-clear shape-sort shelf'
};
const suiteOf = new Map(Object.entries(suites).flatMap(([name,ids])=>ids.split(' ').map(id=>[id,name])));
export const tasks = Object.freeze([...suiteOf.keys()]);

export function deck(){
  const ids = [...tasks];
  const random = crypto.getRandomValues(new Uint32Array(ids.length));
  for(let i=ids.length-1;i>0;i--){
    const j = Math.floor(random[i]/2**32*(i+1));
    [ids[i],ids[j]] = [ids[j],ids[i]];
  }
  return ids;
}

export async function simulator(bytes){
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if(Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')!==appHash)
    throw Error('sim.html does not match '+standard);
  return preview(new TextDecoder().decode(bytes));
}

// Local trials and the unranked browser preview accept rebuilt simulators.
export function preview(html){
  // Only bind one scheduled draw and a result channel in the host's in-memory copy.
  // The public URL cannot choose a task. No changes to physics, input or verdict().
  return (id,panel,lang)=>{
    if(!suiteOf.has(id)||!['drag','xyz'].includes(panel)||!['zh','en'].includes(lang))throw Error('Invalid assignment');
    return html.replace(/const runQuery=.*?;/,'const runQuery="blind=1&n=1&by=agent&limit='+limit+'&panel='+panel+'&lang='+lang+'";')
      .replace('main().catch(failed)',`
        drawTrial = () => makeTrial(taskIds.indexOf('${id}'),3,true);
        checkpoint = () => false;
        const publish = new MutationObserver(()=>{
          if(!$('report').open)return;
          publish.disconnect();
          if(parent===window)window.receiveReport(batch);
          else parent.postMessage({type:'robo-panda-result', batch},'*');
        });
        publish.observe($('report'),{attributes:true,attributeFilter:['open']});
        main().catch(failed)`);
  };
}

// The evaluator accepts only an intact, fresh single-task submission.
export function outcome(batch,id,panel){
  const row = batch?.results?.[0];
  if(batch?.protocol!=='panda-blind-2'||batch.count!==1||batch.results?.length!==1||
     batch.operator!=='agent'||batch.limit!==limit||batch.pool!==-1||batch.panel!==panel||
     batch.engine!=='MuJoCo 3.3.8'||batch.version!=='2.2.1'||row?.judgeVersion!==batch.version||
     row.id!==id||row.suite!==suiteOf.get(id)||row.n!==1||!Number.isInteger(row.score)||
     row.score<0||row.score>100||!Number.isFinite(row.seconds)||row.seconds<0||row.seconds>limit)
    throw Error('Incompatible submission');
  if(batch.complete!==true||batch.uninterrupted!==true||row.resets!==0||row.pauses!==0||
     row.restores!==0||row.retryScore!==null)return {status:'interrupted',score:0};
  return {status:'graded',score:row.score,seconds:row.seconds,simSeconds:row.simSeconds,moves:row.moves,end:row.end,reason:row.result};
}

export function summarize(rows,rounds){
  if(!Number.isInteger(rounds)||rounds<1||rounds>100||rows.length!==tasks.length*rounds)throw Error('Incomplete run');
  const seen = new Set();
  for(const r of rows){
    const key = r.round+':'+r.id;
    if(!suiteOf.has(r.id)||!Number.isInteger(r.round)||r.round<1||r.round>rounds||seen.has(key)||
       !['graded','interrupted','invalid-action','action-limit','agent-error','host-error'].includes(r.status)||
       !Number.isInteger(r.score)||r.score<0||r.score>100||(r.status!=='graded'&&r.score!==0))
      throw Error('Invalid or duplicate episode');
    seen.add(key);
  }
  const tally = a=>{
    const pass = a.filter(r=>r.score===100).length;
    return {pass,total:a.length,percent:Math.round(10000*pass/a.length)/100};
  };
  const bySuite = Object.fromEntries(Object.keys(suites).map(s=>[s,tally(rows.filter(r=>suiteOf.get(r.id)===s))]));
  return {...tally(rows),bySuite,hostErrors:rows.filter(r=>r.status==='host-error').length};
}
