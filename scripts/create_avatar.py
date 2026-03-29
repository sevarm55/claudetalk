"""
Blender script to create a stylized AI avatar head and export as GLB.
Run: /Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/create_avatar.py
"""

import bpy
import bmesh
import math
import os

# Clear scene
bpy.ops.wm.read_factory_settings(use_empty=True)

scene = bpy.context.scene

# ============================================================
# MATERIALS
# ============================================================

def create_material(name, color, roughness=0.4, metallic=0.0, emission=None):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    output = nodes.new('ShaderNodeOutputMaterial')
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic

    if emission:
        bsdf.inputs['Emission Color'].default_value = (*emission, 1.0)
        bsdf.inputs['Emission Strength'].default_value = 0.5

    links.new(bsdf.outputs['BSDF'], output.inputs['Surface'])
    return mat

# Skin material
skin_mat = create_material("Skin", (0.85, 0.65, 0.52), roughness=0.55)
skin_dark_mat = create_material("SkinDark", (0.75, 0.55, 0.42), roughness=0.6)

# Eye materials
eye_white_mat = create_material("EyeWhite", (0.95, 0.95, 0.95), roughness=0.1)
iris_mat = create_material("Iris", (0.18, 0.42, 0.28), roughness=0.3)
pupil_mat = create_material("Pupil", (0.02, 0.02, 0.02), roughness=0.1)
eye_highlight_mat = create_material("EyeHighlight", (1.0, 1.0, 1.0), roughness=0.0,
                                      emission=(1.0, 1.0, 1.0))

# Lip material
lip_mat = create_material("Lip", (0.72, 0.38, 0.35), roughness=0.35)

# Hair material
hair_mat = create_material("Hair", (0.12, 0.08, 0.05), roughness=0.85)

# Eyebrow material
brow_mat = create_material("Eyebrow", (0.15, 0.1, 0.06), roughness=0.9)

# Shirt material (Claude purple)
shirt_mat = create_material("Shirt", (0.35, 0.12, 0.75), roughness=0.6)

# Teeth
teeth_mat = create_material("Teeth", (0.92, 0.9, 0.85), roughness=0.2)

# Inner mouth
mouth_inner_mat = create_material("MouthInner", (0.15, 0.05, 0.05), roughness=0.8)

# ============================================================
# HEAD
# ============================================================

# Main head
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.52, segments=64, ring_count=32, location=(0, 0, 0.1))
head = bpy.context.active_object
head.name = "Head"
head.data.materials.append(skin_mat)

# Smooth shading
bpy.ops.object.shade_smooth()

# Sculpt head shape using proportional editing
bpy.ops.object.mode_set(mode='EDIT')
bm = bmesh.from_edit_mesh(head.data)

# Elongate slightly and shape jaw
for v in bm.verts:
    # Make head slightly taller
    v.co.z *= 1.08

    # Narrow jaw
    if v.co.z < -0.1:
        factor = 1.0 - ((-0.1 - v.co.z) / 0.5) * 0.25
        v.co.x *= max(factor, 0.7)
        v.co.y *= max(factor, 0.75)

    # Wider forehead
    if v.co.z > 0.2:
        v.co.x *= 1.05

    # Chin point
    if v.co.z < -0.35:
        factor = 1.0 - ((-0.35 - v.co.z) / 0.2) * 0.3
        v.co.x *= max(factor, 0.5)

bmesh.update_edit_mesh(head.data)
bpy.ops.object.mode_set(mode='OBJECT')

# ============================================================
# EYES
# ============================================================

