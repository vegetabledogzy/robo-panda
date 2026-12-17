"""Render the MuJoCo snapshot from capture.mjs in Blender 5 with Cycles."""
import json
import sys
from pathlib import Path
from mathutils import Vector
import bpy
import numpy as np

base = Path(__file__).resolve().parents[2]
cache = base / ".local/film"
data = json.loads((cache / "scene.json").read_text())
buf = (cache / "scene.bin").read_bytes()
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
width, samples = map(int, args or [1800, 24])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = 'CPU'
scene.cycles.samples = samples
scene.cycles.use_denoising = True
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.cycles.max_bounces = 16
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 5
scene.cycles.transmission_bounces = 14
scene.cycles.sample_clamp_indirect = 5
scene.cycles.seed = 17
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("Window light")
if not scene.world.node_tree:scene.world.use_nodes=True
world=scene.world.node_tree.nodes.get("Background")
world.inputs["Color"].default_value=(.28,.36,.47,1.)
world.inputs["Strength"].default_value=.58

def finish(name, color, rough, metal=0., coat=0., ior=None):
    m = bpy.data.materials.new(name)
    if not m.node_tree: m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs['Base Color'].default_value = [*color,1.]
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    bs.inputs['Coat Weight'].default_value = coat
    bs.inputs['Coat Roughness'].default_value = .22
    if ior:
        bs.inputs['Transmission Weight'].default_value = 1.
        bs.inputs['IOR'].default_value = ior
        # Keep the floor under the vessels lit through the transparent panes.
        nt=m.node_tree
        ray=nt.nodes.new("ShaderNodeLightPath")
        mix=nt.nodes.new("ShaderNodeMixShader")
        thru=nt.nodes.new("ShaderNodeBsdfTransparent")
        thru.inputs[0].default_value=(.89,.92,.92,1.)
        nt.links.new(ray.outputs['Is Shadow Ray'],mix.inputs[0])
        nt.links.new(bs.outputs[0],mix.inputs[1])
        nt.links.new(thru.outputs[0],mix.inputs[2])
        nt.links.new(mix.outputs[0],nt.nodes.get('Material Output').inputs[0])
    return m

def top():
    m=finish('Oak',(.38,.23,.10),.47)
    nt=m.node_tree
    bs=nt.nodes.get("Principled BSDF")
    uv=nt.nodes.new("ShaderNodeTexCoord")
    for name,field in [('Diffuse','Base Color'),('arm','Roughness'),('nor_gl','Normal')]:
        tex=nt.nodes.new("ShaderNodeTexImage")
        tex.image=bpy.data.images.load(str(base/f'workshop/textures/oak_{name}.jpg'))
        if name!='Diffuse':tex.image.colorspace_settings.name='Non-Color'
        nt.links.new(uv.outputs['Generated'],tex.inputs[0])
        conn=tex.outputs[0]
        if name=='Diffuse':
            wash=nt.nodes.new('ShaderNodeMixRGB')
            wash.inputs[0].default_value=.25
            wash.inputs[2].default_value=(.40,.32,.24,1)
            nt.links.new(conn,wash.inputs[1]);conn=wash.outputs[0]
        if name=='nor_gl':
            normal=nt.nodes.new("ShaderNodeNormalMap")
            normal.space='OBJECT'
            normal.inputs['Strength'].default_value=.32
            nt.links.new(conn,normal.inputs['Color'])
            conn=normal.outputs[0]
        if name=='arm':
            sep=nt.nodes.new("ShaderNodeSeparateColor")
            nt.links.new(conn,sep.inputs[0]);contrast=nt.nodes.new('ShaderNodeMath')
            contrast.operation='MULTIPLY_ADD'
            contrast.inputs[1].default_value=.25;contrast.inputs[2].default_value=.40
            nt.links.new(sep.outputs[1],contrast.inputs[0]);conn=contrast.outputs[0]
        nt.links.new(conn,bs.inputs[field])
    return m

pane=finish('Glass',(.996,.999,1.),.015,ior=1.45)
water=finish('Water',(.93,.99,1),.014,ior=1.333)
oak=top()
leather=finish('Coaster',(.075,.045,.026),.69)
def unpack(spec,kind='<f4'):
    offset,n=spec
    return np.frombuffer(buf,dtype=kind,count=n,offset=offset).reshape(-1,3)

