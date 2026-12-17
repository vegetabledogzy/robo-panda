// CC0 asset sources and axis conversions are listed in textures/README.md.
// Decode once per document. Each view owns its own GPU objects.
const cache=new Map()
const atlas={board:'board',viseFrame:'vise',viseBar:'vise',viseBoss:'vise',viseJaw:'vise',wrench:'wrench',spanner:'spanner',ratchet:'ratchet',driver:'driver',mug:'tea',saucer:'tea',meter:'meter',journal:'binder',book:'binder',spoon:'spoon'}
function load(name){
 if(!cache.has(name)){
  const promise=(async()=>{
   const src=document.getElementById('asset-'+name)?.textContent||new URL('./textures/'+name,import.meta.url).href
   if(name.endsWith('.webp')){
    const img=new Image()
    img.fetchPriority=/^(oak|bench)_Diffuse/.test(name)?'auto':'low'
    img.src=src
    try{await img.decode()}catch(e){
     if(src.startsWith('data:'))throw e
     img.src=src.replace(/\.webp$/,'.jpg')
     await img.decode()
    }
    return img
   }
   const res=await fetch(src,{priority:'low'})
   if(!res.ok)throw Error(name+' '+res.status)
   const bytes=await res.arrayBuffer()
   if(new DataView(bytes).getUint16(0)!==0x1f8b)return bytes
   return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  })()
  cache.set(name,promise)
  promise.catch(()=>cache.delete(name))
 }
 return cache.get(name)
}
// The view requests only the materials it creates. None of the decorative
// requests can race the high-priority physics pack on the first visit.
const slots=key=>[['oak','bench'].includes(key)?'Diffuse':'diff','nor_gl','arm'].map(field=>key+'_'+field+'.webp')
export async function materialsReady(){
 await Promise.all([...cache.values()])
 await new Promise(resolve=>requestAnimationFrame(resolve))
}
export function unpack(T,bytes){
 const [n,count]=new Uint32Array(bytes,0,2)
 if(8+32*n+2*count!==bytes.byteLength)throw Error('Invalid mesh length')
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(bytes,8,3*n),3))
 geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(bytes,8+12*n,3*n),3))
 geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(bytes,8+24*n,2*n),2))
 geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes,8+32*n,count),1))
 return geo
}
async function maps(T,key){
 const oak=key==='oak'
 const [d,n,a]=await Promise.all(slots(key).map(load))
 const tex=image=>{
  const m=new T.Texture(image)
  m.flipY=oak||key==='bench';m.anisotropy=4;m.wrapS=m.wrapT=T.RepeatWrapping
  if(oak)m.repeat.set(.77,1.17)
  m.needsUpdate=true
  return m
 }
 const map=tex(d),normalMap=tex(n),roughnessMap=tex(a)
 map.encoding=T.sRGBEncoding
 return {map,normalMap,roughnessMap,metalnessMap:roughnessMap}
}
function release(maps){
 for(const key of ['map','normalMap','roughnessMap'])maps[key]?.dispose()
}
function protect(material){
 let live=true
 material.addEventListener('dispose',()=>{
  if(live){live=false;release(material)}
 })
 return ()=>live
}
// Packed from the same scans as the final diffuse maps by tools/table-preview.mjs.
// Keep the palette in this module. No image decoder, network wait or extra import.
const previewMips={"oak":"OhYGOhYJQhsKOxgGPhoLPxwMPxoJQhoHPRkKOxcIPRkKMhEDNxgKPBkINxQEPRgGPRgGPRkKOhgKPBgJOBQFPhoLPRgGOhYGNxYIOxkJSCEPNRQGOhYGPhkIRB4MOBcJAh0AEwYAAAkICRkJBAAPHgQJGBIUBAkTBA4JBQ8CCRMbGAsEHQIACR0eEhgTHRMACAkJCQgNExQeBwsSAgYYEgYTAAgPBg4ICAMfGBMODx4NAx8YDgkYEgIDAAQOGgIeEhsbDB0CBBQACBkOHR0JAAkJGQ4BEhMJAgYLEgYGHx8CDxQIBgIOBRMACRMTEwYeAg8OAAkIFAQTAAMECxoPHgwLAhQTEwkOFAgACQgICRMdHQkACAATEwIeCxIGBh8fAg8AEw0FDgQJCQkTCA0GBgQAGBITEw4EEhsABQ4FABMbCwMeBBMSARQIEwkIExMJCA0SGx0CCQkGBgsMDQgMGx4PFAUABQ4IBA4JGQgJBgITAAATEwgUBQQYDh4DAgIaDQ0LDA8CEhgABQkJABMSHxMGEhgdAgkTBh4LBAYGEhseAAMeHQYLBAgUAAQJEwAFBAAfGAATFAQIDgAeCwQHGgQOCA4PAggUFAUTCQMNEwAdAgkUExMYEgIeCxIGAgwbHgMOCA0DFBMJExQIExMACAIDHxIJCBQFGQ4UBQkTAh4bGwsMAB4SGxQEGQkTCAgJDQ0JDgQNEwAGAgsfCAgfGB4DAAUAExsSDQQACRMUAh0FABgYABMABQgAAAQABB4GHx8IDhMIHx8UBBMTCQkIFAMIEhgIAAgJBgIYGAYdDBsCDw0FDgUACQMNAAkNDQYGBQ4ACQkTFAQJAAkIHQIOBRgbHgcGAhgfABMJCR0dCAAdAhIbBAMTCQYCGx8CAhIbAh0DBQMCDggTCQkJEwkTBgIAAAADAg4FHx8PGh4HABoACBsECQkfEh0CCA0NCBMUAwQJAAgDDQQHAgAABh0EGwIAAAQAEw4ECQkOCRMAEwkCDwAJEwIACBgfFAgCEwcaAAkACQkJCRMJExMAExMTCQ0NCQ4TCAAEAgYLDAIPBBsCBgkAExMbEggNDhkEAx0CCAASHxQIDgQSGAkIAhQHHhgYEwAEABgSExMEGwYdCQAICRMUDQ0ICQICGwwTEwgOAgYABQkTFAkTCQ4JCA0dBgQUEh8DBBQECQAJEwICDxoSGxIYAgYJAAkTExQCBwkAAh0TAAkICQkGAhsSCBMIDgIGAAUUCBgIDQ0YEgkAAgYEDgATAAgUCAkTDggLEg8GGBgJAA8CCQkOBBkOAhMTCRMTGQATEwATHQYbGAIGCQ4EAwAEDgQYEg0NAAkJCQgAHg4OGQ4EFAgTAAAEHgYeHh8fAAUSGB8YDQgEFAkTExMJEwkACQgJCQYGCwwCBgQOBgYOBA8CFAgAEx8SCQgNDRoUGBIUBAACGQ4AHgYGDwISGxsbDQQJEx0CBA4IEwkJAhMJABMTDwICBxsSCAkIDgIdAB4JExQIAAgACBIYDwIeABQIFBMACB8bAAgdBh0eBBsSCwYTEh8TCAQbHQYJCQIdEwkJCR0CAgYbEgIdEhsCDwkJAAQJEwkTDggTCQMFBA4JCA4IAAQSGw0FABMAHgUOHgsGBhgfAAgAAA0NCAkDDR8fEwgTCR0GGwwCHQQbBgYUBR0dFAgJCQAZHQIDBQQbEwIOBQAIEhsTBRMJBwIfGxIbBh4TFBQEBQ4JCQkAHQYJDggTCAAGAhsMCAkEDgIGAAITHQAECQkJAAYdHR0EDgkIAAgJCBIbHR4dHQICGwwGABQECQkdAggUCQASHwYGEhgNDQMNAgILDAIdCA4eHRQTHR0UBAEEGRkTBhMCCA4JCBQIAAgIDgkFHQICAgsMAgIUEhgYBgIEFBMJCAAGHQkOExMJEwYGGxICDxIbHgMSGAYGDggNCAkTAAgAAggOCRMABAAIExQICAAJBxoLCwULDxobGw4FCAAJExIYCAkIFBMTBQ0GBhgfBhMECx4DDQgGAw4FEwkACQkTAx4IDhQIFBMOGQgUGAQACAceGBsaCx0dEhsABQUACQkIFAMECQATCA0NBgIYDAIGBAseAwMECAMUBRMTCQgTEwAICBQABAATCQQIAAkIDQQCAgsEHgseBwUNBAQFDgkJCAAdBhkAEwgNCAIHGwwCHQQLAgMABAAIAAkICQATAgANBAgOAAQTAA8CEhsGAggJAgIbGxoLAgcIGAMEHg4OGQQADQ0JDh0GExMCHRsSCAMECwIdAwUAEw4ICAkZCQYdBgIFAAAECAkOBRQJAAUACR4HCA4eCx4HHxgDAhoDFAETFA0NEhgIDQIGBgYfHwIPBQsCHQAEBh0OGQkICQkIDQkICBQACBMTDgUAExQFAB4eBxsbDAsCDxsYAAQFFAkIGQ4eHRMUCAkJEx4CHx8CEwUOAg8UCAAJDhkTExMTAwgJCAQOAAkAGRQIHR0fEgACHg8EFBIbCAAABQkFEhsTCQgOBgISGAYGCQkGExsYBg8EFB4dCQgDDRsSCBMJCRQIHwQEDgkIAAkOCAkTCQgDAhoUCwwPGgQACBMICAQODQQIDgYGCQkAEx0CAgYbDAQUBA4eABMIAgAbEggDHxIbEg4FBA4JBQkJFAQTAAAEHQYaDxgLDhkEAAgJAAUFABsSCRQGHRMJFAgdHgIHGBICHQQbHg8UCAgDGxIJAB8fDwINBAgUAAgTEw4EARgYBAAJGgcLCx8SCA4JABQFBQMUCQkJCAkTCQMIDx4CDxsSCA0SGwIdCQgGAgkJABkfHw8aAgYICRQTHxgOBAAJDhkAAhoHFAkUBQEUCAAACBMJBh0ACAkACAAACAYCBh0bEgYCDBgeDxsfAA4bEhgSEhIABgATCQgACAAEGBIAFBsSCRMaDwwLHgcAEwIGDwICAAkUAAgJEw0NDhkGAggJGx8dAhgYAgADAgIAGwQPGgIdDgUNDR0CDgQdAhsECBMJCQAAGgcLCwYCDBsGBgAECA4JAAkIEwANAA4IBgICBwkABgIbGAQUABoCDw4FDxoEFAsFCA0TCA4EHR4OGQIdBh4ICxoHCxkCAgwbBAALBQgJHRMTCQgACAAOCAgJAg8fGB0eGxgICA4FHhQLHg8aBRQOBAYCEwkbEgAJGwQaBxMIBBsaDwMDHgcbHwIPDgUfEgATEwkTAAgAAAgIDgICGB8GAhsEBQAUHgIdCwUABQUNAQEUCBMTHxIJGQ4THh4ECRIbGgcMCwIPGBsCBg4eHxgICQAZCBQEAAkIBRQeBxsSBgIbEgQOCwUCBg4FDhkFDgMIAAQIDQAIABkLBB4OGxITFBoHCwsaFBIYAg8UHgEBAh0fEhMACAAJEwQUAgcbGAICGAwIAB0eAg8LBQ8eBQsOExQJBh0OGQ4TDhMEDg4IBQ0aAgsFGg4GEx4PDh4IABMAEwkTCQgUEhgFAAYPGxsGHhsMBA4JCAIeDh4ABQUOFAQACQgJGwQACA4IBQ4AGQgUGgILGhoLEh8CAA4FEhsSGAgNCBQIABMAAh0CAhgfHR4bDAQADgUCABsSDgUEDhQSGRkAEw4EFAQOBQgNCQgZABoCCwQSGwIABgYOHggAAAkEAwgJCAATCQgABwcYGwcCGwwTAA4eAgMbDA4FGQ4GBggTAh0UCAAEDgUdAh0eBAAaBwsMGxgCBgkTBx4TCQkUCAATCQgACBMCBh0CGBgCBhsfAg8LGh4PGwwPAgkABx4CHQ0IAAgDBQ4EEhsOHgQOGgcLBBsSBgITCQMeGB8GAA0AGQASGAAICQkCDxgfBgIMGx4UFBoCABsECQQTABMCAAgAEwATGxILBQQOGwUFDhoaCwwLBQ4ECBMAGhsSEwAEFAYdAAkUEwUABgIfHwYCDBseDw4aEhQbEgkIGQAOBBMTCQkUCAATDgUFDg4IBQ4eGg4JCx4bEhkODh4OCBIYBA4IExMAAAgCBh0dHxgdHhgbHg8OHhMAGxIABQQODgUCBggAEwIJEwseHgMTBAUADxoUEwsEGwQJAAsFABMTCQgJCAkBGAAJCA0dAhgfBgIYGB4PDh4TABsfAAQIABQFAgYSGAkEDwIUHh8bGxIeBwIeDhkABBsECQkUBQATBBsFFAYPExQABAYGHQYbGAICGAseAwMaExMbHxMIBAMACQ0NGQkfEg4JDgUSGxgbHgcdHg4ZAAgACQAIDwIAEwQACAANDRMACQgPAgIHGxICAh8bHgMAGgIPDhkIEwgJExMICAQAEwIOBAACFAkMGx4PAh4AEwAeCwQTAA4FCQ4IABMABh0AAAkJDQgCHQsSAgIbGB4DDgQPHRgYCA0SGxMTCQkEFAATDgkOBQgJEh8CBwICDBsCBxsSCBgDHh8YExQTEwkJEw4AEwgNDx4bHwYCGBsCDwAeHQ8fEgkTAAAJEx0dBBQAEwkIAAIIDgkZHhQdHhgLBh0AHggADx4fEgQAGQAGHRIBCRMeDx0eGx8CBhgMHg8OHgAOABkNBBMAABMGBhIbCQQTCA4FCBQSGAICAh0ECwYdABMCAA4FCRMTFAYdExMIAAkIBQMeAhsfBgIMGwIPDx4TFAAJHQISHwkICQQEAAAJABMUBR8fGB8dAgICBQseBwkJCQ4JBAgAHx8EDQESCA4JCQQAHR4bGAICGBgeDwsFCA0OCA8dEh8PAgAIGQ4OExQIAAQYHw4ZFAQeAgQLGgcbEh8SFAUIDgUAEwkTABMAHQIIDg8CCwwGBgwbAh0OHg0IAAgDBAkABh0CHhIbCA0ABBQICQkJCBQJFAkEDh4HFAgJAAAFHxgTCQIPEwAIDg0IBAkGBhsSAgYMGwIdAB4ACBgEAwgSAQAAAh4SGBMJAAgUBBgfAAQeAgIeBQ4LBRsSCQAPHh8fEwkIABMTCA4JCAIdEwkYGx0CGBsCDw4eEwYOCAgIAAUJEwICExMJCQAIBh4TABsSHQICAgULCwUYHxgIHR4TAAgNGQAJEwgAEhgICAYGEhgGAhgMHgMOBRMTGxIJEwkIFAkACAQOAAkUCR0CCQASARQTAh0IFB4dDwIYEh0eEhsIAAgUABMIABMJAg8PBh8YBwIYGAIGCwUIExsSAAQACQkAAAQFFBkJAAkJBBgbExMUExMJHh0aAAQDARgABRIbAh0EAAgTCBQDDRMJAg8bEgIdDBgFABQEBgYOAAkEGQkPBh0GBRQTCRQJAAgAEwkEBwceHggOCwUTCQ4JHR4SGwgACBQIEwgUCQgJCAICDhkCBhIbHh0OBAYCDggDBQkJCQACHgQOEwAAEw4ZHxsYEh4HDgUFDgsSBh4TAAAFHxIeDwgUBgISGAYdEwgCHQsSBh0fGB4PAQECHRsfDwIfGAYABg8SGBMJAAgACAkUGBgGBgkIHgseDgMFEgEABQ4ZCQASGA0ICA4JEwATAgYbEh0dHx8FABgEHg8YEgkIGx8DAh0dCBQAEw0NAx4ICQ0EFB4DHgQLGg4JCBIYFAgSGwgJCQAIEwgUBgIJCQICGxIICBgfHg8UBAgAFAgJCB8SHQYDAgUUCRMACBMIBBsJCA8eAxoIDh4AAwUJAA4FBAAECQQACA0IAAkTEwACAhsYAgYYGw==","bench":"HTVCGjE+NkpULkJMKT1IJjhILT5OMUVTIjxKGDRCHzdFPlBaIT5OLTtDKDtJKT1LLUJQKkNRHjpJGjdGKDtFKEFQLT5KIjhGLD1MLkRSKkJPJj5MHDtLM0VQKT9MJTdCCAgICgAAAAAEFAAAAAAAAAAACgoKChcPFgQCAgICBx4eHg8OFxcAABQUAAAAAAAACgoACgoAFw8EBAICBxkZHh4eFhYUHx8fFB8KAAAAAAAKCgoAFAAfBA8OBwcCEBUVEBAbCBQXHx8NHQABAQEBAQEAAAAAAB8EHh4CBxkQEBAVFQgKCgofHx8fAAEBAQEBAQEBAQEAHwQDHgIdGh4QEBwMEhIEFxQUFB8AAQkJCQABAQEBABcICAMeAh0ZGwwIDAwcHAQEBAQUFAoJCQkJCQEBAQAAFwgIHg8dHREIHAwMDAwcFhYWFhYECgkJCQkJAQkJCQEXFgMDHgIdGR4MDAwMDAwYGBYWFgQXAAkJCQkBAQAAAAUGEAMDAhkQGhEbGxsbGwYPBAQWFBQfFwoKCgAKBQUXDxgGBB4CEBAQHh4eHhYWFhYWBA0UFBQFHxcXFxcXBQ8eBgYPHgIdEB4ZEAMDFhYWFgQEBBQOBRcXFxcXBQ4OHhAGBh4eAgIZEB0dHQMWFhYWBAQEFAUFBQUXFwUFDg4PHhgGEB4CBxkZHR0DFhYWAxYWFhYEBBQFBQUODg4ODg4YBgYeHgIdHR0dHQYGBgYWFhYWFhYEFAUODg4PBRcXFw4PBh4bAh0ZBhAQHh4YDwYPDxgPDg4FBQ4ODgUFBQUFDg4PHh4CAhkQEB4eHh4eBgYGBhYWDg4ODhYEBQUODg4PDw8QHgICGRAQHh4aEBAZGRkZAwMeEBAeBg4FBQ4ODxgOBR4eAh0HBhAeEREZGRkZHR0dHR0dGRkQDg4ODhgGGAUOHh4CAgcQGhoVERoaEBkHGR4eFRUVFRUbDx4eEAcQDxgDAwsCBxAQGhUVGhoZGhEVGwgcHAwcHBwIDBUVEB4GBgMDCwIHGQcaEREeGhUbHh4bCBwcHAwMDBwcFREZGRAQAwMLCwsCBxAZEB0CEB4eEBAeDAwMDAwMDAwMFRkRBgYeHgsLCwIHGRERGhoaGhAQAwMbGwwMDAwMDAwMDBUGBhAeCwIdHRAZGRARFRoaFRUQHgwMDAwMDAwMDAwVFQYGHhsLAgICGQcVFRUMDAwIGwMdHhsIEhwTHBwMDBURBgYeDwsCHR0HEBUbGxsVCAgICAgSEhITEwkTHBwMGxUPDwMQCwIHGRkeGwgICAgKCgoIFxMTCQkJCRMTExwSEhISAwMCHRkQGh4IEhIKCgoXFwQXCQkJCQkJCRMTHBISCgoDAx0CGR4VCAgKEhMTEwoKFAQACQkJCQkJExMTEhIbGwMDAgIHAx4eCgAKCgAKAAoXFwAJCQkJCQkJExISEhsbAxQLCwIQHhsICggKCgoAABYfCgAAAAAAAAoKEggSCBsDHx0CHR0ZEA=="}
export function previewMap(T,key){
 const bytes=atob(previewMips[key]),n=bytes.length-96
 const rgba=new Uint8Array(4*n)
 for(let i=0;i<n;i++){
  const k=bytes.charCodeAt(i+96)*3
  for(let j=0;j<3;j++)rgba[i*4+j]=bytes.charCodeAt(k+j)
  rgba[i*4+3]=255
 }
 const tex=new T.DataTexture(rgba,Math.sqrt(n),Math.sqrt(n),T.RGBAFormat)
 tex.flipY=true;tex.encoding=T.sRGBEncoding
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.magFilter=tex.minFilter=T.LinearFilter
 if(key==='oak')tex.repeat.set(.77,1.17)
 tex.needsUpdate=true
 return tex
}
// Keep normal and packed-map shader defines stable when the full scan arrives.
function flat(T,r,g,b){
 const m=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1)
 m.needsUpdate=true
 return m
}
function worktop(T,material,key,daylightOn){
 const oak=key==='oak'
 const live=protect(material)
 material.map?.dispose()
 const packed=flat(T,255,oak?240:201,oak?0:220)
 Object.assign(material,{map:previewMap(T,key),normalMap:flat(T,128,128,255),
  roughnessMap:packed,metalnessMap:packed,roughness:oak?.89:.91,
  metalness:oak?0:.7,envMapIntensity:oak?.48:.62})
 material.normalScale.setScalar(oak?.23:.38)
 // Keep broad light panels from bleaching the whole surface at grazing
 // or overhead camera angles. The albedo transform is identical at both LODs.
 const key0=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key0+'-matte-'+key+(daylightOn?'-day':'-classic')
 material.onBeforeCompile=shader=>{
  if(oak&&!daylightOn)shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
   '#include <map_fragment>\n diffuseColor.rgb = diffuseColor.rgb * vec3(.67,.89,1.02) + vec3(.052,.042,.032);')
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor = max(roughnessFactor, '+(oak?'0.79':'0.59')+');')
   .replace('#include <aomap_fragment>','#include <aomap_fragment>\n reflectedLight.directSpecular *= '+(oak?'0.12':'0.54')+'; reflectedLight.indirectSpecular *= '+(oak?'0.16':'0.72')+';')
 }
 if(typeof Image==='undefined')return
 maps(T,key).then(set=>{
  if(!live())return release(set)
  release(material)
  Object.assign(material,set,{needsUpdate:true})
 }).catch(e=>console.warn('Retaining preview material',key,e))
}
export function benchFinish(T,material){worktop(T,material,'bench',false)}
export function wood(T,material,daylightOn=false){worktop(T,material,'oak',daylightOn)}
export function detail(T,g,proxy,key,w,d,h,shared){
 if(typeof Image==='undefined'||!Object.hasOwn(atlas,key))return
 const mat=shared?.mat??new T.MeshStandardMaterial({roughness:.93,metalness:1,envMapIntensity:.65,side:T.DoubleSide})
 const images=shared?.images??maps(T,atlas[key])
 if(shared)Object.assign(shared,{mat,images})
 const live=protect(mat)
 // Keep the same parent transform and physical envelope during loading.
 const mesh=new T.Mesh(new T.BufferGeometry(),mat)
 mesh.visible=false;mesh.castShadow=mesh.receiveShadow=true
 g.add(mesh)
 Promise.all([load(key+'.mesh.gz'),images]).then(([bytes,set])=>{
  if(!live())return release(set)
  mesh.geometry.dispose()
  mesh.geometry=unpack(T,bytes)
  // The red channel of each packed ARM map stores baked ambient occlusion.
  // Reuse the existing buffer and texture across the scanned props.
  mesh.geometry.setAttribute('uv2',mesh.geometry.getAttribute('uv'))
  mat.aoMap=set.roughnessMap
  mat.aoMapIntensity=key==='board'?.76:.54
  Object.assign(mat,set,{needsUpdate:true})
  mesh.scale.set(w,d,h)
  mesh.name=key+'-detail'
  mesh.visible=true;proxy.visible=false
 }).catch(e=>console.warn('Using fallback '+key,e))
}