for side in [-1, 1]:
    x = 0.17 * side

    # Eye socket (indent)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.085, segments=24, ring_count=16,
                                          location=(x, 0.42, 0.12))
    eye_white = bpy.context.active_object
    eye_white.name = f"EyeWhite_{'L' if side == -1 else 'R'}"
    eye_white.data.materials.append(eye_white_mat)
    bpy.ops.object.shade_smooth()

    # Iris
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.045, segments=24, ring_count=16,
                                          location=(x, 0.50, 0.12))
    iris = bpy.context.active_object
    iris.name = f"Iris_{'L' if side == -1 else 'R'}"
    iris.data.materials.append(iris_mat)
    bpy.ops.object.shade_smooth()

    # Pupil
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.022, segments=16, ring_count=12,
                                          location=(x, 0.52, 0.12))
    pupil = bpy.context.active_object
    pupil.name = f"Pupil_{'L' if side == -1 else 'R'}"
    pupil.data.materials.append(pupil_mat)
    bpy.ops.object.shade_smooth()

    # Eye highlight
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.01, segments=12, ring_count=8,
                                          location=(x + 0.015 * side, 0.525, 0.14))
    highlight = bpy.context.active_object
    highlight.name = f"EyeHighlight_{'L' if side == -1 else 'R'}"
    highlight.data.materials.append(eye_highlight_mat)
    bpy.ops.object.shade_smooth()

    # Upper eyelid
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.09, segments=24, ring_count=16,
                                          location=(x, 0.43, 0.15))
    eyelid = bpy.context.active_object
    eyelid.name = f"UpperEyelid_{'L' if side == -1 else 'R'}"
    eyelid.scale = (1.1, 0.6, 0.5)
    eyelid.data.materials.append(skin_mat)
    bpy.ops.object.shade_smooth()

    # Eyebrow
    bpy.ops.mesh.primitive_cylinder_add(radius=0.015, depth=0.12,
                                         location=(x, 0.46, 0.25),
                                         rotation=(0, math.pi/2, 0.12 * side))
    brow = bpy.context.active_object
    brow.name = f"Eyebrow_{'L' if side == -1 else 'R'}"
    brow.scale = (1, 1, 0.6)
    brow.data.materials.append(brow_mat)
    bpy.ops.object.shade_smooth()

# ============================================================
# NOSE
# ============================================================

# Nose bridge
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.04, segments=16, ring_count=12,
                                      location=(0, 0.5, 0.0))
nose_bridge = bpy.context.active_object
nose_bridge.name = "NoseBridge"
nose_bridge.scale = (0.7, 0.8, 1.5)
nose_bridge.data.materials.append(skin_dark_mat)
bpy.ops.object.shade_smooth()

# Nose tip
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.038, segments=16, ring_count=12,
                                      location=(0, 0.52, -0.06))
nose_tip = bpy.context.active_object
nose_tip.name = "NoseTip"
nose_tip.data.materials.append(skin_dark_mat)
bpy.ops.object.shade_smooth()

# Nostrils
for side in [-1, 1]:
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.018, segments=12, ring_count=8,
                                          location=(0.022 * side, 0.5, -0.07))
    nostril = bpy.context.active_object
    nostril.name = f"Nostril_{'L' if side == -1 else 'R'}"
    nostril.data.materials.append(skin_dark_mat)
    bpy.ops.object.shade_smooth()

# ============================================================
# MOUTH
# ============================================================

# Upper lip
bpy.ops.mesh.primitive_cylinder_add(radius=0.018, depth=0.1,
                                     location=(0, 0.46, -0.18),
                                     rotation=(0, math.pi/2, 0))
upper_lip = bpy.context.active_object
upper_lip.name = "UpperLip"
upper_lip.scale = (1, 0.6, 0.5)
upper_lip.data.materials.append(lip_mat)
bpy.ops.object.shade_smooth()

# Lower lip
bpy.ops.mesh.primitive_cylinder_add(radius=0.02, depth=0.09,
                                     location=(0, 0.45, -0.21),
                                     rotation=(0, math.pi/2, 0))
lower_lip = bpy.context.active_object
lower_lip.name = "LowerLip"
lower_lip.scale = (1, 0.6, 0.5)
lower_lip.data.materials.append(lip_mat)
bpy.ops.object.shade_smooth()

# Mouth inner (dark cavity)
bpy.ops.mesh.primitive_plane_add(size=0.08, location=(0, 0.44, -0.195))
mouth_inner = bpy.context.active_object
mouth_inner.name = "MouthInner"
mouth_inner.rotation_euler = (math.pi/2, 0, 0)
mouth_inner.scale = (1.2, 1, 0.3)
mouth_inner.data.materials.append(mouth_inner_mat)

# Upper teeth
bpy.ops.mesh.primitive_cube_add(size=0.02, location=(0, 0.445, -0.185))
teeth_upper = bpy.context.active_object
teeth_upper.name = "TeethUpper"
teeth_upper.scale = (3.5, 0.3, 0.5)
teeth_upper.data.materials.append(teeth_mat)

# ============================================================
# EARS
# ============================================================

for side in [-1, 1]:
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06, segments=16, ring_count=12,
                                          location=(0.5 * side, 0.0, 0.05))
    ear = bpy.context.active_object
    ear.name = f"Ear_{'L' if side == -1 else 'R'}"
    ear.scale = (0.4, 0.6, 1.0)
    ear.data.materials.append(skin_dark_mat)
    bpy.ops.object.shade_smooth()

