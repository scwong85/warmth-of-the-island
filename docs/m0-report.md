# Milestone 0 report: environment test

## Result: passed

A cloud session can script Blender with `bpy`, export GLB and render a PNG, with no connector and no allowlist changes.

| Check | Result |
| --- | --- |
| OS | Ubuntu 24.04.5, 4 CPUs, 15 GB RAM |
| Python | 3.11.18, 3.12.3 (`/usr/bin`), 3.13.18 (`/usr/local/bin`, default) |
| apt libraries from draft script | all 7 already installed |
| `uv venv /opt/bpy --python 3.11` | works, uses system 3.11 |
| `bpy==4.5.13` from PyPI | installs, `import bpy` prints `4.5.13 LTS` |
| GLB export | `public/assets/tile_water.glb`, 2 KB, 20 triangles (budget 200), material `water` |
| Determinism | two exports give identical md5 |
| Re-import | 1 mesh, 20 triangles, materials `['water']` |
| Cycles CPU render | 640x480, 32 samples, about 2 s |

## What failed or surprised

- Nothing failed. The draft script ran as written.
- The first `bpy` install was almost instant, so PyPI wheels were probably cached by the proxy. I could not measure a truly cold install, so the "under five minutes" target is unverified.
- The first preview was washed out because Blender defaults to AgX tone mapping. `render_preview.py` now sets the Standard view transform.
- Not tested: loading the GLB in three.js (no web code exists yet), and `download.blender.org` (not needed).

## Files added

- `scripts/setup-art-env.sh`: idempotent setup, skips apt when libraries exist.
- `art/hex_tile.py`: pointy-top hex prism, radius 1 m, height 0.2 m, pivot at base centre, flat material.
- `art/render_preview.py`: GLB to PNG preview, Cycles CPU.
- `public/assets/tile_water.glb`, `previews/tile_water.png`.

## Proposed setup script changes

Already applied in `scripts/setup-art-env.sh`: skip apt if libraries are present, add `pipefail`, make venv creation idempotent. To use it, set it as the environment's setup script (it runs as root) so `/opt/bpy` is cached. Add a Node install step in milestone 1.

## Proposed CLAUDE.md (not yet added)

```markdown
# Warmth of the Islands

Cozy Nordic hex puzzle game in the browser. Design: docs/design.md.
Work one milestone at a time; stop and ask for approval at the end of each.

## Commands
- Set up Blender: `scripts/setup-art-env.sh` (installs bpy 4.5.13 into /opt/bpy)
- Export an asset: `/opt/bpy/bin/python art/<script>.py`
- Render a preview: `/opt/bpy/bin/python art/render_preview.py <in.glb> <out.png>`
- Later: `npm test`, `npm run dev`

## Art conventions
- Every model comes from a script in art/. Never commit hand-edited GLBs.
- 1 unit = 1 m, tile radius 1 m, pivot at base centre, apply transforms before export.
- Flat colour materials with fixed names, no image textures. Fixed random seeds.
- Triangle budgets: tile 200, prop 500, building 1,500.
- Previews use Cycles on CPU with the Standard view transform.

## Code rules
- src/rules/ is pure TypeScript: no three.js or DOM imports.
- Levels are JSON in levels/ using hex axial coordinates.
```

## Next

Milestone 1, the rules engine (winter only), starts once you accept this.
