"""Run from repository root with blender -b --factory-startup -P scripts/atelier.py.
Create an editable miniature collection and export instanced, low-poly mesh data.
Coordinates below use Y up, forward +Z. Accent (*) is customizable in BoardForge.
"""
import bpy, bmesh, json
from pathlib import Path
from math import pi, sin, cos
from mathutils import Matrix, Vector, Euler

bpy.ops.wm.read_factory_settings(use_empty=True)
root = Path.cwd()
geometry, figures, labels, materials = {}, {}, {}, {}
bone, brass, wood, steel, ink, light, mint, stone, skin, paint = (
    '#fff0cb', '#eeb34f', '#884c36', '#8096b0', '#252339', '#dbe6fa',
    '#64fff2', '#817988', '#db946b', '*')
scene = bpy.context.scene
bpy.context.preferences.filepaths.save_version = 0
scene.tool_settings.transform_pivot_point = 'MEDIAN_POINT'
def shape(key):
    if key in geometry:
        return geometry[key]
    bm = bmesh.new()
    if key == 'box':
        bmesh.ops.create_cube(bm,size=1)
    elif key == 'orb':
        bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.5)
    elif key == 'rock':
        bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.5)
    elif key in ('halo','arch'):
        sides = 16 if key=='halo' else 8
        grid = []
        for i in range(sides + (key=='arch')):
            a=i*pi/8
            grid.append([bm.verts.new(((.41+.09*cos(j*pi/3))*cos(a),
                                       (.41+.09*cos(j*pi/3))*sin(a),.09*sin(j*pi/3))) for j in range(6)])
        for i in range(sides):
            for j in range(6):
                x, y = grid[i], grid[(i+1)%len(grid)]
                bm.faces.new([x[j-1],y[j-1],y[j],x[j]])
    else:
        count, top = {'post':(12,.5),'spire':(8,0),'slope':(10,.31),'tile':(6,.5),'cap':(10,.42),'roof':(4,0)}[key]
        bmesh.ops.create_cone(bm,cap_ends=True,segments=count,radius1=.5,radius2=top,depth=1)
    bmesh.ops.triangulate(bm,faces=bm.faces[:])
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    pts = [[round(v.co.x,5),round(v.co.z,5),round(-v.co.y,5)] for v in bm.verts]
    idx = [v.index for f in bm.faces for v in f.verts]
    bm.free()
    geometry[key] = [pts,idx]
    return geometry[key]

def item(key, name, color, category='Décors'):
    global parts
    labels[key]=[name,color,category]
    parts=figures[key]=[]
def p(form,c,x,y,z,w,h=None,d=None,tilt=0,yaw=0,pitch=0):
    shape(form)
    parts.append([form,c,x,y,z,w,h or w,d or w,tilt,yaw,pitch])
def box(*args): p('box',*args)
def ball(*args): p('orb',*args)
def disc(c,y,w,h,x=0,z=0): p('post',c,x,y,z,w,h,w)
def base():
    disc(ink,.055,.85,.11)
    p('cap',brass,0,.13,0,.84,.07,.84)
    disc(paint,.18,.70,.05)
def eyes(y,z,x=.085,c=mint):
    for s in (-1,1): ball(c,s*x,y,z,.054,.079,.037)
def rune(x,y,z,w,c=mint):
    p('rock',c,x,y,z,w,w*1.64,w*.77)
def star(x,y,z,w,c=brass):
    for t in (0,pi/4): box(c,x,y,z,w,w,.045,t)

# Three pairs of units, two factions with different silhouettes.
for moon in (False,True):
    trim,metal,glow = (bone,'#644157','#ffcf66') if moon else (brass,'#394375',mint)
    for role,code,name in ([(0,'ember','Colosse'),(1,'lynx','Lynx'),(2,'sun','Solstice')] if moon else
                           [(0,'warden','Bastion'),(1,'swift','Zéphyr'),(2,'seer','Oracle')]):
        item(code,name,'#ed6548' if moon else '#437bf1','Figurines')
        base()
        if role==0:
            for s in (-1,1):
                box(ink,s*.15,.34,0,.22,.29,.27)
                box(metal,s*.16,.32,.057,.24,.17,.31)
                p('rock',paint,s*.33,.82,0,.42,.4,.53)
                p('cap',trim,s*.39,.67,0,.28,.09,.29)
                box(metal,s*.39,.53,.06,.23,.26,.27,.16*s)
                box(trim,s*.4,.49,.204,.13,.07,.03)
                if moon: p('spire',trim,s*.38,1.02,0,.22,.39,.21,-s*.39)
            p('cap',metal,0,.69,0,.63,.56,.49)
            p('rock',paint,0,.79,.136,.6,.47,.3)
            rune(0,.8,.296,.135,glow)
            p('cap',paint,0,1.117,0,.46,.39,.41)
            box(ink,0,1.12,.19,.32,.144,.052)
            eyes(1.12,.22,.076,glow)
            disc(trim,1.3,.43,.061)
            p('rock',glow,0,1.4,0,.142,.24,.14)
        if role==1:
            for s in (-1,1):
                box(ink,s*.12,.38,0,.133,.36,.17,.16*s)
                box(metal,s*.14,.27,.052,.156,.14,.25)
                p('cap',paint,s*.238,.672,.033,.133,.351,.18,s*.39)
                ball(trim,s*.3,.55,.091,.14)
                p('rock',metal,s*.25,.79,-.08,.26,.42,.36,-s*.66)
                if moon: p('spire',paint,s*.152,1.27,0,.185,.33,.17,-s*.23)
                else:
                    for i in range(3):
                        p('rock',trim if i==0 else light,s*(.31+i*.045),1.09-i*.075,-.13,.111,.524-i*.06,.18,-s*.64)
            p('slope',paint,0,.635,0,.4,.47,.31)
            disc(trim,.54,.346,.06)
            ball(paint,0,1.04,0,.55,.54,.5)
            ball(ink,0,1.028,.159,.425,.33,.24)
            eyes(1.05,.27,.093,glow)
            p('rock',trim,0,.864,.195,.28,.216,.192)
            rune(0,.753,.2,.106,glow)
            if not moon: p('spire',metal,0,1.306,0,.21,.26,.29)
        if role==2:
            p('halo',trim,0,1.16,-.18,1,.8,1,0,0,pi/2)
            p('slope',metal,0,.531,0,.645,.64,.63)
            p('slope',paint,0,.68,0,.604,.544,.59)
            box(trim,0,.572,.266,.073,.537,.06)
            ball(ink,0,1.08,0,.409,.465,.384)
            eyes(1.092,.177,.073,glow)
            disc(trim,1.255,.414,.064)
            for s in (-1,0,1):
                p('spire',trim,s*.14,1.37,0,.127,.27 if s else .41,.129,-s*.24)
            for s in (-1,1):
                ball(paint,s*.243,.755,.083,.25,.34,.32,-s*.41)
                ball(bone,s*.236,.74,.278,.127)
            rune(0,.815,.32,.21,glow)
            if moon: star(0,1.293,.17,.14)

for key,name,color in [('fox','Renard','#dd6e32'),('cat','Chat','#8a80b2'),('bear','Ours','#a56843'),('rabbit','Lapin','#e3ceb2'),('wolf','Loup','#8197bc')]:
    item(key,name,color,'Créatures')
    base()
    ball(paint,0,.51,-.03,.584,.66,.54)
    ball(bone,0,.47,.127,.4,.435,.215)
    ball(paint,0,.93,.02,.723,.629,.607)
    for s in (-1,1):
        ball(paint,s*.205,.316,.129,.215,.206,.268)
        if key in ('rabbit','bear'):
            h=.21 if key=='bear' else .689
            ball(paint,s*.214,1.22,0,.215,h,.174,-s*.235)
            ball(skin,s*.214,1.22,.053,.122,h*.74,.091,-s*.235)
        else:
            p('spire',paint,s*.214,1.244,0,.321,.39,.29,-s*.22)
            p('spire',ink,s*.222,1.236,.066,.19,.263,.157,-s*.22)
    ball(bone,0,.835,.28,.357,.22,.176 if key=='cat' else .279)
    ball(ink,0,.874,.353 if key=='cat' else .411,.094,.06,.058)
    eyes(.99,.3,.139,ink)
    if key in ('fox','wolf','cat'):
        ball(paint,.307,.555,-.242,.245,.675,.235,-.51)
        ball(bone,.444,.788,-.242,.19,.252,.19,-.51)
for key,name,c in [('wisp','Luciole','#4bddb4'),('bat','Chauve-souris','#7553ac'),('drake','Dragonnet','#59ab66')]:
    item(key,name,c,'Créatures')
    base()
    disc(brass,.457,.048,.55)
    ball(paint,0,.84,0,.581,.628,.5)
    for s in (-1,1):
        for i in range(3):
            p('rock',bone if key=='wisp' else paint,s*(.37+i*.126),.902+i*.083,-.092,.23,.52-i*.082,.176,s*.52)
        if key!='wisp': p('spire',bone,s*.141,1.17,0,.148,.317,.153,-s*.28)
    if key=='drake':
        ball(paint,0,.756,.206,.408,.235,.355)
        for s in (-1,1): ball(ink,s*.073,.808,.367,.053)
    if key=='wisp': p('halo',brass,0,1.216,0,.497,.38,.497)
    eyes(.918,.237,.103,ink if key!='bat' else '#ff6367')

item('oak','Chêne','#729641')
p('slope',wood,0,.49,0,.285,.98,.29)
for s in (-1,1):
    p('post',wood,s*.18,.682,0,.13,.58,.12,-s*.85)
    ball(paint,s*.31,1.064,.023,.77,.718,.725)
ball(paint,0,1.351,-.091,.929,.922,.85)
for x,y in [(-.3,1.15),(.13,1.24),(.45,1.06),(-.06,1.55)]: ball('#da464e',x,y,.351,.104)
item('palm','Palmier','#48bb81')
for i in range(5): p('cap',wood,i*.023,.127+i*.216,0,.184-i*.01,.24,.198)
for i in range(8):
    a=i*pi/4
    p('rock',paint,.373*cos(a),1.181,.373*sin(a),.85,.172,.346,0,-a)
for x in (-.012,.183): ball(wood,x,1.079,.099,.192)
item('cactus','Cactus','#55ab7a')
for x,y in [(0,.602),(-.279,.711),(.274,.87)]:
    h=1.113 if not x else .46
    p('post',paint,x,y,0,.254 if not x else .192,h,.202)
    ball(paint,x,y+h/2,0,.205)
    if x: box(paint,x/2,y-.14,0,.31,.164,.173)
for x in (-.08,.033,.092): ball('#fb6f8e',x,1.258,.004,.147)
item('fungi','Champignons','#e95146')
for x,z,h in [(0,-.091,.73),(.287,.137,.4),(-.264,.21,.29)]:
    p('slope',bone,x,h/2,z,.23,h,.224)
    ball(paint,x,h,z,h*1.24,h*.65,h*1.24)
    for s in (-1,1): ball(bone,x+s*h*.29,h*1.23,z+h*.27,h*.185)
item('lotus','Lotus','#d864a7')
disc('#4ca474',.053,.955,.104)
for i in range(9):
    a=i*2*pi/9
    p('rock',paint,.25*cos(a),.234,.25*sin(a),.463,.32,.189,0,-a)
ball(brass,0,.32,0,.321,.229,.32)
item('campfire','Feu de camp','#fc752a')
for i in range(8):
    a=i*pi/4
    p('rock',stone,.441*cos(a),.117,.441*sin(a),.302,.225,.243)
for i in (-1,1): box(wood,0,.17,0,.726,.133,.111,i*.13,i*.77)
for i in (-1,1,0): p('rock',paint if i else '#ffde64',i*.132,.448,.116 if not i else 0,.309,.851 if not i else .59,.4,-i*.32)
item('geode','Géode polaire','#5bcedc')
for i in range(5):
    a=i*2*pi/5
    p('rock',stone,.23*cos(a),.157,.23*sin(a),.558,.39,.493)
for x,h in [(-.218,.66),(.18,.843),(0,1.193)]:
    p('tile',paint,x,h*.55,0,.23,h*.66,.235,-x*.85)
    p('spire',light,x*1.24,h*.95,0,.231,.28,.236,-x*.85)
item('gate','Portail','#ad7bea','Bâtiments')
p('tile',stone,0,.122,0,1.255,.243,.714)
for i in (-1,1): p('spire',brass,i*.466,.64,0,.224,.917,.19)
p('halo',paint,0,.875,0,1.38,1,1.38,0,0,pi/2)
p('halo',mint,0,.875,0,1.012,.595,1.012,0,0,pi/2)
rune(0,.869,0,.262)
item('ruin','Ruines','#9597a8','Bâtiments')
for s in (-1,1):
    for i in range(3 if s==1 else 5):
        box(paint,s*.337,.127+i*.23,0,.32,.221,.454,.01*i,i*.073)
