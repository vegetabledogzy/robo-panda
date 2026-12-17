def desk(name):
    i=['desk-select','desk-sequence','desk-exchange','desk-cleanup'].index(name)
    studio(['oak','mist','oak','sage'][i],8.28,(0,0,.73),[44,51,47,40][i],[16,-11,9,-15][i])
    def pack(x,y,z,kind,held=False):
        g=group((x,y,z),-.16 if not held else .06)
        box(0,0,.18,1.42,1.86,.36,[green,blue][kind],.064,g)
        box(0,0,.36,1.308,1.72,.026,honey,.012,g)
        for j in range(7):
            q=-.51+.17*j; c=[purple,blue,aqua,green,honey,orange,red][j]
            rod((q,.09,.395),(q,.62,.395),.074,c,g)
            rod((q,.55,.395),(q,.56,.395),.077,coal,g)
            rod((q,.62,.395),(q,.71,.395),.048,c,g)
        box(0,-.28,.414,1.38,.74,.078,[green,blue][kind],.034,g)
        label('CRAYONS',0,-.25,.457,.221,ivory,g,0)
        if held:grip(0,0,.09,1.42,0,g,.77)
    def bus(x,y,z,held=False):
        g=group((x,y,z))
        box(0,0,.42,1.93,.82,.58,honey,.131,g)
        box(-.171,0,.783,1.54,.803,.44,honey,.077,g)
        for k in [-1,1]:
            for j in range(5):box(-.757+.282*j,k*.408,.78,.227,.037,.252,coal,.013,g)
            for j in [-.61,.61]:
                rod((j,.31*k,.232),(j,.47*k,.232),.23,graphite,g)
                rod((j,.47*k,.232),(j,.486*k,.232),.12,metal,g)
        if held:grip(0,0,.52,.85,pi/2,g,.84)
    if i:
        for k in [-1,1]:tray(2.42*k,.44,2.47,2.78,[mist,'b07950'][k==1],h=.31)
    if i==3:tray(0,.44,2.325,2.78,dark,h=.31)
    if i==0:pack(-1.43,.05,.71,0,True);pack(.66,-.34,0,1);bus(2.18,.98,0)
    elif i==1:pack(-1.91,.26,.75,0,True);pack(.38,-1.56,0,1);bus(.01,1.4,0)
    elif i==2:pack(-2.44,.24,.17,1);pack(1.29,.22,1.01,0,True);bus(-.29,-1.26,0)
    else:bus(0,.45,.77,True);pack(-1.5,-1.81,0,1);pack(1.54,-1.85,0,0)
