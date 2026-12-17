"""Workcell action plates. Coordinates here are illustrative, not simulator inputs."""
def carafe(i):
    studio(['oak','mist','oak','chalk','sand','oak'][i],6.8,(0,0,1.74),[21,28,19,24,26,20][i],[-9,15,7,-15,12,-5][i])
    x=.87
    # Avoid a distant horizon reflecting in the glass.
    box(0,11,4.5,36,.2,10,'cab599',.01)
    h=[1.75,1.38,2.05,1.88,1.59,1.74][i]
    r=[.68,.55,.73,.61,.70,.65][i]
    line=[.50,.45,.65,.25,.33,.89][i]
    cyl(x,0,.056,r+.26,.11,['533932',steel,tan,'75898e','374b53','b98965'][i],.05)
    ring(x,0,.106,r+.178,.014,brass)
    lathe(x,0,.11,[(0,0),(r-.12,0),(r-.07,.028),(r-.065,.085),(r,h-.02),(r-.008,h),(r-.025,h+.007),(r-.036,h-.013),(r-.106,.15),(r-.146,.12),(0,.12)],pane)
    level=.14+(h-.14)*line
    cyl(x,0,.233+level/2-.07,r-.12+line*.058,level-.14,water,.025)
    ring(x,0,.11+level,r-.109+line*.058,.012,water)
    if i in [1,2,3]:
        for j in range(1,10):
            v=h*j/10
            box(x+.07,-r+.065-.065*j/10,.11+v,.19 if j%2 else .33,.018,.024,ivory,.004)
    # Rotate the source vessel about its lip. A slight outward arc to the falling stream.
    g=group((.48,0,2.67));g.rotation_euler.y=radians(72)
    lathe(-.67,0,-1.86,[(0,0),(.6,0),(.65,.04),(.67,.1),(.67,1.84),(.66,1.86),(.63,1.86),(.62,1.84),(.62,.16),(.59,.115),(0,.115)],pane,g)
    ring(-.67,0,-.05,.65,.032,chrome,g)
    ring(-.67,0,-1.7,.674,.066,dark,g)
    box(-1.63,0,-.88,.42,.37,1.23,[dark,blue,'326c68',graphite,'20556d','814131'][i],.09,g)
    for k in [-1.39,-.35]:box(-1.43,0,k,.44,.35,.18,metal,.038,g)
    grip(-1.45,0,-.88,.38,pi/2,g,.71).rotation_euler.x=-1.57
    # Horizontal free surface inside the tilted glass.
    prof=[]
    for j in range(65):
        a=2*pi*j/64
        prof.extend([(-.67+.608*cos(a),.608*sin(a),-1.727),(-.67+.608*cos(a),.608*sin(a),max(-1.726,-.04+3.0*(.608*cos(a)-.608)))])
    mesh(prof,[(j,j+2,j+3,j+1) for j in range(0,128,2)]+[tuple(range(1,130,2)),tuple(range(128,-1,-2))],(0,0,0),water,g,smooth=True)
    z=.11+level
    path([(.44+.53*(j/39),0,2.68-(2.72-z)*((j/39)**1.75)) for j in range(40)],.076,water)
    for j in range(3):ring(.97,0,z+.002,.115+.079*j,.011,water)
    for j in range(8):orb(.97+random.uniform(-.21,.21),random.uniform(-.12,.09),z+random.uniform(.04,.25),.024,.024,.037,water)
    if i==4:
        for j in range(4):rod((2.25+.13*j,.8,.05),(2.58+.13*j,2.8,.05),.05,[red,blue,tan,green][j])
    elif i not in [1,3]:plate(2.8,1.85,0,.95);mug(2.8,1.85,.13,ivory,0,True)
    else:
        for j in [0,1,2]:
            cyl(2.6-.68*j,2.18,.57,.26,1.14,'ab682d',.05)
            cyl(2.6-.68*j,2.18,1.18,.20,.18,ivory)
            cyl(2.6-.68*j,2.18,.50,.264,.46,ivory)