box(paint,0,.113,0,.334,.22,.472)
for i in range(2): p('rock',stone,-.1+i*.14,.102,.287,.354,.263,.288)
item('pillar','Colonne','#dbccb5','Bâtiments')
for h,w,t,c in [(.1,.652,.2,paint),(.22,.53,.081,brass),(.76,.394,1.01,paint),(1.291,.489,.08,brass),(1.4,.651,.144,paint)]:
    disc(c,h,w,t)
item('arch','Arche','#c4ad92','Bâtiments')
for s in (-1,1):
    box(paint,s*.524,.42,0,.267,.84,.347)
    box(brass,s*.524,.749,0,.31,.071,.375)
p('arch',paint,0,.83,0,1.28,1.91,1.28,0,0,pi/2)
star(0,1.371,.126,.192)
item('well','Puits','#b34f44','Bâtiments')
for i in range(10):
    a=i*pi/5
    box(stone,.383*cos(a),.233,.383*sin(a),.178,.463,.226,0,-a)
disc('#54cbe6',.343,.635,.065)
for s in (-1,1):
    box(wood,s*.348,.8,0,.085,.686,.085)
    box(paint,s*.241,1.31,0,.655,.105,.929,-s*.611)
item('mill','Moulin','#b64f2d','Bâtiments')
p('slope',bone,0,.56,0,.893,1.12,.91)
p('spire',paint,0,1.383,0,.951,.541,.952)
for i in range(4):
    a=i*pi/2+.551
    box(wood,-.336*sin(a),1.034+.336*cos(a),.446,.127,.655,.061,a)
    box(bone,-.443*sin(a),1.034+.443*cos(a),.486,.087,.347,.045,a)
ball(brass,0,1.036,.509,.173)
item('tent','Tente','#d37b40','Bâtiments')
for s in (-1,1): box(paint,s*.267,.42,0,1.052,.104,.971,s*.999)
for z in (-.476,.476):
    for s in (-1,1): box(wood,s*.276,.428,z,1.157,.065,.084,s*.999)
item('pagoda','Pagode','#3f9793','Bâtiments')
for i in range(3):
    w=.77-.115*i
    box(wood,0,.247+i*.418,0,w,.491,w)
    box(bone,0,.257+i*.418,w*.5,w*.727,.261,.034)
    p('roof',paint,0,.558+i*.418,0,w*2,.383,w*2,0,pi/4)
rune(0,1.667,0,.101,brass)
item('beacon','Phare','#e45243','Bâtiments')
for i in range(4): disc(paint if i%2 else bone,.165+i*.302,.642-.076*i,.331)
disc(ink,1.26,.623,.1)
disc('#ffd665',1.445,.372,.269)
p('spire',paint,0,1.689,0,.633,.26,.64)
item('forge','Forge','#807391','Bâtiments')
box(paint,0,.375,0,.947,.755,.772)
box(ink,0,.333,.404,.572,.533,.092)
p('slope',stone,0,.952,0,1.102,.443,.887)
box(paint,0,1.293,0,.463,.287,.463)
for s in (-1,0,1): p('rock','#ff9b28',s*.124,.258,.482,.19,.486-abs(s)*.13,.193)
item('rune','Relais','#f0b545','Accessoires')
disc(ink,.034,.867,.065)
p('halo',paint,0,.073,0,.887,.355,.887)
star(0,.1,0,.28,paint)
for s in (-1,1): box(mint,s*.18,.091,0,.069,.046,.321,0,s*.627)
item('potion','Potion','#ce4996','Accessoires')
ball(paint,0,.341,0,.572,.615,.57)
disc(paint,.667,.241,.22)
disc(brass,.759,.29,.113)
disc(wood,.867,.181,.14)
rune(0,.359,.278,.116,bone)
item('scroll','Parchemin','#efcb8c','Accessoires')
for s in (-1,1):
    p('post',paint,.03*s,.178,.251*s,.231,.823,.231,pi/2)
    for j in (-1,1): box(wood,.434*j,.182,.251*s,.085,.129,.129)
box(paint,0,.112,0,.793,.049,.481)
for i in (-1,0,1): box(wood,0,.147,.074*i,.462,.009,.026)
item('book','Grimoire','#7b4aad','Accessoires')
box(bone,0,.176,0,.704,.219,.856)
for h in (.038,.314): box(paint,0,h,0,.797,.068,.942)
box(paint,-.377,.17,0,.095,.302,.948)
box(brass,0,.356,0,.383,.031,.385,0,pi/4)
rune(0,.384,0,.185,mint)
item('lantern','Lanterne','#ffd576','Accessoires')
disc(ink,.085,.496,.153)
disc(paint,.418,.352,.532)
for x in (-.171,.171):
    for z in (-.17,.17): box(ink,x,.418,z,.044,.546,.048)
p('slope',brass,0,.782,0,.551,.202,.537)
p('halo',ink,0,.984,0,.256,.324,.256,0,0,pi/2)
item('barrel','Tonneau','#ae6b3f','Accessoires')
ball(paint,0,.438,0,.823,1.03,.812)
for i in (-1,1):
    disc(ink,.438+i*.21,.772,.072)
    disc(paint,.438+i*.369,.635,.13)
item('crate','Caisse','#bc7740','Accessoires')
box(paint,0,.398,0,.787,.787,.787)
for s in (-1,1):
    box(wood,s*.349,.398,0,.084,.833,.847)
    box(brass,0,.395,s*.398,.938,.093,.05,.787*s)
    box(wood,0,.81,s*.339,.814,.038,.081)
item('coins','Pièces','#ffbf26','Ressources')
for x,z,n in [(-.168,-.161,5),(.184,-.062,3),(-.056,.207,2)]:
    for i in range(n): disc(paint,.053+i*.106,.382,.096,x,z)
item('ore','Minerai','#68b5ee','Ressources')
for i in range(5):
    a=i*pi/2.5
    p('rock',paint if i%2 else steel,.218*cos(a),.216,.218*sin(a),.449,.494,.518)
p('rock',paint,0,.527,0,.515,.453,.585)
item('timber','Bois','#99603b','Ressources')
for x,y in [(-.157,.163),(.16,.163),(0,.461)]:
    p('post',paint,x,y,0,.302,.89,.31,0,0,pi/2)
    for s in (-1,1): p('post',bone,x,y,.45*s,.226,.018,.223,0,0,pi/2)
item('grain','Blé','#efb83a','Ressources')
for i in range(7):
    a=i*pi/3.5
    p('post',paint,.136*cos(a),.373,.111*sin(a),.061,.74,.061,-.071*i+.21)
    p('rock',paint,.213*cos(a),.787,.175*sin(a),.143,.42,.141,-.13*i+.377)
disc(wood,.42,.342,.122)
item('apple','Pomme','#d94a49','Ressources')
for s in (-1,1): ball(paint,.137*s,.352,0,.557,.688,.695)
p('post',wood,0,.781,0,.063,.29,.054,-.364)
p('rock','#74bf5b',-.144,.848,0,.381,.114,.226,.486)
item('boat','Voilier','#59b6db','Voyage')
p('cap',wood,0,.243,0,.68,.276,1.172)
box(brass,0,.104,0,.585,.092,.969)
box(wood,0,.83,0,.059,1.348,.06)
for i in range(7): box(paint,-.037*i,.579+i*.11,.022,.649-.071*i,.119,.038)
box(bone,.124,1.465,0,.263,.121,.053)
item('balloon','Montgolfière','#d94955','Voyage')
box(wood,0,.175,0,.382,.341,.395)
for s in (-1,1): box(ink,.183*s,.5,0,.027,.479,.027,-.163*s)
ball(paint,0,1.126,0,1.034,1.208,1.037)
disc(bone,1.173,1.026,.113)
disc(brass,.593,.41,.112)
item('wagon','Chariot','#aa6b3a','Voyage')
box(paint,0,.465,0,.658,.39,.994)
for x in (-.387,.387):
    for z in (-.326,.326):
        p('post',ink,x,.262,z,.505,.132,.505,pi/2)
        p('post',brass,x,.262,z,.195,.158,.195,pi/2)
for z in (-.233,.231): box(bone,0,.724,z,.568,.27,.394)
item('rover','Explorateur','#e4902f','Voyage')
box(ink,0,.27,0,.621,.278,.774)
box(paint,0,.45,0,.823,.211,.938)
box(light,0,.691,-.067,.531,.316,.51)
box(ink,0,.746,.199,.429,.122,.061)
eyes(.742,.238,.123,mint)
for s in (-1,1):
    for z in (-.352,0,.352): p('post',ink,.444*s,.185,z,.344,.192,.344,pi/2)
disc(steel,.984,.043,.389,.165)
ball(paint,.166,1.16,0,.133)
item('planet','Planète','#b580ed','Voyage')
disc(ink,.074,.453,.135)
disc(brass,.224,.052,.228)
ball(paint,0,.72,0,.856)
p('halo',brass,0,.72,0,1.361,.432,1.391,.342)

# Eight collections of six original miniatures.
red, azure, teal, grass, gold, snow = '#e45242','#3291dc','#23b3ae','#70bc62','#ffcb4a','#f6fafc'
both = (-1,1)
def ring(n,r):
    for i in range(n):
        a=i*2*pi/n
        yield r*sin(a),r*cos(a),a

sea='Océan'
item('whale','Baleine',azure,sea)
ball(paint,0,.32,.08,.88,.62,.98)
ball(bone,0,.215,.16,.775,.39,.807)
ball(paint,0,.38,-.39,.32,.29,.57,0,0,.37)
for s in both:
    ball(paint,s*.17,.56,-.64,.49,.127,.23,s*.43)
    ball(paint,s*.39,.24,0,.5,.12,.24,-s*.4,s*.68)
    ball(ink,s*.224,.35,.48,.07)
    ball(mint,s*.086,.77,0,.1,.29,.1,-s*.48)
item('octopus','Poulpe','#b77aee',sea)
for x,z,a in ring(8,.35):
    ball(paint,x,.125,z,.228,.204,.545,0,a)
    p('rock',paint,1.68*x,.195,1.68*z,.16,.269,.16)
ball(paint,0,.45,0,.82,.84,.8)
for s in both:
    ball(snow,.155*s,.427,.36,.167)
    ball(ink,.155*s,.42,.43,.09)
p('halo',bone,0,.288,.394,.085,.106,.085)
item('tortoise','Tortue',teal,sea)
ball(bone,0,.213,0,.802,.39,.87)
ball(paint,0,.31,0,.89,.5,.91)
for x,z,a in ring(6,.246):
    p('tile',grass,x,.5,z,.268,.06,.278,0,a,.42)
disc(grass,.556,.25,.04)
for s in both:
    for f in both: ball(paint,s*.366,.119,.31*f,.25,.16,.46,0,s*f*.81)
ball(grass,0,.308,.506,.32,.302,.318)
eyes(.35,.64,.076,ink)
item('crab','Crabe',red,sea)
ball(paint,0,.28,0,.81,.46,.704)
for s in both:
    for h in range(3): box(paint,s*.434,.14,h*.18-.24,.39,.09,.091,-s*.68)
    disc(paint,.478,.06,.252,.167*s,.208)
    ball(ink,s*.167,.62,.208,.129)
    ball(paint,s*.41,.299,.34,.19,.34,.25,-s*.8)
    for j in both: ball(paint,s*.518+j*.069,.478,.396,.134,.346,.229,-j*.29)
item('coral','Corail','#ff7866',sea)
p('rock',stone,0,.128,0,1.13,.29,.86)
for i,(x,z,h) in enumerate([(-.25,.05,.61),(.1,-.1,.9),(.25,.16,.38)]):
    color=paint if i!=2 else gold
    disc(color,h/2+.12,.12,h,x,z)
    ball(color,x,h+.12,z,.12)
    for s in both:
        y=.13+h*(.46+s*.12)
        box(color,x+s*.078,y,z,.207,.089,.087,s*.51)
        disc(color,y+.153,.086,.235,x+s*.157,z)
        ball(color,x+s*.157,y+.27,z,.088)
item('penguin','Manchot','#33456b',sea)
for s in both:
    ball(gold,s*.13,.061,.09,.256,.121,.32)
    ball(paint,s*.316,.438,0,.156,.527,.184,s*.34)
ball(paint,0,.465,0,.65,.8,.53)
ball(snow,0,.431,.094,.56,.715,.445)
ball(paint,0,.816,0,.555,.522,.516)
eyes(.827,.23,.1,snow)
p('spire',gold,0,.75,.292,.154,.25,.128,0,0,pi/2)

