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
    verts,faces,slots=[],[],[]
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
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    for col in palette: mesh.materials.append(material(col))
    for poly,index in zip(mesh.polygons,slots): poly.material_index=index
    assert len(faces)<=1500 and 0 in slots, (key,len(faces))
    obj=bpy.data.objects.new(label,mesh)
    obj.location=((i%9-4)*2,(2-i//9)*2,0)
    obj['boardforge_kind']=key
    collections[category].objects.link(obj)
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        a.spaces.active.shading.color_type='MATERIAL'
        a.spaces.active.overlay.show_floor=False
        a.spaces.active.region_3d.view_distance=14
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models/BoardForge.blend'),compress=True)
dump('packages/renderer/src/atelier.json',{'shapes':geometry,'pieces':export})
types='// Generated by scripts/atelier.py\nexport const atelierKinds = '+json.dumps(list(labels))+' as const\n'
(root/'packages/game-schema/src/atelier.ts').write_text(types)
(root/'packages/asset-library/src/atelier.ts').write_text('// Generated by scripts/atelier.py\nexport const atelier: Record<typeof import("@tableverse/game-schema").atelierKinds[number], [string,string,string]> = '+json.dumps(labels,ensure_ascii=False,indent=2)+'\n')
print(len(figures),'models in',len(collections),'collections')
