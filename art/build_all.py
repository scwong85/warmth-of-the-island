"""Regenerate every asset. Run: /opt/bpy/bin/python art/build_all.py"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
for script in ("tiles.py", "objects.py", "characters.py", "buildings.py", "nature.py", "spring.py"):
    out = subprocess.run([sys.executable, os.path.join(HERE, script)], capture_output=True, text=True, cwd=HERE)
    print("\n".join(l for l in out.stdout.splitlines() if "tris" in l))
    if out.returncode != 0:
        print(out.stderr[-2000:])
        sys.exit(out.returncode)
