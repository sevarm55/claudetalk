"""
Convert realistic head GLB to dense point cloud.
"""

import bpy
import json
import os
import random

bpy.ops.wm.read_factory_settings(use_empty=True)

model_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                          "public", "models", "head.glb")

bpy.ops.import_scene.gltf(filepath=model_path)
print(f"Imported: {model_path}")

mesh_objects = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']
print(f"Mesh objects: {len(mesh_objects)}")

all_points = []

for obj in mesh_objects:
    depsgraph = bpy.context.evaluated_depsgraph_get()
    obj_eval = obj.evaluated_get(depsgraph)
    mesh = obj_eval.to_mesh()
    if mesh is None:
        continue

    # All vertices
    for v in mesh.vertices:
        co = obj.matrix_world @ v.co
        all_points.append([co.x, co.y, co.z])

    # Dense surface sampling
    for poly in mesh.polygons:
        verts = [mesh.vertices[i].co for i in poly.vertices]
        if len(verts) >= 3:
            area = poly.area
            num_samples = max(1, int(area * 2000))
            for _ in range(num_samples):
                r1 = random.random()
                r2 = random.random()
                if r1 + r2 > 1:
                    r1 = 1 - r1
                    r2 = 1 - r2
                r3 = 1 - r1 - r2
                point = verts[0] * r1 + verts[1] * r2 + verts[2] * r3
                co = obj.matrix_world @ point
                co.x += random.gauss(0, 0.0003)
                co.y += random.gauss(0, 0.0003)
                co.z += random.gauss(0, 0.0003)
                all_points.append([co.x, co.y, co.z])

    obj_eval.to_mesh_clear()

print(f"Total points: {len(all_points)}")

# Normalize
if all_points:
    xs = [p[0] for p in all_points]
    ys = [p[1] for p in all_points]
    zs = [p[2] for p in all_points]

    cx = (max(xs) + min(xs)) / 2
    cy = (max(ys) + min(ys)) / 2
    cz = (max(zs) + min(zs)) / 2

    max_range = max(max(xs)-min(xs), max(ys)-min(ys), max(zs)-min(zs))
    scale = 1.8 / max_range

    for p in all_points:
        p[0] = (p[0] - cx) * scale
        p[1] = (p[1] - cy) * scale
        p[2] = (p[2] - cz) * scale

output_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                           "public", "models", "pointcloud.json")

flat = []
for p in all_points:
    flat.extend([round(p[0], 4), round(p[1], 4), round(p[2], 4)])

with open(output_path, 'w') as f:
    json.dump(flat, f)

print(f"\n✅ Exported: {output_path}")
print(f"   Points: {len(all_points)}")
print(f"   File: {os.path.getsize(output_path) / 1024:.1f} KB")
