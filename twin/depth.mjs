// Optical coordinates (right, down, forward) -> Z-up workshop coordinates, in metres.
function validate(frame) {
  const {width:w, height:h, fx, fy, cx, cy, scale, worldFromCamera:m, depth, rgb, timeMs} = frame
  if (![w,h].every(n => Number.isInteger(n) && n > 0 && n <= 4096) || w*h > 2100000 ||
      ![fx,fy,cx,cy,scale,timeMs].every(Number.isFinite) || fx <= 0 || fy <= 0 || scale <= 0 ||
      depth?.length !== w*h || (rgb != null && rgb.length !== 3*w*h))
    throw Error('请检查帧尺寸、时间、内参和深度单位')
  if (!Array.isArray(m) || m.length !== 12 || !m.every(Number.isFinite))
    throw Error('缺少相机到场景的 3×4 外参')
  const dot = (a,b) => m[a]*m[b]+m[a+1]*m[b+1]+m[a+2]*m[b+2]
  const det = m[0]*(m[5]*m[10]-m[6]*m[9])-m[1]*(m[4]*m[10]-m[6]*m[8])+m[2]*(m[4]*m[9]-m[5]*m[8])
  if ([0,4,8].some(i => Math.abs(dot(i,i)-1) > .002) ||
      [dot(0,4),dot(0,8),dot(4,8),det-1].some(v => Math.abs(v) > .002))
    throw Error('外参旋转矩阵无效')
}

// Keep the pixel topology for depth-edge rejection and connected components.
export function reconstruct(frame) {
  validate(frame)
  const {width, height, fx, fy, cx, cy, scale, worldFromCamera:m, depth, rgb, timeMs} = frame
  const stride = Math.max(1,Math.ceil(Math.sqrt(width*height/90000)))
  const w = Math.ceil(width/stride), h = Math.ceil(height/stride), n = w*h
  const xyz = new Float32Array(n*3), colors = new Uint8Array(n*3)
  const foreground = new Uint8Array(n), valid = new Uint8Array(n)
  const indices = new Uint32Array(n*6), points = new Uint32Array(n)
  let count = 0, end = 0
  function triangle(a,b,c) {
    if (!valid[a] || !valid[b] || !valid[c]) return
    for (let k=0;k<3;k++) {
      const x = xyz[3*a+k], y = xyz[3*b+k], z = xyz[3*c+k]
      if (Math.max(x,y,z)-Math.min(x,y,z) > .025) return
    }
    indices[end++] = a
    indices[end++] = b
    indices[end++] = c
  }
  for (let v=0,i=0;v<height;v+=stride) for (let u=0;u<width;u+=stride,i++) {
    const p = v*width+u, z = depth[p]*scale
    if (!(z > .04 && z < 5)) continue
    const x = (u-cx)*z/fx, y = (v-cy)*z/fy
    const X = m[0]*x+m[1]*y+m[2]*z+m[3]
    const Y = m[4]*x+m[5]*y+m[6]*z+m[7]
    const Z = m[8]*x+m[9]*y+m[10]*z+m[11]
    if (!(Math.abs(X-.035)<.57 && Math.abs(Y)<.865 && Z>-.03 && Z<.85)) continue
    xyz[3*i] = X
    xyz[3*i+1] = Y
    xyz[3*i+2] = Z
    for (let k=0;k<3;k++) colors[3*i+k] = rgb ? rgb[3*p+k] : [56,139,155][k]+Math.min(85,Math.max(0,Z*650))
    valid[i] = 1
    points[count++] = i
    if (Z>.012 && Z<.32 && X>-.16 && X<.42 && Math.abs(Y)<.4) foreground[i] = 1
    if (u && v) {
      triangle(i-w-1,i-1,i)
      triangle(i-w-1,i,i-w)
    }
  }
  const boxes = components(w,foreground,xyz,colors)
  return {timeMs,xyz,colors,points:points.subarray(0,count),indices:indices.subarray(0,end),boxes}
}

