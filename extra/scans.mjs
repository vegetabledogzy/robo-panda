import {props} from './desk.mjs';

// Reader for these three pinned GLBs. Each contains one indexed mesh and one
// embedded JPEG. Read the original Z-up coordinates directly for MuJoCo.
async function scan({model}){
  const r=await fetch(new URL('./models/'+model+'.glb.gz',import.meta.url));
  if(!r.ok)throw Error(model+' HTTP '+r.status);
  let bytes=await r.arrayBuffer();
  if(new Uint8Array(bytes)[0]===31){
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes=await new Response(stream).arrayBuffer();
  }
  const h=new DataView(bytes);
  if(h.getUint32(0,true)!==0x46546c67||h.getUint32(8,true)!==bytes.byteLength)throw Error('Invalid model '+model);
  const len=h.getUint32(12,true);
  const json=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,len)));
  function view(i,type){
    const b=json.bufferViews[i];
    return new type(bytes,28+len+b.byteOffset,b.byteLength/type.BYTES_PER_ELEMENT);
  }
  const image=new Image();
  const url=URL.createObjectURL(new Blob([view(3,Uint8Array)],{type:'image/jpeg'}));
  try{image.src=url;await image.decode()}finally{URL.revokeObjectURL(url)}
  return {model,image,xyz:view(0,Float32Array),uv:view(1,Float32Array),index:view(2,Uint16Array)};
}
export async function loadScans(){
  const models=await Promise.all(props.map(scan));
  return (T,items,m,parts)=>{
    const lookup=new Map(parts);
    for(const [i,s] of models.entries()){
      const proxy=lookup.get(m.body_geomadr[items[i].id]);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(s.xyz,3));
      geo.setAttribute('uv',new T.BufferAttribute(s.uv,2));
      geo.setIndex(new T.BufferAttribute(s.index,1));
      geo.computeVertexNormals();
      if(!s.map){
        s.map=new T.Texture(s.image);s.map.flipY=false;s.map.encoding=T.sRGBEncoding;
        s.map.anisotropy=4;s.map.needsUpdate=true;
      }
      const obj=new T.Mesh(geo,new T.MeshStandardMaterial({map:s.map,roughness:.62,envMapIntensity:.32}));
      obj.rotation.z=Math.PI/2;
      obj.receiveShadow=obj.castShadow=true;
      proxy.material.visible=proxy.castShadow=false;
      proxy.add(obj);
    }
  };
}
