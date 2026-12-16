"""Generate the workshop's machined parts. CadQuery solids in mm, Z up.
Run from repository root with cadquery 2.8. The STEP files are optional.
"""
import gzip
import json
import math
from pathlib import Path
import struct
import sys

import cadquery as cq
import numpy as np

OUT = Path(__file__).resolve().parents[1] / "textures"
LOCAL = OUT.parents[1] / ".local" / "machining"
LOCAL.mkdir(parents=True, exist_ok=True)
# sRGB, roughness, metalness. The preview and WebGL share this palette.
finishes = {
    "graphite": ("36434c", .37, .65), "frame": ("939fa5", .31, .78),
    "cut": ("cbd1d1", .24, .86), "grip": ("23292d", .74, 0),
    "nylon": ("1b2024", .44, .11), "pin": ("e4ae54", .26, .77),
    "rib": ("41494e", .51, .07), "trace": ("2f5449", .45, .21),
    "inlet": ("1f3035", .53, .34), "bronze": ("bd783c", .33, .75),
    "rail": ("54809a", .42, .62), "blade": ("303b43", .31, .24),
    "core": ("535e63", .38, .78), "mark": ("e0dbc8", .4, .32),
}
assemblies = {}
solids = {}

def part(name):
    global key
    key = name
    assemblies[key] = []
    solids[key] = []

def mesh(finish, pts, faces):
    assemblies[key].append((np.asarray(pts, dtype=float), np.asarray(faces, dtype=np.int32),
                            list(finishes).index(finish)))

def add(finish, wp, positions=((0, 0, 0),), angle=.38):
    solid = wp.val()
    if not solid.isValid():
        raise ValueError((key, finish))
    nodes, triangles = solid.tessellate(.065, angle)
    xyz = np.asarray([p.toTuple() for p in nodes])
    for pos in positions:
        mesh(finish, xyz + pos, triangles)
        if "--step" in sys.argv:
            solids[key].append(solid.translate(pos))

def cuboid(w,d,h):
    return cq.Workplane("XY").box(w,d,h)

def bar(finish,size,locations,bevel=0):
    body = cuboid(*size)
    if bevel:
        body = body.edges().chamfer(bevel)
    add(finish, body, locations)

def plate(points,front,depth):
    return cq.Workplane("XZ",origin=(0,front,0)).polyline(points).close().extrude(depth)

def turned(r,y,d,hole=0):
    path = cq.Workplane("XZ",origin=(0,y,0)).circle(r)
    return (path.circle(hole) if hole else path).extrude(d)

def bolts(positions,plane="XZ",r=2):
    head = cq.Workplane(plane).circle(r).extrude(.85).edges().chamfer(.14)
    head = head.faces(">Z" if plane=="XY" else "<Y").workplane().polygon(6,r*1.08).cutThruAll()
    add("cut",head,positions,.57)
    add("nylon",cq.Workplane(plane).circle(.58*r).extrude(.34),positions,.8)

# Stand and board connector use the same key, stops and clear throat as gpu.mjs.
part("socket")
bar("nylon",(110,28,6),[(0,0,15)],.65)
for sign in (-1,1):
    bar("graphite",(112,8,10),[(0,sign*7.7,23)],.35)
    bar("cut",(106,.85,.5),[(0,sign*10.7,27.75)])
    bar("nylon",(99,3.8,.4),[(0,sign*6.8,27.8)])
    # Keep contact fingers entirely clear of the 7.4 mm opening.
    fingers=[(i,sign*5.4,27.96) for i in range(-48,49) if i not in (-24,-23,-22)]
    bar("pin",(.52,2.92,.08),fingers)
    bar("core",(6,8,10),[(55*sign,0,23)],.34)
    bar("frame",(4,6,.46),[(55*sign,0,27.77)],.16)
    bar("rib",(2,.62,.11),[(55*sign,j,27.945) for j in (-1,0,1)])
bar("rail",(3,8,8),[(-23,0,22)],.29)

