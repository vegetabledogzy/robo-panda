def cube(x,y,c,z=0,w=1.,a=0,hold=False):
    box(x,y,z+w/2,w,w,w,c,.075,g=None,a=a)
    if hold:grip(x,y,z+.5*w,w,a)
def button(x,y,c,active=False):
    cyl(x,y,.116,.69,.232,graphite,.05)
    cyl(x,y,.265,.59,.11,chrome)
    cyl(x,y,.42,.49,.285,c,.064)
    if active:grip(x,y,.56,.002,0,scale=.94)
def station(x,y,c):
    box(x,y,.147,1.78,1.78,.294,metal,.083)
    box(x,y,.317,1.64,1.64,.085,c,.03)
def core(full):
    id=full.removeprefix('table-')
    foodtask=id.startswith('space-') or id.startswith('bowl') or id=='plate-push'
    az=14
    if foodtask:
        cl=id!=full
        studio('oak' if cl or id in ['bowl-plate','space-center','space-between'] else 'sage',9.7 if cl else 8.8,(0,0,.78),40 if id.startswith('space-') else 32,{'space-cookie':-11,'space-between':-7,'space-beside':19}.get(id,8))
        if cl:clutter()
        if id=='bowl-stove':
            box(.35,.1,.185,4.36,3.62,.37,graphite,.17)
            for r in (1.08,1.29,1.41):ring(.35,.1,.372,r,.024,orange)
            for x in [-1.08,1.73]:cyl(x,-1.27,.432,.16,.12,metal)
            bowl(.35,.1,1.06);grip(.35,.1,1.55,1.92)
        elif id=='plate-push':
            ring(1.39,-.73,.026,1.21,.044,aqua)
            box(1.31,1.71,.106,3.33,2.01,.212,graphite,.08)
            ring(1.31,1.71,.215,.79,.018,orange)
            plate(-1.33,-.61);grip(-2.8,-.61,.08,.008,pi/2)
        elif id=='bowl-plate':
            plate(0,0,0,1.23);bowl(0,0,.84);grip(0,0,1.33,1.91)
        else:
            x={'space-center':-.08,'space-between':.57,'space-beside':.76,'space-cookie':.16}[id]
            plate(2.36,.08,0,.86)
            bowl(-2.67,1.44 if id=='space-between' else .13,0,coal,.84)
            bowl(x,-.19,.18,coal,.85);grip(x,-.19,.58,1.59,.08)
            if id=='space-between':bowl(-1.35,-.44,0,'8a5437',.67)
            if id=='space-cookie':
                box(-1.15,1.0,.63,1.22,.62,1.26,orange,.055)
                label('COOKIES',-1.15,.677,.63,.20,ivory,None)
        return
    studio('slate' if id in ['press','tubes','stack','shape-sort','bridge'] else ('oak' if id in ['swap','pack','unlock','cover','lift','dual-lift'] else 'mist'),
           7.38 if id in ['lift','stack-two','bridge','press'] else 8.74,(0,0,1.29 if id=='stack' else .90),42 if id in ['gate','detour','sweep','push-t','swap','cover'] else 32,az)
    if id=='stack':
        cube(0,0,blue);cube(0,0,green,1);cube(0,0,red,2.38,hold=True)
    elif id=='stack-two':
        cube(0,0,green,w=1.24);cube(0,0,red,1.8,w=1.24,hold=True)
    elif id=='lift':
        pad(0,0,1.87,1.87,'c9b492')
        cube(0,0,red,1.24,w=1.38,hold=True)
    elif id=='press':
        box(0,0,.08,5.16,2.45,.16,'36444c',.065)
        for x,c in [(-1.37,honey),(1.37,blue)]:button(x,0,c,x<0)
        for i,c in enumerate([honey,blue,honey]):cyl(.45*(i-1),-.94,.171,.124,.022,c)
    elif id=='swap':
        for x,col in [(-2.24,blue),(0,'99a4a0'),(2.24,red)]:pad(x,-.35,1.87,1.74,col)
        cube(-2.24,-.35,red,.078);cube(0,-.35,blue,.94,hold=True);button(.93,1.46,honey)
    elif id=='cover':
        for i,col in enumerate([red,green,blue]):
            x=(i-1)*2.02
            cube(x,0,col,0,.76)
            h=[1.21,0,0][i]
            lathe(x,0,h,[(.788,0),(.84,.006),(.84,.033),(.69,1.04),(.65,1.09),(0,1.09),(0,1.02),(.62,1.02),(.788,0)],'384750')
            ring(x,0,h+.056,.831,.019,metal)
        grip(-2.02,0,1.86,1.46)
    elif id=='tubes':
        box(0,0,.132,5.7,1.98,.264,'719395',.113)
        for x in (-2.48,2.48):cyl(x,0,.734,.114,1.13,chrome)
        box(0,0,1.26,5.65,1.4,.17,ivory,.064)
        for i,col in enumerate([red,blue,honey]):
            x=1.56*(i-1);z=.26 if i<2 else 1.64
            cyl(x,0,1.352,.402,.012,coal)
            ring(x,0,1.37,.39,.04,metal)
            cyl(x,0,z+.938,.286,1.86,'b6d3dc',.108)
            cyl(x,0,z+1.00,.293,.67,ivory)
            cyl(x,0,z+1.91,.362,.46,col,.045)
            for j in range(20):
                a=j*pi/10;box(x+.36*sin(a),.36*cos(a),z+1.9,.022,.028,.36,col,.006,a=-a)
            if i==2:grip(x,0,z+1.73,.748,scale=.77)
    elif id=='bridge':
        for x in (-1.64,1.64):
            box(x,0,.625,1.04,1.35,1.25,blue if x<0 else green,.068)
        box(0,0,1.91,4.56,.98,.54,honey,.045);grip(0,0,1.69,.98,pi/2)
    elif id=='dual-lift':
        tray(0,0,4.73,2.58,mist,.84,.55)
        for x in (-2.53,2.53):
            box(x,0,1.18,.449,1.36,.44,'277574',.076);grip(x,0,1.01,.45,0,scale=.88)
    elif id=='align':
        for i,col in enumerate([red,green,blue]):
            x=(i-1)*2.09;pad(x,0,1.65,1.65,col)
            cube(x,0,col,1.09 if i==2 else .08,hold=i==2)
    elif id in ('sort','shape-sort'):
        for x,col in zip([-1.64,1.64], [red,blue] if id=='sort' else [honey,green]):
            tray(x,0,2.83,2.53,col,h=.49)
            for j in [-1,1]:
                hold=x>0 and j>0;z=.96 if hold else .17
                if x<0 and id=='shape-sort':cyl(x+j*.544,0,z+.55,.452,1.1,honey,.064)
                else:cube(x+j*.568,0,col,z,.92,hold=hold)
    elif id=='pack':
        tray(0,0,4.51,2.97,mist,h=.64)
        cyl(-.962,0,.85,.58,1.36,honey,.062)
        cube(1,0,blue,1.16,1.18,hold=True)
    elif id in ('unlock','relay'):
        if id=='unlock':button(-1.68,-.19,honey)
        else:station(-1.68,0,honey)
        station(1.48,0,aqua)
        cube(.84 if id=='relay' else 1.48,0,blue,.964,w=1.078,hold=True)
    elif id=='turn':
        pad(.7,0,3.82,1.32,green)
        box(.06,-.09,1.02,3.37,.92,.78,orange,.068,a=.69)
        grip(.06,-.09,.726,.92,.69+pi/2)
    elif id in ('gate','detour'):
        pad(2.27,0,1.87,1.87,green)
        if id=='gate':
            for y in (-1.25,1.25):cyl(0,y,.79,.31,1.58,metal,.055);cyl(0,y,1.59,.28,.039,'39515a')
            x,y=-1.25,0
        else:
            box(0,.34,.55,.39,2.31,1.1,'57636a',.084)
            x,y=-1.14,-1.32
        cube(x,y,orange,w=.91);grip(x-.666,y,.15,.001,pi/2)
    elif id=='sweep':
        pad(1.6,0,2.76,3.64,aqua,.018)
        for i,c in enumerate([blue,red,honey]):cube(-.66+.14*abs(i-1),.763*(i-1),c,0,.636,a=.07*i)
        grip(-1.19,.04,.056,.004,pi/2)
    elif id=='push-t':
        for x,y,c,z,t,a in [(1.58,.14,aqua,.015,.03,.51),(-1.31,-.15,purple,.255,.51,-.17)]:
            g=group((x,y,z),a);box(0,-.286,0,.686,1.88,t,c,.038,g);box(0,.979,0,2.16,.663,t,c,.038,g)
        grip(-1.94,-.58,.052,.01,pi/2)
    else:raise KeyError(id)
