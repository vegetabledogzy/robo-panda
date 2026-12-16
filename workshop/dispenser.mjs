// The fixed tool frame is the left TCP. Local +Z points down the nozzle.
// Dimensions in metres. The plate is flat, with a printed path on its face.
const thickness=.010, projection=.042
export const minSealHeight=thickness+projection+.002
const plate=[.124,0,thickness/2],half=[.126,.2,thickness/2]
const components=[
 // Name, material, axial centre, cylinder (radius, half length) or box half extents.
 ['cap','metal',-.020,[.012,.002]],
 ['barrel','dark',-.014,[.013,.004]],
 ['holder','metal',0,[.012,.016,.010]],
 ['body','dark',.014,[.013,.004]],
 ['nut','brass',.020,[.011,.002]],
 ['coupler','brass',.024,[.008,.002]],
 ['ferrule','metal',.028,[.004,.002]],
 ['nib','metal',.036,[.0016,projection-.036]]
]
export function dispenserScene(source){
 // MuJoCo filters parent/child contacts. Explicitly pair the four contact
 // pads on each finger with the holder, keeping the tool rigidly mounted.
 let pairs=''
 source=source.replace(/<body name="L(left|right)_finger"[^>]*>[\s\S]*?<\/body>/g,(body,side)=>
   body.replace(/<geom class="fingertip_pad_collision_([2-5])"/g,(tag,k)=>{
    const name='seal-'+side+k
    pairs+='<pair geom1="'+name+'" geom2="holder" condim="1" margin=".0001" solref=".004 1" solimp=".98 .999 .0002"/>'
    return tag+' name="'+name+'"'
   }))
 const tool='<body name="sealTool" pos="0 0 .103">'+components.map(([name,,z,size])=>
  '<geom name="'+name+'" type="'+(size.length===3?'box':'cylinder')+'" group="4" pos="0 0 '+z+'" size="'+size.join(' ')+
  '" density="2600" friction=".45 .001 .0001" priority="3" solref=".004 1" solimp=".98 .999 .0002"'+(name==='nib'?' margin=".00025"':'')+'/>').join('')+'</body>'
 const fixture='<geom name="sealPlate" type="box" group="4" pos="'+plate.join(' ')+'" size="'+half.join(' ')+'"/>'
 return {source:source.replace('</mujoco>','<contact>'+pairs+'</contact></mujoco>'),tool,fixture}
}
export function bindDispenser(mj,m,d){
 const geom=name=>mj.mj_name2id(m,5,name),nib=geom('nib'),base=geom('sealPlate')
 const r=m.geom_size[3*nib],len=m.geom_size[3*nib+1],i=3*nib,j=9*nib
 const tip=[0,0,0],top=m.geom_pos[3*base+2]+m.geom_size[3*base+2]
 const fingers=['Lleft_finger','Lright_finger'].map(name=>mj.mj_name2id(m,1,name))
 const assembly={
  body:mj.mj_name2id(m,1,'sealTool'),holder:geom('holder'),tip,top,
  parts:[...components,['sealPlate','metal']].map(([name,finish])=>({name,finish,index:geom(name)})),
  mountContact(a,b){
   return a===this.holder&&fingers.includes(m.geom_bodyid[b])||b===this.holder&&fingers.includes(m.geom_bodyid[a])
  },
  onPlate(inset){
   return Math.abs(tip[0]-d.geom_xpos[3*base])+inset<=half[0]&&Math.abs(tip[1]-d.geom_xpos[3*base+1])+inset<=half[1]
  },
  measure(){
   const a=d.geom_xmat,p=d.geom_xpos
   for(let k=0;k<3;k++)tip[k]=p[i+k]+len*a[j+3*k+2]
   // Lowest edge of the outlet under the actual wrist deflection.
   this.clearance=tip[2]-top-r*Math.hypot(a[j+2],a[j+5])
   this.over=this.onPlate(r)
   this.ready=this.over&&a[j+8]<-.99&&this.clearance>=.0005&&this.clearance<=.014
  }
 }
 return assembly
}
