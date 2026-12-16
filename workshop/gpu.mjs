import {station} from './station.mjs'
// Training jig, not a model of a named board. Both locks start open.
// All dimensions in metres. Origin at the lower shoulder of the cooler.
export const slot={x:.12,board:.10,cradle:-.10,z:.028,tongue:.010,halfGap:.0037}
const P=slot
function block(name,p,h,mass=0){
 return '<geom name="'+name+'" type="box" pos="'+p.join(' ')+'" size="'+h.join(' ')+'" mass="'+mass+'" friction=".44 .002 .0001" solref=".005 1" solimp=".97 .999 .00035"/>'
}
function fixture(y,label){
 const parts=[block(label+'base',[P.x,y,.006],[.121,.076,.006]),
  block(label+'seat',[P.x,y,.015],[.055,.014,.003])]
 for(const i of [-1,1]){
  parts.push(block(label+'wall'+i,[P.x,y+i*(P.halfGap+.004),.023],[.056,.004,.005]),
    block(label+'end'+i,[P.x+i*.055,y,.023],[.003,.004,.005]))
 }
 // Index rib physically obstructs reversed or longitudinally shifted cards.
 parts.push(block(label+'key',[P.x-.023,y,.022],[.0015,.004,.004]))
 return parts.join('')
}
function model(source,from){
 const parts=[fixture(P.board,'board'),fixture(P.cradle,'cradle'),
   block('sink',[.035,.146,.029],[.021,.022,.017]),
   block('io',[.206,.15,.026],[.019,.018,.014]),
   '<body name="card" pos="'+[P.x,from,P.z+.0002].join(' ')+'"><freejoint/>',
   block('edgeA',[-.038,0,-.005],[.011,.001,.005],.004),
   block('edgeB',[.014,0,-.005],[.035,.001,.005],.011),
   block('cooler',[0,0,.037],[.084,.014,.037],.218),
   block('hold',[0,0,.091],[.032,.012,.017],.043),'</body>']
 return source.replace('_SCENE_',parts.join(''))
}
export function assessCard(h,f){
 if(f.badImpact || f.tipped || f.directTouch)h.fault=true
 if(f.onOrigin && f.held)h.picked=true
 if(h.picked && f.held && f.nearOrigin && f.raised)h.cleared=true
 if(h.cleared && !h.seated && !f.held && !f.onOrigin)h.lost=true
 if(h.cleared && f.held && f.over && f.raised)h.aligned=true
 if(h.aligned && f.held && f.onTarget && f.inside)h.seated=true
 if(f.onOrigin && !f.held){h.picked=false;h.cleared=false;h.aligned=false;h.seated=false}
 const valid=h.picked && h.cleared && h.aligned && h.seated && !h.lost && !h.fault &&
   f.onTarget && f.inside && f.withdrawn && f.still
 h.stable=valid?h.stable+1:0
 h.passed=h.stable>=300
}
export function cardStation(mj,source,id){
 const into=id==='gpu-insert'
 if(!into && id!=='gpu-remove')throw Error('Unknown card trial')
 const from=into?P.cradle:P.board,to=-from,side=into?0:1
 const start=i=>i===side?[P.x,from,.16]:[.016,i?.286:-.286,.211]
 return station(mj,model(source,from),id,'bench',start,({s,m,d,body,geom})=>{
   const card=body('card'),hold=geom('hold'),edge=[geom('edgeA'),geom('edgeB')]
   const seats=['cradle','board'].map(name=>geom(name+'seat'))
   const fingers=s.rig
   const v=m.jnt_dofadr[m.body_jntadr[card]],ids=m.geom_bodyid
   Object.assign(s,{card,side,from,to})
   function observe(){
    const [x,y,z]=d.xpos.subarray(3*card,3*card+3),r=d.xmat.subarray(9*card,9*card+9)
    let mask=0,touch=false,peak=0,directTouch=false
    const base=[0,0],contact=d.contact,forces=d.efc_force
    for(let j=0;j<d.ncon;j++){
      const c=contact.get(j),a=c.geom1,b=c.geom2,row=c.efc_address,n=c.frame[2]
      c.delete()
      if(row<0||!(forces[row]>.00001))continue
      const u=ids[a]===card,other=u?b:a,cg=u?a:b
      if(ids[cg]!==card)continue
      const k=fingers.indexOf(ids[other]),seat=seats.indexOf(other),tab=edge.indexOf(cg)
      if(ids[other]>0 && ids[other]<card){
        touch=true
        if(tab>=0)directTouch=true
        if(k>=0 && cg===hold && forces[row]>.04)mask|=1<<k
      }
      if(!ids[other]){
        peak=Math.max(peak,forces[row])
        if(seat>=0 && tab>=0 && (u?-n:n)>.7)base[seat]|=1<<tab
      }
    }
    contact.delete()
    const lean=Math.acos(Math.min(1,Math.max(-1,r[8])))*180/Math.PI
    const offset=Math.hypot(x-P.x,y-to)
    const depths=edge.map(g=>Math.max(0,P.z-(d.geom_xpos[3*g+2]-.005*d.geom_xmat[9*g+8])))
    const depth=offset<.006?Math.min(...depths):0
    const still=Math.hypot(...d.qvel.subarray(v,v+3))<.004&&Math.hypot(...d.qvel.subarray(v+3,v+6))<.05
    const held=(mask&3)===3||(mask&12)===12
    return {mask,x,y,z,held,peak,lean,offset,depth,touch,still,directTouch,
      nearOrigin:Math.hypot(x-P.x,y-from)<.006,raised:z-P.z>.014,over:offset<.008,
      onOrigin:base[side]===3,onTarget:base[1-side]===3,
      inside:depth>=.009 && Math.abs(z-P.z)<.001 && Math.abs(x-P.x)<.0025 && Math.abs(y-to)<.0028 &&
        lean<2 && r[0]>.999,
      withdrawn:!touch && s.tcp.every(p=>p[2]>.145),
      badImpact:peak>22,tipped:lean>24}
   }
   return {all:[card],observe,judge:assessCard,idle:()=>({stable:0,stops:0,passed:false})}
 },.176)
}
