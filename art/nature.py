"""Trees. Run: /opt/bpy/bin/python art/nature.py

Winter look comes from snow caps; the game swaps `birch_leaf` and `snow` colours per season.
"""
from common import Builder, export, reset_scene


def pine():
    reset_scene()
    b = Builder("pine", seed=51)
    b.cone(0.06, 0.05, 0.22, (0, 0, 0.11), "wood_dark", segs=6)
    z = 0.18
    for r, h in ((0.34, 0.34), (0.27, 0.30), (0.19, 0.28)):
        b.cone(r, 0.0, h, (0, 0, z + h / 2), "pine_green", segs=8, rot=(0, 0, b.rng.uniform(0, 1)))
        b.cone(r * 0.66, 0.0, h * 0.62, (0, 0, z + h * 0.38 + h * 0.31), "snow", segs=8)
        z += h * 0.62
    return export(b.finish(), "pine")


def birch():
    reset_scene()
    b = Builder("birch", seed=52)
    b.cone(0.05, 0.035, 0.62, (0, 0, 0.31), "birch_bark", segs=6)
    for z in (0.18, 0.34, 0.5):
        b.box((0.07, 0.02, 0.02), (0.0, -0.04, z), "birch_mark", rot=(0, 0, b.rng.uniform(-0.3, 0.3)))
    # leaf clumps
    for x, y, z, s in ((0.0, 0.0, 0.78, 0.20), (0.13, 0.04, 0.64, 0.15), (-0.12, -0.03, 0.62, 0.15),
                       (0.02, 0.11, 0.58, 0.12)):
        b.ico(s, (x, y, z), "birch_leaf", sub=1, scale=(1, 1, 0.85), jitter=0.02)
    return export(b.finish(), "birch")


if __name__ == "__main__":
    pine()
    birch()
