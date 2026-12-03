"""Hex water tile: flat-top-less pointy hex prism, radius 1 m, pivot at base centre.

Run: /opt/bpy/bin/python art/hex_tile.py
Output: public/assets/tile_water.glb
"""
import math
import os
import random

import bpy
import bmesh

random.seed(1)  # fixed seed; reruns give identical shapes

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "assets", "tile_water.glb")

RADIUS = 1.0   # metres, corner distance
HEIGHT = 0.2


def make_material(name, rgba):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = 0.6
    mat.diffuse_color = rgba
    return mat


def build_tile(name="tile_water"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)

    bm = bmesh.new()
    # pointy-top hexagon, base at z=0 (pivot at base centre)
    ring = [(RADIUS * math.cos(math.radians(60 * i + 30)),
             RADIUS * math.sin(math.radians(60 * i + 30))) for i in range(6)]
    bottom = [bm.verts.new((x, y, 0.0)) for x, y in ring]
    top = [bm.verts.new((x, y, HEIGHT)) for x, y in ring]
    bm.faces.new(reversed(bottom))
    bm.faces.new(top)
    for i in range(6):
        j = (i + 1) % 6
        bm.faces.new((bottom[i], bottom[j], top[j], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj.data.materials.append(make_material("water", (0.12, 0.35, 0.55, 1.0)))
    for p in mesh.polygons:
        p.use_smooth = False
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return obj


if __name__ == "__main__":
    obj = build_tile()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB",
                              use_selection=True, export_apply=True)
    tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    print(f"exported {OUT} ({tris} triangles)")