part("dock")
deck = cuboid(242,152,12).edges("|Z").fillet(5).edges("not |Z").chamfer(.8)
fix = [(x,y) for x in (-111,111) for y in (-66,66)]
deck = deck.faces(">Z").workplane().pushPoints(fix).hole(8,1.1)
add("graphite",deck,[(0,0,6)])
bolts([(x,y,10.9) for x,y in fix],"XY",3.5)
# Two fine anodised witness lines on the fixture, outside the mating area.
bar("frame",(197,.55,.04),[(0,i*55,12) for i in (-1,1)])
bar("rib",(4,98,.04),[(i*110,0,12) for i in (-1,1)])
bar("rail",(13,2,.04),[(j*89,i*52,12) for j in (-1,1) for i in (-1,1)])

# A single rigid organizer. Nine captive fittings give scale to the scene.
part("tray")
tray=cuboid(92,64,23).edges("|Z").fillet(4).edges("not |Z").chamfer(.8)
pocket=cuboid(27,58,11).edges("|Z").fillet(3)
for x in (-29,0,29):
    tray=tray.cut(pocket.translate((x,0,10)))
add("rail",tray,[(0,0,11.5)],.52)
for x,finish in [(-29,"frame"),(0,"pin"),(29,"cut")]:
    fitting=(cq.Workplane("XY").polygon(6,14).circle(3.5).extrude(5.65)
             .edges("not |Z").chamfer(.44))
    if x==29:
        fitting=cq.Workplane("XY").circle(7).circle(4).extrude(3.8).edges().chamfer(.28)
    add(finish,fitting,[(x+dx,y,16) for dx,y in ((-1.4,-18),(2,0),(-2.3,18))],.63)
