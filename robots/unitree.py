"""Convert the two pinned Unitree URDF pairs to mounted MJCF links.

Each joint keeps its actual signed coordinate and its upstream travel. Runtime
names are independent of side. Model the STL collision hull separately from
its visual so fingertip friction can be tuned without changing the geometry.
"""
from pathlib import Path
from xml.etree import ElementTree as ET
from math import cos, sin

def quaternion(origin):
    r,p,y = (float(t)/2 for t in origin.get('rpy').split())
    a,b,c,d,e,f = cos(r),sin(r),cos(p),sin(p),cos(y),sin(y)
    return ' '.join(str(x) for x in (a*c*e+b*d*f, b*c*e-a*d*f, a*d*e+b*c*f, a*c*f-b*d*e))

def convert(folder, spec, idx):
    raw = ET.parse(folder/spec['urdf'][idx])
    aliases = spec['mount'][idx]['jointMap']
    joints = {j.find('child').get('link'):j for j in raw.findall('joint')}
    names = {name:key for key,name in aliases.items()}
    model=ET.Element('mujoco')
    assets=ET.SubElement(model,'asset')
    for name,rgb in [('shell','.77 .79 .81'),('tip','.21 .23 .25'),('rotor','.39 .42 .45')]:
        ET.SubElement(assets,'material',name=name,rgba=rgb+' 1')
    world=ET.SubElement(model,'worldbody')
    motors=ET.SubElement(model,'actuator')
    bodies={}
    for link in raw.findall('link'):
        original=link.get('name')
        upstream=joints.get(original)
        if upstream is None:
            key='palm'
            body=ET.SubElement(world,'body',name=key)
        else:
            key=names[upstream.get('name')]
            pivot=upstream.find('origin')
            parent=bodies[upstream.find('parent').get('link')]
            body=ET.SubElement(parent,'body',name=key,pos=pivot.get('xyz'),quat=quaternion(pivot))
            limits=upstream.find('limit')
            travel=limits.get('lower')+' '+limits.get('upper')
            force=float(limits.get('effort')) or spec['fallbackEffort']
            ET.SubElement(body,'joint',name=key,axis=upstream.find('axis').get('xyz'),range=travel,
                          damping='.018',armature='.00018',solreflimit='.005 1')
            ET.SubElement(motors,'position',name=key,joint=key,ctrlrange=travel,
                          forcerange=f'{-force} {force}',kp=str(spec['kp']),kv=str(spec['kv']))
        bodies[original]=body
        inertial=link.find('inertial')
        if any(float(a) for a in inertial.find('origin').get('rpy').split()):
            raise ValueError('Expected link-frame inertia')
        inertia=inertial.find('inertia')
        ET.SubElement(body,'inertial',pos=inertial.find('origin').get('xyz'),
            mass=inertial.find('mass').get('value'),
            fullinertia=' '.join(inertia.get('i'+k) for k in ['xx','yy','zz','xy','xz','yz']))
        paths=[mesh.get('filename') for mesh in link.findall('./*/geometry/mesh')]
        if len(set(paths))!=1:raise ValueError('Unexpected separate collider')
        file=spec['urdfAssets'][Path(paths[0]).name]
        ET.SubElement(assets,'mesh',name=key,file=file)
        tip=any(key in d['pads'] for d in spec['digits'])
        for kind in ['visual','collision']:
            origin=link.find(kind+'/origin')
            attrs=dict(type='mesh',mesh=key,pos=origin.get('xyz'),quat=quaternion(origin))
            if kind=='visual':
                ET.SubElement(body,'geom',**attrs,contype='0',conaffinity='0',group='2',
                              material='tip' if tip else 'rotor' if key.endswith('0') else 'shell')
            else:
                box=link.find('collision/geometry/box')
                if box is not None:
                    attrs.pop('mesh')
                    attrs.update(type='box',size=' '.join(str(float(x)/2) for x in box.get('size').split()))
                ET.SubElement(body,'geom',**attrs,group='3',condim='4',priority='2',
                    friction='1.45 .004 .0001' if tip else '.65 .002 .0001',
                    solref='.005 1',solimp='.95 .99 .001')
    if len(spec['digits'])==5:
        # Two hinge axes share each knuckle. The palm's convex hull fills
        # the bearing pockets, so omit only these internal knuckle pairs.
        contact=ET.SubElement(model,'contact')
        for digit in spec['digits']:
            ET.SubElement(contact,'exclude',body1='palm',body2=digit['joints'][1])
    return model
