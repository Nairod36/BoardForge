"""Blender batch stage for scripts/kaykit.py. Preserve the per-face atlas palette."""
import bpy
import json
from pathlib import Path
import sys

path = Path(sys.argv[-1])
models = json.loads(path.read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
for key, triangles in models.items():
    coords = {p:i for i,p in enumerate(dict.fromkeys(tuple(v) for face,_ in triangles for v in face))}
    palette = list(dict.fromkeys(tuple(color) for _,color in triangles))
    mesh = bpy.data.meshes.new(key)
    mesh.from_pydata(list(coords), [], [[coords[tuple(p)] for p in f] for f,_ in triangles])
    for i in range(len(palette)):
        mesh.materials.append(bpy.data.materials.new(str(i)))
    for face, (_,color) in zip(mesh.polygons, triangles):
        face.material_index = palette.index(tuple(color))
    obj = bpy.data.objects.new(key,mesh)
    bpy.context.scene.collection.objects.link(obj)
    mod = obj.modifiers.new('Budget', 'DECIMATE')
    mod.ratio = 1470 / len(triangles)
    mod.use_collapse_triangulate = True
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    assert 0 < len(evaluated.polygons) <= 1500, key
    models[key] = [([list(evaluated.vertices[i].co) for i in face.vertices],
                    palette[face.material_index]) for face in evaluated.polygons]
    bpy.data.objects.remove(obj,do_unlink=True)
path.write_text(json.dumps(models))