land='Monuments'
item('torii','Torii',red,land)
for s in both:
    disc(ink,.115,.193,.23,s*.36)
    p('post',paint,s*.34,.63,0,.134,1.083,.14,s*.047)
    box(ink,s*.547,1.245,0,.288,.11,.255,s*.226)
box(paint,0,.862,0,1.17,.086,.108)
box(paint,0,1.125,0,1.24,.115,.166)
box(ink,0,1.209,0,.863,.102,.262)
box(brass,0,.971,.069,.165,.24,.038)
item('moai','Moai','#848db0',land)
p('rock',stone,0,.131,0,1.13,.33,.783)
p('slope',paint,0,.48,0,.613,.761,.579)
p('tile',paint,0,.918,0,.627,.754,.62)
box(paint,0,1.102,.247,.622,.132,.184)
box(paint,0,.951,.318,.129,.358,.135,-.02,0,-.14)
box(ink,0,.703,.272,.27,.038,.04)
eyes(.995,.27,.156,ink)
item('ziggurat','Ziggourat','#d49d64',land)
for i in range(5): box(paint,0,.085+i*.17,0,1.25-.18*i,.17,1.25-.18*i)
box(ink,0,.745,.234,.168,.204,.116)
box(brass,0,.89,0,.618,.09,.614)
for i in range(9): box(bone,0,.04+i*.078,.722-.061*i,.294,.08,.116)
item('obelisk','Obélisque','#626487',land)
for i in range(3): box(paint,0,.05+.1*i,0,.762-i*.136,.1,.762-i*.136)
box(paint,0,.712,0,.328,.927,.328)
p('roof',gold,0,1.315,0,.466,.29,.466,0,pi/4)
for y in (.4,1.08): box(brass,0,y,0,.363,.068,.364)
for y in (.56,.74,.92): rune(0,y,.168,.087)
item('temple','Temple',bone,land)
box(stone,0,.065,0,1.31,.13,1)
for s in both:
    for x in [-.424,-.14,.14,.424]:
        disc(paint,.454,.143,.652,x,.31*s)
        disc(brass,.776,.18,.074,x,.31*s)
box(paint,0,.874,0,1.216,.145,.922)
p('roof',red,0,1.07,0,1.87,.3,1.48,0,pi/4)
item('circle','Cromlech','#6987a0',land)
disc(grass,.05,1.237,.1)
for x,z,a in ring(8,.475):
    box(paint,x,.391,z,.185,.62,.205,0,a)
    box(paint,x,.751,z,.393,.123,.225,0,a)
rune(0,.394,0,.358)

space='Cosmos'
item('rocket','Fusée',red,space)
p('slope',steel,0,.178,0,.432,.21,.422)
disc(bone,.674,.492,.844)
p('spire',paint,0,1.308,0,.515,.44,.51)
for x,z,a in ring(3,.303):
    p('slope',paint,x,.315,z,.156,.594,.32,0,a,-.28)
p('halo',brass,0,.834,.244,.261,.261,.171)
ball(azure,0,.834,.232,.206,.206,.103)
item('ufo','Soucoupe','#899bef',space)
for x,z,a in ring(3,.281): disc(ink,.131,.108,.264,x,z)
ball(paint,0,.345,0,1.278,.401,1.278)
ball(teal,0,.516,0,.679,.499,.679)
disc(ink,.325,1.309,.082)
for x,z,a in ring(10,.625): p('rock',mint,x,.325,z,.101)
item('astro','Astronaute',azure,space)
base()
box(steel,0,.73,-.198,.48,.5,.26)
for s in both:
    box(light,.119*s,.361,0,.186,.344,.228)
    ball(bone,.282*s,.623,0,.19,.395,.194,.27*s)
    ball(paint,.332*s,.464,.04,.182)
p('cap',snow,0,.641,0,.48,.363,.46)
box(paint,0,.684,.21,.24,.155,.055)
ball(snow,0,1.016,0,.671,.648,.634)
ball('#293256',0,1.032,.146,.582,.488,.422)
ball(mint,-.133,1.125,.313,.104,.05,.048)
item('satellite','Satellite','#485ba4',space)
disc(ink,.05,.676,.1)
disc(steel,.308,.069,.537)
box(brass,0,.639,0,1.453,.066,.066)
box(steel,0,.639,0,.351,.389,.386)
for s in both:
    for x in range(3):
        for y in range(2):
            box(paint,s*(.322+x*.174),.541+.2*y,0,.168,.192,.058)
p('slope',snow,0,.643,.289,.423,.215,.428,0,0,-pi/2)
ball(red,0,.64,.489,.101)
item('alien','Visiteur','#9adb56',space)
base()
p('slope',steel,0,.473,0,.412,.533,.411)
ball(paint,0,.922,0,.759,.633,.655)
for s in both:
    ball(ink,.153*s,.917,.267,.158,.261,.12,-s*.38)
    p('post',paint,s*.18,1.26,0,.036,.239,.036,-s*.43)
    ball(brass,s*.23,1.38,0,.103)
    ball(paint,s*.217,.522,.13,.142,.141,.14)
item('droid','Automate',gold,space)
ball(ink,0,.199,0,.41)
p('tile',paint,0,.505,0,.546,.362,.441)
box(steel,0,.732,0,.167,.203,.175)
box(paint,0,.906,0,.711,.354,.467)
box(ink,0,.915,.229,.578,.185,.085)
eyes(.92,.27,.163)
for s in both:
    ball(steel,s*.31,.52,0,.219)
    ball(ink,s*.332,.416,.143,.176)
disc(steel,1.18,.037,.206,.213)
ball(red,.213,1.3,0,.098)

farm='Ferme'
item('barn','Grange',red,farm)
box(paint,0,.344,0,1.05,.688,.89)
for s in both:
    box(ink,s*.295,.819,0,.727,.089,1.082,-s*.557)
    box(bone,s*.314,.293,.46,.061,.58,.061)
    box(bone,0,.287,.487,.687,.048,.034,s*.709)
p('roof',paint,0,.856,0,1.51,.364,1.262,0,pi/4)
box(wood,0,.283,.461,.592,.558,.037)
box(bone,0,.575,.452,.698,.064,.079)
item('tractor','Tracteur',grass,farm)
box(paint,0,.431,.05,.552,.259,1.013)
box(ink,0,.431,.56,.451,.177,.04)
box(azure,0,.792,-.221,.511,.48,.463)
box(paint,0,1.039,-.22,.641,.107,.556)
disc(steel,.762,.077,.466,.149,.254)
for s in both:
    for r,z in [(.295,-.278),(.182,.368)]:
        p('post',ink,s*.318,r,z,r*2,.195,r*2,pi/2)
        p('post',gold,s*.423,r,z,r,.036,r,pi/2)
item('sheep','Mouton',bone,farm)
for x,z,a in ring(4,.26): disc(ink,.146,.098,.291,x,z)
for x,z,a in ring(7,.217): ball(paint,x,.451,z,.518,.547,.567)
ball(paint,0,.596,0,.661,.494,.707)
ball(ink,0,.569,.389,.412,.512,.378)
eyes(.6,.566,.097,snow)
for s in both: ball(ink,.222*s,.69,.388,.255,.097,.131,s*.247)
item('scarecrow','Épouvantail','#776bb9',farm)
disc(grass,.044,.762,.088)
disc(wood,.522,.082,.908)
box(wood,0,.834,0,1.114,.079,.092)
p('slope',paint,0,.653,0,.512,.473,.44)
for s in both:
    box(paint,s*.306,.79,0,.311,.162,.147,.147*s)
    ball(gold,s*.513,.839,0,.198,.155,.167)
ball(bone,0,1.05,0,.441,.403,.404)
eyes(1.039,.187,.094,ink)
disc(brass,1.216,.698,.076)
p('slope',brass,0,1.321,0,.4,.21,.407)
item('hive','Ruche',gold,farm)
box(wood,0,.073,0,.759,.146,.606)
for i in range(5): disc(paint,.231+.127*i,.759-i*i*.021,.148)
p('arch',wood,0,.851,0,.185,.194,.22)
ball(ink,0,.289,.328,.164,.179,.146)
item('silo','Silo',azure,farm)
disc(paint,.523,.715,1.046)
for i in range(4): disc(steel,.054+i*.322,.747,.08)
p('spire',bone,0,1.215,0,.824,.398,.82)
for s in both: box(ink,s*.089,.537,.381,.025,1.086,.029)
for i in range(7): box(steel,0,.098+i*.138,.388,.208,.037,.035)

chess='Échecs'
# Turned wood. Keep the end caps separate so the polished sides can be
# shaded smoothly without rounding the base or the lip in the renderer.
def turned(name,profile,steps=18):
    pts,idx=[],[]
    for level,(y,r) in enumerate(profile):
        for i in range(steps):
            a=2*pi*i/steps
            pts.append([round(r*cos(a),5),y,round(r*sin(a),5)])
            if level:
                b=(level-1)*steps
                u,v=b+i,b+(i+1)%steps
                idx.extend([u,u+steps,v,v,u+steps,v+steps])
    for off in (0,len(pts)-steps):
        start=len(pts)
        pts.extend(pts[off:off+steps])
        for i in range(1,steps-1):
            idx.extend([start,start+i+1,start+i] if off else [start,start+i,start+i+1])
    geometry['turned'+name]=[pts,idx]

turned('Foot',[(0,.342),(.023,.39),(.055,.408),(.09,.402),(.124,.373),
               (.146,.329),(.159,.308),(.195,.316),(.223,.306),(.246,.277)])
turned('Waist',[(0,.268),(.053,.246),(.16,.195),(.37,.15),(.64,.125),
               (.81,.13),(.89,.161),(.95,.215),(1,.207)])
turned('Pear',[(0,.116),(.06,.181),(.19,.218),(.37,.225),(.58,.184),
               (.8,.101),(1,.029)])
turned('Coronet',[(0,.18),(.11,.163),(.39,.178),(.72,.216),(.9,.271),(1,.265)])
turned('Tower',[(0,.264),(.23,.226),(.72,.212),(.79,.217),
                (.86,.302),(.94,.299),(1,.278)])
turned('Band',[(0,.476),(.22,.5),(.78,.5),(1,.476)])
def band(c,y,w,h): p('turnedBand',c,0,y,0,w,h,w)
def turned_body(form,y,h): p('turned'+form,paint,0,y,0,1,h,1)
for i,(key,title,h) in enumerate([('king','Roi',.585),('queen','Dame',.546),('bishop','Fou',.497),
                                  ('horse','Cavalier',.33),('rook','Tour',.594),('footman','Soldat',.32)]):
    item(key,title,bone if i%2==0 else '#534d7d',chess)
    turned_body('Foot',0,1)
    disc(ink,.018,.773,.035)
    band(brass,.15,.652,.043)
    y=.24+h
    if i==4:
        turned_body('Tower',.24,h)
        disc(ink,y,.443,.019)
        disc(brass,y+.012,.307,.022)
        for x,z,a in ring(6,.24): box(paint,x,y+.063,z,.169,.151,.127,0,a)
        continue
    if i==3:
        # A continuous horse silhouette with separate cut mane, bridle and ears.
        profile=[(-.29,.24),(-.304,.53),(-.241,.831),(-.104,1.076),
                 (.052,1.113),(.17,1.024),(.37,.762),(.334,.678),
                 (.222,.645),(.079,.745),(.045,.592),(.177,.353),(.198,.24)]
        pts=[[x,y,z] for z in [-.118,.118] for x,y in profile]
        n=len(profile)
        idx=[]
        for j in range(n):
            k=(j+1)%n
            idx.extend([j,k,j+n,j+n,k,k+n])
        from mathutils.geometry import tessellate_polygon
        for u,v,w in tessellate_polygon([[Vector(x) for x in pts[:n]]]):
            idx.extend([u,v,w,w+n,v+n,u+n])
        geometry['steed']=[pts,idx]
        p('steed',paint,0,0,0,1)
        for j in range(6):
            a=j*.236
            box(brass,-.322*cos(a),.504+.563*sin(a),0,.117,.148,.181,-a*.6)
        for s in both:
            p('spire',paint,.006,1.143,s*.079,.139,.257,.114,.25)
            ball(ink,.125,.951,s*.112,.071)
            box(brass,.245,.807,s*.12,.042,.242,.032,-.6)
        continue
    turned_body('Waist',.24,h)
    disc(brass,y+.01,.455,.051)
    disc(paint,y+.067,.498,.07)
    if i==0:
        turned_body('Coronet',y+.089,.322)
        disc(brass,y+.425,.546,.05)
        ball(paint,0,y+.449,0,.395,.231,.395)
        box(brass,0,y+.649,0,.101,.349,.103)
        for a in (0,pi/2):box(brass,0,y+.696,0,.369,.093,.096,0,a)
    elif i==1:
        turned_body('Coronet',y+.085,.242)
        for x,z,a in ring(8,.216):
            p('spire',paint,x,y+.367,z,.166,.304,.166,0,a,.41)
            p('rock',brass,x*1.27,y+.509,z*1.27,.079)
        p('rock',brass,0,y+.377,0,.244,.336,.244)
    elif i==2:
        turned_body('Pear',y+.091,.505)
        p('rock',brass,0,y+.611,0,.13)
        for s in both:box(brass,0,y+.347,s*.175,.045,.248,.059,-.59)
    else: ball(paint,0,y+.29,0,.468)

