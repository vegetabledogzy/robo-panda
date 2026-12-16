"""Compose independent MJCF parts into practice rigs. No simulation state or trial
coordinates enter the compiler. Python 3.9+, standard library only.
"""
from pathlib import Path
import json, math, gzip, base64, hashlib
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent
SRC, OUT = ROOT / 'source', ROOT / 'packs'
OUT.mkdir(exist_ok=True)
REG = json.loads((ROOT/'catalog.json').read_text())
def numbers(s):
    return list(map(float, s.split()))
def fmt(values):
    return ' '.join(format(x,'.13g') for x in values)
def write(path, data):
    raw = json.dumps(data, separators=(',',':')).encode()
    (OUT/path).write_bytes(gzip.compress(raw, compresslevel=8, mtime=0))
def quat(a, b):
    w,x,y,z=a
    i,j,k,l=b
    return [w*i-x*j-y*k-z*l,w*j+x*i+y*l-z*k,w*k-x*l+y*i+z*j,w*l+x*k-y*j+z*i]
def checked(base, file):
    path=(base/file).resolve()
    if base.resolve() not in path.parents:
        raise ValueError('External path '+file)
    return path
def expand(file):
    """Resolve nested MJCF defaults prior to namespacing, avoiding collisions."""
    model=ET.parse(file).getroot()
    classes={'main':{}}
    def walk(e, base):
        current=base.copy()
        for child in e:
            if child.tag!='default':
                current[child.tag]={**base.get(child.tag,{}),**child.attrib}
        classes[e.get('class','main')]=current
        for d in e.findall('default'):
            walk(d,current)
    if model.find('default') is not None:
        walk(model.find('default'),{})
    def resolve(e, cls='main'):
        attrs=e.attrib.copy()
        name=attrs.pop('class',cls)
        child=attrs.pop('childclass',cls)
        e.attrib={**classes[name].get(e.tag,{}),**attrs}
        for node in e:
            resolve(node,child)
    for key in ['asset','worldbody','actuator']:
        if model.find(key) is not None:
            resolve(model.find(key))
    return model

def import_part(rig, folder, file, side, prefix, meshes, model=None):
    src=checked(SRC,folder)
    if model is None:model=expand(checked(src,file))
    for obj in model.find('asset'):
        if obj.tag=='mesh':
            path=obj.get('file')
            obj.set('name',obj.get('name',Path(path).stem))
            dest=folder+'__'+path
            meshes[dest]=(folder,path)
            obj.set('file',dest)
        for attr in ('name','mesh','material'):
            if attr in obj.attrib:
                obj.set(attr,prefix+obj.get(attr))
        if not any(o.get('name')==obj.get('name') and o.tag==obj.tag for o in rig.find('asset')):
            rig.find('asset').append(obj)
    for node in model.find('worldbody').iter():
        if node.tag=='geom':
            for attr in ('material','mesh'):
                if attr in node.attrib:
                    node.set(attr,prefix+node.get(attr))
            if node.get('mesh') is not None and node.get('group')!='3':
                node.set('group','2')
        if 'name' in node.attrib:
            node.set('name',side+'_'+prefix+node.get('name'))
        if node.tag=='body':
            node.set('gravcomp','1')
    if model.find('contact') is not None:
        for e in model.find('contact'):
            for k in ('body1','body2'):
                e.set(k,side+'_'+prefix+e.get(k))
            rig.find('contact').append(e)
    return model

def replace_arm(rig,p,profile,files):
    world=rig.find('worldbody')
    arm=world.find(f"body[@name='{p}link0']")
    hand=arm.find(f".//body[@name='{p}hand']")
    if profile.get('builtin'):
        return arm,hand
    model=import_part(rig,profile['folder'],profile['model'],p,'arm_',files)
    base=model.find('worldbody/body')
    base.set('pos',arm.get('pos'))
    base.set('quat',profile['baseQuat'])
    joints=list(base.iter('joint'))
    pose=profile['home']
    if len(joints)!=len(pose):
        raise ValueError('Home pose length')
    for body in base.iter('body'):
        j=body.find('joint')
        if j is None: continue
        q=pose[joints.index(j)]
        lo,hi=numbers(j.get('range'))
        if not lo<=q<=hi: raise ValueError('Home outside range')
        axis=numbers(j.get('axis'))
        rot=[math.cos(q/2)]+[v*math.sin(q/2) for v in axis]
        body.set('quat',fmt(quat(numbers(body.get('quat','1 0 0 0')),rot)))
        j.set('ref',str(q))
        j.set('damping',str(profile['damping'][joints.index(j)]))
    site=next(b for b in base.iter('body') if b.find('site') is not None and b.find('site').get('name')==p+'_arm_'+profile['flange'])
    target=site.find('site')
    hand.set('pos',target.get('pos'))
    hand.set('quat',target.get('quat'))
    hand.set('childclass','panda')
    site.remove(target)
    site.append(hand)
    world.insert(list(world).index(arm),base);world.remove(arm)
    for e in list(rig.find('contact')):
        if e.get('body1')==p+'link0': rig.find('contact').remove(e)
    return base,hand