def add(s):
    v=unpack(s['position'])
    f=unpack(s['faces'],'<u4')
    kind,shape=s['kind'],s['type']
    if not len(f):return
    name=s['name'] or shape+str(s['i'])
    size=np.ptp(v,axis=0)
    if kind>=0:
        m=pane if kind==0 or (kind==5 and shape=='TorusGeometry') else water
    elif s['texture'] and max(size)>1: m=oak
    elif s['texture'] and shape=='CylinderGeometry' and max(size)<.12:m=leather
    else:
        c=s['color']
        if s['physical'] and max(c)>.55:c=[.77,.79,.795]
        if s['texture']:c=[.17,.118,.092]
        # Legacy snapshot of the two pitcher handle pieces, now graphite.
        if np.allclose(c,[.02028856,.06480327,.05612849]):c=[.046,.042,.039]
        m=finish(name,c,s['rough'] or .35,s['metal'] or 0.,.36 if s['physical'] else .12)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(v.tolist(),[],f.tolist())
    mesh.update()
    if s.get('normal'):
        mesh.polygons.foreach_set("use_smooth",np.ones(len(f),dtype=bool))
        mesh.normals_split_custom_set_from_vertices(unpack(s['normal']).tolist())
    mesh.materials.append(m)
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    if kind==0 and shape=='CylinderGeometry':
        # Solidify only the wall. Seam welding preserves a continuous round rim.
        import bmesh
        piece=bmesh.new();piece.from_mesh(mesh)
        bmesh.ops.remove_doubles(piece,verts=list(piece.verts),dist=.000001)
        piece.to_mesh(mesh);piece.free()
    if kind==0:
        mod=obj.modifiers.new("Glass wall","SOLIDIFY")
        mod.thickness=.0014 if shape=='CylinderGeometry' else .0025
        mod.offset=-1
    if kind<0 and shape=='BoxGeometry' and min(size)>.003 and not s['physical']:
        mod=obj.modifiers.new('Edge break','BEVEL')
        mod.width=.0007
        mod.segments=3

for s in data['shapes']:add(s)
def aim(obj,point):
    obj.rotation_euler=(Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()
def box(name,pos,scale,color):
    bpy.ops.mesh.primitive_cube_add(size=2,location=pos)
    ob=bpy.context.object
    if name=='Reflector':ob.visible_camera=False
    ob.scale=scale
    ob.data.materials.append(finish(name,color,.84))
box('Backdrop',(-1,0,.2),(.004,3.,2.),(.082,.064,.055))
box('Reflector',(-.65,-.32,.23),(.035,.165,.6),(.94,.97,1.0))
box('Flag',(.30,.84,.39),(.17,.018,.32),(.028,.033,.034))
box('Bounce',(.2,-.82,.24),(.27,.03,.28),(.8,.77,.73))
target=(.13,-.101,.149)
def light(name,position,w,h,power,color):
    l=bpy.data.lights.new(name,'AREA')
    l.shape='RECTANGLE';l.size=w;l.size_y=h;l.energy=power;l.color=color
    obj=bpy.data.objects.new(name,l);scene.collection.objects.link(obj)
    obj.location=position;aim(obj,target)
light('North',(-.30,-.66,.66),.76,.63,23.,(1,.81,.60))
light('Bounce',(.68,.18,.59),.71,.68,3.,(.82,.91,1))
light('Edge',(-.38,.49,.41),.125,.65,11.,(.74,.86,1))
light('Rim',(.39,-.44,.27),.039,.46,1.1,(1,.92,.82))
light('Card',(-.12,.58,.43),.095,.58,2.1,(1,.91,.77))
bpy.ops.object.camera_add(location=(.94,-.322,.363))
cam=bpy.context.object
aim(cam,target)
cam.data.lens=47
cam.data.clip_start=.007
cam.data.dof.use_dof=True
cam.data.dof.focus_distance=(Vector(target)-cam.location).length
cam.data.dof.aperture_fstop=3.7
scene.camera=cam
scene.render.resolution_x=width
scene.render.resolution_y=int(width*.54)
scene.render.resolution_percentage=100
scene.render.image_settings.file_format="JPEG"
scene.render.image_settings.quality=94
scene.render.filepath=str(cache/f"pour-{width}.jpg")
bpy.ops.render.render(write_still=True)