relic='Trésors'
item('compass','Boussole','#36497b',relic)
disc(brass,.095,.926,.19)
disc(paint,.196,.839,.026)
for x,z,a in ring(8,.347): box(bone,x,.214,z,.037,.023,.088,0,a)
for s in both: p('spire',red if s>0 else snow,0,.253,s*.157,.151,.354,.093,0,0,s*pi/2)
ball(gold,0,.274,0,.09)
p('halo',brass,0,.109,-.539,.22,.234,.224,0,0,pi/2)
item('trophy','Trophée','#f1a927',relic)
box(ink,0,.114,0,.565,.228,.524)
box(brass,0,.124,.27,.315,.101,.029)
disc(paint,.251,.388,.09)
disc(paint,.413,.143,.301)
for s in both: p('halo',paint,.336*s,.798,0,.406,.444,.281)
ball(paint,0,.746,0,.65,.504,.633)
p('slope',paint,0,.984,0,.745,.383,.762,pi)
star(0,.904,.339,.14,bone)
item('key','Clé ancienne',gold,relic)
p('halo',paint,0,.092,-.341,.464,.43,.368,0,0,pi/2)
box(paint,0,.087,.193,.091,.127,.816)
for z in [.274,.437,.564]: box(paint,.093,.079,z,.216,.136,.068)
rune(0,.13,-.342,.124)
item('jewel','Bague','#55cdff',relic)
p('halo',brass,0,.361,0,.722,.722,.632)
p('tile',gold,0,.705,0,.406,.131,.384)
p('rock',paint,0,.822,0,.462,.426,.457)
item('crown','Couronne',brass,relic)
disc(paint,.104,.78,.208)
disc(bone,.049,.818,.071)
for x,z,a in ring(8,.31):
    p('spire',paint,x,.33,z,.336,.454,.229,0,a,.335)
    ball(gold,1.22*x,.544,1.22*z,.085)
    rune(1.265*x,.17,1.265*z,.082,'#c32465')
item('timer','Sablier','#45dcce',relic)
for y in [.06,1.043]: disc(brass,y,.644,.12)
for x,z,a in ring(3,.262): disc(wood,.544,.049,.951,x,z)
for s in both: p('spire',paint,0,.553-s*.203,0,.421,.471,.421,0,0,s*pi/2-pi/2)

biome='Biomes'
item('volcano','Volcan','#ff5b31',biome)
p('slope',stone,0,.205,0,1.226,.41,1.226)
p('slope',ink,0,.564,0,.773,.398,.773)
disc(paint,.765,.504,.035)
for x,z,a in ring(5,.284): box(paint,x,.608,z,.058,.385,.069,0,a,-.36)
for i in range(3): p('rock',paint,.086*(-1)**i,.876+.155*i,0,.149-i*.02)
item('willow','Saule','#63924d',biome)
p('slope',wood,0,.462,0,.315,.924,.315)
ball(paint,0,1,0,1.026,.567,1.025)
for x,z,a in ring(9,.402): ball(paint,x,.8,z,.357,.812+.238*sin(3*a),.306,0,a)
item('lilypad','Nénuphar','#f999c0',biome)
disc(grass,.037,1.082,.074)
for x,z,a in ring(7,.169): ball(paint,x,.199,z,.165,.156,.436,0,a,-.52)
ball(gold,0,.225,0,.21)
item('glacier','Glacier','#8bd0ee',biome)
p('rock',snow,0,.144,0,1.31,.305,.953)
for x,z,h in [(-.389,0,.582),(0,-.127,1.136),(.324,.05,.812),(-.119,.231,.48)]:
    p('slope',paint,x,h*.44+.09,z,.441,h*.873,.457)
    p('spire',snow,x,h*.878+.172,z,.275,.19,.285)
item('snowman','Bonhomme','#dc5241',biome)
for i in range(3): ball(snow,0,.314+i*.421,0,.723-i*.138)
disc(paint,.952,.512,.106)
box(paint,.14,.843,.268,.116,.353,.051,.251)
eyes(1.2,.198,.082,ink)
p('spire','#ed8635',0,1.121,.275,.099,.29,.1,0,0,pi/2)
disc(ink,1.34,.536,.067)
disc(ink,1.435,.31,.184)
for y in [.652,.793]: ball(ink,0,y,.287,.064)
item('bloom','Gobe-tout','#ff615a',biome)
disc(grass,.377,.104,.752)
for s in both: ball(grass,.179*s,.143,0,.538,.143,.292,.435*s)
ball(paint,0,.833,0,.706,.732,.634)
ball(ink,0,.84,.219,.583,.48,.318)
for s in both:
    for x in [-.12,0,.12]:
        p('spire',bone,x,.84+s*.135,.337,.097,.156,.096,0,0,0 if s<0 else pi)
for x,z,a in ring(6,.345): ball(bone,x,.883+z,-.044,.116)

travel='Voyages'
item('blimp','Dirigeable','#be4444',travel)
box(wood,0,.123,0,.323,.246,.449)
for s in both:
    disc(brass,.31,.035,.244,.129*s)
    box(paint,.172*s,.597,-.486,.337,.081,.298,0,s*.329)
box(paint,0,.848,-.541,.061,.315,.245)
ball(paint,0,.659,0,.774,.736,1.285)
ball(bone,0,.659,0,.795,.754,.571)
item('biplane','Biplan',red,travel)
ball(paint,0,.376,-.037,.387,.333,1.198)
box(paint,0,.41,-.524,.583,.059,.219)
box(paint,0,.511,-.523,.069,.288,.204)
for y in [.289,.629]: box(paint,0,y,.122,1.44,.063,.349)
for s in both:
    box(ink,.552*s,.453,.114,.045,.344,.045)
    p('post',ink,.199*s,.117,.173,.234,.097,.234,pi/2)
box(wood,0,.381,.576,.067,.643,.045,.433)
ball(brass,0,.381,.594,.13)
item('train','Locomotive',teal,travel)
box(ink,0,.232,0,.616,.116,1.127)
box(paint,0,.596,-.347,.561,.721,.465)
box(ink,0,.986,-.343,.701,.093,.629)
p('post',paint,0,.485,.201,.439,.691,.439,0,0,pi/2)
p('post',brass,0,.485,.55,.365,.054,.365,0,0,pi/2)
disc(ink,.837,.157,.308,0,.329)
disc(brass,.966,.24,.089,0,.329)
for s in both:
    box(mint,.281*s,.751,-.346,.02,.274,.282)
    for z in [-.384,0,.384]: p('post',red,.292*s,.164,z,.328,.101,.328,pi/2)
item('sub','Sous-marin',gold,travel)
ball(paint,0,.381,0,.782,.719,1.356)
box(paint,0,.752,-.073,.287,.269,.392)
disc(steel,.949,.098,.224,0,-.073)
box(steel,0,1.07,.016,.097,.101,.248)
for s in both:
    for z in [-.33,0,.33]:
        p('post',ink,.323*s,.403,z,.198,.141,.198,pi/2)
        p('post',mint,.4*s,.403,z,.142,.024,.142,pi/2)
box(ink,0,.355,-.676,.081,.641,.07,.794)
item('tram','Tramway','#f09744',travel)
box(ink,0,.138,0,.571,.276,1.123)
box(paint,0,.419,0,.655,.435,1.214)
box(azure,0,.721,0,.639,.31,1.202)
box(bone,0,.894,0,.715,.097,1.281)
for z in [-.522,-.184,.184,.522]: box(paint,0,.706,z,.651,.317,.062)
p('halo',ink,0,1.059,0,.341,.281,.324,0,pi/2)
for s in both: ball(bone,s*.186,.395,.617,.137)
item('scooter','Scooter','#e37bad',travel)
for z in [-.36,.36]:
    p('post',ink,0,.196,z,.392,.152,.392,pi/2)
    p('post',steel,0,.196,z,.198,.163,.198,pi/2)
box(paint,0,.247,0,.231,.127,.654)
ball(paint,0,.388,-.302,.46,.327,.615)
box(ink,0,.563,-.209,.331,.108,.451)
box(paint,0,.507,.242,.36,.579,.129,0,0,.19)
box(ink,0,.81,.281,.652,.061,.065)
ball(paint,0,.826,.326,.303,.234,.236)
ball(snow,0,.826,.425,.176)

# Adventurers and companions. Keep the original indices stable and place each
# new set on its own row in the Blender scene.
navy, amber, jade = '#253b54', '#ff8d35', '#38cfa1'

def rod(c, a, b, width, form='tile'):
    """Orient a Y-axis primitive between two points. The tip points to b."""
    from math import atan2, hypot
    x,y,z = [(u+v)/2 for u,v in zip(a,b)]
    dx,dy,dz = [v-u for u,v in zip(a,b)]
    span = hypot(dx,dy)
    p(form,c,x,y,z,width,hypot(span,dz),width,atan2(-dx,dy),0,atan2(dz,span))

def lens(c,x,y,z,w,h=None):
    p('post',c,x,y,z,w,.036,h or w,0,0,pi/2)

def traveller(key, label, color, coat=paint, robe=False):
    item(key,label,color,'Figurines')
    base()
    if robe:
        p('slope',coat,0,.51,0,.56,.62,.48)
        p('cap',brass,0,.256,0,.55,.056,.47)
        box(brass,0,.44,.21,.044,.36,.036,0,0,-.14)
    else:
        for s in both:
            box(navy,.112*s,.39,-.04*s,.152,.32,.18,.11*s)
            box(ink,.127*s,.284,.034-.04*s,.182,.16,.26)
            box(wood,.124*s,.362,-.04*s,.167,.06,.19)
        p('cap',coat,0,.655,0,.45,.37,.347)
    p('cap',ink,0,.566,0,.425,.085,.36)
    box(brass,0,.57,.18,.114,.088,.037)
    disc(brass,.836,.38,.06)
    ball(ink,0,1.042,0,.478,.464,.443)
    eyes(1.05,.207,.084,bone)

def sleeve(s,hand,c=paint,glove=wood):
    rod(c,(s*.162,.767,0),hand,.172,'cap')
    p('rock',glove,*hand,.166,.168,.173)

traveller('bard','Barde','#c24771')
# Lute, tuning pegs and a swept feather.
disc(paint,1.226,.66,.055)
p('slope',paint,-.045,1.31,0,.463,.145,.415,.18)
p('rock',bone,-.252,1.391,0,.141,.432,.086,.77)
sleeve(-1,(-.258,.64,.288))
sleeve(1,(.235,.812,.24))
ball(wood,-.101,.636,.263,.431,.442,.164)
ball('#f7bb68',-.101,.636,.289,.39,.395,.156)
rod(wood,(-.085,.649,.3),(.39,.971,.274),.084,'box')
lens(ink,-.052,.676,.356,.115)
for i in range(3):
    rod(brass,(.269+i*.051,.81+i*.035,.27),(.2+i*.051,.931+i*.035,.27),.031)
box(wood,-.172,.575,.364,.116,.04,.024,-.98)
for i in (-1,1):
    rod(bone,(-.172,.575+i*.017,.377),(.056,.732+i*.017,.344),.009,'box')

traveller('alchemist','Alchimiste','#159988',navy,True)
ball(paint,0,1.087,-.064,.569,.601,.498)
for s in both:
    lens(brass,s*.111,1.084,.195,.212)
    lens(mint,s*.111,1.084,.221,.151)
    lens(snow,s*.111-.025,1.116,.241,.044)
rod(bone,(0,1.014,.188),(0,.879,.422),.182,'spire')
sleeve(-1,(-.293,.604,.145))
sleeve(1,(.332,.771,.131))
ball(jade,.346,.905,.161,.231,.245,.225)
disc(mint,1.04,.103,.114,.346,.161)
disc(wood,1.104,.082,.053,.346,.161)
p('rock',snow,.315,.935,.267,.061)

traveller('samurai','Samouraï','#c73742',navy)
for s in both:
    for i in range(3):
        box(paint,s*(.274+i*.025),.806-i*.087,0,.22,.075,.354,-s*.14)
        box(paint,s*(.153+i*.021),.515-i*.063,.098,.206,.05,.239,-s*.19)
    p('rock',ink,s*.316,.477,.09,.177,.205,.173)
    rod(brass,(s*.03,1.216,.244),(s*.367,1.473,.14),.144,'spire')
    box(paint,s*.209,1.039,-.03,.105,.256,.31,s*.223)
