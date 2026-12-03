"""Render every asset side by side for review. Run: /opt/bpy/bin/python art/lineup.py [out.png]

Uses the exported GLBs, so it shows exactly what the game loads.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "public", "assets")
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "previews", "art_set.png")

bpy.ops.wm.read_factory_settings(use_empty=True)


def load(name, at=(0, 0, 0), rot_z=0.0, scale_xy=1.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, f"{name}.glb"))
    new = [o for o in bpy.data.objects if o not in before]
    root = [o for o in new if o.parent is None][0]
    root.location = Vector(at)
    root.rotation_euler[2] = rot_z
    root.scale = (scale_xy, scale_xy, 1.0)
    return root


def top_of(name):
    for o in bpy.data.objects:
        if o.name.startswith(name) and "top" in o.keys():
            return o["top"]
    return 0.0


S = 0.96  # the game's tile gap
xs = [-4.4, -2.2, 0.0, 2.2, 4.4]
for x, n in zip(xs, ["tile_water", "tile_ice_thin", "tile_ice_thick", "tile_land", "tile_rock"]):
    load(n, (x, 0, 0), scale_xy=S)

# front row: stove, sled, stove on sled, keeper, warmstone (each on a land tile for scale)
front = -2.6
load("tile_land", (-4.4, front, 0), scale_xy=S)
load("stove", (-4.4, front, 0.36))
load("tile_land", (-2.2, front, 0), scale_xy=S)
load("sled", (-2.2, front, 0.36))
load("tile_ice_thick", (0.0, front, 0), scale_xy=S)
sled_top = 0.12
load("sled", (0.0, front, 0.41))
load("stove", (0.0, front, 0.41 + sled_top))
load("tile_land", (2.2, front, 0), scale_xy=S)
load("keeper", (2.2, front, 0.36))
load("tile_land", (4.4, front, 0), scale_xy=S)
load("keeper", (4.4, front, 0.36))
load("warmstone", (4.4, front, 1.1))

# back row: cottage, pine, birch on rock islets
back = 2.6
for x, n in ((-3.3, "cottage"), (-0.0, "pine"), (2.2, "birch")):
    load("tile_rock", (x, back, 0), scale_xy=S)
    load(n, (x, back, 0.5))

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 48
scene.cycles.use_denoising = False
scene.render.resolution_x = 1800
scene.render.resolution_y = 900
scene.view_settings.view_transform = "Standard"
scene.render.filepath = out

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type = "ORTHO"
cam.data.ortho_scale = 12.5
scene.collection.objects.link(cam)
target = Vector((0, 0.1, 0.3))
cam.location = Vector((0, -9.5, 8.5))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 2.1
sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35))
scene.collection.objects.link(sun)
world = bpy.data.worlds.new("w")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.78, 0.84, 0.9, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.55
scene.world = world

os.makedirs(os.path.dirname(out), exist_ok=True)
bpy.ops.render.render(write_still=True)
print("rendered", out)