def replace_hand(rig,p,profile,base,hand,files):
    if profile.get('builtin'): return
    idx=0 if p=='L' else 1
    if profile.get('format')=='unitree':
        from unitree import convert
        armature=convert(checked(SRC,profile['folder']),profile,idx)
        model=import_part(rig,profile['folder'],None,p,p+'_ee_',files,armature)
    else:
        model=import_part(rig,profile['folder'],profile['models'][idx],p,p+'_ee_',files)
    constrain(profile,idx,model,p)
    palm=model.find('worldbody/body')
    for key in ['pos','quat']:
        palm.set(key,profile['mount'][idx][key])
    # Keep object coordinates unchanged. Mount the arm on a fixed riser
    # to compensate for the additional length of the flange adapter.
    rise=profile.get('riser',0)
    xyz=numbers(base.get('pos'));xyz[2]+=rise;base.set('pos',fmt(xyz))
    if rise:
        ET.SubElement(base,'geom',type='cylinder',pos=fmt([0,0,-rise/2]),size=fmt([.072,rise/2]),rgba='.25 .29 .32 1',group='1')
        a=numbers(hand.get('pos'))
        hand.set('pos',fmt([x+rise*y for x,y in zip(a,profile_axis(hand))]))
    for child in list(hand):
        if child.tag!='site': hand.remove(child)
    hand.set('childclass','main')
    if rise:
        # Lightweight, rigid, assumed adapter. Collision geometry and display agree.
        end=profile.get('flangeInset',0)
        if not 0<=end<rise:raise ValueError('Invalid flange inset')
        ET.SubElement(hand,'geom',type='cylinder',pos=fmt([0,0,-(rise+end)/2]),size=fmt([.028,(rise-end)/2]),
            mass='.075',group='1',rgba='.23 .25 .29 1')
    hand.append(palm)
    for block,match in [('actuator',p+'GRIP'),('tendon',p+'split'),('equality',p+'finger_joint1')]:
        el=rig.find(block)
        el.remove(next(x for x in el if x.get('name',x.get('joint1'))==match))
    # Runtime binds the first joint of each actuator by name. Source
    # ordering (left vs right) does not define a finger's function.
    for act in model.find('actuator'):
        act.set('joint',p+'_'+p+'_ee_'+act.get('joint'))
        act.set('name',p+'_drive_'+act.get('name'))
        if profile.get('effort') is not None:
            act.set('forcerange',fmt([-profile['effort'],profile['effort']]))
        rig.find('actuator').append(act)
def profile_axis(hand):
    q=numbers(hand.get('quat'))
    norm=sum(x*x for x in q)
    return [x/norm for x in quat(quat(q,[0,0,0,1]),[q[0],-q[1],-q[2],-q[3]])[1:]]

def verify_inputs(hand):
    sources=[]
    for name in hand['urdf']:
        path=checked(SRC/hand['folder'],name)
        root=ET.parse(path).getroot()
        joints={e.get('name'):e.find('limit').attrib for e in root.findall('joint') if e.get('type')=='revolute'}
        if len(joints)!=sum(len(d['joints']) for d in hand['digits']):
            raise ValueError('Incomplete URDF limits')
        for limits in joints.values():
            if float(limits['lower'])>=float(limits['upper']): raise ValueError('Bad travel')
        sources.append(dict(file=name,limits=joints))
    return sources