p('cap',paint,0,1.25,0,.577,.131,.543)
ball(navy,0,1.272,0,.483,.296,.476)
rune(0,1.25,.277,.115,brass)
box(paint,0,.942,.179,.281,.087,.073)
for i in range(3): box(brass,0,.652+i*.056,.175,.261,.022,.024)

traveller('druid','Druidesse','#649e41',paint,True)
for s in both:
    rod(wood,(s*.147,1.175,0),(s*.344,1.399,0),.074)
    rod(wood,(s*.338,1.378,0),(s*.37,1.594,0),.062,'spire')
    rod(wood,(s*.306,1.351,0),(s*.199,1.529,.034),.056,'spire')
    for i in range(3):
        p('rock',jade if i==1 else paint,s*(.135+.083*i),.844-.051*i,.102,.152,.348,.243,-s*(.5+i*.26))
    p('rock',paint,s*.158,1.226,.103,.19,.341,.213,-s*1.24)
sleeve(-1,(-.267,.582,.103),wood)
sleeve(1,(.321,.704,.167),wood)
rod(wood,(.29,.209,.141),(.39,1.147,.188),.051)
rune(.39,1.191,.188,.149,jade)
rune(0,1.22,.215,.09,brass)

traveller('buccaneer','Pirate','#ae3d39')
disc(paint,1.149,.475,.067)
for s in both:
    box(ink,s*.179,1.279,.015,.411,.184,.427,s*.35)
    box(brass,s*.187,1.359,.014,.407,.034,.435,s*.35)
lens(bone,0,1.301,.24,.131)
for s in both: lens(ink,s*.029,1.308,.259,.034)
lens(wood,-.085,1.066,.224,.117)
box(wood,-.073,1.097,.203,.265,.026,.034,-.582)
sleeve(1,(.257,.583,.11),paint)
box(bone,0,.717,.169,.084,.155,.032)
for y in (.662,.761): lens(brass,.091,y,.167,.037)
sleeve(-1,(-.275,.75,.139),paint)
p('halo',brass,-.295,.858,.18,.159,.159,.211,0,0,pi/2)
p('rock',jade,.267,.989,.028,.203,.29,.183)
rod(amber,(.264,1.021,.097),(.277,.99,.221),.096,'spire')
lens(ink,.274,1.044,.118,.049)

traveller('monk','Moine','#ef872e')
p('spire',bone,0,1.376,0,.86,.303,.86)
disc(wood,1.232,.841,.045)
disc(paint,1.509,.151,.056)
for s in both:
    sleeve(s,(s*.055,.746,.279),paint,bone)
    for i in range(4):
        p('rock',wood,s*(.032+i*.046),.838+i*i*.005,.185-i*.012,.077)
rune(0,.803,.216,.079,brass)
rod(wood,(-.385,.284,-.228),(.378,1.182,-.202),.064)

traveller('tinkerer','Mécanicienne','#e99736')
box(wood,0,.758,-.21,.492,.461,.246)
for s in both:
    disc(steel,1.014,.133,.286,s*.176,-.268)
    disc(ink,1.161,.144,.06,s*.176,-.268)
    p('post',brass,s*.223,1.059,0,.199,.106,.2,pi/2)
    lens(brass,s*.115,1.207,.175,.193)
    lens(navy,s*.115,1.209,.201,.146)
    lens(mint,s*.115,1.217,.222,.092)
sleeve(-1,(-.285,.54,.135))
sleeve(1,(.31,.681,.19))
rod(steel,(.27,.44,.201),(.366,.991,.2),.064,'box')
for s in both:
    box(steel,.368+s*.068,1.026,.2,.061,.163,.075,-s*.268)
box(steel,.364,.966,.2,.14,.073,.078)
p('cap',paint,0,1.221,-.033,.432,.173,.417)
disc(wood,1.315,.303,.033,0,-.033)

traveller('necromancer','Nécromancien','#994ad6',navy,True)
p('slope',paint,0,1.289,-.076,.511,.32,.442)
for s in both:
    p('rock',paint,s*.219,1.017,-.042,.174,.619,.4,-s*.17)
    p('rock',bone,s*.263,.851,0,.215,.199,.312)
    sleeve(s,(s*.32,.773,.207),paint,bone)
    lens(jade,s*.086,1.048,.221,.072,.042)
rod(ink,(.327,.21,.211),(.325,1.197,.208),.05)
ball(bone,.325,1.261,.211,.266,.229,.209)
box(bone,.325,1.178,.255,.153,.095,.115)
for s in both: lens(ink,.325+s*.055,1.255,.304,.066)
rune(0,.742,.179,.137,jade)
rune(.325,1.43,.214,.112,jade)

traveller('polar','Exploratrice polaire','#e85b34')
box(navy,0,.761,-.201,.46,.493,.261)
p('post',teal,0,1.027,-.28,.191,.583,.19,pi/2)
ball(paint,0,1.058,-.056,.633,.615,.542)
p('halo',bone,0,1.052,.144,.578,.568,.668,0,0,pi/2)
for s in both:
    sleeve(s,(s*.274,.628,.166),paint,navy)
    p('cap',bone,s*.253,.676,.13,.186,.078,.185,s*.58)
box(navy,0,1.078,.22,.357,.119,.066)
box('#60d5f3',0,1.092,.257,.302,.07,.032)
box(bone,-.076,1.092,.278,.044,.07,.013,-.438)
box(navy,0,.879,.178,.352,.102,.149)

traveller('jester','Bouffon','#9450e7')
for s,c in [(-1,paint),(1,red)]:
    rod(c,(0,1.236,0),(s*.302,1.379,0),.278,'slope')
    rod(c,(s*.265,1.379,0),(s*.373,1.162,0),.176,'spire')
    ball(brass,s*.375,1.17,0,.109)
    sleeve(s,(s*.314,.71+s*.124,.149),c,bone)
    box(bone,s*.119,.817,.151,.147,.147,.068,pi/4)
    rune(s*.134,.963,.171,.043,red)
ball(paint,0,1.234,-.039,.45,.275,.391)
for y in [.644,.737]: rune(0,y,.176,.062,brass)

traveller('diver','Scaphandrier','#138591',navy)
ball(brass,0,1.082,0,.653,.644,.613)
lens(wood,0,1.073,.213,.489)
lens(brass,0,1.073,.244,.43)
lens(navy,0,1.073,.273,.36)
for i in (-1,0,1): box(brass,.082*i,1.073,.297,.023,.344-.043*abs(i),.028)
box(brass,0,1.073,.302,.343,.025,.028)
disc(wood,1.376,.273,.086)
disc(brass,1.436,.201,.051)
for s in both:
    sleeve(s,(s*.308,.514,.076),paint,brass)
    p('post',wood,s*.31,1.097,0,.234,.072,.236,pi/2)
    p('post',mint,s*.351,1.097,0,.168,.023,.178,pi/2)

traveller('automaton','Robot à vapeur','#2195b8',steel)
box(paint,0,1.089,0,.607,.405,.462)
box(navy,0,1.093,.235,.482,.224,.052)
for s in both:
    lens(mint,s*.115,1.103,.268,.092,.122)
    box(brass,s*.318,1.077,0,.105,.166,.212)
    box(paint,s*.284,.749,0,.188,.225,.33)
    box(ink,s*.316,.583,.042,.129,.189,.161)
    box(steel,s*.341,.46,.073,.204,.211,.21)
    box(brass,s*.342,.52,.076,.224,.049,.237)
rod(ink,(0,1.293,0),(.086,1.476,0),.034)
ball(red,.092,1.488,0,.119)
lens(navy,0,.721,.175,.178)
lens(amber,0,.721,.2,.112)

def companion(key, label, color):
    item(key,label,color,'Créatures')
    base()

companion('owl','Hibou','#97664c')
ball(paint,0,.656,-.023,.676,.823,.569)
ball(bone,0,.622,.132,.477,.533,.337)
ball(paint,0,1.008,0,.757,.53,.598)
for s in both:
    p('rock',paint,s*.29,.681,.015,.247,.629,.426,s*.263)
    rod(paint,(s*.202,1.189,.026),(s*.369,1.371,0),.211,'spire')
    lens(bone,s*.146,1.038,.24,.318)
    lens(amber,s*.146,1.032,.269,.226)
    lens(ink,s*.146,1.032,.297,.14)
    lens(snow,s*.146-.024,1.062,.322,.053)
    p('rock',amber,s*.117,.263,.145,.181,.116,.221)
    for i in range(2): p('rock',wood,s*.065,.572+i*.105,.293,.064,.111,.03,s*.57)
rod(brass,(0,.97,.311),(0,.844,.404),.149,'spire')

companion('slime','Slime royal','#27c7a9')
ball(paint,0,.545,0,.855,.713,.801)
for x,z,a in ring(6,.304):
    p('rock',paint,x,.307,z,.371,.228,.341)
eyes(.592,.373,.141,ink)
lens(snow,-.173,.735,.301,.097,.061)
lens(snow,-.25,.674,.287,.046)
for s in both:
    box(ink,s*.031,.493,.389,.073,.026,.027,s*.373)
    lens('#ff9f9f',s*.234,.517,.322,.084,.045)
disc(brass,.877,.339,.113)
for x,z,a in ring(5,.141):
    p('spire',brass,x,.975,z,.127,.194,.127)
    p('rock',red,x,1.075,z,.054)

companion('spider','Araignée de cristal','#8d5ed6')
ball(ink,0,.635,-.135,.609,.62,.609)
p('rock',paint,0,.757,-.139,.543,.564,.57)
ball(paint,0,.577,.203,.532,.406,.434)
for s in both:
    for i in range(4):
        z=.297-i*.186
        knee=(s*(.453-.026*abs(i-1.5)),.699-.074*abs(i-1.5),z)
        rod(ink,(s*.133,.54,z*.48),knee,.078)
        rod(paint,knee,(s*.275,.193,z*.73),.102,'spire')
        p('rock',brass,*knee,.108)
    for i in range(2):
        lens(ink,s*(.072+i*.078),.606+i*.04,.406-i*.044,.132-i*.057)
        lens(red,s*(.072+i*.078),.606+i*.04,.429-i*.044,.087-i*.04)
    rod(bone,(s*.088,.51,.351),(s*.056,.353,.396),.081,'spire')

companion('stag','Cerf sylvestre','#bb683a')
ball(paint,0,.623,-.079,.425,.394,.66)
rod(paint,(0,.629,.04),(0,.969,.181),.307)
ball(paint,0,1.017,.185,.461,.413,.414)
ball(bone,0,.942,.313,.312,.235,.278)
p('rock',ink,0,.979,.437,.133,.081,.084)
eyes(1.06,.35,.104,ink)
for s in both:
    for z in (-.249,.115):
        p('cap',wood,s*.122,.425,z,.099,.41,.122)
        box(ink,s*.122,.265,z+.019,.112,.119,.148)
    p('rock',paint,s*.245,1.122,.137,.158,.322,.126,-s*1.013)
    rod(wood,(s*.106,1.16,.138),(s*.343,1.378,.052),.064)
    for x,y,dx in [(.173,1.22,-.067),(.262,1.295,-.021),(.335,1.37,.031)]:
        rod(brass,(s*x,y,.099),(s*(x+dx),y+.183,.052),.075,'spire')
    p('rock',jade,s*.173,.844,.157,.131,.254,.126,-s*.68)
rune(0,.816,.296,.113,jade)
p('rock',bone,0,.732,-.37,.124,.216,.158,0,0,-.57)

companion('mimic','Coffre mimique','#904e37')
box(paint,0,.452,0,.711,.445,.531)
box(ink,0,.726,-.086,.665,.31,.361,0,0,-.271)
box(paint,0,.932,-.047,.729,.25,.56,0,0,-.463)
for s in both:
    box(brass,s*.254,.448,0,.07,.455,.542)
    box(brass,s*.254,.936,-.047,.07,.267,.567,0,0,-.463)
    lens(ink,s*.115,1.038,.216,.186)
    lens(amber,s*.115,1.038,.238,.128)
    lens(ink,s*.115,1.038,.26,.038,.096)
for i in range(-3,4):
    p('spire',bone,i*.094,.717,.226,.09,.132,.095)
    p('spire',bone,i*.094,.865,.213,.096,.165,.092,pi)
box(brass,0,.269,0,.735,.074,.549)
box(brass,0,.538,.277,.136,.147,.034)
ball('#e74365',0,.702,.224,.193,.092,.391,0,0,.299)
ball('#e74365',0,.62,.379,.19,.228,.103,0,0,-.23)

