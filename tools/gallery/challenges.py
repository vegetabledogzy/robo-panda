"""Close-ups staged from the challenge fixtures. X runs along the rows."""
def challenge(name):
    ink='292930'; warm='e65c24'; sand='f2ede1'; plum='76484d'
    def printtop(text,x,y,z,size=.26,c=ink):label(text,x,y,z,size,c,None,0)
    def screw(x,y,z):
        cyl(x,y,z,.067,.026,metal)
        box(x,y,z+.015,.086,.014,.008,graphite,.003,a=.6)
    def base(w,d,c=ink):
        box(0,0,.12,w-.16,d-.15,.22,graphite,.09)
        box(0,0,.29,w,d,.22,c,.085)
        for i in [-1,1]:
            for j in [-1,1]:screw(i*(w/2-.17),j*(d/2-.17),.405)
    def tool(x,y,z,kind='pin'):
        if kind=='mag':
            cyl(x,y,z+.18,.39,.36,metal,.055)
            for j,c in enumerate([graphite,warm,graphite]):cyl(x,y,z+.07+j*.083,.40,.063,c)
            h=.36
        else:
            rod((x,y,z),(x,y,z+.68),.039,brass)
            cyl(x,y,z+.69,.098,.34,chrome)
            h=.79
        cyl(x,y,z+h+.39,.225,.8,ink,.034)
        for j in range(6):ring(x,y,z+h+.052+j*.051,.226,.011,metal if j==0 else graphite)
        cyl(x,y,z+h+.38,.239,.09,warm)
        grip(x,y,z+h+.44,.45,.24,scale=.82,accent=warm)
    if name=='pipette':
        studio('slate',7.5,(0,0,1.18),34,15)
        dye=mat('ff6723',.16,.02,.4)
        for z,w,d,h,c in [(.17,4.63,3.28,.32,ink),(.49,4.56,3.19,.39,ivory),(.72,4.47,3.13,.1,metal)]:
            box(.89,0,z,w,d,h,c,.05)
        for j in range(2):
            for i in range(3):
                x,y=-.42+i*1.34,.69-j*1.37
                cyl(x,y,.79,.48,.06,ink)
                cyl(x,y,.86,.44,.10,porcelain)
                cyl(x,y,.92,.36,.03,dye if (i,j) in [(0,0),(1,1)] else steel)
                ring(x,y,.948,.404,.047,shell)
                printtop('AB'[j]+str(i+1),x,y-.612,.775,.21)
        x,y=-2.38,0
        cyl(x,y,.13,.86,.24,graphite,.074)
        cyl(x,y,.77,.69,1.14,dye,.06)
        lathe(x,y,0,[(.695,.17),(.77,.18),(.77,1.74),(.715,1.74),(.715,.2)],pane)
        ring(x,y,1.74,.745,.036,pane)
        box(x,-.754,.906,.84,.034,.54,sand,.015)
        label('S',x,-.78,.91,.39,ink,None)
        x,y=.92,-.68
        orb(x,y,1.258,.075,.075,.123,dye)
        lathe(x,y,1.53,[(0,0),(.04,0),(.178,.72),(.178,.83),(0,.83)],pane)
        rod((x,y,1.55),(x,y,2.32),.035,dye)
        for h,r,d,c in [(2.37,.18,.22,chrome),(2.86,.255,.83,shell),(2.58,.262,.119,warm),(3.33,.236,.35,graphite)]:
            cyl(x,y,h,r,d,c,.025)
        grip(x,y,2.95,.51,.1,scale=.85,accent=warm)
    elif name=='recall':
        studio('oak',7.3,(0,0,.88),50,-12)
        base(5.8,3.88,metal)
        for i,k in enumerate(['3','5','2','1','','4']):
            x,y=1.72*(i%3-1),.858-(i//3)*1.72
            box(x,y,.48,1.58,1.58,.18,ink,.08)
            box(x,y,.707,1.414,1.414,.455,sand if k!='1' else warm,.125)
            printtop(k,x,y,.94,.92)
        tool(-1.72,-.86,1.077)
    elif name=='probe':
        studio('clay',7.4,(0,0,.72),48,14)
        base(5.99,3.71,metal)
        pts=[(-2.08,-.89),(-2.08,.85),(.05,.85),(.05,-.89),(2.07,-.89)]
        for z,r,c in [(.42,.193,ink),(.541,.09,brass),(.618,.024,warm)]:
            path([(x,y,z) for x,y in pts],r,c)
            for x,y in pts:orb(x,y,z,r,r,r,c)
        for i in range(44):box(-2.15+i*.10,-1.494,.403,.013,.15 if i%5==0 else .08,.012,ink,.002)
        for x,t in [(-2.08,'S'),(2.07,'E')]:printtop(t,x+(.42 if x<0 else -.42),-.858,.41,.31)
        tool(.05,.34,.655)
    elif name=='diagnosis':
        studio('sand',7.24,(0,0,.70),43,-14)
        base(5.9,3.73,'273652')
        for i in range(4):
            x=-1.968+1.314*i
            for j in range(5):
                u=x+(j-2)*.15
                path([(u,.59,.41),(u,.18,.41),(x,.03-.05*j,.41),(x,-.86,.41)],.015,brass)
                for y in [.57,1.27]:box(u,y,.467,.078,.28,.116,chrome,.012)
            box(x,.9,.56,1,.685,.225,graphite,.04)
            orb(x-.36,.74,.671,.05,.05,.012,steel)
            cyl(x,-.885,.46,.292,.12,brass)
            ring(x,-.885,.41,.387,.02,sand)
            printtop('P'+str(i+1),x,-1.49,.41,.24,ivory)
        tool(.66,-.885,.58)
    elif name=='sorter':
        studio('slate',8.54,(0,0,.76),36,21)
        base(7,2.76,steel)
        for i in range(24):box(-3.32+i*.286,0,.48,.266,2.24,.2,ink,.033)
        for k in (-1,1):
            box(0,1.23*k,.594,7,.168,.39,metal)
            box(0,1.23*k,.81,.115,.17,.046,ivory,.01)
        for i,c in enumerate(['878998',warm,'878998']):
            x=(i-1)*2.26+.24
            box(x,0,1.04,1.6,1.42,.925,c,.07)
            box(x,0,1.505,.19,1.39,.018,'f7cc85',.004)
            box(x+.47,-.3,1.51,.468,.57,.028,ivory,.008)
            for j in range(8):box(x+.47,-.498+j*.05,1.53,.329,.012+j%3*.008,.012,ink,.001)
        cyl(-.53,-1.93,.39,.61,.78,graphite)
        cyl(-.53,-1.93,.83,.492,.25,warm,.05)
        tool(-.53,-1.93,1.08)
    elif name=='jam':
        studio('chalk',7.84,(0,0,.9),40,14)
        base(6.25,3.56,ink)
        for x in [-.91,.81]:
            for i in range(12):
                a=i*pi/6
                box(x+.86*cos(a),.43+.86*sin(a),.69,.39,.21,.34,metal,.035,a=a)
            cyl(x,.43,.694,.827,.47,metal)
            cyl(x,.43,.95,.414,.17,graphite)
            cyl(x,.43,1.059,.218,.19,chrome)
        for x,c,t in [(-2,red,'STOP'),(1.97,ivory,'RUN')]:
            cyl(x,-.98,.49,.543,.22,chrome)
            cyl(x,-.98,.68,.474,.32,c,.06)
            printtop(t,x,-.98,.85,.205,ink)
        box(0,-.46,1.32,1.24,.77,.535,warm,.084,a=.12)
        tool(0,-.46,1.6,'mag')
    else:
        hanoi=name=='hanoi'
        studio('oak',8.2,(0,0,.82),33,-17)
        for i,x in enumerate([-2.18,0,2.18] if hanoi else [-1.75,1.75]):
            r=1.083 if hanoi else 1.47
            cyl(x,0,.122,r,.24,ink,.074)
            cyl(x,0,.25,r-.068,.09,metal if hanoi else ivory)
            ring(x,0,.307,r-.182,.033,brass if hanoi else warm)
            printtop('ABC'[i] if hanoi else ['','READY'][i],x,0,.31,.45)
        if hanoi:
            for i,(x,z,r,c) in enumerate([(-2.18,.5,.962,plum),(0,.5,.774,ivory),(-1.15,1.75,.584,warm)]):
                cyl(x,0,z,r,.397,c,.06)
                ring(x,0,z+.12,r,.019,metal)
                cyl(x,0,z+.2,.394,.018,graphite)
            tool(-1.15,0,1.963,'mag')
        else:
            box(.08,0,1.31,1.76,1.26,.87,ivory,.16)
            box(.08,0,1.39,1.78,1.284,.14,warm,.068)
            box(.08,-.652,1.163,.38,.036,.122,ink,.02)
            tool(.08,0,1.745,'mag')