# ============================================================
# HAIR
# ============================================================

# Main hair volume
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.55, segments=32, ring_count=24,
                                      location=(0, -0.05, 0.15))
hair_main = bpy.context.active_object
hair_main.name = "HairMain"
hair_main.scale = (1.05, 1.05, 1.0)
hair_main.data.materials.append(hair_mat)
bpy.ops.object.shade_smooth()

# Remove bottom half of hair
bpy.ops.object.mode_set(mode='EDIT')
bm = bmesh.from_edit_mesh(hair_main.data)
verts_to_delete = [v for v in bm.verts if v.co.z < -0.05]
bmesh.ops.delete(bm, geom=verts_to_delete, context='VERTS')
bmesh.update_edit_mesh(hair_main.data)
bpy.ops.object.mode_set(mode='OBJECT')

# Hair sides
for side in [-1, 1]:
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.18, segments=16, ring_count=12,
                                          location=(0.38 * side, -0.1, 0.05))
    hair_side = bpy.context.active_object
    hair_side.name = f"HairSide_{'L' if side == -1 else 'R'}"
    hair_side.data.materials.append(hair_mat)
    bpy.ops.object.shade_smooth()

# Hair back
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.45, segments=24, ring_count=16,
                                      location=(0, -0.25, 0.08))
hair_back = bpy.context.active_object
hair_back.name = "HairBack"
hair_back.scale = (1.0, 1.0, 0.9)
hair_back.data.materials.append(hair_mat)
bpy.ops.object.shade_smooth()

bpy.ops.object.mode_set(mode='EDIT')
bm = bmesh.from_edit_mesh(hair_back.data)
verts_to_delete = [v for v in bm.verts if v.co.z < -0.2]
bmesh.ops.delete(bm, geom=verts_to_delete, context='VERTS')
bmesh.update_edit_mesh(hair_back.data)
bpy.ops.object.mode_set(mode='OBJECT')

# Fringe / bangs
bpy.ops.mesh.primitive_cylinder_add(radius=0.06, depth=0.25,
                                     location=(0.05, 0.35, 0.35),
                                     rotation=(0.8, 0.1, 0))
fringe = bpy.context.active_object
fringe.name = "Fringe"
fringe.data.materials.append(hair_mat)
bpy.ops.object.shade_smooth()

# ============================================================
# NECK
# ============================================================

bpy.ops.mesh.primitive_cylinder_add(radius=0.13, depth=0.25, vertices=24,
                                     location=(0, 0, -0.55))
neck = bpy.context.active_object
neck.name = "Neck"
neck.scale = (1, 0.85, 1)
neck.data.materials.append(skin_mat)
bpy.ops.object.shade_smooth()

# ============================================================
# SHOULDERS / SHIRT
# ============================================================

bpy.ops.mesh.primitive_cylinder_add(radius=0.4, depth=0.35, vertices=32,
                                     location=(0, 0, -0.82))
torso = bpy.context.active_object
torso.name = "Torso"
torso.scale = (1.3, 0.7, 1)
torso.data.materials.append(shirt_mat)
bpy.ops.object.shade_smooth()

# Shoulders
for side in [-1, 1]:
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.16, segments=16, ring_count=12,
                                          location=(0.42 * side, 0, -0.72))
    shoulder = bpy.context.active_object
    shoulder.name = f"Shoulder_{'L' if side == -1 else 'R'}"
    shoulder.data.materials.append(shirt_mat)
    bpy.ops.object.shade_smooth()

# Collar
bpy.ops.mesh.primitive_torus_add(major_radius=0.14, minor_radius=0.02,
                                  major_segments=24, minor_segments=8,
                                  location=(0, 0.06, -0.48),
                                  rotation=(math.pi/3, 0, 0))
collar = bpy.context.active_object
collar.name = "Collar"
collar.data.materials.append(create_material("CollarMat", (0.28, 0.1, 0.65), roughness=0.6))
bpy.ops.object.shade_smooth()

# ============================================================
# EXPORT
# ============================================================

# Select all objects
bpy.ops.object.select_all(action='SELECT')

# Export path
output_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                           "public", "models", "avatar.glb")

bpy.ops.export_scene.gltf(
    filepath=output_path,
    export_format='GLB',
    use_selection=True,
    export_apply=True,
    export_materials='EXPORT',
    export_normals=True,
)

print(f"\n✅ Avatar exported to: {output_path}")
print(f"   File size: {os.path.getsize(output_path) / 1024:.1f} KB")
