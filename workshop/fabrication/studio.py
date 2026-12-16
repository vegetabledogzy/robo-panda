"""Blender 5.3 Cycles product view & local occlusion for the live assembly.
Use blender -b -t 2 --factory-startup -P workshop/fabrication/studio.py
or python studio.py with the bpy wheel. No external libraries besides bpy/numpy.
"""
from pathlib import Path
import gzip
import json
import math
import struct
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
TEX=ROOT/"workshop"/"textures"
LOCAL=ROOT/".local"/"machining"
LOCAL.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.device="CPU"
scene.render.threads_mode='FIXED'
scene.render.threads=2
scene.cycles.max_bounces=6
scene.cycles.diffuse_bounces=2
scene.cycles.glossy_bounces=4
scene.cycles.seed=7
scene.cycles.use_denoising=True
scene.cycles.denoiser="OPENIMAGEDENOISE"
scene.view_settings.view_transform="AgX"
scene.view_settings.look="AgX - Medium High Contrast"
scene.world=bpy.data.worlds.new("Sweep")
scene.world.color=(.29,.325,.38)

def material(name,h,r,m):
    mat=bpy.data.materials.new(name)
    if not mat.node_tree:
        mat.use_nodes=True
    bs=mat.node_tree.nodes.get("Principled BSDF")
    rgb=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    bs.inputs["Base Color"].default_value=[(v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4) for v in rgb]+[1.]
    bs.inputs["Roughness"].default_value=r
    bs.inputs["Metallic"].default_value=m
    return mat

def pbr(name):
    mat=material(name,"ffffff",.5,0.)
    nt=mat.node_tree
    bs=nt.nodes.get("Principled BSDF")
    def image(suffix):
        node=nt.nodes.new("ShaderNodeTexImage")
        node.image=bpy.data.images.load(str(TEX/(name+"_"+suffix+".jpg")))
        if suffix in ("arm","nor_gl"):
            node.image.colorspace_settings.name="Non-Color"
        return node.outputs["Color"]
    nt.links.new(image("diff" if name=="board" else "Diffuse"),bs.inputs["Base Color"])
    split=nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(image("arm"),split.inputs[0])
    rough=nt.nodes.new("ShaderNodeMath")
    rough.operation="MAXIMUM"
    rough.inputs[1].default_value=.45 if name=="bench" else .15
    nt.links.new(split.outputs[1],rough.inputs[0])
    nt.links.new(rough.outputs[0],bs.inputs["Roughness"])
    nt.links.new(split.outputs[2],bs.inputs["Metallic"])
    bump=nt.nodes.new("ShaderNodeNormalMap")
    bump.inputs["Strength"].default_value=.64 if name=="board" else .34
    nt.links.new(image("nor_gl"),bump.inputs[1])
    nt.links.new(bump.outputs[0],bs.inputs["Normal"])
    return mat

def load_mesh(raw,offset=0):
    n,k=struct.unpack_from("<II",raw,offset)
    i=offset+8
    pts=np.frombuffer(raw,"<f",n*3,i).reshape(-1,3)
    normals=np.frombuffer(raw,"<f",n*3,i+12*n).reshape(-1,3)
    uv=np.frombuffer(raw,"<f",n*2,i+24*n).reshape(-1,2)
    tri=np.frombuffer(raw,"<H",k,i+32*n).reshape(-1,3)
    return (pts,normals,uv,tri),i+32*n+2*k

def geometry(name,arrays,mats):
    xyz,normals,uv,tri=arrays
    me=bpy.data.meshes.new(name)
    me.from_pydata(xyz.tolist(),[],tri.tolist())
    me.update()
    for mat in mats:
        me.materials.append(mat)
    if len(mats)>1:
        me.polygons.foreach_set("material_index",(uv[tri[:,0],0]*len(mats)).astype(np.int32))
    else:
        st=uv[tri.ravel()].copy()
        st[:,1]=1.-st[:,1]
        me.uv_layers.new().data.foreach_set("uv",st.ravel())
    me.polygons.foreach_set("use_smooth",np.ones(len(tri),dtype=np.bool_))
    me.normals_split_custom_set_from_vertices(normals.tolist())
    return me

def instance(me,loc):
    o=bpy.data.objects.new(me.name,me)
    scene.collection.objects.link(o)
    o.location=loc
    return o

