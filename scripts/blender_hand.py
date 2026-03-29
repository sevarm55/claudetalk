"""
Create a realistic hand using Blender metaballs, then sample points from it.
"""
import bpy
import bmesh
import json
import os
import random
from mathutils import Vector

# Clear scene
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()

# Create metaball for organic hand shape
mball = bpy.data.metaballs.new("HandMeta")
mball.resolution = 0.015  # High resolution for detail
mball.render_resolution = 0.015
obj = bpy.data.objects.new("HandMeta", mball)
bpy.context.collection.objects.link(obj)

def add_element(x, y, z, radius, type='BALL'):
    ele = mball.elements.new()
    ele.co = (x, y, z)
    ele.radius = radius
    ele.type = type
    return ele

scale = 0.4

# === PALM (flattened ellipsoid made of multiple balls) ===
for i in range(8):
    py = -0.3 + i * 0.12
    for j in range(5):
        px = -0.28 + j * 0.14
        # Flatten in Z
        add_element(px * scale, py * scale, 0, 0.12 * scale)

# Extra palm thickness in center
for i in range(4):
    for j in range(3):
        px = -0.14 + j * 0.14
        py = -0.15 + i * 0.12
        add_element(px * scale, py * scale, 0.03 * scale, 0.09 * scale)

# === FINGERS ===
fingers = [
    # (base_x, base_y, length_segments, radius, slight_curve)
    {"name": "index",  "bx": 0.20, "by": 0.55, "segs": 8, "r": 0.065, "curve": 0.01},
    {"name": "middle", "bx": 0.07, "by": 0.60, "segs": 9, "r": 0.07,  "curve": 0.005},
    {"name": "ring",   "bx": -0.07, "by": 0.55, "segs": 8, "r": 0.063, "curve": -0.005},
    {"name": "pinky",  "bx": -0.20, "by": 0.45, "segs": 6, "r": 0.055, "curve": -0.015},
]

for f in fingers:
    for i in range(f["segs"]):
        t = i / f["segs"]
        px = f["bx"] + f["curve"] * i
        py = f["by"] + i * 0.08
        # Taper radius toward tip
        r = f["r"] * (1.0 - t * 0.25)
        add_element(px * scale, py * scale, 0, r * scale)

    # Knuckle bumps (slightly larger at joints)
    for k in [0, 3, 5]:
        if k < f["segs"]:
            t = k / f["segs"]
            px = f["bx"] + f["curve"] * k
            py = f["by"] + k * 0.08
            r = f["r"] * 1.15
            add_element(px * scale, py * scale, 0.02 * scale, r * 0.7 * scale)

# === THUMB (angled outward) ===
import math
thumb_angle = math.radians(50)
thumb_base_x = 0.35
thumb_base_y = -0.1

for i in range(7):
    t = i / 7
    px = thumb_base_x + math.cos(thumb_angle) * i * 0.07
    py = thumb_base_y + math.sin(thumb_angle) * i * 0.07
    r = 0.08 * (1.0 - t * 0.2)
    add_element(px * scale, py * scale, 0.01 * scale, r * scale)

# Thumb pad (fleshy part)
for i in range(3):
    px = 0.3 + i * 0.04
    py = -0.2 + i * 0.02
    add_element(px * scale, py * scale, 0, 0.1 * scale)

# === WRIST ===
for i in range(4):
    py = -0.4 - i * 0.1
    for j in range(3):
        px = -0.12 + j * 0.12
        add_element(px * scale, py * scale, 0, 0.13 * scale)

# Force depsgraph update so metaball is evaluated
bpy.context.view_layer.update()
depsgraph = bpy.context.evaluated_depsgraph_get()

# Convert metaball to mesh via evaluated object
obj_eval = obj.evaluated_get(depsgraph)
mesh_from_meta = bpy.data.meshes.new_from_object(obj_eval)

# Create new mesh object
mesh_obj = bpy.data.objects.new("HandMesh", mesh_from_meta)
bpy.context.collection.objects.link(mesh_obj)
bpy.context.view_layer.objects.active = mesh_obj
mesh_obj.select_set(True)

mesh = mesh_obj.data
bm = bmesh.new()
bm.from_mesh(mesh)
bm.faces.ensure_lookup_table()

# Calculate total face area for weighted sampling
import random
face_areas = []
total_area = 0
for f in bm.faces:
    a = f.calc_area()
    face_areas.append(a)
    total_area += a

# Sample 116667 points
target_count = 116667
points = []

for _ in range(target_count):
    # Weighted random face selection
    r = random.random() * total_area
    cumulative = 0
    face_idx = 0
    for i, a in enumerate(face_areas):
        cumulative += a
        if cumulative >= r:
            face_idx = i
            break

    face = bm.faces[face_idx]
    verts = face.verts

    if len(verts) >= 3:
        # Random point on triangle
        v0 = verts[0].co
        v1 = verts[1].co
        v2 = verts[2].co

        r1 = random.random()
        r2 = random.random()
        if r1 + r2 > 1:
            r1 = 1 - r1
            r2 = 1 - r2

        p = v0 + r1 * (v1 - v0) + r2 * (v2 - v0)

        # Add slight noise for natural look
        noise = 0.001
        p.x += random.uniform(-noise, noise)
        p.y += random.uniform(-noise, noise)
        p.z += random.uniform(-noise, noise)

        points.extend([round(p.x, 4), round(p.y, 4), round(p.z, 4)])

bm.free()

# Save
output_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                           'public', 'models', 'hand.json')
with open(output_path, 'w') as f:
    json.dump(points, f)

print(f"✅ Hand: {len(points)//3} points saved to {output_path}")
print(f"   File size: {os.path.getsize(output_path) // 1024} KB")
