"""Spring tiles and props. Run: /opt/bpy/bin/python art/spring.py

Same build style as winter (art/tiles.py, art/objects.py): low-poly, flat colours from art/palette.json,
pointy-top hexagons of radius 1 m with a `top` property, props with their pivot at the base centre.

Tiles:  tile_land_spring (grass with the last snow), tile_snowbank (snow wall), tile_slush, tile_rotten,
        tile_mud_frozen, tile_mud_soft. Open meltwater reuses tile_water.
Props:  thaw_stone / thaw_stone_on (the sun stone, cold and lit), seed / shrub (before and after it sprouts).
Act 2:  tile_river (open river; chevrons point along +X, the game turns the tile to its flow), river_arrow (the
        same chevrons in crack colour, laid on a frozen river so its flow still reads), log (driftwood raft).
Act 4:  seal (the pup: lies in open water, head to the front), seal_mother (scenery on a rock islet, where the pup
        swims home), sluice (a wooden weir laid on a river tile; the game turns the chevrons with the current).
"""
import math

from common import Builder, export, reset_scene, ring


def jittered(b, r, a):
    return [(x + b.rng.uniform(-a, a), y + b.rng.uniform(-a, a)) for x, y in ring(r)]


def jittered_n(b, r, n, a):
    """A rounder, uneven ring of n points (for soft shapes like the snow dome)."""
    return [(x + b.rng.uniform(-a, a), y + b.rng.uniform(-a, a)) for x, y in ring(r, n=n, start_deg=0.0)]


def land_spring():
    """Spring ground: the same rock body as winter land, a grass top and the last patches of snow."""
    reset_scene()
    b = Builder("tile_land_spring", seed=61)
    top = 0.36
    b.loft(ring(1.0), 0.0, jittered(b, 0.97, 0.025), 0.28, "rock", mat_bottom="rock_dark")
    b.loft(jittered(b, 0.95, 0.025), 0.28, ring(0.92), top, "grass_dark", mat_top="grass")
    for x, y, s in ((0.6, -0.25, 0.13), (-0.58, 0.38, 0.1)):  # melting snow, flat and soft
        b.ico(s, (x, y, top), "snow", sub=1, scale=(1.5, 1.2, 0.35))
    for x, y in ((-0.35, -0.55), (0.45, 0.5), (-0.7, -0.1), (0.15, 0.72)):  # tufts of new grass
        b.cone(0.06, 0.0, 0.11, (x, y, top + 0.05), "grass_dark", segs=4, rot=(0, 0, b.rng.uniform(0, 1)))
    b.ico(0.06, (0.5, 0.42, top + 0.01), "rock", sub=1, scale=(1, 1, 0.7), jitter=0.01)
    return export(b.finish({"top": top}), "tile_land_spring")


def snowbank():
    """Snow wall: a tall, soft, matt mound on a slush base. Clearly not ground: no flat top, no ice shine."""
    reset_scene()
    b = Builder("tile_snowbank", seed=62)
    top = 0.15  # the slush it sits on; nobody stands on a wall
    b.loft(ring(1.0), 0.0, ring(0.97), top, "ice_edge", mat_top="slush")
    # a soft dome of stacked, slightly uneven rings, then two side drifts
    layers = [(0.84, top), (0.8, 0.38), (0.66, 0.62), (0.42, 0.8)]
    rings = [jittered_n(b, r, 12, 0.03) for r, _ in layers]
    for (r0, z0), (r1, z1), p0, p1 in zip(layers, layers[1:], rings, rings[1:]):
        b.loft(p0, z0, p1, z1, "snow")
    b.fan(rings[-1], layers[-1][1], 0.9, "snow")
    b.ico(0.3, (0.45, -0.3, 0.26), "snow", sub=1, scale=(1.0, 1.0, 0.75), jitter=0.02)
    b.ico(0.26, (-0.48, 0.3, 0.24), "snow", sub=1, scale=(1.0, 1.0, 0.75), jitter=0.02)
    return export(b.finish({"top": top}), "tile_snowbank")


def slush():
    """Slush: a snowbank melted to thin-ice strength. Low, lumpy, grey-white, with a little meltwater."""
    reset_scene()
    b = Builder("tile_slush", seed=63)
    top = 0.15
    b.loft(ring(1.0), 0.0, ring(0.98), top, "ice_edge", mat_top="slush")
    for x, y, s in ((0.45, -0.35, 0.16), (-0.5, 0.3, 0.14), (0.1, 0.55, 0.12), (-0.25, -0.5, 0.11)):
        b.ico(s, (x, y, top - 0.02), "snow", sub=1, scale=(1.4, 1.2, 0.35), jitter=0.01)
    b.strip([(-0.45, 0.0), (-0.1, -0.12), (0.3, 0.05)], 0.12, top + 0.003, "water_light")
    return export(b.finish({"top": top}), "tile_slush")


