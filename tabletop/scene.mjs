import {studio} from '../practice/materials.js';
import {prints} from '../practice/prints.js';

export const goals=['breakfast','condiments','place-setting','tea-clear','shelf','space-cookie'];

// Keep these choices on the trial so a reset or checkpoint preserves the scene.
export function install({bi,rand,shuffled,pantry,layout,specs,taskIds}){
  return {
    layout(t,mix){
      layout(t,mix);
      const avoid={
        breakfast:[7,9,8],condiments:[2,4],shelf:[0,5,8]
      }[taskIds[t.k]]||[];
      const goods=shuffled(pantry.map((_,i)=>i).filter(i=>!avoid.includes(i)));
      t.extras=goods.slice(0,5);
      t.finish=shuffled(['oak','indigo','sage'])[0];
      t.light=rand(.9,1.15);
      t.yaw=rand(-.14,.14);
      t.angle=rand(.88,1.03);
      t.zoom=rand(1.1,1.19);
      t.start=t.p.length;
      const spots=shuffled([[-.13,-.222],[-.145,-.081],[-.14,.105],[-.127,.245],
                            [.12,-.309],[.118,.313],[.327,-.105],[.326,.116]]);
      for(const [x,y] of spots.slice(0,t.extras.length))t.p.push([x+rand(-.012,.012),y+rand(-.012,.012)]);
    },
    specs(t,body,box,cyl){
      specs(t,body,box,cyl);
      // All distractors are free, colliding MuJoCo bodies. Dimensions in metres.
      t.extras.forEach((id,k)=>{
        const [,,,color,kind]=pantry[id],b=body('food',t.start+k,0,color);
        if(kind==='bottle'){
          cyl(b,.021,.031,.031,.048,color);
          cyl(b,.012,.0095,.0715,.008,color);
        }else if(kind==='can'){
          cyl(b,.022,.0295,.0295,.058,color);
        }else{
          const z=kind==='carton'?.0375:.024;
          box(b,[.025,.021,z],[0,0,z],.05,color);
        }
      });
    },
    observe(t,stats){
      for(let i=t.start;i<t.p.length;i++){
        const {pos,upright}=stats.props[i],[x,y]=t.p[i];
        if(Math.hypot(pos[0]-x,pos[1]-y,pos[2])>.02||upright<.95)
          stats.bad||=bi('周边物品被挪动或碰倒。','A surrounding item was moved or tipped.');
      }
    },
    decorate(T,scene,table){
      const finish=studio(T,scene,table,pantry);
      const pad=table.children.find(o=>o.geometry.type==='ShapeGeometry');
      const key=scene.children.find(o=>o.isDirectionalLight&&o.castShadow);
      const maps={oak:prints(T).wood,indigo:linen(T,'#304660','#ede0ca'),sage:linen(T,'#98ab91','#fffae6')};
      function refresh(items,m,parts,t){
        key.intensity=1.25*t.light;
        pad.material.map=maps[t.finish];
        pad.material.roughness=t.finish==='oak'?.54:.92;
        pad.material.needsUpdate=true;
        finish(items,m,parts);
      }
      refresh.shade=finish.shade;
      return refresh;
    }
  };
}

// Original woven cotton print, including warp and weft and a double-stitched hem.
function linen(T,ground,thread){
  const c=document.createElement('canvas');
  c.width=1536;c.height=1152;
  const g=c.getContext('2d');
  g.fillStyle=ground;g.fillRect(0,0,c.width,c.height);
  g.fillStyle=thread;
  for(let axis=0;axis<2;axis++){
    g.save();
    if(axis)g.transform(0,1,1,0,0,0);
    for(let x=0;x<1536;x+=96){
      g.globalAlpha=.13;g.fillRect(x+24,0,48,1536);
      g.globalAlpha=.46;g.fillRect(x+18,0,2,1536);g.fillRect(x+76,0,2,1536);
    }
    g.globalAlpha=.1;
    for(let i=0;i<1536;i+=3)g.fillRect(i,0,1,1536);
    g.restore();
  }
  let seed=117;
  const p=g.getImageData(0,0,c.width,c.height);
  for(let k=0;k<p.data.length;k+=4){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    for(let j=0;j<3;j++)p.data[k+j]+=(seed>>>28)-8;
  }
  g.putImageData(p,0,0);
  g.strokeStyle=thread;g.setLineDash([5,3]);g.lineWidth=1.5;
  for(const i of [12,18]){
    g.beginPath();g.roundRect(i,i,c.width-2*i,c.height-2*i,46-i);g.stroke();
  }
  const map=new T.CanvasTexture(c);map.anisotropy=8;map.encoding=T.sRGBEncoding;
  return map;
}
