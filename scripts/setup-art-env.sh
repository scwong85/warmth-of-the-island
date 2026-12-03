#!/bin/bash
# Installs Blender as the Python module `bpy` into /opt/bpy. Idempotent.
set -euo pipefail
PKGS="libgl1 libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6"
if ! dpkg -s $PKGS >/dev/null 2>&1; then
  apt-get update
  apt-get install -y $PKGS
fi
[ -x /opt/bpy/bin/python ] || uv venv /opt/bpy --python 3.11
uv pip install --python /opt/bpy/bin/python bpy==4.5.13
/opt/bpy/bin/python -c "import bpy; print('bpy', bpy.app.version_string)"
