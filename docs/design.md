# Warmth of the Islands: Design and Implementation

Dec 3, 2026 · @Swee

Build a cozy Nordic puzzle game in the browser, with all models scripted in Blender. A Claude Code cloud session should be able to do both, so a local Blender install is optional. That is untested, and milestone 0 checks it first.

## Overview

You keep a small lake archipelago and grant islanders' wishes by moving warmth and turning the seasons. The working title is *Warmth of the Islands*.

**First version (assumed scope):**

- Single player, desktop browser, mouse and keyboard
- Hex grid, turn based, scripted rules instead of physics simulation
- Winter and summer first, with five levels; spring and autumn later
- Not included: accounts, server, mobile controls, level editor

## Game design

Warmth is only moved, never created, and the islands remember what you did. These rules are a starting draft to test on paper.

### Warmth

- Each water tile has a temperature = season base + its own offset.
- The base is 0 in winter and 1 in the other seasons. Offsets range from -1 to +1.
- You carry a warmstone holding 0 or 1 unit. Taking from an adjacent tile lowers its offset by 1; giving raises it by 1.
- All offsets plus the carried unit always sum to zero.

| Temperature | Tile | Carries |
| --- | --- | --- |
| -1 or lower | Thick ice | You and heavy objects |
| 0 | Thin ice (a floe outside winter) | You only |
| 1 or higher | Open water | Floating objects and boats |

### Seasons

Seasons turn only forward, at a season stone. Objects and offsets persist.

| Season | Special rule | Added in |
| --- | --- | --- |
| Winter | Walk and sled on ice | Version 1 |
| Summer | Boats and rafts float | Version 1 |
| Spring | Currents move floes and logs one tile per turn | Later |
| Autumn | Wind pushes sails and leaf piles | Later |

### Level 1: Grandmother's Stove

Sled an iron stove across a three-tile strait in winter. Three bay tiles lie next to your shore.

1. Take warmth from the first strait tile, making thick ice.
2. Give it to a bay tile, which opens to water.
3. Repeat for the other two strait tiles.
4. Push the stove across.

### Levels 2 to 5 (outlines)

2. The bay tiles you open decide where a boat can get out.
3. Winter and summer: freeze a raft exactly where you need it later.
4. A limited number of dump tiles, so the order of transfers matters.
5. Two wishes that need conflicting warmth, solved across a season turn.

Undo and restart are always available, so mistakes stay cozy.

## Technical architecture

Keep the rules as pure TypeScript with no rendering code, so they can be tested and solved automatically.

| Part | Choice | Why |
| --- | --- | --- |
| Language and build | TypeScript, Vite | Fast, static output |
| Rendering | three.js, fixed angled camera | All code, loads GLB |
| Rules | Pure functions: state + action → new state | Undo and testing are simple |
| Levels | JSON files with hex axial coordinates | Easy to edit and diff |
| Tests | Vitest, plus a breadth-first level solver | Proves each level is solvable |
| Visual checks | Playwright screenshots | Lets Claude see its changes |
| Hosting | Any static host | No backend |

Godot is a reasonable alternative, but a web stack is simpler to build and check in a cloud session.

```
art/        Blender Python scripts, one per asset family
public/assets/  exported .glb files
src/rules/  grid, warmth, seasons, objects
src/render/ three.js scene, materials, animation
src/ui/     input, undo, season stone
levels/     level JSON
tests/      rule and solver tests
docs/       this design, decisions
CLAUDE.md   conventions and commands
```

## Art pipeline

Every model comes from a committed Python script, so assets can be regenerated and reviewed as code.

`art/*.py` → run headless with `bpy` → `public/assets/*.glb` → preview PNG → your review

**Conventions:**

- 1 Blender unit = 1 m; hex tile radius = 1 m
- Pivot at base centre; apply transforms before export
- Flat colour materials with fixed names (`snow`, `birch_leaf`, `red_ochre`), no image textures
- Seasons swap material colours in the game; only a few meshes differ
- Starting triangle budgets: tile 200, prop 500, building 1,500
- Fixed random seeds, so reruns give the same shapes