AUDIT={}
def constrain(profile, idx, model, side):
    cfg=profile['mount'][idx]
    data=verify_inputs(profile)[idx]
    joints=data['limits']
    audit={}
    for digit in profile['digits']:
        for k,(name,key) in enumerate(zip(digit['joints'],digit['urdfJoints'])):
            key=cfg.get('jointMap',{}).get(name,key)
            j=model.find(".//worldbody//joint[@name='%s_%s_ee_%s']"%(side,side,name))
            motor=model.find("actuator/*[@joint='%s']"%name)
            if j is None or motor is None or key not in joints or key in audit:
                raise ValueError('Invalid mapping '+name)
            limits=joints[key]
            sign=-1 if name in cfg.get('reverse',[]) else 1
            ref=sorted(sign*float(limits[x]) for x in ('lower','upper'))
            rng=numbers(j.get('range'))
            drive=numbers(motor.get('ctrlrange'))
            lo=max(ref[0],rng[0],drive[0]); hi=min(ref[1],rng[1],drive[1])
            if not lo<hi:raise ValueError('Disjoint travel '+name)
            j.set('range',fmt([lo,hi]));motor.set('ctrlrange',fmt([lo,hi]))
            poses=cfg.get('posture',{}).get(name,[digit['open'][k],digit['closed'][k]])
            if not all(lo<=x<=hi for x in poses):raise ValueError('Posture outside limits '+name+str([poses,lo,hi]))
            for field in ['effort','velocity']:
                val=float(limits.get(field,0))
                if profile.get(field) is not None and not 0<profile[field]<=val:
                    raise ValueError('Unsupported limit '+field)
            audit[key]=dict(joint=name,direction=sign,urdf=ref,mjcf=rng,command=[lo,hi],
                effortNm=float(limits.get('effort',0)) or None,velocityRadS=float(limits.get('velocity',0)) or None)
    if set(joints)!=set(audit):raise ValueError('Unmapped joints in '+data['file'])
    AUDIT[data['file']]=audit

def portable():
    folder=ROOT/'urdf'
    folder.mkdir(exist_ok=True)
    for profile in REG['hands'].values():
        if profile.get('builtin'):continue
        location=SRC/profile['folder']
        for name in profile['urdf']:
            tree=ET.parse(checked(location,name))
            # Portable URDF paths already include the mesh directory.
            if tree.find('mujoco/compiler') is not None:
                tree.find('mujoco/compiler').attrib.pop('meshdir',None)
            for mesh in tree.iter('mesh'):
                file=profile['urdfAssets'][Path(mesh.get('filename')).name]
                target=checked(location/'assets',file)
                if not target.is_file():raise FileNotFoundError(target)
                mesh.set('filename','../'+target.relative_to(ROOT).as_posix())
            tree.write(folder/name,encoding='utf-8',xml_declaration=True)

def build():
    portable()
    meshes={}
    packs={}
    for arm,ap in REG['arms'].items():
        for hand,hp in REG['hands'].items():
            for fixed in ([False] if hp.get('builtin') else [False,True]):
                root=ET.parse(ROOT.parent/'src/panda.xml.in').getroot()
                required={}
                for p in 'LR':
                    base,wrist=replace_arm(root,p,ap,required)
                    if not fixed or p=='R':
                        replace_hand(root,p,hp,base,wrist,required)
                key=arm+'-'+hand+('-tool' if fixed else '')
                root.set('model',key)
                # Discard unused Panda meshes after composition.
                used={o.get('mesh') for o in root.iter('geom')}
                asset=root.find('asset')
                for e in list(asset):
                    if e.tag=='mesh' and e.get('name',Path(e.get('file')).stem) not in used:
                        asset.remove(e)
                if not len(root.find('tendon')):root.remove(root.find('tendon'))
                xml=ET.tostring(root,encoding='unicode').replace(' />','/>')
                if '_SCENE_' not in xml:raise ValueError('Scene anchor missing')
                for name,(folder,file) in required.items():
                    path=checked(SRC/folder/'assets',file)
                    meshes.setdefault(folder,{})[name]=base64.b64encode(path.read_bytes()).decode()
                packs[key]=dict(xml=xml,parts=sorted(set(k for k,v in required.values())),
                  devices=[None if hp.get('builtin') or (idx==0 and fixed) else hp for idx in range(2)])
    (ROOT/'limits.json').write_text(json.dumps(AUDIT,indent=2)+'\n')
    write('rigs.gz',dict(manifest=REG,rigs=packs))
    for name,files in meshes.items():write(name+'.gz',files)
    print('Built',len(packs),'assemblies and',len(meshes),'on-demand mesh packs')
if __name__=='__main__': build()
