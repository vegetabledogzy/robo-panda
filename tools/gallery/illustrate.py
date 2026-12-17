"""Staged, non-scoring action illustrations. Run from the repository root in Blender."""
import bpy, bmesh, sys, math, json, os, random, time, functools
from mathutils import Vector, Matrix, Euler
from math import pi,cos,sin,radians
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
out=ROOT/'media/tasks'
out.mkdir(exist_ok=True,parents=True)
rows=json.loads((ROOT/'.local/gallery/tasks.json').read_text())
tasks={t['id']:t for t in rows}
args=sys.argv[sys.argv.index('--')+1:]
W=int(os.getenv('CARD_WIDTH','768'))
N=int(os.getenv('CARD_SAMPLES','12'))
ivory='f5f3eb'; porcelain='fcfbf8'; steel='a3aeb1'; coal='19262d'; black='111b22'
red='de4333'; orange='ef7625'; honey='ffba27'; green='389365'; blue='2572c5'
aqua='3fbfb8'; dark='213c43'; mist='d6deda'; tan='b88156'; purple='8558a8'
def rgb(c):
    return tuple((int(c[i:i+2],16)/255)**2.2 for i in range(0,6,2))+(1,)
def link(o):
    bpy.context.scene.collection.objects.link(o)
    return o
@functools.lru_cache(None)
def mat(c,r=.33,m=0,coat=.15,glass=0):
    ma=bpy.data.materials.new(c)
    if not ma.node_tree:ma.use_nodes=True
    tree=ma.node_tree
    bs=tree.nodes.get('Principled BSDF')
    for key,val in (('Base Color',rgb(c)),('Roughness',r),('Metallic',m),('Coat Weight',coat),('Coat Roughness',.21)):
        bs.inputs[key].default_value=val
    if glass:
        bs.inputs['Transmission Weight'].default_value=1
        bs.inputs['IOR'].default_value=glass
        shadow=tree.nodes.new('ShaderNodeLightPath')
        mix=tree.nodes.new('ShaderNodeMixShader')
        tr=tree.nodes.new('ShaderNodeBsdfTransparent')
        tree.links.new(shadow.outputs['Is Shadow Ray'],mix.inputs[0])
        tree.links.new(bs.outputs[0],mix.inputs[1])
        tree.links.new(tr.outputs[0],mix.inputs[2])
        tree.links.new(mix.outputs[0],tree.nodes.get('Material Output').inputs[0])
    return ma
def group(p=(0,0,0),a=0,parent=None):
    o=link(bpy.data.objects.new('Pose',None));o.parent=parent;o.location=p;o.rotation_euler[2]=a
    return o
def mesh(verts,faces,loc,c,parent=None,bevel=0,smooth=False,rot=(0,0,0)):
    me=bpy.data.meshes.new('Object')
    me.from_pydata(verts,[],faces);me.update()
    ob=link(bpy.data.objects.new('Surface',me));ob.parent=parent;ob.location=loc;ob.rotation_euler=rot
    ob.data.materials.append(mat(c) if isinstance(c,str) else c)
    if smooth or bevel:
        for f in me.polygons:f.use_smooth=True
    if bevel:
        b=ob.modifiers.new('Rounded edges','BEVEL');b.width=bevel;b.segments=4;b.harden_normals=True
        n=ob.modifiers.new('Normals','WEIGHTED_NORMAL');n.keep_sharp=True
    return ob
