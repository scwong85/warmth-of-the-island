"""Gameplay objects: stove, sled, warmstone, crate. Run: /opt/bpy/bin/python art/objects.py

Front faces Blender -Y (towards the camera). `top` on the sled is the deck height the stove sits on.
"""
from common import Builder, export, reset_scene


def stove():
    reset_scene()
    b = Builder("stove", seed=21)
    leg_h, body_h = 0.07, 0.40
    # four short legs
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box((0.06, 0.06, leg_h), (sx * 0.21, sy * 0.15, leg_h / 2), "iron_light")
    zb = leg_h
    b.box((0.54, 0.40, body_h), (0, 0, zb + body_h / 2), "iron")
    b.box((0.58, 0.44, 0.04), (0, 0, zb + body_h + 0.02), "iron_light")  # top plate
    # front door with a glowing window and a handle
    b.box((0.26, 0.02, 0.26), (-0.04, -0.205, zb + 0.22), "iron_light")
    b.box((0.14, 0.02, 0.10), (-0.04, -0.22, zb + 0.26), "warm_glow")
    b.box((0.03, 0.03, 0.09), (0.12, -0.225, zb + 0.20), "iron_light")
    # side feed handle and a vent
    b.box((0.02, 0.18, 0.025), (0.28, 0.0, zb + 0.30), "iron_light")
    b.box((0.2, 0.02, 0.04), (0.0, -0.205, zb + 0.06), "iron_light")
    # chimney pipe at the back with a collar and cap
    zt = zb + body_h + 0.04
    b.cone(0.05, 0.05, 0.26, (0.0, 0.12, zt + 0.13), "iron", segs=8)
    b.cone(0.07, 0.07, 0.03, (0.0, 0.12, zt + 0.05), "iron_light", segs=8)
    b.cone(0.075, 0.075, 0.03, (0.0, 0.12, zt + 0.275), "iron_light", segs=8)
    return export(b.finish(scale=0.85), "stove")


def sled():
    reset_scene()
    b = Builder("sled", seed=22)
    deck = 0.12
    # two runners with curled-up fronts (+X is the direction of travel)
    for sy in (-1, 1):
        y = sy * 0.24
        b.box((0.62, 0.05, 0.04), (0.0, y, 0.02), "wood_dark")
        b.box((0.16, 0.05, 0.04), (0.36, y, 0.045), "wood_dark", rot=(0, -0.45, 0))
        b.box((0.10, 0.05, 0.04), (0.45, y, 0.085), "wood_dark", rot=(0, -0.9, 0))
        for x in (-0.22, 0.12):
            b.box((0.05, 0.05, 0.08), (x, y, 0.08), "wood_dark")
    # planks across the runners
    for k in range(5):
        x = -0.26 + k * 0.13
        b.box((0.10, 0.62, 0.03), (x, 0.0, deck - 0.015), "wood")
    # tow rope: two short posts and a loop
    b.box((0.03, 0.03, 0.08), (0.42, -0.24, 0.12 + 0.02), "wood_dark")
    b.box((0.03, 0.03, 0.08), (0.42, 0.24, 0.12 + 0.02), "wood_dark")
    b.box((0.30, 0.02, 0.02), (0.57, -0.12, 0.17), "rope", rot=(0, 0, 0.35))
    b.box((0.30, 0.02, 0.02), (0.57, 0.12, 0.17), "rope", rot=(0, 0, -0.35))
    return export(b.finish({"top": deck}), "sled")


def crate():
    """A light wooden crate: thin ice carries it, unlike the iron stove."""
    reset_scene()
    b = Builder("crate", seed=24)
    s, h = 0.50, 0.42
    b.box((s, s, h), (0, 0, h / 2 + 0.02), "wood")
    # corner posts and top and bottom frames
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box((0.07, 0.07, h + 0.04), (sx * (s / 2), sy * (s / 2), (h + 0.04) / 2), "wood_dark")
    for z in (0.045, h - 0.005):
        b.box((s + 0.02, 0.05, 0.05), (0, -s / 2 - 0.005, z + 0.02), "wood_dark")
        b.box((s + 0.02, 0.05, 0.05), (0, s / 2 + 0.005, z + 0.02), "wood_dark")
        b.box((0.05, s + 0.02, 0.05), (-s / 2 - 0.005, 0, z + 0.02), "wood_dark")
        b.box((0.05, s + 0.02, 0.05), (s / 2 + 0.005, 0, z + 0.02), "wood_dark")
    # diagonal brace on the front, and a rope tied round the middle
    b.box((0.60, 0.03, 0.05), (0, -s / 2 - 0.012, h / 2 + 0.02), "wood_dark", rot=(0, 0.75, 0))
    b.box((s + 0.03, s + 0.03, 0.04), (0, 0, h / 2 + 0.02), "rope")
    b.box((0.10, 0.03, 0.10), (0, -s / 2 - 0.03, h / 2 + 0.02), "rope")
    return export(b.finish(), "crate")


