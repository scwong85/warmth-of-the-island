"""Hex tiles. Run: /opt/bpy/bin/python art/tiles.py

Pointy-top hexagons with corner radius 1 m. The game scales x/z by 0.96 to leave a thin gap.
Each tile carries a custom property `top`: the surface height things stand on.
Ice types must read apart: colour, thickness and pattern all differ.
"""
from common import Builder, export, reset_scene, ring


def water():
    reset_scene()
    b = Builder("tile_water", seed=11)
    top = 0.07
    b.loft(ring(1.0), 0.0, ring(0.98), top, "water", mat_top="water")
    # faint ripple rings so open water is not a flat plate
    for r_out, r_in in ((0.62, 0.56), (0.34, 0.29)):
        o, i = ring(r_out), ring(r_in)
        for k in range(6):
            if k % 2:  # broken rings
                continue
            j = (k + 1) % 6
            z = top + 0.003
            b.quad([(*o[k], z), (*o[j], z), (*i[j], z), (*i[k], z)], "water_light")
    return export(b.finish({"top": top}), "tile_water")


def ice_thin():
    reset_scene()
    b = Builder("tile_ice_thin", seed=12)
    top = 0.16
    b.loft(ring(1.0), 0.0, ring(0.98), top, "ice_edge", mat_top="ice_thin")
    # dark crack lines across the surface
    for pts in ([(-0.55, -0.35), (-0.2, -0.1), (0.05, -0.2), (0.45, 0.15)],
                [(-0.1, 0.55), (0.05, 0.25), (-0.15, 0.05)],
                [(0.2, -0.55), (0.3, -0.3)]):
        b.strip(pts, 0.03, top + 0.003, "ice_crack")
    return export(b.finish({"top": top}), "tile_ice_thin")


def ice_thick():
    reset_scene()
    b = Builder("tile_ice_thick", seed=13)
    top = 0.40
    # tall slab with a chamfered, faceted top
    b.loft(ring(1.0), 0.0, ring(1.0), 0.33, "ice_edge")
    b.loft(ring(1.0), 0.33, ring(0.86), top, "ice_thick")
    b.fan(ring(0.86), top, top + 0.035, "ice_thick")
    # a few snow-dusted ridges
    b.box((0.5, 0.07, 0.015), (0.0, -0.25, top + 0.03), "snow", rot=(0, 0, 0.5))
    b.box((0.3, 0.06, 0.015), (0.2, 0.3, top + 0.03), "snow", rot=(0, 0, -0.4))
    return export(b.finish({"top": top}), "tile_ice_thick")


def slide():
    """Slick ice: same height as land so things stand level, but polished, with long shine streaks."""
    reset_scene()
    b = Builder("tile_slide", seed=16)
    top = 0.36
    b.loft(ring(1.0), 0.0, ring(1.0), 0.28, "ice_edge")
    b.loft(ring(1.0), 0.28, ring(0.92), top, "ice_thick")
    b.fan(ring(0.92), top, top + 0.02, "ice_thick")
    for off in (-0.45, -0.1, 0.25, 0.6):
        b.strip([(-0.55, off - 0.28), (0.55, off + 0.28)], 0.05, top + 0.024, "water_light")
    b.strip([(-0.3, -0.6), (0.2, -0.35)], 0.025, top + 0.024, "snow")
    return export(b.finish({"top": top}), "tile_slide")


def land():
    reset_scene()
    b = Builder("tile_land", seed=14)
    top = 0.36
    jitter = lambda r: [(x + b.rng.uniform(-0.025, 0.025), y + b.rng.uniform(-0.025, 0.025)) for x, y in ring(r)]
    b.loft(ring(1.0), 0.0, jitter(0.97), 0.28, "rock", mat_bottom="rock_dark")
    b.loft(jitter(0.95), 0.28, ring(0.92), top, "snow", mat_top="snow")
    # snow humps and a couple of pebbles near the edge, clear of the middle
    for x, y, s in ((0.62, -0.2, 0.14), (-0.55, 0.4, 0.12), (-0.1, -0.7, 0.1)):
        b.ico(s, (x, y, top), "snow", sub=1, scale=(1.3, 1.1, 0.5))
    b.ico(0.07, (0.5, 0.45, top + 0.01), "rock", sub=1, scale=(1, 1, 0.7), jitter=0.01)
    b.ico(0.05, (-0.7, -0.2, top + 0.01), "rock", sub=1, scale=(1, 1, 0.7), jitter=0.01)
    return export(b.finish({"top": top}), "tile_land")


def rock():
    """Rocky islet for scenery: taller, jagged, not part of the rules."""
    reset_scene()
    b = Builder("tile_rock", seed=15)
    top = 0.5
    j = lambda r, a: [(x + b.rng.uniform(-a, a), y + b.rng.uniform(-a, a)) for x, y in ring(r)]
    b.loft(ring(1.0), 0.0, j(0.99, 0.04), 0.22, "rock", mat_bottom="rock_dark")
    b.loft(j(0.99, 0.04), 0.22, j(0.94, 0.05), 0.38, "rock_dark")
    b.loft(j(0.94, 0.05), 0.38, ring(0.9), top, "rock", mat_top="rock")
    for x, y, s in ((0.55, 0.45, 0.2), (-0.55, -0.35, 0.18), (0.0, 0.62, 0.14), (-0.45, 0.35, 0.1)):
        b.ico(s, (x, y, top), "snow", sub=1, scale=(1.4, 1.1, 0.45))
    b.ico(0.12, (0.4, -0.45, top), "rock_dark", sub=1, scale=(1, 1, 0.8), jitter=0.015)
    return export(b.finish({"top": top}), "tile_rock")


if __name__ == "__main__":
    water()
    ice_thin()
    ice_thick()
    slide()
    land()
    rock()