function components(w, mask, xyz, colors) {
  const queue = new Int32Array(mask.length), boxes = []
  for (let start=0;start<mask.length;start++) {
    if (!mask[start]) continue
    let size = 1
    queue[0] = start
    mask[start] = 0
    const lo = [Infinity,Infinity,Infinity], hi = [-Infinity,-Infinity,-Infinity], rgb = [0,0,0]
    for (let j=0;j<size;j++) {
      const i = queue[j]
      for (let k=0;k<3;k++) {
        lo[k] = Math.min(lo[k],xyz[3*i+k])
        hi[k] = Math.max(hi[k],xyz[3*i+k])
        rgb[k] += colors[3*i+k]
      }
      for (const b of [i-1,i+1,i-w,i+w]) {
        if (!mask[b] || Math.abs(i%w-b%w)>1) continue
        const distance = Math.hypot(xyz[3*i]-xyz[3*b],xyz[3*i+1]-xyz[3*b+1],xyz[3*i+2]-xyz[3*b+2])
        if (distance > .025) continue
        queue[size++] = b
        mask[b] = 0
      }
    }
    // The object is assumed to stand on the calibrated tabletop at z = 0.
    if (size < 12 || hi[0]-lo[0]<.008 || hi[1]-lo[1]<.008) continue
    boxes.push({center:[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,hi[2]/2],
      dimensions:[hi[0]-lo[0],hi[1]-lo[1],hi[2]], rgb:rgb.map(v=>Math.round(v/size)), size})
  }
  return boxes.sort((a,b)=>b.size-a.size).slice(0,16)
}

export function tracker() {
  let prev = [], last = -Infinity, next = 1
  return ({timeMs,boxes}) => {
    if (timeMs <= last) throw Error('帧时间没有递增')
    const dt = (timeMs-last)/1000
    const candidates = []
    if (dt < 1) for (const a of prev) for (const b of boxes) {
      const distance = Math.hypot(...a.center.map((v,i)=>v-b.center[i]))
      if (distance < .025 + Math.min(.1,dt*.5)) candidates.push({a,b,distance})
    }
    const used = new Set()
    for (const {a,b} of candidates.sort((x,y)=>x.distance-y.distance)) {
      if (used.has(a) || b.id) continue
      used.add(a)
      b.id = a.id
      b.velocity = b.center.map((v,i)=>.35*(v-a.center[i])/dt+.65*(a.velocity?.[i]??0))
    }
    for (const b of boxes) b.id ??= next++
    last = timeMs
    prev = boxes
    return boxes
  }
}

// Render only depth and aligned RGB. No synthetic object state enters the tracker.
export function sample(timeMs) {
  const width=240, height=180, fx=212, fy=212, cx=119.5, cy=89.5
  const depth=new Uint16Array(width*height), rgb=new Uint8Array(depth.length*3)
  const t=timeMs/1000
  const objects=[
    [.17+.052*Math.sin(t),-.155,.078,.044,.022,[245,146,57]],
    [.085,.018+.075*Math.sin(.63*t),.105,.047,.039,[35,178,159]],
    [.19,.218,.06,.038,.065,[98,141,236]]
  ]
  for (let i=0;i<depth.length;i++) {
    const a=(i%width-cx)/fx, b=(Math.floor(i/width)-cy)/fy
    depth[i]=820
    rgb.set([76,108,112],3*i)
    for (const [x,y,h,hx,hy,color] of objects) {
      const z=.82-h
      if (Math.abs(.1+b*z-x)<=hx && Math.abs(a*z-y)<=hy) {
        depth[i]=Math.round(z*1000)
        rgb.set(color,3*i)
        break
      }
    }
  }
  return {timeMs,width,height,fx,fy,cx,cy,scale:.001,worldFromCamera:[0,1,0,.1,1,0,0,0,0,0,-1,.82],depth,rgb}
}