companion('golem','Golem de lave','#53566c')
for s in both:
    box(paint,s*.149,.364,.016,.258,.319,.343)
    box(amber,s*.149,.409,.016,.265,.047,.35)
    p('rock',paint,s*.303,.929,-.016,.402,.432,.486)
    box(ink,s*.354,.706,.046,.182,.201,.263)
    box(amber,s*.354,.699,.046,.207,.066,.27)
    box(paint,s*.336,.531,.099,.252,.257,.33,-s*.15)
    for i in range(3): box(ink,s*(.268+i*.071),.464,.263,.052,.116,.064)
p('rock',paint,0,.788,0,.689,.824,.56)
p('rock',ink,0,.821,.203,.419,.455,.169)
rune(0,.825,.274,.243,amber)
rune(0,.825,.327,.115,gold)
p('cap',paint,0,1.176,0,.437,.344,.407)
box(ink,0,1.204,.175,.303,.104,.057)
for s in both:
    box(amber,s*.079,1.211,.211,.11,.039,.026,s*.234)
    p('rock',amber,s*.327,1.129,0,.122,.342,.146,-s*.336)

companion('snail','Escargot lunaire','#4a7eca')
ball(jade,0,.351,0,.505,.296,.843)
ball(paint,0,.741,-.118,.521,.811,.713)
for s in both:
    p('halo',brass,s*.168,.751,-.123,.524,.504,.422,0,pi/2,pi/2)
    p('rock',mint,s*.249,.747,-.12,.098,.235,.189)
    rod(jade,(s*.081,.62,.277),(s*.178,.953,.295),.067)
    ball(jade,s*.178,.967,.295,.182)
    lens(bone,s*.178,.973,.367,.131)
    lens(ink,s*.178,.977,.393,.076)
ball(jade,0,.606,.23,.363,.461,.352)
for s in both: box(ink,s*.032,.581,.404,.077,.021,.022,s*.427)

companion('moth','Papillon astral','#8250c9')
p('rock',navy,0,.507,0,.216,.711,.227)
ball(paint,0,.883,0,.391,.38,.368)
eyes(.911,.153,.081,gold)
for s in both:
    rod(ink,(s*.064,1.014,0),(s*.219,1.234,.053),.03)
    p('rock',gold,s*.219,1.234,.053,.084)
    for y,t,w,h in [(.945,-.706,.387,.806),(.579,.78,.315,.547)]:
        p('rock',navy,s*.232,y,-.084,w,h,.163,s*t)
        p('rock',paint,s*.232,y,-.044,w*.844,h*.872,.146,s*t)
        lens(brass,s*.286,y+.053 if y>.8 else y-.053,.026,w*.421)
        lens(mint,s*.286,y+.053 if y>.8 else y-.053,.053,w*.263)
for i in range(2): disc(brass,.489+i*.121,.211,.036)

companion('cobra','Cobra solaire','#259177')
for y,w in [(.313,.815),(.472,.641)]:
    p('halo',paint,0,y,0,w,.927,w)
rod(bone,(0,.451,.121),(0,1.084,.08),.259)
ball(paint,0,1.168,.12,.521,.373,.547)
for s in both:
    p('rock',paint,s*.198,.934,-.058,.389,.691,.214,-s*.332)
    p('rock',brass,s*.229,.955,.019,.232,.43,.105,-s*.332)
    lens(gold,s*.139,1.204,.328,.126)
    lens(ink,s*.139,1.207,.348,.043,.103)
    rod(red,(0,1.066,.42),(s*.043,1.04,.475),.033,'spire')
    p('spire',bone,s*.101,1.012,.311,.065,.165,.069,pi)
rune(0,1.278,.298,.081,brass)
rod(red,(0,1.072,.301),(0,1.066,.43),.036)

companion('sprout','Mandragore','#64bc46')
ball('#cf8c4f',0,.651,0,.642,.708,.562)
for s in both:
    rod(wood,(s*.117,.458,.017),(s*.179,.241,.099),.155,'slope')
    p('rock',wood,s*.177,.257,.123,.173,.115,.204)
    rod('#cf8c4f',(s*.237,.633,0),(s*.401,.699+s*.149,.078),.151,'slope')
    p('rock',paint,s*.201,1.073,.024,.244,.631,.167,-s*1.037)
    p('rock',jade,s*.103,1.189,-.063,.213,.622,.171,-s*.439)
    lens(ink,s*.117,.698,.25,.091,.124)
    lens(snow,s*.117-.012,.723,.272,.035)
    lens('#ec6c4a',s*.172,.592,.227,.095,.047)
lens(ink,0,.589,.278,.092,.115)
for i in range(5):
    a=i*2*pi/5
    p('rock',bone,.087*sin(a),1.022+.087*cos(a),.153,.123,.127,.083)
ball(gold,0,1.022,.174,.139)

companion('ghost','Fantôme','#9ed4ee')
# Wisps rise out of the socket to support the floating silhouette.
p('rock',paint,-.065,.47,0,.39,.616,.341,-.418)
ball(paint,0,.873,0,.707,.773,.582)
for s in both:
    p('rock',paint,s*.317,.768+s*.108,.055,.181,.38,.193,-s*.901)
    lens(navy,s*.124,.938,.251,.128,.2)
    lens(snow,s*.124-.016,.979,.271,.046)
    lens('#f5a4cb',s*.201,.809,.229,.08,.042)
lens(navy,0,.798,.282,.101,.12)
p('rock',paint,-.192,.324,0,.29,.322,.254,.769)
p('rock',paint,.082,1.192,0,.214,.312,.202,-.599)

companion('gryphon','Griffon','#bd6f35')
ball(paint,0,.607,-.045,.551,.541,.655)
for s in both:
    for z in (-.186,.175):
        p('cap',paint if z<0 else brass,s*.136,.408,z,.157,.287,.155)
        p('rock',brass,s*.136,.28,z+.04,.205,.155,.235)
    for i in range(4):
        p('rock',paint if i%2 else wood,s*(.259+.033*i),.738+.082*i,-.131,
          .187,.547+.082*i,.255,-s*.281,0,-.517)
    for i in range(2):
        p('rock',brass,s*(.244+.047*i),.749+i*.063,-.009,.107,.41,.193,-s*.29,0,-.52)
    p('rock',bone,s*.133,1.108,.077,.154,.418,.145,-s*.497)
ball(bone,0,.964,.177,.566,.561,.494)
for s in both:
    lens(ink,s*.117,1.006,.393,.114,.135)
    lens(gold,s*.117,1.014,.414,.061)
    box(wood,s*.121,1.081,.386,.152,.038,.043,s*.264)
rod(amber,(0,.949,.37),(0,.871,.49),.206,'spire')

# Two original sci-fi squads. Shared heraldry and visor colors distinguish
# the factions even when the player uses the same paint for both.
def squad(key,name,ash=False):
    global trim, alloy, energy
    trim,alloy,energy = ('#db814c','#393043','#ff5037') if ash else (brass,'#364764',mint)
    item(key,name + (' de cendre' if ash else ' d’azur'),
         '#973447' if ash else '#2857b8','Figurines')
    base()

def sigil(x,y,z,w):
    box(trim,x,y,z,w,w,.033,pi/4)
    box(alloy,x,y,z+.019,.72*w,.72*w,.022,pi/4)
    box(energy,x,y,z+.033,.39*w,.39*w,.019,pi/4)

def trooper(key,name,ash=False):
    squad(key,name,ash)
    for s in both:
        z=s*.042
        box(ink,.145*s,.483,z,.189,.43,.193,s*.104)
        box(alloy,s*.16,.287,z+.045,.222,.166,.313)
        box(trim,s*.16,.238,z+.048,.227,.052,.321)
        p('cap',paint,s*.157,.414,z,.236,.205,.252)
        box(trim,s*.153,.5,z+.123,.159,.108,.086)
        box(alloy,s*.146,.617,.008,.182,.161,.242,-s*.18)
        box(alloy,s*.316,.777,0,.168,.371,.216,s*.112)
        # Flared shoulder plates and illuminated helmet.
        box(trim,s*.31,.943,0,.265,.26,.383,-s*.148)
        box(paint,s*.31,.955,.001,.274,.204,.394,-s*.148)
        box(trim,s*.323,.983,.201,.127,.026,.027,-s*.148)
        if ash:
            p('spire',trim,s*.359,1.151,0,.138,.296,.144,-s*.361)
        else:
            box(light,s*.317,.942,.201,.085,.026,.027,-s*.148)
        box(ink,s*.173,1.069,-.223,.139,.356,.159)
        box(trim,s*.173,1.212,-.223,.154,.06,.17)
    p('cap',alloy,0,.779,0,.469,.366,.419)
    p('rock',paint,0,.894,.09,.635,.448,.407)
    sigil(0,.914,.278,.127)
    box(ink,0,.677,.191,.394,.079,.057)
    box(trim,0,.677,.223,.106,.083,.031)
    p('cap',paint,0,1.186,.011,.411,.313,.38)
    box(ink,0,1.202,.174,.328,.123,.064)
    for s in both:
        box(energy,s*.074,1.211,.213,.126,.038,.032,s*.184)
        box(trim,s*.166,1.139,.115,.054,.162,.145,s*.083)
    p('rock',alloy,0,1.122,.188,.184,.181,.154)
    for i in range(-1,2): box(ink,.036*i,1.119,.248,.016,.066,.014)

def gauntlet(s,y,z):
    rod(alloy,(s*.324,.813,.025),(s*.339,y,z),.167)
    box(ink,s*.339,y,z,.158,.152,.158)
    box(paint,s*.339,y,z+.062,.172,.139,.072)
    box(trim,s*.339,y+.041,z+.101,.151,.031,.016)

def prism(x,y,z,w,h):
    p('rock',trim,x,y,z,w,h,w*.474)
    p('rock',energy,x,y,z+.025,w*.66,h*.881,w*.401)

trooper('azurePaladin','Paladin')
gauntlet(-1,.718,.193)
gauntlet(1,.737,.248)
# Kite shield and a radiant crystal sword.
box(alloy,-.246,.748,.306,.371,.507,.102)
box(paint,-.246,.748,.362,.311,.445,.055)
for s in both:
    box(trim,-.246+s*.167,.754,.395,.032,.48,.041)
    box(trim,-.246+s*.085,.537,.397,.043,.236,.04,s*-.82)
box(trim,-.246,.982,.393,.371,.037,.041)
sigil(-.246,.767,.397,.168)
rod(ink,(.339,.543,.263),(.339,.947,.263),.065)
box(trim,.339,.879,.271,.279,.064,.115)
prism(.339,1.192,.275,.193,.697)
p('rock',light,0,1.386,-.065,.103,.282,.439,0,0,-.605)

trooper('azureGunner','Fusilier')
gauntlet(-1,.622,.266)
gauntlet(1,.746,.203)
box(alloy,.208,.766,.321,.523,.196,.205,.249)
box(paint,.222,.806,.387,.417,.129,.113,.249)
for i in range(4): box(energy,.116+i*.056,.788+i*.014,.45,.023,.077,.013,.249)
box(trim,.016,.719,.341,.07,.229,.22,.249)
box(ink,-.09,.692,.329,.139,.146,.143,.249)
box(alloy,-.202,.66,.326,.127,.118,.123,.249)
box(trim,-.215,.655,.329,.054,.151,.15,.249)
lens(trim,.134,1.197,.217,.134)
lens(energy,.134,1.197,.238,.079)
rod(alloy,(-.198,1.233,-.223),(-.224,1.498,-.245),.031)

trooper('azureMarshal','Maréchal')
gauntlet(-1,.567,.158)
gauntlet(1,.724,.219)
p('slope',alloy,0,.672,-.18,.682,.881,.258)
box(paint,0,.551,.249,.162,.306,.039)
box(trim,0,.551,.276,.044,.306,.019)
for s in both:
    for i in range(3):
        p('rock',light,s*(.225+.056*i),1.344-i*.038,-.207,.115,.491-i*.062,.151,-s*.604)
disc(trim,1.346,.338,.05)
rune(0,1.426,0,.132,energy)
rod(trim,(.339,.312,.221),(.339,1.329,.221),.053)
box(alloy,.327,1.254,.224,.291,.19,.166)
for s in both: box(trim,.327+s*.127,1.254,.224,.065,.246,.195)
sigil(.327,1.254,.309,.087)
box(energy,.327,1.355,.223,.167,.032,.111)

def mech_legs(w):
    for s in both:
        box(alloy,s*w,.29,.05,.24,.166,.352)
        for j in (-1,1): box(trim,s*w+j*.059,.27,.209,.084,.105,.092)
        rod(ink,(s*w,.33,0),(s*(w+.021),.571,-.085),.177)
        rod(steel,(s*(w+.021),.571,-.085),(s*.11,.762,.021),.166)
        box(paint,s*w,.527,.015,.214,.207,.234,s*.191)
        box(trim,s*w,.54,.142,.148,.044,.026,s*.191)