// One optional request, shared by both card tasks. The original controller
// and body transforms remain in use while the CAD meshes stream in.
export function assemblyGeometry(T,buffer){
 const dv=new DataView(buffer),length=dv.getUint32(0,true)
 const {parts,finishes}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)))
 const meshes={}
 let offset=4+length
 for(const name of parts){
  const n=dv.getUint32(offset,true),size=dv.getUint32(offset+4,true)
  const end=offset+8+32*n+2*size
  const geo=unpack(T,buffer.slice(offset,end))
  const uv=geo.getAttribute('uv'),rgb=new Float32Array(3*n)
  // V carries the Blender visibility bake in the part's own frame.
  for(let i=0;i<n;i++)rgb.fill(uv.getY(i),i*3,i*3+3)
  geo.setAttribute('color',new T.BufferAttribute(rgb,3))
  meshes[name]=geo
  offset=end
 }
 if(offset!==buffer.byteLength||!meshes.card||!meshes.socket||!meshes.dock||!meshes.tray)throw Error('Invalid assembly')
 const palette=Object.values(finishes)
 function swatch(values){
  const tex=new T.DataTexture(new Uint8Array(values.flat()),palette.length,1,T.RGBAFormat)
  tex.minFilter=tex.magFilter=T.NearestFilter
  tex.needsUpdate=true
  return tex
 }
 const map=swatch(palette.map(([hex])=>[...hex.match(/../g).map(v=>parseInt(v,16)),255]))
 map.encoding=T.sRGBEncoding
 const pbr=swatch(palette.map(([,r,m])=>[255,Math.round(255*r),Math.round(255*m),255]))
 const material=new T.MeshStandardMaterial({map,roughnessMap:pbr,metalnessMap:pbr,
   vertexColors:true,metalness:1,roughness:1,envMapIntensity:.91,side:T.DoubleSide})
 material.addEventListener('dispose',()=>pbr.dispose())
 return {meshes,material}
}
export function fitAssembly(T,targets,lifetime){
 if(typeof Image==='undefined')return
 let live=true
 lifetime.addEventListener('dispose',()=>{live=false})
 load('assembly-v1.gz').then(buffer=>{
  if(!live)return
  const {meshes,material}=assemblyGeometry(T,buffer)
  for(const [name,proxy] of targets){
   const mesh=new T.Mesh(meshes[name],material)
   mesh.name='cad-'+name
   mesh.castShadow=mesh.receiveShadow=true
   mesh.position.copy(proxy.position)
   proxy.parent.add(mesh)
   proxy.visible=false
  }
 }).catch(e=>console.warn('Using fallback assembly',e))
}