part("card")
bar("trace",(168,1.8,74),[(0,-13.1,37)],.23)
bar("inlet",(164,4.2,72),[(0,-10.1,37)],.5)
for x,w in ((-38,22),(14,70)):
    bar("trace",(w,1.8,10),[(x,0,-5)],.26)
    bar("pin",(1.43,.1,8.4),[(x-w/2+1+2*i,s*.95,-5) for i in range(w//2) for s in (-1,1)])
bar("core",(.62,10.6,70),[(-80.85+i*2.1,-2.7,37) for i in range(78)])
# Visible folded heat spreader and copper return pipes.
for z in (9,65):
    pipe = cq.Workplane("YZ").circle(1.5).extrude(161)
    add("bronze",pipe,[(-80.5,-.4,z)],.55)
bar("bronze",(154,3.2,1.6),[(0,-3,72.8)],.38)
bar("frame",(2,26,74),[(s*83,0,37) for s in (-1,1)],.46)
bar("nylon",(2.12,12,1),[(s*82.92,-2,z) for s in (-1,1) for z in range(8,68,4)])
# Machined front plate with two through bores. Its front sits below the fan trim.
profile=[(-82,8),(-75,1),(75,1),(82,8),(82,66),(75,73),(-75,73),(-82,66)]
centres=[(s*40,0,37) for s in (-1,1)]
cowl=plate(profile,12.95,9.8)
for loc in centres:
    cowl=cowl.cut(turned(33.6,15,14).translate(loc))
add("graphite",cowl.edges().chamfer(.56),angle=.20)
add("frame",turned(35.25,13.56,1.06,33.4).edges().chamfer(.19),centres,.22)
add("cut",turned(33.75,13.64,.41,33.46),centres,.25)
for s in (-1,1):
    # Faceplates are chamfered aluminium, with a narrow brushed lip.
    for zs in (-1,1):
        coords=[(s*x,37+zs*z) for x,z in [(3,10),(16,28),(24,35),(4,35)]]
        add("frame",plate(coords,13.64,.74).edges().chamfer(.16))
    strip=plate([(s*x,z) for x,z in [(77,21),(81,17),(81,57),(77,53)]],13.76,.81)
    add("frame",strip.edges().chamfer(.18))
    bar("nylon",(1,.2,23),[(79*s,13.78,37)])
bolts([(s*74,13.96,z) for s in (-1,1) for z in (9,65)])
add("nylon",turned(10.72,12.75,9.62).edges().chamfer(.55),centres)
add("frame",turned(9.55,13.15,.55,8.96),centres)
add("core",turned(8.8,13.1,.5).edges().chamfer(.16),centres)
add("cut",turned(4.2,13.27,.31,3.92),centres)
# Curved, swept vanes. These thin surfaces stay visual-only.
for cx,_,cz in centres:
    for j in range(11):
        vertices,faces=[],[]
        for k in range(11):
            t=k/10
            for l in range(5):
                v=l/4-.5
                a=j*math.tau/11 + .58*t*t+v*(.46-.085*t)
                r=10.22+22.19*t-.92*t**6*(v*2)**4
                n=len(vertices)
                vertices.append((cx+r*math.cos(a),8.15+v*(6-2.2*t)+1.2*math.cos(v*math.pi),cz+r*math.sin(a)))
                if k and l:
                    faces.extend([(n-6,n-1,n),(n-6,n,n-5)])
        mesh("blade",vertices,faces)
# Pickup saddle. Outer grip ribs are at y = ±12 mm, z max = 108 mm.
foot=cuboid(64,22.8,34).edges("|Z").fillet(2.8).edges("not |Z").chamfer(.85)
foot=foot.faces(">Z").workplane().pushPoints([(20,0),(-20,0)]).hole(8,1.2)
add("frame",foot,[(0,0,91)])
bolts([(i*20,0,106.8) for i in (-1,1)],"XY",3.44)
bar("nylon",(53,.52,30),[(0,s*11.48,91) for s in (-1,1)],.22)
bar("rib",(1.25,.28,27),[(i*2.5,s*11.86,91) for s in (-1,1) for i in range(-10,11)])
bar("core",(24,6,.04),[(0,0,107.98)])
bar("mark",(1,4,.06),[(i*2,0,107.97) for i in (-4,-3,-1,0,3,4)])


def pack(items):
    # The existing workshop mesh reader uses float32 position/normal/UV.
    # Here UV addresses one row of material swatches rather than a bitmap.
    coords, rows, indices = [], [], []
    start = 0
    for p, f, m in items:
        coords.append(p * .001)
        rows.append(np.full(len(p), m))
        indices.append(f + start)
        start += len(p)
    p, f, m = np.vstack(coords), np.vstack(indices), np.concatenate(rows)
    a, b, c = p[f].transpose(1,0,2)
    normal = np.cross(b-a, c-a)
    area = np.linalg.norm(normal,axis=1)
    keep = area > 1e-15
    f, normal = f[keep],normal[keep]/area[keep,None]
    # Preserve the separate CAD faces at bevel transitions.
    n = np.zeros_like(p)
    for column in f.T:
        np.add.at(n,column,normal)
    n /= np.maximum(1e-9,np.linalg.norm(n,axis=1)[:,None])
    keep, remap = np.unique(f.ravel(),return_inverse=True)
    p,n,m=p[keep],n[keep],m[keep]
    assert np.allclose(np.linalg.norm(n,axis=1),1) and len(p)<65536
    uv=np.stack(((m+.5)/len(finishes),np.ones(len(p))),axis=1)
    print(key,len(p),'vertices',len(f),'triangles',np.round(p.min(0)*1000,2),np.round(p.max(0)*1000,2))
    return b''.join([struct.pack('<II',len(p),f.size),p.astype('<f').tobytes(),
                     n.astype('<f').tobytes(),uv.astype('<f').tobytes(),remap.astype('<H').tobytes()])

header = json.dumps({'finishes':finishes,'parts':list(assemblies)},separators=(',',':')).encode()
header += b' '*(-len(header)%4)
data = struct.pack('<I',len(header))+header
for key, items in assemblies.items():
    data += pack(items)
    if "--step" in sys.argv:
        cq.exporters.export(cq.Compound.makeCompound(solids[key]),str(LOCAL/(key+'.step')))
blob=gzip.compress(data,compresslevel=9,mtime=0)
print(len(blob),'bytes')
(OUT/'assembly-v1.gz').write_bytes(blob)