def shade(arrays):
    # Bake only local self-occlusion, never another moving body or the table.
    p,n,_,tri=arrays
    tree=BVHTree.FromPolygons(p.tolist(),tri.tolist(),all_triangles=True)
    values=[]
    rays=40
    sky=[]
    for i in range(rays):
        z=2*(i+.5)/rays-1
        t=i*2.39996323
        r=math.sqrt(1-z*z)
        sky.append(Vector((math.cos(t)*r,math.sin(t)*r,z)))
    for xyz,nrm in zip(p,n):
        normal=Vector(nrm)
        start=Vector(xyz)+normal*.000036
        cover=weight=0.
        for ray in sky:
            d=normal.dot(ray)
            if d<=.02:
                continue
            weight+=d
            dist=tree.ray_cast(start,ray,.013)[3]
            if dist is not None:
                cover+=d*(1-dist/.013)
        values.append(round((1-.78*cover/max(.01,weight))*255))
    return values

buf=gzip.decompress((TEX/"assembly-v1.gz").read_bytes())
length=struct.unpack_from("<I",buf)[0]
header=json.loads(buf[4:4+length])
palette=[material(k,*v) for k,v in header["finishes"].items()]
cursor=4+length
data={}
parts={}
for key in header["parts"]:
    data[key],cursor=load_mesh(buf,cursor)
    parts[key]=geometry(key,data[key],palette)
if "--bake" in sys.argv:
    shaded=bytearray(buf)
    start=4+length
    for name,arrays in data.items():
        n=len(arrays[0])
        values=shade(arrays)
        uv=np.frombuffer(shaded,"<f",2*n,start+8+24*n).reshape(-1,2)
        uv[:,1]=np.asarray(values)/255.
        del uv
        print(name,"vertex visibility",min(values),max(values),flush=True)
        start+=8+32*n+arrays[-1].size*2
    (TEX/"assembly-v1.gz").write_bytes(gzip.compress(shaded,compresslevel=9,mtime=0))

# Same jig positions as the initial insertion task. No robot in this still.
instance(parts["dock"],(.12,-.1,0))
instance(parts["tray"],(-.103,-.101,0)).rotation_euler.z=math.radians(9)
instance(parts["card"],(.12,-.1,.028))
for y in (-.1,.1):
    instance(parts["socket"],(.12,y,0))
board,_=load_mesh(gzip.decompress((TEX/"board.mesh.gz").read_bytes()))
instance(geometry("PCB",board,[pbr("board")]),(0,0,0))
bpy.ops.mesh.primitive_cube_add(size=1,location=(.12,.153,.00545))
backing=bpy.context.object
backing.dimensions=(.226,.2304,.0109)
bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
backing.data.materials.append(bpy.data.materials["nylon"])
bevel=backing.modifiers.new("Break edges","BEVEL")
bevel.width=.0006
bevel.segments=3
bpy.ops.mesh.primitive_plane_add(size=1.94,location=(0,0,-.00003))
bpy.context.object.data.materials.append(pbr("bench"))

def light(name,loc,power,w,h,rgb,point=(.12,-.05,.05)):
    a=bpy.data.lights.new(name,'AREA')
    a.energy=power
    a.shape='RECTANGLE'
    a.size=w
    a.size_y=h
    a.color=rgb
    o=bpy.data.objects.new(name,a)
    scene.collection.objects.link(o)
    o.location=loc
    o.rotation_euler=(Vector(point)-o.location).to_track_quat('-Z','Y').to_euler()

light("Key",(-.12,.11,.35),4.8,.29,.44,(1.,.955,.89))
light("Cool strip",(.255,-.28,.27),5.4,.43,.059,(.73,.86,1.))
light("Front",(.425,.13,.18),1.55,.32,.16,(.91,.975,1.))
light("Edge",(-.14,.085,.205),1.18,.19,.36,(.81,.93,1.))
bpy.ops.object.camera_add(location=(.626,.355,.387))
cam=scene.camera=bpy.context.object
focus=Vector((.113,-.013,.052))
cam.rotation_euler=(focus-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=59
cam.data.clip_start=.005
cam.data.dof.use_dof=True
cam.data.dof.focus_distance=(cam.location-Vector((.12,-.09,.076))).length
cam.data.dof.aperture_fstop=15.
draft="--draft" in sys.argv
scene.render.resolution_x=880 if draft else 1800
scene.render.resolution_y=500 if draft else 1024
scene.render.resolution_percentage=100
scene.cycles.samples=5 if draft else 40
scene.render.image_settings.file_format="WEBP"
scene.render.image_settings.quality=94
scene.render.filepath=str(LOCAL/("draft.webp" if draft else "assembly.webp"))
if "--save" in sys.argv:
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(LOCAL/"assembly.blend"),compress=True)
bpy.ops.render.render(write_still=True)