def box(x,y,z,w,d,h,c,b=.045,g=None,a=0):
    verts=[(i*w/2,j*d/2,k*h/2) for k in (-1,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    faces=[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    return mesh(verts,faces,(x,y,z),c,g,min(b,min(w,d,h)*.482),rot=(0,0,a))
def lathe(x,y,z,profile,c,g=None,n=64):
    vs=[(r*cos(2*pi*i/n),r*sin(2*pi*i/n),h) for r,h in profile for i in range(n)]
    fs=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(profile)-1) for i in range(n)]
    return mesh(vs,fs,(x,y,z),c,g,0,True)
def cyl(x,y,z,r,h,c,b=.012,g=None,n=48):
    e=min(r*.48,h*.47,b);l=-h/2;u=h/2
    return lathe(x,y,z,[(0,l),(r-e,l),(r-.29*e,l+.29*e),(r,l+e),(r,u-e),(r-.29*e,u-.29*e),(r-e,u),(0,u)],c,g,n)
def ring(x,y,z,r,b,c,g=None):
    return lathe(x,y,z,[(r+b*cos(i*pi/6),b*sin(i*pi/6)) for i in range(13)],c,g)
def orb(x,y,z,w,d,h,c,g=None):
    ob=lathe(x,y,z,[(cos(i*pi/24),sin(i*pi/24)) for i in range(-12,13)],c,g,32)
    ob.scale=(w,d,h);return ob
def rod(p,q,r,c,g=None):
    a=Vector(p);v=Vector(q)-a
    ob=cyl(*(a+.5*v),r,v.length,c,min(.01,r*.3),g,24)
    ob.rotation_euler=v.to_track_quat('Z','Y').to_euler();return ob
def path(points,r,c,g=None,closed=False):
    cu=bpy.data.curves.new('Stroke','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=3;cu.use_fill_caps=True
    sp=cu.splines.new('POLY');sp.points.add(len(points)-1)
    for p,q in zip(sp.points,points):p.co=(*q,1)
    sp.use_cyclic_u=closed
    ob=link(bpy.data.objects.new('Stroke',cu));ob.parent=g
    cu.materials.append(mat(c) if isinstance(c,str) else c)
    return ob
def grip(x,y,z,gap=.96,a=0,g=None,scale=1,accent=aqua):
    # Soft pads contact the outside of the object. z is the bottom of the fingers.
    p=group((x,y,z),a,g);p.scale=(scale,)*3
    half=gap/scale/2
    for k in (-1,1):
        q=k*(half+.155)
        box(q,0,.55,.235,.40,1.10,metal,.036,p)
        box(k*(half+.052),0,.26,.104,.44,.48,graphite,.025,p)
        for i in range(4):box(k*(half+.115),-.202,.10+.077*i,.115,.014,.022,graphite,.006,p)
        box(q,0,1.09,.38,.55,.27,graphite,.042,p)
        rod((q,-.202,.63),(q,-.22,.63),.057,graphite,p)
        rod((q,-.221,.63),(q,-.227,.63),.032,chrome,p)
    w=2*half+1
    box(0,0,1.28,w-.23,.72,.17,graphite,.07,p)
    box(0,0,1.65,w,.92,.69,shell,.15,p)
    box(0,-.46,1.60,w*.56,.024,.12,graphite,.01,p)
    box(-.14,-.481,1.60,.28,.018,.043,accent,.005,p)
    for k in [-1,1]:rod((k*(w/2-.28),-.454,1.63),(k*(w/2-.28),-.48,1.63),.046,metal,p)
    for h,r,t,c in [(2,.57,.17,metal),(2.17,.61,.21,graphite),(2.65,.67,.78,shell),(3.14,.61,.22,graphite),(4.35,.62,2.26,shell)]:
        cyl(0,0,h,r,t,c,.057,p)
    return p
def floor(kind):
    color={'oak':'cbab83','chalk':'c8c6bb','sage':'96ada4','blue':'557788','slate':'425463','sand':'c7bda7','clay':'c19e84','mist':'acbec2'}[kind]
    ma=mat(color,.51,0,.04)
    nt=ma.node_tree;bs=nt.nodes.get('Principled BSDF')
    uv=nt.nodes.new('ShaderNodeTexCoord')
    if kind in ('oak','blue','slate'):
        img=nt.nodes.new('ShaderNodeTexImage')
        img.image=bpy.data.images.load(str(ROOT/'workshop/textures'/('oak_Diffuse.jpg' if kind=='oak' else 'bench_Diffuse.jpg')),check_existing=True)
        nt.links.new(uv.outputs['Generated'],img.inputs[0])
        mix=nt.nodes.new('ShaderNodeMixRGB');mix.inputs[0].default_value=.36 if kind=='oak' else .54
        mix.inputs[2].default_value=rgb(color)
        nt.links.new(img.outputs[0],mix.inputs[1]);nt.links.new(mix.outputs[0],bs.inputs['Base Color'])
    noise=nt.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=135
    nt.links.new(uv.outputs['Object'],noise.inputs[0])
    bump=nt.nodes.new('ShaderNodeBump');bump.inputs['Distance'].default_value=.008;bump.inputs['Strength'].default_value=.22
    nt.links.new(noise.outputs[0],bump.inputs['Height']);nt.links.new(bump.outputs[0],bs.inputs['Normal'])
    box(0,0,-.2,28,25,.4,ma,0)
def studio(kind='oak',width=8.55,focus=(0,0,.90),elev=34,az=19):
    floor(kind)
    target=Vector(focus)
    def aim(obj):obj.rotation_euler=(target-obj.location).to_track_quat('-Z','Y').to_euler()
    for pos,w,h,power,color in [((-4,-4,8.5),5,6,910,(1,.88,.73)),((5,-1,5),3.5,6,260,(.77,.88,1)),((.2,5.1,6),5,2,660,(.84,.94,1))]:
        l=bpy.data.lights.new('Softbox','AREA');l.shape='RECTANGLE';l.size=w;l.size_y=h;l.energy=power;l.color=color
        ob=link(bpy.data.objects.new('Softbox',l));ob.location=pos;aim(ob)
    cam=bpy.data.cameras.new('Lens');cam.lens=62;cam.clip_start=.03
    ob=link(bpy.data.objects.new('Camera',cam));scene.camera=ob
    a=radians(elev);v=radians(az);dist=width*cam.lens/36
    ob.location=target+dist*Vector((sin(v)*cos(a),-cos(v)*cos(a),sin(a)))
    aim(ob)
    cam.dof.use_dof=True;cam.dof.focus_distance=dist;cam.dof.aperture_fstop=.54
def init():
    global scene,shell,graphite,metal,chrome,brass,pane,water
    bpy.ops.wm.read_factory_settings(use_empty=True);mat.cache_clear();scene=bpy.context.scene
    scene.render.engine='CYCLES';cy=scene.cycles;cy.samples=N;cy.use_denoising=True
    cy.denoiser='OPENIMAGEDENOISE';cy.max_bounces=8;cy.diffuse_bounces=2;cy.glossy_bounces=3;cy.transmission_bounces=8
    cy.sample_clamp_indirect=4;cy.seed=12
    scene.render.resolution_x=W;scene.render.resolution_y=W*5//8;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='WEBP';scene.render.image_settings.quality=89
    scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
    scene.world=bpy.data.worlds.new('Studio')
    if not scene.world.node_tree:scene.world.use_nodes=True
    sky=scene.world.node_tree.nodes.get('Background')
    sky.inputs[0].default_value=(.40,.47,.53,1);sky.inputs[1].default_value=.48
    shell=mat('f2f4ef',.27,.06,.31);graphite=mat('20282c',.42,.22);metal=mat('a3adb0',.29,.73)
    chrome=mat('c9ced0',.18,.88);brass=mat('c89a4d',.21,.77)
    pane=mat('f8ffff',.045,0,.04,1.47);water=mat('d4ecf6',.036,0,0,1.333)
def tray(x,y,w,d,c=mist,z=0,h=.38,g=None):
    box(x,y,z+.08,w,d,.16,c,.08,g)
    for s in (-1,1):
        box(x,y+s*(d-.13)/2,z+h/2,w,.135,h,c,.061,g)
        box(x+s*(w-.13)/2,y,z+h/2,.135,d-.14,h,c,.061,g)
    box(x,y,z+.156,w-.22,d-.22,.025,mat('c9d0c7',.59) if c==mist else c,.01,g)
def pad(x,y,w,d,c,h=.06):
    box(x,y,h/2,w,d,h,c,h*.44)
    box(x,y,h,w-.16,d-.16,.012,ivory,.005)
    box(x,y,h+.01,w-.21,d-.21,.014,c,.006)
def mug(x,y,z,c=ivory,a=0,tea=False):
    g=group((x,y,z),a)
    lathe(0,0,0,[(0,0),(.36,0),(.403,.02),(.446,.08),(.488,.82),(.485,.848),(.47,.857),(.445,.85),(.44,.827),(.398,.115),(.37,.087),(0,.087)],c,g)
    path([(.46+.285*cos(i*pi/28),0,.45+.265*sin(i*pi/28)) for i in range(-15,16)],.055,c,g)
    ring(0,0,.805,.481,.012,brass,g)
    if tea:cyl(0,0,.68,.431,.017,mat('99451a',.1),.005,g)
def bowl(x,y,z,c=coal,sz=1):
    ob=lathe(x,y,z,[(0,0),(.46,0),(.48,.05),(.48,.125),(.56,.14),(.71,.22),(.85,.36),(.98,.59),(1,.74),(.992,.762),(.955,.765),(.94,.74),(.916,.60),(.79,.39),(.66,.28),(.55,.236),(.36,.19),(0,.19)],mat(c,.24,0,.45))
    ob.scale=(sz,sz,sz)
def plate(x,y,z=0,sz=1):
    ob=lathe(x,y,z,[(0,0),(.73,0),(.78,.055),(.89,.078),(1.22,.18),(1.26,.21),(1.25,.246),(1.22,.254),(.936,.16),(.8,.131),(0,.131)],porcelain)
    ob.scale=(sz,sz,sz);ring(x,y,z+.239*sz,1.2*sz,.011*sz,brass)
def clutter():
    for i in range(3):box(-3.45,1.7,.085+.162*i,1.58,1.53,.16,['8c5547',ivory,green][i],.058,a=.12*i-.35)
    mug(3,1.87,0,'e6c28c',-.8,True)
    rod((-3.46,-.42,.063),(-2.2,-1.8,.063),.053,metal)
    orb(-3.47,-.39,.098,.21,.32,.078,chrome).rotation_euler.z=.69
    box(3.63,-1.23,.092,1.21,1.56,.185,'9ab4b2',.082,a=.4)
food={'soup':(orange,ivory),'tomato':(red,honey),'cheese':('ffdf87',blue),'butter':('ffba24',red),'milk':(blue,ivory),'juice':(orange,green),'pudding':(purple,ivory),'bbq':('6b3527',honey),'ketchup':(red,ivory),'dressing':(green,ivory)}
def label(st,x,y,z,size,c,g,rx=pi/2):
    ob=bpy.data.curves.new('Print','FONT');ob.body=st;ob.align_x='CENTER';ob.align_y='CENTER';ob.size=size;ob.space_character=1.04
    m=link(bpy.data.objects.new('Label',ob));m.parent=g;m.rotation_euler.x=rx;m.location=(x,y,z);ob.materials.append(mat(c,.45))
def grocery(id,x,y,z,held=False,a=0):
    g=group((x,y,z),a)
    c,b=food[id]
    if id in ('soup','tomato','pudding'):
        h=1.3 if id!='pudding' else .97;w=1.04
        cyl(0,0,h/2,w/2,h,c,.045,g)
        for t in (.03,h-.03):
            ring(0,0,t,.505,.034,chrome,g)
        cyl(0,0,h,.507,.028,metal,.01,g)
        ring(0,0,h+.016,.41,.008,graphite,g)
        cyl(0,0,h*.43,.522,h*.25,b,.001,g)
        ring(0,0,h*.24,.519,.009,b,g)
        label(id.upper(),0,-.532,h*.43,.139 if id!='pudding' else .106,coal,g)
        for k in range(3):ring(0,0,.105+k*.036,.521,.007,c,g)
    elif id in ('ketchup','bbq','dressing'):
        w=.98;h=1.85
        lathe(0,0,0,[(0,0),(.40,0),(.49,.066),(.49,1.06),(.465,1.17),(.30,1.34),(.257,1.41),(.257,1.70),(0,1.70)],mat(c,.23,0,.44),g)
        cyl(0,0,1.72,.302,.26,b,.039,g)
        ring(0,0,1.555,.26,.023,ivory,g)
        cyl(0,0,.53,.492,.56,'f7efd7',.005,g)
        label(id.upper(),0,-.503,.535,.11 if id=='dressing' else .133,dark,g)
        for t in (.32,.72):ring(0,0,t,.49,.011,c,g)
    else:
        h={'milk':1.69,'juice':1.5,'butter':.91,'cheese':1.21}[id]
        w=1 if id in ('milk','juice') else 1.29
        d=.83 if w==1 else .67
        box(0,0,h/2,w,d,h,c,.049,g)
        box(0,0,h*.426,w+.009,d+.008,h*.26,b,.02,g)
        label(id.upper(),0,-d/2-.013,h*.428,.181,dark if b==ivory else ivory,g)
        for f in [.14,.18]:box(0,-d/2-.005,h*f,w*.6,.009,.017,b,.001,g)
        if w==1:
            for k in [-1,1]:
                ob=box(0,k*.202,h+.126,w,.52,.035,c,.013,g);ob.rotation_euler.x=-k*.6
            box(0,0,h+.312,w,.045,.15,ivory,.011,g)
        else:box(0,.02,h,.81,.031,.018,b,.002,g)
    if held:grip(x,y,z+h*.62,w,a)
def produce(full):
    id=full.removeprefix('table-');cl=full.startswith('table-')
    idx=list(tasks).index(full)
    studio('oak' if cl else ['sage','oak','sand'][idx%3],9.6 if cl else 8.08,(0,0,.99),33+idx%3*3,11+idx%4*4)
    if cl:clutter()
    if id.startswith('obj-'):
        name=id[4:];others=[n for n in food if n!=name]
        tray(.94,-.02,3.45,2.38,h=.60)
        grocery(name,.79,-.1,1.02,True,.12)
        grocery(others[idx%4],-2.46,.63,0,a=.02)
        grocery(others[5+idx%4],-1.74,-.91,0,a=.49)
    elif id.startswith('pair-') or id=='breakfast':
        a,b=id.split('-')[1:] if id!='breakfast' else ('milk','juice')
        tray(.45,-.23,4.10,2.24,h=.55)
        grocery(a,-.39,-.21,.18,a=.12);grocery(b,1.16,-.24,1.055,True,.18)
        grocery('pudding',-2.59,.23,0,a=.29)
    elif id=='condiments' or id=='bins':
        a,b=('dressing','ketchup') if id=='condiments' else ('milk','tomato')
        for x,name,col in [(-1.46,a,food[a][0]),(1.38,b,red)]:
            tray(x,0,2.22,2.22,col,h=.41)
            grocery(name,x,0,.17 if x<0 else .94,x>0,a=.2)
    elif id=='shelf':
        for i,name in enumerate(['soup','tomato','pudding']):
            x=(i-1)*1.98;pad(x,0,1.7,1.7,food[name][0]);grocery(name,x,0,1 if i==1 else .08,i==1,.15)
    elif id=='cheese-bowl':
        bowl(-.12,0,0,coal,1.56);grocery('cheese',-.1,0,1.45,True,.17)
    elif id=='tea-clear':
        tray(0,0,4.56,2.74,h=.48)
        mug(-.94,0,.18,ivory,pi);mug(.99,0,.97,honey);grip(.99,0,1.44,.955,pi/2)
    elif id in ('cups','place-setting'):
        for x in (-1.53,1.53):plate(x,0)
        if id=='cups':mug(-1.53,0,.14,ivory,pi)
        else:bowl(-1.53,0,.14)
        mug(1.53,0,.89,honey);grip(1.53,0,1.35,.956,pi/2)
