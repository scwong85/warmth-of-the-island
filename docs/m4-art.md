# Milestone 4 report: first art set

Status: modelled and wired into the game on the dev branch. Not merged to `main`, so the playtest build is unchanged.

## What was made

All models are scripts in `art/` using Blender (`bpy`) and export to `public/assets/*.glb`. Flat colours only, from `art/palette.json`. Review sheet: `previews/art_set.png`.

| Asset | Triangles (budget) | Notes |
| --- | --- | --- |
| tile_water | 28 (200) | Dark blue, low, with broken ripple lines |
| tile_ice_thin | 28 (200) | Light blue, low, dark crack lines. Carries the keeper only |
| tile_ice_thick | 54 (200) | Pale blue-white, tall, chamfered and faceted. Carries the stove |
| tile_land | 132 (200) | Snowy shore on grey rock |
| tile_rock | 144 (200) | Bare rock islet with snow patches, scenery only |
| stove | 216 (500) | Cast iron, lit door window, short chimney |
| sled | 228 (500) | Wooden runners with curled fronts, planks, tow rope |
| warmstone | 80 (500) | Glowing orange pebble, emissive |
| keeper | 490 (500) | Orange coat, teal knit cap and scarf, no skeleton |
| cottage | 348 (1,500) | Red walls, white trim, snowy roof, lit windows, woodpile |
| pine | 104 (500) | Snow on each tier |
| birch | 136 (500) | `birch_leaf` colour is swapped in winter |

Water, thin ice and thick ice differ in colour, thickness and pattern, so they stay readable at phone size.

## In the game

- Water tiles hold all three looks and show the right one. The tile bounces when the ice changes.
- The keeper turns towards where they walk. The warmstone floats above them when carried, with a warm light.
- The stove rides on the sled. Soft blob shadows ground the keeper and the stove.
- Level files can list `scenery` (cottage, pine, birch). Each sits on a rock islet off the board. The loader rejects scenery on a game tile, and a test checks it does not change the solution.
- The canvas is transparent, so a backdrop image can be set on `#app` in `index.html`.

## Checks

- `tests/assets.test.ts` reads each GLB and checks: file exists, triangle budget, only palette material names, pivot on the base, tiles are pointy-top hexagons of radius 1 m, and `top` heights rise from water to thin to thick ice.
- The Playwright playthroughs (desktop and two landscape phones) still pass with the real models.

## Decisions to review

- The model hex radius is 1 m. The game scales tiles to 0.96 for a thin gap.
- Tile heights come from each model's `top` property. The land top is 0.36 m and thick ice is 0.40 m.
- Characters use the 500-triangle prop budget. The keeper is at 490.

## Not made yet

Grandmother, sauna, jetty, rowboat (needed for later levels and summer), and summer or autumn colour swaps beyond the birch. The keeper has no animation beyond turning and a small hop on the warmstone.

## Limits

Looks were judged from Cycles renders and headless-browser screenshots in software rendering. Colours and lighting on a real phone screen are unchecked.