def sponge(i):
    studio(['oak','oak','mist','sand','slate','oak'][i],6.6,(0,0,.37),[43,52,37,47,42,52][i],[-18,14,21,-8,22,-13][i])
    stain=mat(['663018','873d17','af5134','125cca','201c1e','c78a50'][i],.18)
    if i==1:
        for x,y in [(-1.52,.43),(-.65,-.43),(-1.86,-.55)]:
            ring(x,y,.006,.61,.027,stain);ring(x,y,.006,.558,.012,stain)
    else:
        for j in range(52):
            x=random.uniform(-2.1,.05); y=random.uniform(-.63,.63)+.28*sin(3*x)
            r=random.uniform(.11,.47)
            if j>21 or i==5:r*=.19
            if j>21:x+=random.uniform(-1,1);y+=random.uniform(-1,1)
            orb(x,y,.017,r*1.48,r,.024 if i!=5 else r*.85,stain if i!=5 or j%2 else honey)
    if i<2:plate(-2.6,1.97,0,.85);mug(-2.6,1.97,.11,ivory,0,True)
    elif i==3:
        cyl(-2.2,1.86,.36,.46,.72,ivory);cyl(-2.2,1.86,.73,.405,.04,stain)
    elif i==5:
        for j in range(3):orb(-2.4+j*.46,1.74,.31,.43,.69,.32,tan)
    elif i==4:
        for j in range(4):cyl(2.5,.9+.46*j,.115,.21,.23,metal,.018,None,6)
    g=group((.46,0,0),[-.08,.17,-.17,.24,.02,-.28][i])
    box(0,0,.095,1.44,2.02,.19,'363339',.085,g)
    box(0,0,.275,1.46,2.04,.25,[honey,'eca355','d98b45','f4c15c',orange,'e2ba74'][i],.106,g)
    for j in range(47):
        orb(random.uniform(-.6,.6),-1.018,random.uniform(.23,.31),.013,.005,.012,'b18951',g)
    box(0,0,.46,1.26,1.82,.17,ivory,.079,g)
    box(0,0,.72,.56,.99,.41,dark,.098,g)
    grip(0,0,.55,.56,0,g,.82)

def textile(i):
    studio(['chalk','oak','mist','clay','oak','slate'][i],7.7,(0,0,.72),[43,51,37,47,45,38][i],[-14,13,-26,26,-19,15][i])
    c=mat(['ba5336','eee7ce','cb7059','466783','bc9256','c6d1c2'][i],.91,0,0)
    edge=[ivory,'537669',ivory,honey,'314b53',blue][i]
    w=[4.06,3.59,4.9,3.9,4.45,3.55][i]
    l=[2.45,2.52,2.17,2.33,2.51,2.1][i]
    box(0,-.6,.066,w,l,.128,c,.061)
    if i==0:
        for k in [-1,1]:box(k*2.23,-.99,.068,1.29,1.27,.127,c,.06,None,.34*k)
        orb(0,-1.86,.13,.58,.41,.018,'dedbd4')
        path([(.6*cos(j*pi/40),-1.83+.41*sin(j*pi/40),.16) for j in range(41)],.038,ivory)
    # Bend the free edge back over a soft fold with small tension wrinkles.
    def sheetpoint(u,v):
        x=u*w/2
        return (x,-.6+l/2+sin(v*pi)*.43-v*v*.86,.12+1.31*sin(v*1.5)+(.045*sin(14*u+v*2)+.025*cos(27*u-2*v)-.18*(1-u*u))*v)
    n=56
    vs=[sheetpoint(j*2/n-1,k/n) for k in range(n+1) for j in range(n+1)]
    obj=mesh(vs,[(p,p+1,p+n+2,p+n+1) for k in range(n) for p in range(k*(n+1),k*(n+1)+n)],(0,0,0),c,smooth=True)
    solid=obj.modifiers.new('Fold','SOLIDIFY');solid.thickness=.058
    for v in [.89,.96]:
        path([sheetpoint(j*2/n-1,v) for j in range(n+1)],.026,edge)
    for k in [-1,1]:
        x,y,z=sheetpoint(.89*k,1)
        grip(x,y,z-.21,.095,pi/2,scale=.80)
        if i:box(0,-.6+k*(l/2-.17),.134,w-.14,.061,.012,edge)
    if i in (2,4,5):
        for j in range(3):box(-3.53,1.98,.16+.32*j,2.07,1.54,.32,[c,ivory,c][j],.157)