def rotten():
    """Rotten ice: grey, honeycombed and cracked, a little lower than thin ice. Never thick."""
    reset_scene()
    b = Builder("tile_rotten", seed=64)
    top = 0.13
    b.loft(ring(1.0), 0.0, ring(0.98), top, "rotten_crack", mat_top="rotten_ice")
    for pts in ([(-0.6, -0.3), (-0.25, -0.05), (0.1, -0.25), (0.55, 0.05)],
                [(-0.2, 0.6), (-0.05, 0.3), (-0.3, 0.05)],
                [(0.15, -0.6), (0.25, -0.3), (0.5, -0.4)],
                [(0.2, 0.55), (0.35, 0.25), (0.62, 0.3)]):
        b.strip(pts, 0.035, top + 0.003, "rotten_crack")
    for x, y, s in ((0.05, 0.05, 0.09), (-0.45, 0.4, 0.06), (0.45, -0.1, 0.05)):  # holes through to dark water
        b.cone(s, s, 0.01, (x, y, top + 0.002), "water", segs=6)
    return export(b.finish({"top": top}), "tile_rotten")


def mud_frozen():
    """Frozen mud: hard, dark ground with frost in the ruts. Things stand on it like land."""
    reset_scene()
    b = Builder("tile_mud_frozen", seed=65)
    top = 0.34
    b.loft(ring(1.0), 0.0, jittered(b, 0.97, 0.02), 0.27, "rock_dark", mat_bottom="rock_dark")
    b.loft(jittered(b, 0.96, 0.02), 0.27, ring(0.93), top, "mud", mat_top="mud")
    for pts in ([(-0.6, -0.25), (0.6, 0.15)], [(-0.55, 0.15), (0.5, 0.5)], [(-0.4, -0.6), (0.45, -0.3)]):
        b.strip(pts, 0.07, top + 0.003, "mud_frost")
    b.ico(0.08, (0.55, -0.45, top), "snow", sub=1, scale=(1.4, 1.2, 0.35))
    return export(b.finish({"top": top}), "tile_mud_frozen")


def mud_soft():
    """Soft mud: lower, wet and dark, with puddles. A load sinks in a little and is stuck."""
    reset_scene()
    b = Builder("tile_mud_soft", seed=66)
    top = 0.28
    b.loft(ring(1.0), 0.0, jittered(b, 0.97, 0.02), 0.22, "rock_dark", mat_bottom="rock_dark")
    b.loft(jittered(b, 0.96, 0.02), 0.22, ring(0.94), top, "mud", mat_top="mud_wet")
    for x, y, s in ((0.42, -0.35, 0.17), (-0.45, 0.3, 0.14), (0.25, 0.55, 0.1)):
        b.cone(s * 1.2, s * 1.2, 0.01, (x, y, top + 0.003), "water_light", segs=7)
    for x, y in ((-0.2, -0.5), (0.6, 0.15), (-0.62, -0.1)):  # squelchy ridges
        b.ico(0.07, (x, y, top - 0.01), "mud", sub=1, scale=(1.5, 1.0, 0.5), jitter=0.01)
    return export(b.finish({"top": top}), "tile_mud_soft")


def thaw_stone(on):
    """The sun stone: an upright carved disc on a plinth, facing the camera. Cold it is frosted;
    lit, the sun glows gold and the first leaves come up at its foot."""
    reset_scene()
    name = "thaw_stone_on" if on else "thaw_stone"
    b = Builder(name, seed=70 + on)
    b.cone(0.5, 0.44, 0.1, (0, 0, 0.05), "rock_dark", segs=8)
    b.box((0.5, 0.22, 0.1), (0, 0, 0.15), "rock")
    # the disc: a short cylinder turned to face -Y (towards the camera)
    b.cone(0.36, 0.36, 0.14, (0, 0.02, 0.56), "rock", segs=12, rot=(math.pi / 2, 0, 0))
    sun = "sun_gold" if on else "rock_dark"
    b.cone(0.14, 0.14, 0.03, (0, -0.065, 0.56), sun, segs=10, rot=(math.pi / 2, 0, 0))
    for k in range(8):  # rays carved round the sun
        a = k * math.pi / 4
        b.box((0.05, 0.02, 0.12), (0.24 * math.cos(a), -0.06, 0.56 + 0.24 * math.sin(a)),
              "warm_glow" if on else "rock_dark", rot=(0, -a + math.pi / 2, 0))
    if on:
        for x in (-0.28, 0.3, 0.05):
            b.cone(0.07, 0.0, 0.16, (x, -0.22, 0.25), "leaf_green", segs=4, rot=(0.3, 0, b.rng.uniform(0, 1)))
    else:
        b.ico(0.16, (0.0, 0.03, 0.9), "snow", sub=1, scale=(1.6, 0.9, 0.45))
        b.ico(0.1, (0.22, -0.2, 0.2), "snow", sub=1, scale=(1.4, 1.2, 0.4))
    return export(b.finish(), name)


