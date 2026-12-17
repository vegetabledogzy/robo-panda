import sys
from pathlib import Path
src=Path(__file__).resolve().parent
exec((src/'illustrate.py').read_text())
for part in ['core','workshop','extras','challenges']:
    pathfile=src/(part+'.py')
    if pathfile.exists():exec(pathfile.read_text())
for name in (tasks if not args or args==['all'] else args):
    start=time.time()
    init();random.seed(name)
    current=tasks[name]
    key=name.removeprefix('table-')
    if key.startswith(('obj-','pair-')) or key in ['breakfast','bins','shelf','tea-clear','cups','place-setting','condiments','cheese-bowl']:produce(name)
    elif current['source'] in ('motion','station'):workshop(name)
    elif current['source']=='challenge':challenge(name)
    elif name.startswith('desk-'):desk(name)
    else:core(name)
    scene.render.filepath=str(out/(name+'.webp'))
    bpy.ops.render.render(write_still=True)
    print('CARD',name,round(time.time()-start,2),flush=True)
