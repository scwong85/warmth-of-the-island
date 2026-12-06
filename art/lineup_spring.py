"""Render the spring assets side by side for review. Run: /opt/bpy/bin/python art/lineup_spring.py [out.png]

Uses the exported GLBs, so it shows exactly what the game loads.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "public", "assets")
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "previews", "art_spring.png")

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
L = 0.36  # land top
xs = [-5.5, -3.3, -1.1, 1.1, 3.3, 5.5]
# back row: every spring tile, and open meltwater for comparison
for x, n in zip(xs, ["tile_land_spring", "tile_snowbank", "tile_slush", "tile_water", "tile_rotten", "tile_ice_thin"]):
    load(n, (x, 2.0, 0), scale_xy=S)
# middle row: mud both ways, the sun stone cold and lit
mid = -0.4
for x, n in zip(xs, ["tile_mud_frozen", "tile_mud_soft", "tile_land_spring", "tile_land_spring", "tile_land", "tile_land_spring"]):
    load(n, (x, mid, 0), scale_xy=S)
load("stove", (-5.5, mid, 0.34))
load("crate", (-3.3, mid, 0.22))
load("thaw_stone", (-1.1, mid, L))
load("thaw_stone_on", (1.1, mid, L))
load("keeper", (3.3, mid, L))
load("birch", (5.5, mid, L))
# front row: seed and shrub, keeper on slush for scale
front = -2.8
for x, n in zip(xs[:4], ["tile_land_spring", "tile_land_spring", "tile_slush", "tile_land_spring"]):
    load(n, (x, front, 0), scale_xy=S)
load("seed", (-5.5, front, L))
load("shrub", (-3.3, front, L))
load("keeper", (-1.1, front, 0.15))
load("pine", (1.1, front, L))
# act 2: a log afloat on the river, and frozen river ice with its current arrow
load("tile_river", (xs[4], front, 0), scale_xy=S)
load("log", (xs[4], front, 0.07 - 0.14))
load("tile_ice_thin", (xs[5], front, 0), scale_xy=S)
load("river_arrow", (xs[5], front, top_of("tile_ice_thin")))

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 48
scene.cycles.use_denoising = False
scene.render.resolution_x = 1800
scene.render.resolution_y = 1000
scene.view_settings.view_transform = "Standard"
scene.render.filepath = out

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type = "ORTHO"
cam.data.ortho_scale = 14.5
scene.collection.objects.link(cam)
target = Vector((0, -0.2, 0.3))
cam.location = Vector((0, -9.7, 8.5))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 2.3
sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35))
scene.collection.objects.link(sun)
world = bpy.data.worlds.new("w")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.82, 0.88, 0.86, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.55
scene.world = world

os.makedirs(os.path.dirname(out), exist_ok=True)
bpy.ops.render.render(write_still=True)
print("rendered", out)