def seed():
    """A seed waiting under the snow: a small mound of earth with a frosted cap and a brown seed."""
    reset_scene()
    b = Builder("seed", seed=72)
    b.ico(0.34, (0, 0, 0.12), "mud", sub=1, scale=(1.2, 1.1, 0.35))
    b.ico(0.2, (0.02, 0.0, 0.2), "snow", sub=1, scale=(1.3, 1.2, 0.35))
    b.ico(0.07, (0.0, -0.13, 0.25), "wood", sub=1, scale=(1.0, 0.8, 1.2))
    b.cone(0.03, 0.0, 0.1, (0.0, -0.13, 0.34), "leaf_green", segs=4)
    return export(b.finish(), "seed")


def shrub():
    """The seed after it sprouts: a leafy birch bush with pink buds. Tall and round so it reads as a wall."""
    reset_scene()
    b = Builder("shrub", seed=73)
    b.ico(0.3, (0, 0, 0.1), "mud", sub=1, scale=(1.2, 1.1, 0.3))
    b.cone(0.05, 0.03, 0.4, (0, 0, 0.3), "birch_bark", segs=6)
    for x, y, z, s in ((0.0, 0.0, 0.72, 0.3), (0.22, -0.08, 0.55, 0.24), (-0.22, 0.06, 0.56, 0.24),
                       (0.04, 0.2, 0.52, 0.2), (-0.05, -0.2, 0.5, 0.2)):
        b.ico(s, (x, y, z), "leaf_green", sub=1, scale=(1, 1, 0.85), jitter=0.025)
    for x, y, z in ((0.15, -0.28, 0.7), (-0.25, -0.2, 0.62), (0.05, -0.18, 0.96)):
        b.ico(0.045, (x, y, z), "bud_pink", sub=1)
    return export(b.finish(), "shrub")


def chevrons(b, z, mat, thick, xs=(-0.38, 0.06, 0.5), arm=0.26):
    """Arrow chevrons pointing along +X: the river's flow, readable at phone size. Each is two flat quads."""
    h = arm * 1.1
    for x in xs:
        b.quad([(x, 0, z), (x - arm, h, z), (x - arm - thick, h, z), (x - thick, 0, z)], mat)
        b.quad([(x, 0, z), (x - thick, 0, z), (x - arm - thick, -h, z), (x - arm, -h, z)], mat)


def river():
    """Open river: like open water, darker in the middle, with foam chevrons along the flow (+X)."""
    reset_scene()
    b = Builder("tile_river", seed=74)
    top = 0.07
    b.loft(ring(1.0), 0.0, ring(0.98), top, "water", mat_top="water")
    for y in (-0.62, 0.62):  # streaks along the banks
        b.strip([(-0.55, y), (0.55, y)], 0.05, top + 0.003, "water_light")
    chevrons(b, top + 0.004, "water_light", 0.16)
    chevrons(b, top + 0.007, "snow", 0.06)
    return export(b.finish({"top": top}), "tile_river")


def river_arrow():
    """The river's flow under the ice: faint chevrons laid on top of a frozen river tile (pivot at its surface)."""
    reset_scene()
    b = Builder("river_arrow", seed=75)
    chevrons(b, 0.004, "ice_crack", 0.1)
    return export(b.finish(), "river_arrow")


