"""Buildings. Run: /opt/bpy/bin/python art/buildings.py

Red walls, white trim. The door faces Blender -Y (towards the camera). Footprint fits one hex tile.
"""
from common import Builder, export, reset_scene


def cottage():
    reset_scene()
    b = Builder("cottage", seed=41)
    w, d, h = 1.10, 0.78, 0.50  # wall box
    plinth = 0.07
    b.box((w + 0.06, d + 0.06, plinth), (0, 0, plinth / 2), "rock")
    zw = plinth + h / 2
    b.box((w, d, h), (0, 0, zw), "red_ochre")
    # white corner boards
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box((0.045, 0.045, h), (sx * (w / 2), sy * (d / 2), zw), "trim_white")
    # gable ends (same red) and a pitched, snow-covered roof with overhang
    zr = plinth + h
    b.wedge(w, d, 0.30, (0, 0, zr), "red_ochre")
    b.wedge(w + 0.22, d + 0.20, 0.34, (0, 0, zr - 0.02), "roof_dark")
    b.wedge(w + 0.18, d + 0.16, 0.36, (0, 0, zr + 0.015), "snow")
    # chimney with a snow cap
    b.box((0.13, 0.13, 0.34), (0.30, 0.10, zr + 0.28), "rock")
    b.box((0.17, 0.17, 0.04), (0.30, 0.10, zr + 0.46), "snow")
    # door, frame and step on the front (-Y)
    fy = -d / 2
    b.box((0.26, 0.02, 0.40), (-0.30, fy - 0.01, plinth + 0.20), "trim_white")
    b.box((0.20, 0.03, 0.35), (-0.30, fy - 0.02, plinth + 0.175), "wood_dark")
    b.box((0.04, 0.04, 0.04), (-0.23, fy - 0.045, plinth + 0.18), "rope")
    b.box((0.34, 0.12, 0.04), (-0.30, fy - 0.07, plinth + 0.02), "rock")
    # lit windows: front pair, one on each side
    for x in (0.12, 0.40):
        b.box((0.20, 0.02, 0.20), (x, fy - 0.01, plinth + 0.30), "trim_white")
        b.box((0.15, 0.03, 0.15), (x, fy - 0.02, plinth + 0.30), "window_glow")
        b.box((0.20, 0.03, 0.02), (x, fy - 0.03, plinth + 0.19), "trim_white")
    for sx in (-1, 1):
        b.box((0.02, 0.20, 0.20), (sx * (w / 2 + 0.01), -0.02, plinth + 0.30), "trim_white")
        b.box((0.03, 0.15, 0.15), (sx * (w / 2 + 0.02), -0.02, plinth + 0.30), "window_glow")
    # woodpile against the left wall
    for k in range(3):
        b.cone(0.035, 0.035, 0.22, (-w / 2 - 0.08, -0.15 + k * 0.08, plinth + 0.04), "wood", segs=6, rot=(1.57, 0, 0))
    return export(b.finish(), "cottage")


if __name__ == "__main__":
    cottage()