def warmstone():
    reset_scene()
    b = Builder("warmstone", seed=23)
    # a smooth glowing pebble, lightly lumpy
    b.ico(0.13, (0, 0, 0.13), "warm_glow", sub=2, scale=(1.0, 0.9, 1.05), jitter=0.006)
    return export(b.finish(), "warmstone")


def boulder():
    """An obstacle: a big snow-capped boulder that nothing can enter."""
    reset_scene()
    b = Builder("boulder", seed=25)
    b.cone(0.55, 0.50, 0.12, (0.0, 0.0, 0.06), "rock_dark", segs=8)
    b.ico(0.62, (0.0, 0.0, 0.52), "rock", sub=1, scale=(1.05, 1.0, 0.72), jitter=0.03)
    b.ico(0.34, (0.38, -0.30, 0.34), "rock_dark", sub=1, scale=(1, 1, 0.8), jitter=0.02)
    b.ico(0.26, (-0.40, 0.28, 0.30), "rock_dark", sub=1, scale=(1, 1, 0.8), jitter=0.02)
    b.ico(0.36, (0.0, 0.0, 0.76), "snow", sub=1, scale=(1.1, 1.0, 0.45), jitter=0.02)
    return export(b.finish(), "boulder")


def plate(on):
    """A round stone pressure plate set into the ground. It glows when an object stands on it."""
    reset_scene()
    name = "plate_on" if on else "plate"
    b = Builder(name, seed=26 + on)
    h = 0.02 if on else 0.05
    b.cone(0.62, 0.58, h, (0, 0, h / 2), "rock_dark", segs=10)
    b.cone(0.46, 0.46, h + 0.012, (0, 0, (h + 0.012) / 2), "warm_glow" if on else "rock", segs=10)
    if not on:
        b.box((0.30, 0.06, 0.012), (0, 0, h + 0.012), "rock_dark")
        b.box((0.06, 0.30, 0.012), (0, 0, h + 0.012), "rock_dark")
    return export(b.finish(), name)


def gate():
    """A closed wooden gate across a tile. It drops away when every plate is pressed."""
    reset_scene()
    b = Builder("gate", seed=28)
    for x in (-0.62, 0.62):
        b.box((0.14, 0.14, 0.78), (x, 0, 0.39), "wood_dark")
        b.box((0.20, 0.20, 0.06), (x, 0, 0.80), "snow")
    for z in (0.22, 0.50):
        b.box((1.24, 0.07, 0.10), (0, 0, z), "wood")
    for x in (-0.3, 0.0, 0.3):
        b.box((0.07, 0.06, 0.62), (x, 0, 0.34), "wood")
    b.box((0.10, 0.08, 0.10), (0, -0.05, 0.36), "rope")
    return export(b.finish(), "gate")


def hearth(on):
    """A stone fire pit set into the ground. Cold it holds dark logs; lit it burns with a flame."""
    import math
    reset_scene()
    name = "hearth_on" if on else "hearth"
    b = Builder(name, seed=30 + on)
    b.cone(0.66, 0.62, 0.05, (0, 0, 0.025), "rock_dark", segs=10)
    for i in range(7):
        a = i * 2 * math.pi / 7
        b.ico(0.17, (0.50 * math.cos(a), 0.50 * math.sin(a), 0.14), "rock", sub=1, scale=(1, 1, 0.8), jitter=0.01)
    b.box((0.62, 0.11, 0.11), (0, 0, 0.11), "wood_dark", rot=(0, 0, 0.5))
    b.box((0.62, 0.11, 0.11), (0, 0, 0.11), "wood_dark", rot=(0, 0, -0.5))
    if on:
        b.cone(0.26, 0.02, 0.55, (0, 0, 0.42), "warm_glow", segs=7)
        b.cone(0.13, 0.01, 0.38, (0.10, 0.04, 0.34), "warm_glow", segs=6)
    else:
        b.cone(0.24, 0.20, 0.07, (0, 0, 0.09), "snow", segs=7)
    return export(b.finish(), name)


if __name__ == "__main__":
    stove()
    sled()
    warmstone()
    crate()
    boulder()
    plate(False)
    plate(True)
    gate()
    hearth(False)
    hearth(True)
