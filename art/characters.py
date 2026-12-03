"""Characters built from simple shapes, no skeleton. Run: /opt/bpy/bin/python art/characters.py"""
from common import Builder, export, reset_scene


def keeper():
    reset_scene()
    b = Builder("keeper", seed=31)
    # boots and legs
    for sx in (-1, 1):
        b.box((0.09, 0.14, 0.07), (sx * 0.08, -0.02, 0.035), "leather")
        b.cone(0.045, 0.045, 0.12, (sx * 0.08, 0.0, 0.13), "cloth_teal", segs=6)
    # long coat as a tapered cone
    b.cone(0.25, 0.15, 0.40, (0, 0, 0.39), "coat_orange", segs=8)
    b.cone(0.255, 0.255, 0.03, (0, 0, 0.215), "cloth_cream", segs=8)  # hem trim
    # arms and mittens
    for sx in (-1, 1):
        b.cone(0.045, 0.04, 0.26, (sx * 0.19, 0.0, 0.48), "coat_orange", segs=6, rot=(0, sx * 0.25, 0))
        b.sphere(0.05, (sx * 0.235, -0.01, 0.34), "cloth_cream", segs=(6, 4))
    # scarf with a tail down the back
    b.cone(0.135, 0.135, 0.07, (0, 0, 0.60), "cloth_teal", segs=8)
    b.box((0.07, 0.03, 0.18), (0.06, 0.12, 0.52), "cloth_teal", rot=(0.15, 0, 0))
    # head, face and knitted cap with a pompom
    b.sphere(0.135, (0, 0, 0.74), "skin", segs=(8, 5))
    for sx in (-1, 1):
        b.sphere(0.017, (sx * 0.05, -0.125, 0.75), "iron", segs=(4, 3))
    b.sphere(0.02, (0, -0.135, 0.725), "coat_orange", segs=(4, 3))  # red nose
    b.cone(0.145, 0.10, 0.10, (0, 0, 0.82), "cloth_teal", segs=8)
    b.cone(0.10, 0.0, 0.10, (0, 0, 0.92), "cloth_teal", segs=8)
    b.cone(0.150, 0.150, 0.03, (0, 0, 0.775), "cloth_cream", segs=8)  # cap band
    b.sphere(0.04, (0, 0, 0.98), "cloth_cream", segs=(6, 4))
    return export(b.finish(scale=0.8), "keeper")


if __name__ == "__main__":
    keeper()
