"""Build the CC0 catalog from pinned KayKit checkouts. Python 3 + Pillow + Blender 4.3.
Usage: python3 scripts/kaykit.py /path/to/cache (outside the repository).
Only the resulting catalogs are shipped. No third party code runs.
"""
from pathlib import Path
from PIL import Image
import tempfile
import sys, subprocess, json, struct, base64, zlib, re, functools

packs = {
    'town': ('City-Builder-Bits', '63976910ca04d16f0fc531b9c614244be8128713'),
    'home': ('Furniture-Bits', '96d5930a8dbdb363409bbc2d3341718b00e17c9c'),
    'orbit': ('Space-Base-Bits', '6dfbcac9927d06283752c4defd4882cfe0d29666'),
    'dungeon': ('Dungeon-Remastered', 'b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07'),
    'hex': ('Medieval-Hexagon-Pack', '84fa4e91af6a88989be7c99e0891cede11f2ca38'),
    'food': ('Restaurant-Bits', '153c8a7535b48237854cb54ff6890679f8c574d1'),
    'spooky': ('Halloween-Bits', '6dc69bf6b2fa766a985754f35ec6a0324090e6c6'),
}
cache = Path(sys.argv[1]).resolve()
destination = Path('packages/renderer/src/kits')
destination.mkdir(exist_ok=True)
catalog = {}

@functools.lru_cache(maxsize=24)
def texture(path):
    return Image.open(path).convert('RGB')

def read_faces(path, atlas):
    # Each low-poly face samples the source palette at its UV centroid.
    positions, uv, faces = [], [], []
    for line in path.read_text().splitlines():
        if line.startswith('v '):
            positions.append(tuple(map(float,line.split()[1:4])))
        if line.startswith('vt '):
            uv.append(tuple(map(float,line.split()[1:3])))
        if line.startswith('f '):
            refs = [tuple(int(n)-1 for n in ref.split('/')[:2]) for ref in line.split()[1:]]
            for i in range(1,len(refs)-1):
                corners = (refs[0],refs[i],refs[i+1])
                u,v = [sum(uv[j][k] for _,j in corners)/3 for k in (0,1)]
                x,y = int(u*atlas.width), int((1-v)*atlas.height)
                rgb = atlas.getpixel((max(0,min(x,atlas.width-1)),max(0,min(y,atlas.height-1))))
                faces.append(([positions[j] for j,_ in corners],rgb))
    return faces

def encode(faces):
    assert 0 < len(faces) <= 1500
    faces = [([tuple(v) for v in face], color) for face,color in faces]
    coords = {p:i for i,p in enumerate(dict.fromkeys(p for f,_ in faces for p in f))}
    bounds = [(min(axis),max(axis)) for axis in zip(*coords)]
    span = max(high-low for low,high in bounds)
    if not span:
        return
    data = bytearray(struct.pack('<HH',len(coords),len(faces)))
    for p in coords:
        for axis,(low,high) in enumerate(bounds):
            center = low if axis==1 else (low+high)/2
            data.extend(struct.pack('<h',round(20000*(p[axis]-center)/span)))
    for f,rgb in faces:
        data.extend(struct.pack('<HHHBBB',*(coords[p] for p in f),*rgb))
    return base64.b64encode(zlib.compress(data,9)).decode('ascii')

for group,(name,revision) in packs.items():
    repo = 'KayKit-'+name+'-1.0'
    folder = cache/name
    if not folder.exists():
        folder.mkdir(parents=True)
        subprocess.run(['git','init','-q',folder],check=True)
        subprocess.run(['git','-C',folder,'fetch','-q','--depth=1',
                        'https://github.com/KayKit-Game-Assets/'+repo+'.git',revision],check=True)
        subprocess.run(['git','-C',folder,'checkout','-q','--detach',revision],check=True)
    assert subprocess.check_output(['git','-C',folder,'rev-parse','HEAD'],text=True).strip()==revision
    assert not subprocess.check_output(['git','-C',folder,'status','--porcelain'])
    assert 'CC0' in (folder/'LICENSE.txt').read_text()
    files = sorted(folder.rglob('*.obj'))
    atlas = sorted(folder.glob('**/obj/**/*.png'))[0]
    # These OBJ parts share world space. A corresponding glTF scene defines
    # the grouping. Dungeon has incomplete glTF coverage, use explicit lids.
    roots = {p.stem for p in folder.rglob('*.gltf')}
    assemblies = {}
    extras = {}
    for path in files:
        key = path.stem
        parent = key
        if group == 'dungeon':
            if key.endswith('_lid'): parent = key[:-4]
        elif key not in roots:
            parent = max((n for n in roots if key.startswith(n+'_')),key=len,default=key)
        assemblies.setdefault(parent,[]).append(path)
    models = {}
    for key,parts in sorted(assemblies.items()):
        if re.search(r'_(green|yellow|red|white|brown)$|_withoutBase$|_waterless$|knife|catapult|projectile|weapon|sword|arrows|crossbow|cannon|spikes',key,re.I):
            continue
        faces = [tri for part in parts for tri in read_faces(part,texture(atlas))]
        if not 0 < len(faces) <= 3200: continue
        models[key] = faces
        if len(faces) > 1500: extras[key] = faces
    if extras:
        with tempfile.TemporaryDirectory() as tmp:
            batch = Path(tmp)/'meshes.json'
            batch.write_text(json.dumps(extras))
            subprocess.run(['blender','-b','--factory-startup','--python-exit-code','1',
                            '-P','scripts/simplify.py','--',batch],check=True)
            models.update(json.loads(batch.read_text()))
    out = {}
    seen = set()
    for key, faces in models.items():
        data = encode(faces)
        if not data or data in seen: continue
        assert key not in out and re.fullmatch('[a-zA-Z0-9_-]+',key), key
        seen.add(data)
        out[key] = data
    (destination/(group+'.json')).write_text(json.dumps(out,indent=1)+'\n')
    catalog[group] = dict(repo=repo,revision=revision,names=list(out))
    print(name,len(out),sum(len(s) for s in out.values()),flush=True)
Path('packages/game-schema/src/kits.json').write_text(json.dumps(catalog,indent=2)+'\n')
print(sum(len(p['names']) for p in catalog.values()),'models')
