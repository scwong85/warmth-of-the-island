"""Import a GLB and render a preview PNG with Cycles on the CPU.

Run: /opt/bpy/bin/python art/render_preview.py [in.glb] [out.png]
"""
import math
import os
import sys

import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "public/assets/tile_water.glb")
dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, "previews/tile_water.png")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
mats = sorted({m.name for o in meshes for m in o.data.materials})
print(f"imported {len(meshes)} mesh(es), {tris} triangles, materials: {mats}")

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 32
scene.cycles.use_denoising = False
scene.render.resolution_x = 640
scene.render.resolution_y = 480
scene.view_settings.view_transform = "Standard"
scene.render.filepath = dst

# fixed angled camera aimed at the tile centre
cam_data = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
target = Vector((0, 0, 0.1))
cam.location = Vector((3.2, -3.2, 3.0))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 4.0
sun.rotation_euler = (math.radians(50), 0, math.radians(35))
scene.collection.objects.link(sun)

world = bpy.data.worlds.new("w")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.85, 0.9, 0.95, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
scene.world = world

os.makedirs(os.path.dirname(dst), exist_ok=True)
bpy.ops.render.render(write_still=True)
print("rendered", dst)
