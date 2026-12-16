"""Run with Blender in background. Pass the pinned dexterous_hand_description
directory and an output directory after --. No Blender dependency at runtime.
"""
import sys
from pathlib import Path
import bpy
def reduce(source, out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.stl_import(filepath=str(source))
    obj = bpy.context.active_object
    # The original thumb shells contain thousands of coincident triangles
    # and non-manifold edges. Join only those shells before decimation.
    if source.stem in {'Link_13L','Link_13R'}:
        obj.data.remesh_voxel_size = .00025
        bpy.ops.object.voxel_remesh()
        smooth = obj.modifiers.new('surface','SMOOTH')
        smooth.factor = .55
        smooth.iterations = 3
        bpy.ops.object.modifier_apply(modifier=smooth.name)
    faces = len(obj.data.polygons)
    # Use curvature-aware edge collapse; do not rescale or align either hand.
    target = 5500 if 'palm' in source.name or 'base' in source.name else (2900 if faces > 12000 else 1420)
    if source.stem in {'Link_13L','Link_13R'}:
        target = 2325  # remeshed quads become about 4650 STL triangles
    if faces > target:
        mod = obj.modifiers.new('web', 'DECIMATE')
        mod.ratio = target/faces
        bpy.ops.object.modifier_apply(modifier=mod.name)
    out.parent.mkdir(exist_ok=True, parents=True)
    bpy.ops.wm.stl_export(filepath=str(out),export_selected_objects=True)
if __name__ == '__main__':
    src,dst = [Path(a).resolve() for a in sys.argv[sys.argv.index('--')+1:]]
    for n in ('dex3_1', 'dex5_1'):
        for f in sorted((src/n).glob('**/meshes/*.STL')):
            reduce(f,dst/('unitree_'+n)/'assets'/(f.stem+'.stl'))