def drawers(i):
    studio(['oak','mist','slate','oak','sage','chalk'][i],7.6,(0,-.27,1),[35,43,30,46,42,32][i],[26,-23,21,-18,18,-27][i])
    c=['a56c46','b1ccca','32667b','a8774a','7f9b96','e0d8c4'][i]
    handle=[brass,metal,steel,brass,ivory,chrome][i]
    for k in [-1,1]:box(k*2.6,2.07,1.02,.3,4.06,2.04,c,.04)
    box(0,2.12,1.95,5.56,4.28,.3,c,.06)
    box(0,2.11,.16,5.46,4.24,.32,c)
    box(0,.5,1,4.9,.07,1.46,dark)
    tray(0,-.76,4.78,2.78,tan if i in (0,3) else mist,.38,.73)
    box(0,-2,1.04,5,.24,1.4,c,.052)
    for k in [-1,1]:
        rod((k*.96,-2.08,1.14),(k*.96,-2.45,1.14),.075,handle)
    rod((-1.06,-2.44,1.14),(1.06,-2.44,1.14),.089,handle)
    if i in [0,5]:
        for k in range(3):
            for j in range(2):
                box(-1.44+k*1.44,-.76,.7+j*.3,1.39,1.83,.3,([ivory,dark,'a88056'] if not i else ['609b98','e8e3d2','e39c70'])[k],.14)
    elif i==1:
        for k in range(7):
            for j in range(3):
                x=-1.9+k*.62;y=-1.31+.6*j
                cyl(x,y,.84,.23,.58,ivory);cyl(x,y,1.19,.249,.15,[aqua,blue,red][j])
    else:
        for k in range(6):
            x=-1.8+.71*k
            if i==2:
                rod((x,-1.6,.76),(x,-.66,.76),.18,[red,orange,blue][k%3])
                rod((x,-.66,.76),(x,.32,.76),.058,metal)
            if i==3:
                rod((x,-1.62,.64),(x,-.26,.64),.078,chrome)
                orb(x,-.08,.65,.234,.418,.078,chrome)
            if i==4:
                rod((x,-1.36,.83),(x,-.09,.83),.266,ivory)
                rod((x,-1.15,.83),(x,-.45,.83),.268,[blue,orange,aqua,red,purple,honey][k])
                rod((x,-.09,.83),(x,.23,.83),.162,coal)
    rod((.07,-3.54,1.14),(.07,-2.57,1.14),.21,metal)
    rod((.07,-2.72,1.14),(.07,-2.52,1.14),.33,graphite)
    grip(.07,-3.23,.97,.415,scale=.73)

def calligraphy(i):
    studio('oak',7.55,(0,0,.48),[55,60,56,55,57,52][i],[9,-9,12,-14,-6,16][i])
    box(0,0,.07,6.44,4.94,.13,'364749')
    box(0,0,.14,6.17,4.67,.016,'faf3dd')
    def point(t):
        a=t*pi*2
        x,y=[(1.54*cos(a),1.54*sin(a)),(4.62*t-2.31,.82*sin(a*2)),((.16+1.46*t)*cos(a*2.35),(.16+1.46*t)*sin(a*2.35)),(2.06*cos(a),1.02*sin(2*a)),(2.13*cos(a),1.04*sin(a)*abs(sin(a))+.42*cos(a)),(-2.18*cos(a/2),2.1*sin(a/2)-.94)][i]
        return (x-.17,y,.153)
    ink=mat('0e171d',.29)
    end=[.85,.84,.82,.83,.86,.80][i]
    path([point(j/200) for j in range(201)],.012,'bdad93')
    path([point(end*j/180) for j in range(181)],.075,ink)
    x,y,z=point(end)
    g=group((x,y,z));g.rotation_euler.y=.22
    lathe(0,0,0,[(0,.004),(.076,.038),(.136,.25),(.144,.54),(.103,.73),(0,.74)],ink,g)
    cyl(0,0,.86,.147,.34,graphite,.008,g)
    cyl(0,0,.95,.15,.066,brass,.005,g)
    cyl(0,0,2.16,.129,2.31,tan,.01,g)
    grip(0,0,1.59,.259,0,g,.71)
    cyl(-2.99,1.73,.37,.53,.5,dark,.078)
    cyl(-2.99,1.73,.61,.461,.039,ink)
    ring(-2.99,1.73,.63,.475,.038,brass)
    for k in range(2):box(-2.38+k*.14,-1.58,.162,.102,.27,.013,'ac3e26',.005)

def screws(a,b,z):
    for x in [-a,a]:
        for y in [-b,b]:
            cyl(x,y,z,.151,.064,chrome,.019)
            cyl(x,y,z+.033,.073,.008,coal,.002,None,6)

