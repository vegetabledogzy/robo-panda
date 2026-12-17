// Cuts omit idle time after motions settle. All input events still run.
const pauses={
 pipette:[[6.2,10.3],[23.3,27.5],[43,45.31]],
 jam:[[6.35,10.32],[20.6,22.6]],
 probe:[[4.15,7.86],[13.75,16.2],[21.68,24.54]],
 recall:[[11.36,17.52]]
}
export function timeline(id,duration){
 const frames=[]
 for(let n=id==='recall'?-70:-25;n<Math.ceil(25*duration)+44;n++){
  if(!pauses[id].some(([a,b])=>a<n/25&&n/25<b))frames.push(n/25)
 }
 return frames
}