squad('azureWalker','Marcheur')
mech_legs(.172)
box(ink,0,.737,0,.447,.22,.366)
p('rock',paint,0,.993,0,.728,.647,.69)
lens(alloy,0,1.047,.259,.325)
lens(trim,0,1.047,.289,.257)
lens(ink,0,1.047,.31,.199)
lens(energy,0,1.047,.334,.149)
for s in both:
    box(trim,s*.34,.966,-.018,.22,.284,.471)
    box(paint,s*.34,.986,.011,.231,.23,.485)
    for j in both:
        lens(ink,s*.34,.979+j*.059,.263,.097)
        lens(energy,s*.34,.979+j*.059,.287,.051)
    rod(alloy,(s*.151,1.187,-.14),(s*.181,1.498,-.157),.032)
sigil(0,.807,.29,.084)

squad('azureDrone','Drone')
p('spire',energy,0,.421,0,.421,.46,.421,pi)
disc(alloy,.655,.409,.105)
ball(paint,0,.881,0,.603,.466,.529)
lens(trim,0,.915,.232,.23)
lens(ink,0,.915,.26,.177)
lens(energy,0,.915,.284,.109)
for s in both:
    box(ink,s*.262,.862,0,.283,.143,.144)
    p('halo',trim,s*.351,.895,0,.267,.74,.587)
    p('cap',paint,s*.354,.816,0,.191,.243,.358)
    p('spire',energy,s*.354,.62,0,.116,.242,.158,pi)
    p('rock',light,s*.272,1.132,-.086,.167,.553,.256,-s*.537)
    box(alloy,s*.142,.688,.216,.113,.132,.323)
    lens(energy,s*.142,.688,.389,.08)
rune(0,1.133,0,.134,energy)

squad('azureTitan','Titan')
mech_legs(.16)
box(alloy,0,.947,0,.529,.61,.492)
box(paint,0,1.15,.073,.487,.327,.438)
box(ink,0,1.173,.301,.395,.134,.052)
box(energy,0,1.177,.33,.31,.046,.019)
for i in range(-2,3): box(alloy,i*.036,1.077,.294,.018,.054,.039)
for s in both:
    box(trim,s*.198,1.286,.285,.044,.083,.045)
    box(trim,s*.166,.834,.249,.038,.169,.044,s*.187)
sigil(0,.912,.261,.202)
for s in both:
    box(trim,s*.358,1.152,0,.236,.289,.506)
    box(paint,s*.358,1.18,0,.25,.238,.518)
    box(ink,s*.356,.883,.074,.185,.386,.219)
    box(paint,s*.354,.705,.127,.254,.271,.374)
    box(trim,s*.354,.834,.123,.269,.075,.393)
    for i in range(3):
        box(alloy,s*(.282+.072*i),.664,.316,.056,.167,.093)
        box(energy,s*(.282+.072*i),.708,.364,.042,.031,.018)
    for i in range(2): box(light,s*.36,1.145+i*.075,.264,.144,.034,.028,s*.292)
    box(trim,s*.168,1.336,-.1,.108,.181,.169)

trooper('ashReaver','Faucheur',True)
for s in both:
    gauntlet(s,.679,.186)
    box(trim,s*.341,.789,.25,.201,.047,.102)
    for i in both:
        x=s*.342+i*.048
        rod(trim,(x,.8,.249),(x+s*.031,1.192,.34),.083,'spire')
        rod(energy,(x,.8,.288),(x+s*.031,1.192,.352),.074,'spire')
    rod(trim,(s*.119,1.313,0),(s*.192,1.518,-.086),.112,'spire')

trooper('ashBreaker','Briseur',True)
gauntlet(1,.6,.114)
gauntlet(-1,.684,.141)
box(ink,-.252,.729,.226,.331,.266,.386)
for i in range(3): box(trim,-.257,.855,.147+.083*i,.197,.052,.044)
box(paint,-.252,.753,.259,.345,.182,.345)
lens(trim,-.252,.761,.434,.277)
lens(alloy,-.252,.761,.456,.211)
lens(energy,-.252,.761,.477,.138)
for i in range(3):
    x=.231+.082*i
    box(alloy,x,1.19,-.162,.071,.352+i*.089,.098)
    box(energy,x,1.372+i*.044,-.162,.06,.039,.078)
p('rock',alloy,.082,1.325,0,.181,.209,.177)

trooper('ashRegent','Régent',True)
gauntlet(1,.746,.214)
gauntlet(-1,.64,.117)
for s in both:
    rod(trim,(s*.122,1.298,.008),(s*.236,1.438,.003),.084)
    rod(trim,(s*.232,1.403,0),(s*.186,1.596,0),.104,'spire')
    box(paint,s*.124,.544,.236,.198,.304,.051,s*.24)
    box(trim,s*.126,.552,.264,.038,.29,.026,s*.24)
rod(trim,(.34,.24,.215),(.34,1.446,.215),.052)
for s in both:
    p('rock',alloy,.339+s*.086,1.271,.211,.159,.472,.158,s*.026)
    p('rock',energy,.339+s*.112,1.271,.233,.109,.461,.105)
rune(.339,1.292,.284,.104,trim)

squad('ashCrawler','Scorpion',True)
p('rock',paint,0,.536,.045,.689,.526,.702)
for s in both:
    for i in range(3):
        z=(i-1)*.217
        knee=(s*.376,.504,z)
        rod(alloy,(s*.14,.55,z*.7),knee,.124)
        rod(paint,knee,(s*.281,.198,z*.72),.143,'spire')
        p('rock',trim,*knee,.128)
    lens(ink,s*.092,.578,.334,.153)
    lens(energy,s*.092,.578,.361,.084)
    for j in both:
        p('rock',alloy,s*.274+j*.045,.572,.299,.131,.144,.318,0,j*-.173)
sigil(0,.74,.19,.093)
tail=[(0,.556,-.174),(0,.747,-.346),(0,1.048,-.303),(0,1.219,-.118),(0,1.191,.107)]
for a,b in zip(tail,tail[1:]):
    rod(alloy,a,b,.141)
    p('rock',trim,*b,.191)
rod(energy,tail[-1],(0,.916,.246),.156,'spire')
for i in (-1,0,1): box(energy,i*.041,.482,.32,.021,.078,.017)

squad('ashWheel','Cyclope',True)
p('post',ink,0,.484,0,.567,.253,.567,pi/2)
for i in range(-3,4):
    a=i*pi/9
    box(alloy,0,.484+.279*sin(a),.279*cos(a),.233,.043,.031,0,0,-a)
for s in both:
    p('post',trim,s*.127,.484,0,.359,.037,.359,pi/2)
    p('post',alloy,s*.154,.484,0,.227,.039,.227,pi/2)
    box(paint,s*.177,.694,0,.089,.441,.169)
    box(alloy,s*.312,.925,.073,.213,.234,.521)
    box(trim,s*.312,.926,.212,.224,.255,.067)
    for j in both: lens(energy,s*.312+j*.048,.928,.34,.068)
    rod(trim,(s*.211,1.135,-.084),(s*.394,1.342,-.152),.107,'spire')
p('rock',paint,0,1.025,0,.742,.699,.637)
lens(ink,0,1.047,.26,.351)
lens(trim,0,1.047,.29,.282)
lens(energy,0,1.047,.313,.192)
lens(ink,0,1.047,.332,.057,.151)

squad('ashJuggernaut','Béhémoth',True)
mech_legs(.164)
p('rock',alloy,0,.954,0,.779,.822,.715)
p('cap',paint,0,1.213,0,.561,.294,.532)
box(ink,0,1.246,.25,.389,.156,.086)
for s in both:
    box(energy,s*.092,1.251,.302,.141,.038,.038,s*.222)
    p('rock',paint,s*.318,1.063,0,.371,.433,.569)
    box(trim,s*.329,.937,0,.258,.064,.407)
    box(alloy,s*.339,.731,.082,.228,.347,.288)
    box(paint,s*.339,.716,.155,.25,.235,.265)
    for j in (-1,0,1):
        x=s*.342+j*.078
        rod(trim,(x,.735,.269),(x,.398,.406),.09,'spire')
    rod(trim,(s*.252,1.102,-.105),(s*.393,1.576,-.166),.203,'spire')
    p('spire',energy,s*.213,1.422,-.072,.126,.248,.144,-s*.262)
lens(trim,0,.926,.291,.304)
lens(ink,0,.926,.325,.244)
lens(energy,0,.926,.354,.172)

# Les tables du club. One paint slot per mesh, including the team livery.
def club(code, name, accent='#45bfec', family='Figurines'):
    item('club'+code,name,accent,family)

def plinth():
    disc(ink,.042,.92,.084)
    p('cap',brass,0,.102,0,.91,.04,.91)
    disc(paint,.139,.77,.046)
    disc(navy,.17,.6,.022)

def facet(c, x, y, z, w, height, angle=0):
    p('tile',c,x,y,z,w,height,w,angle)
    p('spire',c,x-height*.49*sin(angle),y+height*.49*cos(angle),z,w,.53*w,w,angle)

def round_slab(key,r):
    # Four beveled rings, the top face is inset to leave a foil edge.
    pts, idx = [], []
    for y,k in [(-.5,.955),(-.21,1),(.21,1),(.5,.955)]:
        for x,z,corner in [(1,1,0),(-1,1,1),(-1,-1,2),(1,-1,3)]:
            for n in range(4):
                a = (corner+n/3)*pi/2
                pts.append([round(k*(x*(.5-r)+r*cos(a)),5), y,round(k*(z*(.5-r)+r*sin(a)),5)])
    for i in range(16):
        j=(i+1)%16
        for row in range(3):
            a,b=row*16+i,row*16+j
            idx.extend([a,a+16,b,b,a+16,b+16])
        if 0<i<15: idx.extend([0,i,j,48,j+48,i+48])
    geometry[key]=[pts,idx]
round_slab('fillet',.09)
round_slab('filletWide',.16)
club('Card','Carte dorée','#64428c','Accessoires')
for y,c,w,h in [(.012,brass,1,.024),(.027,bone,.978,.014),(.037,paint,.934,.01)]:
    p('fillet',c,0,y,0,w,h,w*1.405)
for k in both:
    box(brass,0,.044,.554*k,.68,.004,.017)
    box(brass,.405*k,.044,0,.014,.004,1.04)
    for l in both: p('roof',brass,l*.398,.045,k*.55,.09,.014,.09)
for size,c,y in [(.625,brass,.045),(.55,ink,.048),(.36,brass,.05)]:
    p('box',c,0,y,0,size,.005,size,0,pi/4)
club('Deck','Pioche cerclée','#674698','Accessoires')
for n in range(7):
    p('fillet',bone if n%2 else '#bf9767',0,.03+n*.054,0,1,.054,1.4,0,.012*(n%3))
p('fillet',paint,0,.396,0,.995,.036,1.394)
for w,col,y in [(.76,brass,.42),(.65,ink,.428),(.43,paint,.436)]:
    p('box',col,0,y,0,w,.013,w,0,pi/4)
for k in both: box(brass,0,.425,.584*k,.72,.01,.038)
club('Board','Plateau de noyer','#215652','Plateaux')
for y,c,w,h in [(.05,wood,1,.1),(.105,brass,.988,.023),(.124,ink,.977,.024),(.14,paint,.95,.012)]:
    p('fillet',c,0,y,0,w,h,w)
for k in both:
    for l in both:
        p('tile',brass,k*.448,.15,l*.448,.055,.015,.055)
        p('tile',ink,k*.448,.162,l*.448,.029,.01,.029)
club('Tile','Tuile de faïence','#724477','Accessoires')
p('filletWide',ink,0,.055,0,1,.11,1)
p('filletWide',brass,0,.123,0,.994,.027,.994)
p('filletWide',paint,0,.15,0,.947,.039,.947)
club('Jewel','Prisme taillé','#5ae4ec','Accessoires')
disc(brass,.06,.92,.12)
p('post',ink,0,.14,0,.82,.05,.82)
p('cap',paint,0,.245,0,.8,.19,.8)
p('slope',paint,0,.385,0,.67,.106,.67)
for i in range(6):
    a=i*pi/3
    p('tile',bone,.27*sin(a),.405,.27*cos(a),.046,.046,.046)
club('Seal','Sceau d’enchère','#cd3d5a','Accessoires')
disc(ink,.04,.94,.08)
disc(brass,.105,.96,.055)
disc(paint,.14,.79,.06)
for i in range(10):
    a=i*pi/5
    p('rock',bone,.31*cos(a),.175,.31*sin(a),.062)
p('box',brass,0,.177,0,.33,.06,.33,0,pi/4)