def log():
    """Driftwood: two barked logs lashed together, lying along X. Light like a crate; afloat it is a bridge,
    so it has a flat-ish top the keeper stands on (`top`)."""
    reset_scene()
    b = Builder("log", seed=76)
    r, length = 0.19, 1.2
    for y in (-0.19, 0.19):
        z = r
        b.cone(r, r * 0.94, length, (0, y, z), "wood", segs=7, rot=(0, math.pi / 2, 0))
        for x in (-length / 2 - 0.005, length / 2 + 0.005):  # cut ends with pale wood
            b.cone(r * 0.82, r * 0.82, 0.01, (x, y, z), "rope", segs=7, rot=(0, math.pi / 2, 0))
        b.box((0.16, 0.05, 0.03), (b.rng.uniform(-0.3, 0.3), y, 2 * r - 0.01), "wood_dark")  # a knot
    for x in (-0.35, 0.35):  # rope lashings
        b.box((0.06, 0.8, 0.05), (x, 0, 2 * r - 0.02), "rope")
    b.cone(0.03, 0.01, 0.25, (0.2, -0.36, r + 0.05), "wood_dark", segs=4, rot=(0.9, 0, 0.4))  # a broken branch
    return export(b.finish({"top": 2 * r}), "log")


def seal_body(b, k, z0):
    """A seal lying along Y with its head to the front (-Y), scaled by k. Pivot at the base centre."""
    b.sphere(0.32 * k, (0, 0.05 * k, z0 + 0.24 * k), "seal_grey", segs=(8, 5), scale=(0.95, 1.55, 0.75))
    b.sphere(0.27 * k, (0, 0.02 * k, z0 + 0.17 * k), "seal_belly", segs=(6, 4), scale=(0.9, 1.5, 0.55))
    for x, y, s in ((0.12, 0.12, 0.05), (-0.08, 0.34, 0.045)):  # dark spots on the back
        b.sphere(s * k, (x * k, y * k, z0 + 0.45 * k), "seal_dark", segs=(5, 3), scale=(1, 1, 0.4))
    hz = z0 + 0.42 * k
    b.sphere(0.21 * k, (0, -0.42 * k, hz), "seal_grey", segs=(8, 5), scale=(1, 0.95, 0.9))
    b.sphere(0.09 * k, (0, -0.58 * k, hz - 0.05 * k), "seal_belly", segs=(6, 4), scale=(1.2, 0.8, 0.8))  # muzzle
    b.sphere(0.03 * k, (0, -0.665 * k, hz - 0.02 * k), "iron", segs=(4, 3))  # nose
    for x in (-0.09, 0.09):
        b.sphere(0.045 * k, (x * k, -0.56 * k, hz + 0.06 * k), "iron", segs=(5, 3))  # big dark eyes
    for x in (-0.3, 0.3):  # fore flippers
        b.sphere(0.1 * k, (x * k, -0.12 * k, z0 + 0.1 * k), "seal_dark", segs=(5, 3), scale=(1.4, 0.7, 0.35))
    for x in (-0.09, 0.09):  # hind flippers
        b.sphere(0.1 * k, (x * k, 0.6 * k, z0 + 0.12 * k), "seal_dark", segs=(5, 3), scale=(0.6, 1.3, 0.3))


def seal():
    """The seal pup: small, round, pale grey with big eyes. It lives in open water; the game sinks it a little."""
    reset_scene()
    b = Builder("seal", seed=81)
    seal_body(b, 0.85, 0.0)
    return export(b.finish(), "seal")


def seal_mother():
    """The mother seal, as scenery: a bigger, darker seal lying on a slab of ice at the shore."""
    reset_scene()
    b = Builder("seal_mother", seed=82)
    b.loft(ring(0.7), 0.0, ring(0.66), 0.06, "ice_edge", mat_top="ice_thick")
    seal_body(b, 1.25, 0.06)
    return export(b.finish(), "seal_mother")


def sluice():
    """A sluice: a low wooden weir with two posts, laid across a river tile (pivot at the water's surface).
    The game turns the tile's chevrons to show which way the current runs now."""
    reset_scene()
    b = Builder("sluice", seed=83)
    for x in (-0.62, 0.62):
        b.cone(0.07, 0.06, 0.42, (x, 0.0, 0.21), "wood_dark", segs=6)
        b.cone(0.075, 0.075, 0.03, (x, 0.0, 0.43), "rope", segs=6)
    b.box((1.2, 0.08, 0.1), (0, 0.0, 0.3), "wood")  # the gate board, raised
    b.box((1.2, 0.05, 0.04), (0, 0.0, 0.36), "rope")
    b.box((0.08, 0.36, 0.06), (0.0, 0.0, 0.34), "wood_dark")  # the handle that turns it
    return export(b.finish(), "sluice")


if __name__ == "__main__":
    river()
    river_arrow()
    log()
    land_spring()
    snowbank()
    slush()
    rotten()
    mud_frozen()
    mud_soft()
    thaw_stone(False)
    thaw_stone(True)
    seed()
    shrub()
    seal()
    seal_mother()
    sluice()