| First assets | Notes |
| --- | --- |
| Hex tiles: water, thin ice, thick ice, rock, shore | Ice types must read clearly apart |
| Stove, sled, warmstone | Gameplay objects |
| Cottage, sauna, jetty, rowboat | Red walls, white trim |
| Birch, pine, snow cap | Seasonal variants |
| Keeper and grandmother | Simple shapes, no skeleton at first |

Render previews with Cycles on the CPU. EEVEE needs graphics support that a headless machine may lack.

## Setup: cloud or local

Start in the cloud, using Blender as the Python module `bpy` from PyPI. You need a GitHub repository connected to Claude Code, and no other connector.

**What the documentation says:**

- Cloud sessions run [Ubuntu 24.04 with 4 vCPUs, 16 GB RAM and 30 GB disk](https://code.claude.com/docs/en/cloud-environments.md). Setup scripts run as root.
- The default network level allows PyPI, npm and Ubuntu packages. I did not find `download.blender.org` on the allowlist.
- [bpy 4.5.13](https://pypi.org/project/bpy/4.5.13/) needs Python 3.11. The [latest bpy, 5.3.0](https://pypi.org/project/bpy/), needs Python 3.13.
- Ubuntu's own package is the older [Blender 4.0.2](https://packages.ubuntu.com/ja/noble/blender).

**Draft setup script (not yet run):**

```bash
#!/bin/bash
set -e
apt-get update
apt-get install -y libgl1 libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6
uv venv /opt/bpy --python 3.11
uv pip install --python /opt/bpy/bin/python bpy==4.5.13
/opt/bpy/bin/python -c "import bpy; print(bpy.app.version_string)"
```

Keep it under about five minutes so the environment gets cached. The main uncertainty is whether `uv` can obtain Python 3.11 there.

**Fallbacks, in order:**

1. Add `download.blender.org` to the allowed domains and install the official Linux build.
2. Use `apt install blender` (4.0.2).
3. Run the scripts locally and commit the `.glb` files.

| Task | Cloud | Local |
| --- | --- | --- |
| Scripted modelling and GLB export | Yes (to verify) | Yes |
| Still previews | CPU only | Faster with a GPU |
| Interactive modelling in the Blender window | No | Yes |
| Feel of controls and animation | Limited to screenshots | Yes |

**Optional local Blender connector:** the [official tutorial](https://academy.claude.com/tutorials/using-the-blender-connector-in-claude) lists Blender 4.2 or later, running on the same machine as Claude. It says Claude Code works too. It is useful for hand-tuning the characters, not needed for the pipeline.

## Milestones

Each milestone ends with something you can check yourself, and the next starts only after you accept it.

| # | Build | Done when |
| --- | --- | --- |
| 0 | Environment test | A script exports one hex tile to GLB and renders a PNG |
| 1 | Rules engine, winter only | Tests pass; solver finds a solution to level 1; warmth always sums to zero |
| 2 | Grey-box playable | Level 1 is playable in the browser with undo and restart |
| 3 | Playtest | At least 2 people finish level 1 without help and want another |
| 4 | First art set | Tiles, stove, sled and cottage replace grey boxes |
| 5 | Summer and levels 2 to 5 | Solver passes on all five |
| 6 | Polish and publish | Sound, snow effects, static site online |

Milestone 3 is the decision point. If the puzzle is not fun in grey boxes, change the rules before making more art.

## Risks and open questions

| Risk | Response |
| --- | --- |
| `bpy` does not install in the cloud | Fallbacks in the setup section |
| Puzzles too shallow or too fiddly | Paper test and solver; check shortest solution length |
| Level 1 only repeats one move | Treat it as a tutorial; add the trade-off in level 2 |
| Ice states hard to tell apart | Different colour, thickness and pattern |
| Scripted characters look stiff | Hand-tune locally |
| Scope grows with four seasons | Ship winter and summer first |

- [ ] Is browser the target platform?
- [ ] Final name?
- [ ] Should warmth also affect land objects, such as stoves and bushes?

## Kickoff prompt for Claude Code

Export this doc as Markdown, save it as `docs/design.md` in a new repository, then send:

```
Read docs/design.md. Do milestone 0 only.
Check which Python versions are available, try the setup script,
and report what failed. Then export one hex tile to GLB and render
a preview PNG. Propose a CLAUDE.md and setup script changes.
Show me your plan before writing code, and stop after milestone 0.
```