def insert_key(i):
    studio(['slate','mist','blue','slate','chalk','blue'][i],6.3,(0,0,1.14),[34,44,38,42,36,34][i],[21,-22,18,-23,26,-26][i])
    c=['457484','a5b3b5','344957','28706e','a1adac','2c4e5a'][i]
    box(0,0,.202,4.33,3.27,.394,metal,.077)
    box(0,0,.49,4.12,3.16,.34,c,.088)
    screws(1.72,1.25,.68)
    for k in range(6):box(-1.51+.118*k,-1.583,.49,.058,.01,.106,ivory,.001)
    w=[1.64,1.91,1.82,1.57,1.25,1.28][i]; d=[.63,.95,.33,.55,.71,.84][i]
    g=group((-.4 if i==3 else 0,0,.665),[.2,-.22,.32,-.33,.54,-.29][i])
    box(0,0,0,w+.28,d+.27,.064,chrome,.031,g)
    box(0,0,.027,w+.072,d+.072,.04,black,.017,g)
    box(0,0,.98,w,d,1.22,[brass,metal,chrome,brass,ivory,orange][i],.062,g)
    box(0,0,1.24,w+.007,d+.005,.062,graphite,.014,g)
    grip(0,0,1.17,w,0,g,.81)

def dispenser(i):
    studio(['slate','blue','slate','blue','mist','slate'][i],7.37,(0,0,.83),[45,51,53,46,54,44][i],[19,-13,14,-21,18,-12][i])
    w=[1.86,1.42,2.44,1.47,1.38,2.23][i];d=[1.12,1.03,.72,1.47,1.21,1.16][i]
    box(0,0,.18,2*w+1.31,2*d+1.27,.36,graphite,.127)
    box(0,0,.425,2*w+1.12,2*d+1.12,.205,[metal,'637784',steel,metal,'adc4c4','50616a'][i],.096)
    screws(w+.25,d+.25,.54)
    if i in (0,1,3):
        cyl(0,0,.532,.78,.035,black);ring(0,0,.546,.79,.045,chrome)
    else:box(0,0,.534,2*w-.6,2*d-.58,.025,coal,.01)
    pts=[]
    for j,(x,y) in enumerate([(w,d),(-w,d),(-w,-d),(w,-d)]):
        for k in range(17):
            a=(j+k/16)*pi*.5
            pts.append((.22*cos(a)+x*.85,.22*sin(a)+y*.85,.52))
    path(pts,.105,graphite,closed=True)
    n=[51,54,57,49,55,52][i]
    path([(x,y,.575) for x,y,_ in pts[:n]],.064,[aqua,'f09431','489fe5',orange,'44c8c9','e4b441'][i])
    x,y,z=pts[n-1]
    g=group((x,y,z))
    for z,r,h,c in [(.29,.053,.49,chrome),(.61,.128,.21,brass),(.83,.183,.29,graphite),(1.55,.284,1.2,ivory),(1.11,.288,.108,aqua),(2.27,.35,.27,graphite),(3.6,.428,2.5,metal)]:
        cyl(0,0,z,r,h,c,.021,g)

def bench_tools(name):
    studio('sand' if name=='valve-turn' else 'slate' if name=='vise-clamp' else 'blue',6.97,(0,0,1.29),32,24 if name!='valve-turn' else -28)
    box(0,0,.18,4.2,3.18,.36,'35546a',.125);screws(1.77,1.28,.389)
    if name=='spring-test':
        cyl(0,0,.5,.93,.27,graphite)
        cyl(0,0,.66,.84,.14,metal)
        path([(.61*cos(j*pi/33),.61*sin(j*pi/33),.74+j*.00376) for j in range(364)],.08,chrome)
        for z,r,h,c in [(2.17,.86,.16,orange),(2.34,.81,.18,metal),(2.57,.54,.32,graphite),(3.7,.39,2.,chrome)]:cyl(0,0,z,r,h,c,.04)
        for k in [-1,1]:
            cyl(1.38*k,.56,1.48,.099,2.37,metal)
            for j in range(7):ring(1.38*k,.56,1.7+.115*j,.10,.012,coal)
    elif name=='valve-turn':
        rod((-3.95,0,.93),(3.95,0,.93),.39,metal)
        for k in [-1,1]:
            rod((1.11*k,0,.93),(1.46*k,0,.93),.68,brass)
            rod((1.46*k,0,.93),(1.53*k,0,.93),.51,graphite)
        orb(0,0,.93,1.11,.77,.78,brass)
        cyl(0,0,1.64,.48,.47,graphite,.03,None,6)
        cyl(0,0,1.98,.16,.39,metal)
        ring(0,0,2.19,1.38,.142,red)
        for j in range(5):
            a=2*pi*j/5
            rod((0,0,2.18),(1.37*cos(a),1.37*sin(a),2.18),.088,red)
        cyl(0,0,2.2,.33,.244,red)
        cyl(0,0,2.36,.20,.13,chrome,.02,None,6)
        grip(1.38,0,1.93,.29,scale=.78)
    else:
        box(0,0,.72,3.79,1.88,.68,'507889',.13)
        box(0,0,1.06,3.86,1.37,.19,metal)
        for k in [-1,1]:
            box(1.12*k,0,1.47,.96,1.91,.93,'416580',.094)
            box(.617*k,0,1.77,.23,2.06,.67,metal,.049)
        box(0,0,1.94,1.005,1.17,1.57,orange,.079)
        rod((1.7,0,.75),(2.4,0,.75),.174,metal)
        rod((2.21,0,.75),(2.59,0,.75),.296,graphite)
        rod((2.41,-.33,.32),(2.41,.93,2.02),.09,chrome)
        for y,z in [(-.33,.32),(.93,2.02)]:orb(2.41,y,z,.154,.154,.154,metal)
        grip(2.41,.75,1.53,.18,scale=.7)

