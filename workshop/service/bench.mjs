import {station} from '../station.mjs'
// A two-arm carry trial. All poses, distances and times are SI.
// X points at the customer. The origin of the tray is its bottom centre.
export const layout = Object.freeze({
  start: .025, rail: .145, halfRail: .009, sill: .037, end: .265, mat: .004,
  dx: .072, dy: .113, handle: .191, deck: .012
})
export const loads = {
  pair: [[-.004,-.043,.157,.035,.079],[.004,.043,.157,.035,.079]],
  offset: [[.002,.031,.269,.041,.092]]
}
const B=layout
const box=(name,p,s,kg=0,friction=.62)=>'<geom name="'+name+'" type="box" pos="'+p.join(' ')+'" size="'+s.join(' ')+'" mass="'+kg+'" friction="'+friction+' .003 .0001" solref=".006 1" solimp=".96 .998 .0005"/>'
function model(source,cups){
  const parts=[
    box('sill',[B.rail,0,B.sill/2],[B.halfRail,.30,B.sill/2]),
    box('origin',[B.start,0,B.mat/2],[.094,.223,B.mat/2],0,.91),
    box('mat',[B.end,0,B.mat/2],[.094,.223,B.mat/2],0,.91),
    '<body name="tray" pos="'+B.start+' 0 '+(B.mat+.0002)+'"><freejoint/>',
    box('deck',[0,0,.006],[B.dx,B.dy,.006],.168,.32)
  ]
  for(const i of [-1,1]){
    parts.push(box('grip'+i,[0,B.handle*i,.036],[.017,.016,.026],.024,.9),
      box('ear'+i,[0,.151*i,.009],[.021,.047,.005],.012),
      box('rim'+i,[i*(B.dx-.003),0,.016],[.003,B.dy,.004],.007),
      box('lip'+i,[0,i*(B.dy-.003),.016],[B.dx-.006,.003,.004],.008))
  }
  parts.push('</body>')
  cups.forEach(([x,y,m,r,h],k)=>{
    // Round stoneware proxy. A smaller foot and flared outer wall use
    // independent contact shapes. The cups have no attachment to the tray.
    parts.push('<body name="cup'+k+'" pos="'+[B.start+x,y,B.deck+B.mat+.00035].join(' ')+'"><freejoint/>')
    for (const [z,d,rad,w] of [[h*.25+.002,h*.25-.002,.91,.54],[.75*h,.25*h,1,.46]]){
      parts.push('<geom type="cylinder" size="'+[r*rad,d].join(' ')+'" pos="0 0 '+z+'" mass="'+m*w+'" friction=".34 .001 .0001" condim="4" solref=".006 1" solimp=".96 .998 .00045"/>')
    }
    // A segmented foot ring avoids a single rocking cylinder contact.
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4
      parts.push('<geom type="sphere" size=".003" pos="'+[.706*r*Math.cos(a),.706*r*Math.sin(a),.003].join(' ')+'" mass="0" friction=".34 .001 .0001" solref=".006 1" solimp=".96 .998 .00045"/>')
    }
    parts.push('</body>')
  })
  return source.replace('impratio="10"','impratio="60"').replace('_SCENE_',parts.join('\n'))
}
const cap=(x,l,h)=>Math.max(l,Math.min(x,h))
const deg=v=>Math.acos(cap(v,-1,1))*180/Math.PI
const stepsPerSecond=500
const sides=[-1,1]
const idle=()=>({grasped:false,carrying:false,across:false,landed:false,lost:false,strike:false,
  disturbed:false,dropped:false,settled:0,passed:false,peakTilt:0,peakShift:0,stops:0})
