// Extra 1.0 • the three props precede their three fixed trays. Units are metres.
// Mesh coordinates after a quarter turn about Z. Mass is a simulation estimate.
export const props = [
  {model:'classic',half:[.01481,.03701,.05830],mass:.110},
  {model:'wash',half:[.01497,.03649,.05804],mass:.108},
  {model:'bus',half:[.04890,.01592,.01915],mass:.052}
];
const floor=.006, inner=[.061,.054];
export function desk(bi,rand,shuffled){
  const names=[bi('普通蜡笔','regular crayons'),bi('可水洗蜡笔','washable crayons'),bi('校车','school bus')];
  const slots=[bi('左盘','left tray'),bi('右盘','right tray'),bi('中盘','middle tray')];
  const titles=[
    ['select',bi('按款取货','Pick the edition')],
    ['sequence',bi('分步收纳','Pack in order')],
    ['exchange',bi('调换陈列','Exchange boxes')],
    ['cleanup',bi('收好手工桌','Clear the desk')]
  ];
  const cases=titles.map(([id,title])=>({id:'desk-'+id,title,type:'desk'}));
  function layout(t){
    const kind=t.k-4,order=shuffled([0,1]),side=shuffled([0,1]);
    const x=rand(.01,.047),y=rand(-.04,.04);
    const bins=[-.135,.135,0].map(dy=>[x,y+dy]);
    const start=shuffled([-1,1]).map(s=>[rand(.176,.231),s*rand(.175,.226)]);
    const bus=[rand(.186,.23),rand(-.016,.016)];
    t.p=[...start,bus,...bins];
    // plan entries are (object, destination). Only the current goal is shown.
    t.plan=order.map((obj,i)=>[obj,side[i]]);
    if(kind===0)t.plan.pop();
    if(kind===2)for(const [i,j] of t.plan)t.p[i]=bins[1-j].slice();
    if(kind===3)t.plan.unshift([2,2]);
    t.ordered=kind===1||kind===3;
  }
  function objective(t){
    const moves=t.plan.map(([i,j])=>names[i]+' → '+slots[j]).join(bi('，',', '));
    const guards=t.k===4?bi('其余两件保持原位。','Keep both other items in place.'):
      t.k===7?'':bi('校车保持原位。','Keep the bus in place.');
    const job=t.k===6?bi('将两盒蜡笔交换托盘','Swap the crayon boxes between trays'):
      (t.ordered?bi('按顺序搬运。','In order · '):bi('搬运','Move the '))+moves;
    const rule=t.ordered?bi('每件夹起、直立放稳并松手半秒后，再夹下一件。',
      'Lift each item. Release it upright for 0.5 s before lifting the next.'):
      bi('夹起搬运，直立放稳并松手半秒。','Lift each item. Leave upright and released for 0.5 s.');
    return bi(job+'。'+guards+rule,[job+'.',guards,rule].filter(Boolean).join(' '));
  }
  function specs(t,body,box){
    for(const [i,{model,half,mass}] of props.entries()){
      const z=half[2]+(t.k===6&&i<2?floor:0);
      const b=body(model,i,z,'#eeb844');
      box(b,half,[0,0,0],mass,b.color);
    }
    for(const [i,color] of ['#abc6bd','#abc6bd','#f2deb3'].entries()){
      const b=body('box',3+i,0,color,false);
      box(b,[.069,.062,.003],[0,0,.003],1,color,'shell');
      for(const s of [-1,1]){
        box(b,[.004,.062,.009],[s*.065,0,.015],1,color,'shell');
        box(b,[.061,.004,.009],[0,s*.058,.015],1,color,'shell');
      }
    }
  }
  function observe(t,st,items,d){
    for(const [i,{half}] of props.entries()){
      const s=st.props[i],j=t.plan.findIndex(([id])=>i===id);
      const q=items[i].q, xyz=s.pos, rot=9*items[i].id;
      if(j<0){
        if(Math.hypot(xyz[0]-t.p[i][0],xyz[1]-t.p[i][1],s.z)>.008||Math.abs(d.qpos[q+3])<Math.cos(Math.PI/24))
          st.bad||=bi(names[i]+'曾离开原位或偏转。','The '+names[i]+' moved or rotated.');
        continue;
      }
      const bin=3+t.plan[j][1];
      // Full projected footprint including tilt. Tray walls alone cannot support a pass.
      const fits=inner.every((span,axis)=>{
        const extent=half.reduce((sum,v,k)=>sum+v*Math.abs(d.xmat[rot+3*axis+k]),0);
        return Math.abs(xyz[axis]-t.p[bin][axis])+extent<=span+.0008;
      });
      if(s.held&&!s.rest.length&&s.z>.004){
        if(t.ordered&&j>st.stage)st.bad||=bi('上件未放稳就提前夹起了下一件。','A later item was lifted too soon.');
        s.lifted=true;
      }
      const ok=s.lifted&&s.still&&fits&&s.support.includes(bin)&&s.upright>.99&&Math.abs(xyz[2]-half[2]-floor)<.002;
      if(!ok)s.since=null;
      else s.since??=d.time;
      s.ready=!!ok&&d.time-s.since>=.5-1e-8;
    }
    if(t.ordered&&st.stage<t.plan.length&&st.props[t.plan[st.stage][0]].ready)st.stage++;
  }
  function judge(t,st){
    const fail=reason=>({score:0,reason});
    if(st.bad)return fail(st.bad);
    for(const [i,j] of t.plan){
      const s=st.props[i];
      if(!s.lifted)return fail(bi('未检测到夹起'+names[i]+'。','No pickup detected for the '+names[i]+'.'));
      if(!s.ready)return fail(bi(names[i]+'未在'+slots[j]+'内直立、松手并停稳半秒。',
        'The '+names[i]+' did not settle upright and released for 0.5 s in the '+slots[j]+'.'));
    }
    if(st.stable<26||t.ordered&&st.stage<t.plan.length)return fail(bi('有物品未放稳或手指仍在接触。','Wait for all objects to settle clear of the fingers.'));
    return {score:100,reason:''};
  }
  return {cases,layout,objective,specs,observe,judge};
}