def graphics_card(removing):
    studio('chalk' if removing else 'sand',8.1,(0,0,1.53),31 if removing else 22,-21 if removing else 17)
    x=.56
    box(x,0,.135,5.56,3.96,.25,'363636',.081)
    for i in range(21):
        y=-1.82+.075*i
        box(x,y,.269,5.21-.22*(i%6),.022,.013,'ae8561',.004)
    for k in range(5):
        box(x-1.71+.82*k,-1.35,.33,.66,.56,.15,graphite,.045)
        for j in range(6):box(x-1.95+.82*k+j*.084,-1.66,.31,.043,.13,.039,metal)
    for k in [-1,1]:
        for j in range(6):cyl(x+2.34*k,-.7+.39*j,.47,.138,.42,metal)
        box(x+1.83*k,0,.45,.16,.36,.38,ivory)
        box(x,.113*k,.4,3.54,.104,.27,graphite)
        box(-2.89,.65*k,.39,.49,.39,.78,metal)
    box(-2.89,0,.13,1.07,2.67,.23,'2d4351')
    z=1.23 if removing else .83
    g=group((x,0,z))
    box(0,0,-.137,3.26,.083,.42,'1b3730',.018,g)
    for j in range(43):
        if j!=7:box(-1.546+.073*j,-.044,-.20,.056,.013,.196,brass,.004,g)
    box(0,0,.996,4.52,.41,1.98,graphite,.084,g)
    box(-2.3,0,.97,.094,.68,2.36,chrome,.034,g)
    box(0,-.228,1.006,4.21,.134,1.86,'354751',.06,g)
    for k in [-1,1]:
        h=group((k*1.04,-.32,1.01),0,g);h.rotation_euler.x=pi/2
        cyl(0,0,0,.91,.12,coal,.037,h)
        ring(0,0,.06,.89,.026,metal,h)
        for j in range(11):
            a=2*pi*j/11
            box(.52*cos(a),.52*sin(a),.112,.56,.148,.084,'35424a',.041,h,a+.43)
        cyl(0,0,.166,.279,.13,graphite,.031,h);ring(0,0,.228,.214,.012,orange,h)
    box(0,-.233,1.967,3.69,.034,.034,orange,.008,g)
    grip(0,0,1.57,.53,pi/2,g,.85)

def cafe(offset):
    studio('oak',7.8,(0,0,1.09),29,18 if offset else -15)
    pad(0,-2.41,5.75,2.51,'72492e')
    box(0,-.81,.172,5.79,.22,.344,'af7741')
    tray(0,0,4.85,2.24,'804429',.71,.39)
    for k in [-1,1]:
        x=k*2.29
        for j in [-1,1]:cyl(x,.62*j,1.3,.069,.55,brass)
        rod((x,-.72,1.56),(x,.72,1.56),.082,brass)
        grip(x,0,1.30,.165,scale=.81)
        x=k*(.8 if offset else 1.03)+(.42 if offset else 0)
        plate(x,0,.892,.616);mug(x,0,.976,ivory if k<0 else '51342b',pi if k<0 else 0,True)
    if offset:cyl(-1.61,0,1.08,.33,.372,'ae8053')

def workshop(name):
    f=current['family']
    if f=='gpu':graphics_card(name=='gpu-remove')
    elif f=='carry':cafe(name=='cafe-offset')
    elif f in ['valve','spring','vise']:bench_tools(name)
    else:
        renderers={'pour':carafe,'wipe':sponge,'drawer':drawers,'fold':textile,'ink':calligraphy,'seal':dispenser,'insert':insert_key}
        renderers[f](current.get('variant',0))