// The referee never reads a mouse position, command, target pose or button.
export function assess(history,f){
  const a=history
  a.peakTilt=Math.max(a.peakTilt,f.tilt)
  a.peakShift=Math.max(a.peakShift,f.shift)
  a.strike ||= f.railHit && f.impact
  a.disturbed ||= f.cupHit || f.shift>.014 || f.cupTilt>15 || f.cupOff
  a.dropped ||= f.hardLanding
  const clamped=f.mask===15
  if(clamped && f.startSupport && f.x<B.rail-B.dx) a.grasped=true
  if(a.grasped && clamped && f.z>B.sill+.003 && f.x+B.dx<B.rail-B.halfRail && !f.support)
    a.carrying=true
  if(a.carrying && !a.across){
    if(!clamped || f.support || f.z<B.sill || f.railHit) a.carrying=false
    else if(f.x-B.dx>B.rail+B.halfRail) a.across=true
  }
  if(a.across && !f.onMat && !clamped && f.z>B.mat+.001) a.lost=true
  if(a.across && f.onMat && clamped) a.landed=true
  const valid=a.landed && a.across && !a.strike && !a.disturbed && !a.dropped && !a.lost &&
    f.onMat && f.onDeck && f.placed && f.clear && f.rest && f.cupTilt<4 && f.tilt<2
  a.settled=valid?a.settled+1:0
  a.passed=a.settled>=.6*stepsPerSecond
  return a
}
export function create(mj,source,kind='pair'){
  if(!Object.hasOwn(loads,kind))throw Error('Unknown load')
  const cups=loads[kind]
  const start=i=>kind==='pair'?[B.start,sides[i]*B.handle,.12]:[-.015,sides[i]*.211,.12]
  return station(mj,model(source,cups),'carry','kitchen',start,({s,m,d,body,geom})=>{
  const tray=body('tray'),objects=cups.map((_,i)=>body('cup'+i))
  const handles=sides.map(i=>geom('grip'+i)),deck=geom('deck'),mat=geom('mat'),rail=geom('sill')
  const fingers=s.rig
  const all=[tray,...objects]
  Object.assign(s,{tray,cups,objects,kind})
  const pose=i=>[...d.xpos.subarray(i*3,i*3+3)]
  const vel=i=>m.jnt_dofadr[m.body_jntadr[i]]
  const rest=i=>{
    const v=vel(i),u=d.qvel
    return Math.hypot(u[v],u[v+1],u[v+2])<.006 && Math.hypot(u[v+3],u[v+4],u[v+5])<.08
  }
  function observe(){
    const [x,y,z]=pose(tray),rot=d.xmat.subarray(9*tray,9*tray+9)
    const f={x,y,z,tilt:deg(rot[8]),cupTilt:0,shift:0,mask:0,railHit:false,cupHit:false,
      startSupport:false,support:false,onMat:false,robot:false,cupOff:false,forces:[0,0]}
    const contacts=d.contact,ids=m.geom_bodyid,forces=d.efc_force,feet=objects.map(()=>false)
    // With the elliptic cone, row zero of each active contact is the normal.
    function check(a,b,n,force){
      const u=ids[a],v=ids[b],finger=fingers.indexOf(u),k=objects.indexOf(v)
      if(a===rail && v!==0 && force>.04) {f.railHit=true;if(force>16)f.impact=true}
      if(u>0&&u<tray && (v===tray||k>=0)){
        f.robot=true
        if(k>=0)f.cupHit=true
        if(finger>=0 && handles[finger>>1]===b && force>.03){
          f.mask|=1<<finger
          f.forces[finger>>1]+=force
        }
      }
      if(k>=0){
        if(u===0)f.cupOff=true
        if(a===deck && n>.5)feet[k]=true
      }
      if(!u && v===tray && n>.5){
        f.support=true
        if(a===mat && b===deck)f.onMat=true
        if(a!==rail && a!==mat)f.startSupport=true
      }
    }
    for(let i=0;i<d.ncon;i++){
      const c=contacts.get(i),a=c.geom1,b=c.geom2,n=c.frame[2],row=c.efc_address
      c.delete()
      if(row<0 || !(forces[row]>.00001))continue
      check(a,b,n,forces[row]);check(b,a,-n,forces[row])
    }
    contacts.delete()
    objects.forEach((o,i)=>{
      const [cx,cy,cz]=pose(o),dx=cx-x,dy=cy-y,dz=cz-z
      f.cupTilt=Math.max(f.cupTilt,deg(d.xmat[9*o+8]))
      f.shift=Math.max(f.shift,Math.hypot(dx*rot[0]+dy*rot[3]+dz*rot[6]-cups[i][0],
        dx*rot[1]+dy*rot[4]+dz*rot[7]-cups[i][1]))
    })
    f.onDeck=feet.every(Boolean)
    f.placed=Math.hypot(x-B.end,y)<(kind==='pair'?.016:.011) && rot[0]>Math.cos(4*Math.PI/180)
    f.clear=!f.robot && s.tcp.every(p=>p[2]>.099)
    f.rest=all.every(rest)
    f.hardLanding=f.onMat && !s.frame?.onMat && (s.frame?.vz??0)<-.105
    f.vz=d.qvel[vel(tray)+2]
    return f
  }
  return {all,observe,idle,judge:assess}
  })
}
