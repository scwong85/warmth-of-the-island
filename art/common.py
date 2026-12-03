"""Shared helpers for the Blender asset scripts. Run scripts with /opt/bpy/bin/python.

Conventions (see CLAUDE.md): 1 unit = 1 m, pivot at base centre, flat colour materials
with the fixed names in art/palette.json, fixed seeds, front of an object faces Blender -Y
(which is +Z in glTF, towards the game camera).
"""
import json
import math
import os
import random

import bpy  # must come before bmesh: the bpy module sets up its import path
import bmesh  # noqa: E402
from mathutils import Euler, Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSET_DIR = os.path.join(ROOT, "public", "assets")
with open(os.path.join(ROOT, "art", "palette.json")) as f:
    PALETTE = json.load(f)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _linear(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def get_material(name):
    """Flat colour material with a fixed name. Unknown names are an error."""
    if name not in PALETTE:
        raise KeyError(f"material {name!r} is not in art/palette.json")
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    spec = PALETTE[name]
    h = spec["color"].lstrip("#")
    rgb = [_linear(int(h[i:i + 2], 16)) for i in (0, 2, 4)]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.85
    bsdf.inputs["Metallic"].default_value = 0.0
    if "emissive" in spec:
        bsdf.inputs["Emission Color"].default_value = (*rgb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = spec["emissive"]
    mat.diffuse_color = (*rgb, 1.0)
    return mat


def ring(radius, n=6, start_deg=30.0):
    """Corner points of a regular polygon. Pointy-top hexagon for n=6, start 30."""
    return [(radius * math.cos(math.radians(start_deg + 360.0 * i / n)),
             radius * math.sin(math.radians(start_deg + 360.0 * i / n))) for i in range(n)]


class Builder:
    """Collects primitives into one mesh with per-face materials."""

    def __init__(self, name, seed=0):
        self.name = name
        self.bm = bmesh.new()
        self.mats = []
        self.rng = random.Random(seed)

    def _mat_index(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def _place(self, verts, mat, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
        m = (Matrix.Translation(Vector(at))
             @ Euler(rot, "XYZ").to_matrix().to_4x4()
             @ Matrix.Diagonal(Vector((*scale, 1.0))))
        bmesh.ops.transform(self.bm, matrix=m, verts=verts)
        idx = self._mat_index(mat)
        for f in {f for v in verts for f in v.link_faces}:
            f.material_index = idx

    def box(self, size, at, mat, rot=(0, 0, 0)):
        res = bmesh.ops.create_cube(self.bm, size=1.0)
        self._place(res["verts"], mat, at, rot, size)

    def cone(self, r_bottom, r_top, height, at, mat, segs=8, rot=(0, 0, 0)):
        """Cylinder or cone, centred on `at`, axis along Z."""
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=segs,
                                    radius1=r_bottom, radius2=r_top, depth=height)
        self._place(res["verts"], mat, at, rot)

    def sphere(self, radius, at, mat, segs=(8, 5), scale=(1, 1, 1), rot=(0, 0, 0)):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=segs[0], v_segments=segs[1], radius=radius)
        self._place(res["verts"], mat, at, rot, scale)

    def ico(self, radius, at, mat, sub=1, scale=(1, 1, 1), jitter=0.0):
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=radius)
        for v in res["verts"]:
            v.co += Vector([self.rng.uniform(-jitter, jitter) for _ in range(3)])
        self._place(res["verts"], mat, at, (0, 0, 0), scale)

    def loft(self, ring0, z0, ring1, z1, mat_side, mat_top=None, mat_bottom=None):
        """Hex-like prism or frustum between two rings (same point count)."""
        n = len(ring0)
        b = [self.bm.verts.new((x, y, z0)) for x, y in ring0]
        t = [self.bm.verts.new((x, y, z1)) for x, y in ring1]
        side = self._mat_index(mat_side)
        for i in range(n):
            j = (i + 1) % n
            self.bm.faces.new((b[i], b[j], t[j], t[i])).material_index = side
        if mat_top:
            self.bm.faces.new(t).material_index = self._mat_index(mat_top)
        if mat_bottom:
            self.bm.faces.new(list(reversed(b))).material_index = self._mat_index(mat_bottom)

    def quad(self, pts3, mat):
        """One flat quad from four 3D points."""
        v = [self.bm.verts.new(p) for p in pts3]
        self.bm.faces.new(v).material_index = self._mat_index(mat)

    def fan(self, ring_pts, z, apex_z, mat, apex_xy=(0.0, 0.0)):
        """Pyramid-like top: triangles from a raised centre to a ring."""
        n = len(ring_pts)
        v = [self.bm.verts.new((x, y, z)) for x, y in ring_pts]
        c = self.bm.verts.new((apex_xy[0], apex_xy[1], apex_z))
        idx = self._mat_index(mat)
        for i in range(n):
            self.bm.faces.new((v[i], v[(i + 1) % n], c)).material_index = idx

    def strip(self, pts, width, z, mat):
        """Flat ribbon along a 2D polyline at height z, facing up."""
        idx = self._mat_index(mat)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            dx, dy = x1 - x0, y1 - y0
            ln = math.hypot(dx, dy)
            nx, ny = -dy / ln * width / 2, dx / ln * width / 2
            q = [self.bm.verts.new((x0 - nx, y0 - ny, z)), self.bm.verts.new((x1 - nx, y1 - ny, z)),
                 self.bm.verts.new((x1 + nx, y1 + ny, z)), self.bm.verts.new((x0 + nx, y0 + ny, z))]
            self.bm.faces.new(q).material_index = idx

    def wedge(self, length, width, ridge, at, mat, ridge_axis="x"):
        """Triangular prism (gable roof). Base on z=at.z, ridge along X, width along Y."""
        l2, w2 = length / 2, width / 2
        ax, ay, az = at
        v = [self.bm.verts.new(p) for p in [
            (ax - l2, ay - w2, az), (ax + l2, ay - w2, az), (ax + l2, ay + w2, az), (ax - l2, ay + w2, az),
            (ax - l2, ay, az + ridge), (ax + l2, ay, az + ridge)]]
        idx = self._mat_index(mat)
        for f in [(v[0], v[1], v[5], v[4]), (v[2], v[3], v[4], v[5]),
                  (v[0], v[4], v[3]), (v[1], v[2], v[5]), (v[0], v[3], v[2], v[1])]:
            self.bm.faces.new(f).material_index = idx

    def finish(self, extras=None, scale=1.0):
        """Turn the collected geometry into an object, flat shaded, transforms applied."""
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        for m in self.mats:
            mesh.materials.append(get_material(m))
        for p in mesh.polygons:
            p.use_smooth = False
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        for k, v in (extras or {}).items():
            obj[k] = v * scale if k == "top" else v
        obj.scale = (scale, scale, scale)
        return obj


def triangles(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def export(obj, name):
    """Write public/assets/<name>.glb with only this object, and report what was written."""
    os.makedirs(ASSET_DIR, exist_ok=True)
    path = os.path.join(ASSET_DIR, f"{name}.glb")
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True,
                              export_apply=True, export_extras=True, export_cameras=False,
                              export_lights=False)
    dims = obj.dimensions
    print(f"{name}: {triangles(obj)} tris, {len(obj.data.materials)} materials, "
          f"size {dims.x:.2f} x {dims.y:.2f} x {dims.z:.2f} m")
    return path
