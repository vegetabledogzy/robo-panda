import {loadSimulator} from '../src/loader.js';
async function unpack(s){
 if(typeof DecompressionStream==='undefined')throw Error(bi('请使用新版 Safari 或 Chrome 打开此文件',"Open this file in a recent version of Safari or Chrome."));
 let b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 let raw=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 let files={},n=new DataView(raw).getUint32(0,true),pos=4+n;
 const list=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n)));
 for(const [key,len] of list){files[key]=new Uint8Array(raw,pos,len);pos+=len}
 return files
}
async function load(bytes){
 const url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
 try{return await import(url)}finally{URL.revokeObjectURL(url)}
}

let runtime;
export function ready(progress){
 return runtime??=(async()=>{
 const html=await loadSimulator(progress);
 const data=html.split('id="pack" type="application/octet-stream">')[1].split('</script>')[0].trim();
 const pack=await unpack(data);

 const [engine,graphics]=await Promise.all([load(pack.engine),load(pack.three)]);const T=graphics;
 const mj=await engine.default();const fs=mj.FS;
 fs.mkdir('/working');fs.mount(mj.MEMFS,{root:'.'},'/working');fs.mkdir('/working/assets');
 for(const [path,data] of Object.entries(pack))if(path.startsWith('assets/'))fs.writeFile('/working/'+path,data);
 const modelSource=new TextDecoder().decode(pack['model.xml']);

 return {mj,T,modelSource}
 })()
}