obsidian='#37314b'
for r,(code,label) in enumerate([('Atlas','Colosse de lave'),('Fang','Coureur de basalte'),('Oracle','Sage du sanctuaire')]):
    club(code,label,['#f77530','#5792ff','#59d3aa'][r])
    plinth()
    if r==0:
        for s in both:
            p('filletWide',obsidian,s*.19,.315,.07,.31,.252,.41)
            p('rock',paint,s*.21,.52,0,.29,.42,.31)
            p('rock',obsidian,s*.392,1.008,0,.53,.49,.61,-s*.24)
            p('rock',paint,s*.42,1.095,.09,.43,.32,.54)
            rod(brass,(s*.27,.96,.27),(s*.51,1.09,.22),.063)
            p('cap',paint,s*.484,.822,.08,.284,.194,.3)
            p('filletWide',obsidian,s*.48,.602,.145,.32,.32,.39)
            box(brass,s*.486,.749,.17,.322,.055,.38)
            for j in (-1,0,1):box(stone,s*.48+j*.093,.602,.339,.074,.143,.054)
        p('rock',obsidian,0,.843,0,.84,.866,.67)
        p('rock',brass,0,.889,.3,.441,.434,.138)
        p('rock',paint,0,.89,.351,.326,.334,.131)
        p('rock',obsidian,0,1.285,0,.564,.51,.471)
        box(ink,0,1.28,.206,.368,.133,.074)
        for s in both:
            box(paint,s*.091,1.276,.25,.121,.045,.034,s*.19)
            facet(brass,s*.176,1.441,0,.111,.251,-s*.21)
    elif r==1:
        p('rock',obsidian,0,.656,-.031,.569,.58,1.036,0,0,-.12)
        for s in both:
            for j in both:
                x,z=s*.283,j*.24
                p('rock',paint,x,.635,z,.271,.371,.42)
                rod(obsidian,(x,.606,z),(s*.35,.251,z+.089),.179)
                p('filletWide',brass,s*.35,.258,z+.135,.218,.116,.241)
            facet(paint,s*.213,.969,.231,.142,.299,-s*.37)
            for j in range(3):
                rod(brass,(s*.279,.769,.12-j*.126),(s*.48,.97+j*.052,-.34-j*.158),.115,'spire')
        p('rock',paint,0,.842,.352,.553,.413,.479)
        p('rock',obsidian,0,.751,.554,.413,.251,.19)
        for s in both:box(bone,s*.138,.846,.528,.105,.041,.03,s*.26)
        rod(paint,(0,.613,-.42),(0,1.079,-.66),.12)
    else:
        p('slope',paint,0,.568,0,.693,.8,.692)
        disc(brass,.31,.674,.079)
        p('rock',obsidian,0,1.124,0,.635,.69,.577)
        p('rock',paint,0,1.207,-.039,.717,.762,.61)
        lens(brass,0,1.142,.205,.51,.569)
        lens(ink,0,1.135,.24,.449,.493)
        eyes(1.134,.267)
        for s in both:
            rod(obsidian,(s*.26,.89,.039),(s*.19,.718,.34),.24)
            p('rock',brass,s*.197,.724,.35,.19)
            rod(brass,(s*.31,.382,.148),(s*.13,.857,.266),.043)
        ball(mint,0,.875,.4,.323)
        p('rock',brass,0,1.445,.223,.12,.229,.084)
club('Shrine','Sanctuaire solaire','#ffa92d','Décors')
for i in range(3):p('tile',brass if i==1 else ink,0,.068+i*.101,0,1-i*.137,.116,1-i*.137)
for i in range(-1,2):facet(paint,i*.225,.56-.094*abs(i),0,.274,.566-.194*abs(i),-.24*i)
for i in range(6):p('rock',bone,.348*cos(pi*i/3),.342,.348*sin(pi*i/3),.081)
club('Range','Col enneigé','#617491','Décors')
for x,z,h in [(0,-.137,1.148),(-.237,.15,.706),(.243,.106,.841)]:
    p('spire',paint,x,h/2,z,.714,h,.718)
    p('spire',light,x,h*.823,z,.293,h*.401,.293)
club('Pines','Forêt de sapins','#348464','Décors')
for x,z,h in [(0,-.222,1.106),(-.243,.19,.818),(.263,.161,.907)]:
    p('post',wood,x,.2,z,.104,.4,.104)
    for i in range(3):p('spire',paint if i!=1 else jade,x,(.386+i*.198)*h,z,.586-i*.113,.514*h,.583-i*.117)

# Curved sails, cut from a grid with a billowing belly.
verts,idx=[],[]
for j in range(5):
    for i in range(5):
        u,v=i/4,j/4
        verts.append([(u-.5)*(1-v*.25),v-.5,.228*sin(pi*v)+.086*sin(pi*u)])
        if j*i:
            a=j*5+i
            idx.extend([a-6,a-5,a,a-6,a,a-1])
geometry['sail']=[verts,idx]
for r,(code,label) in enumerate([('Galleon','Nef des nuées'),('Skiff','Sillage d’éther')]):
    club(code,label,'#4eaed7' if r else '#e87442')
    plinth()
    disc(brass,.274,.11,.287)
    p('cap',wood,0,.548,0,.603,.373,1.347,0,0,pi)
    p('cap',brass,0,.697,0,.642,.065,1.388)
    p('cap',ink,0,.73,0,.54,.038,1.205)
    for s in both:
        for i in range(4):p('rock',bone,s*.274,.578,-.32+i*.21,.069)
        rod(brass,(0,.533,.46),(s*.063,.83,.846),.04)
        rod(paint,(s*.201,.627,.19),(s*(.767 if r else .498),.828,-.392),.196,'spire')
    for j in range(1 if r else 2):
        z=.15-j*.51
        ht=1.616-j*.245
        rod(wood,(0,.64,z),(0,ht,z),.044)
        for y in [.83,ht-.155]:box(brass,0,y,z,.846,.033,.046)
        p('sail',paint if r or j else bone,0,(.83+ht-.155)/2,z,.874,ht-.985,.78,0,-.29)
        p('rock',brass,0,ht,z,.116)
        box(paint,.172,ht-.03,z,.293,.126,.047)
    if r:rod(brass,(0,.73,-.53),(0,1.538,.116),.027)
club('Aerostat','Aérostat postal','#e87259')
plinth()
p('fillet',wood,0,.377,0,.411,.373,.341)
box(brass,0,.48,0,.427,.088,.379)
for x in both:
    for z in both:rod(brass,(x*.181,.497,z*.14),(x*.266,.937,z*.221),.035)
ball(bone,0,1.259,0,.912,1.073,.912)
for i in range(6):
    a=i*pi/3
    p('orb',paint,.177*sin(a),1.24,.177*cos(a),.642,1.18,.332,0,a)
disc(brass,1.81,.164,.069)
club('Squall','Orage violet','#7758b5','Décors')
for i in range(5):
    a=i*2*pi/5
    p('rock',paint,.247*cos(a),.223,.25*sin(a),.584,.452,.594)
ball('#494664',0,.365,0,.762,.399,.734)
for a,b in [((-.17,.61,-.33),(.071,.61,0)),((.071,.61,0),(-.17,.61,.035)),((-.17,.61,.035),(.142,.61,.35))]:rod(brass,a,b,.107)
club('Parcel','Colis de soie','#fdb432','Accessoires')
p('fillet',paint,0,.296,0,.856,.582,.695)
box(bone,0,.324,0,.128,.583,.702)
box(bone,0,.324,0,.863,.588,.123)
for s in both:p('halo',brass,s*.153,.658,0,.362,.188,.299,s*.31,0,pi/2)
club('Harbour','Port céleste','#328fb1','Décors')
p('tile',wood,0,.076,0,1,.152,1)
p('slope',bone,0,.471,0,.537,.717,.538)
disc(paint,.568,.51,.132)
disc(ink,.84,.65,.117)
disc(brass,.966,.383,.167)
p('spire',paint,0,1.161,0,.663,.318,.663)

for r,(code,label) in enumerate([('Falls','Cascade suspendue'),('Orchard','Verger suspendu'),('Rose','Roseraie suspendue'),('Temple','Temple suspendu')]):
    club(code,label,['#63cdff','#8edd7f','#ff7493','#ffa658'][r],'Décors')
    p('fillet',wood,0,.054,0,.953,.108,.951)
    p('fillet',jade,0,.121,0,.986,.053,.988)
    if r==0:
        for s in both:p('rock',stone,s*.254,.472,-.137,.537,.828,.544)
        ball(paint,0,.185,.196,.887,.173,.54)
        for i in range(-1,2):
            box(paint,i*.123,.535,.098,.127,.673,.132,0,0,.09)
            p('rock',bone,i*.146,.233,.171,.171)
    if r==1:
        disc(wood,.399,.17,.587)
        for i in range(5):
            a=i*2*pi/5
            p('rock',paint,.235*sin(a),.657,.235*cos(a),.539,.557,.543)
            ball(amber,.389*sin(a),.696,.389*cos(a),.147)
        p('rock',jade,0,.88,0,.666,.617,.657)
    if r==2:
        for i in range(4):
            x,z=.248*(1 if i%2 else -1),.232*(1 if i>1 else -1)
            p('rock','#27564a',x,.299,z,.61,.52,.553)
            for j in range(5):p('rock',paint,x+.118*sin(j*1.257),.549,z+.117*cos(j*1.257),.247,.214,.214)
            p('rock',brass,x,.607,z,.119)
    if r==3:
        for j in range(2):
            box(paint,0,.324+j*.368,0,.548,.387,.557)
            for s in both:box(ink,s*.116,.336+j*.361,.285,.118,.186,.03)
            p('roof',obsidian,0,.65+j*.368,0,1.21-j*.1,.373,1.21-j*.1,0,pi/4)
        facet(brass,0,1.188,0,.099,.269)


# Keep each miniature as one mesh with paint slots. Bake transforms from Blender,
# sharing a small library of vertex/index buffers in the browser.
def material(color):
    if color not in materials:
        m=bpy.data.materials.new(color)
        rgb=[int(color[i:i+2],16)/255 for i in (1,3,5)]
        m.diffuse_color=[((v+.055)/1.055)**2.4 if v>.04045 else v/12.92 for v in rgb]+[1]
        materials[color]=m
    return materials[color]
def dump(path, value):
    (root/path).write_text(json.dumps(value,ensure_ascii=False,separators=(',',':'))+'\n', encoding='utf8')
export={}
collections={}
for i,(key,parts) in enumerate(figures.items()):
    label,color,category=labels[key]
    if category not in collections:
        collections[category]=bpy.data.collections.new(category)
        scene.collection.children.link(collections[category])
    mesh=bpy.data.meshes.new(key)
    verts,faces,slots,smooth=[],[],[],[]
    palette=[color]
    data=export[key]=[]
    for form,c,x,y,z,w,h,d,tilt,yaw,pitch in parts:
        raw,indices=geometry[form]
        transform=Matrix.LocRotScale(Vector((x,y,z)), Euler((pitch,yaw,tilt),'XYZ'), Vector((w,h,d)))
        data.append([form,c]+[round(f,5) for row in list(transform)[:3] for f in row])
        offset=len(verts)
        for v in raw:
            a,b,g=transform @ Vector(v)
            verts.append((a,-g,b))
        if c not in palette and c!='*': palette.append(c)
        for j in range(0,len(indices),3):
            faces.append([offset+k for k in indices[j:j+3]])
            slots.append(0 if c=='*' else palette.index(c))
            smooth.append(form.startswith('turned') or form=='orb')
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    for col in palette: mesh.materials.append(material(col))
    for poly,index,finish in zip(mesh.polygons,slots,smooth):
        poly.material_index=index
        poly.use_smooth=finish
    assert len(faces)<=1500 and 0 in slots, (key,len(faces))
    obj=bpy.data.objects.new(label,mesh)
    obj.location=((i%12-5.5)*2,(5.0-i//12)*2,0)
    obj['boardforge_kind']=key
    collections[category].objects.link(obj)
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        a.spaces.active.shading.color_type='MATERIAL'
        a.spaces.active.overlay.show_floor=False
        a.spaces.active.region_3d.view_distance=27
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models/BoardForge.blend'),compress=True)
dump('packages/renderer/src/atelier.json',{'shapes':geometry,'pieces':export})
types='// Generated by scripts/atelier.py\nexport const atelierKinds = '+json.dumps(list(labels))+' as const\n'
(root/'packages/game-schema/src/atelier.ts').write_text(types)
(root/'packages/asset-library/src/atelier.ts').write_text('// Generated by scripts/atelier.py\nexport const atelier: Record<typeof import("@tableverse/game-schema").atelierKinds[number], [string,string,string]> = '+json.dumps(labels,ensure_ascii=False,indent=2)+'\n')
print(len(figures),'models in',len(collections),'collections')
