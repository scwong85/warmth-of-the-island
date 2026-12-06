# Warmth of the Islands

Cozy Nordic hex puzzle game in the browser. Design: docs/design.md. Status: docs/m0-report.md, docs/m1-report.md, docs/m2-report.md. Playtest: docs/playtest.md. UX/tutorial: docs/m3-ux.md. Levels: docs/levels.md. Screens: docs/m3-ux.md. Art: docs/m4-art.md. Backdrop brief: docs/background-brief.md. Planned next: docs/plan-multi-warmth.md (two-warmth stone and the drag gestures; hold timing was dropped).
Work one milestone at a time; stop and ask for approval at the end of each.

## Commands
- Tests: `npm test` (Vitest). Typecheck: `npm run typecheck`. Level difficulty targets (slow, minutes per big board): `npm run test:levels`.
- Run the game: `npm run dev` (Vite). Static build: `npm run build`.
- Browser check: `npm run screenshot` builds the site, serves `dist/` under the same sub-path as GitHub Pages, and plays level 1 headless with Playwright (desktop keyboard + mouse, and landscape phones by tapping only), asserts the UI, and writes previews/m3-*.png. The page exposes a `window.__game` test hook only with `?test` in the URL.
- Installable app (PWA): public/manifest.webmanifest, public/sw.js (network-first pages, cache-first assets, a `warm` message caches the first visit), icons in public/icons made by `node scripts/make-icons.cjs` from icon.svg. The worker registers only in production and never with `?test`. Bump `CACHE` in sw.js if cached file names ever stop being safe to reuse.
- Deploy: .github/workflows/pages.yml builds and publishes to GitHub Pages on every push to `main`. Required repo settings (the sandbox cannot change them): Settings > Pages > Source = GitHub Actions (NOT "Deploy from a branch", which serves the unbuilt source and gives a page whose buttons do nothing), and Settings > Environments > github-pages > Deployment branches must allow `main`. Failed deploy? Read the job annotations: `gh api repos/<owner>/<repo>/check-runs/<job id>/annotations`, then re-run with `gh api -X POST repos/<owner>/<repo>/actions/runs/<run id>/rerun-failed-jobs`.
- Solve a level: `npm run solve -- levels/level1.json` (prints the shortest solution).
- Regenerate the music loop: `python3 scripts/make-music.py` (numpy + ffmpeg, fixed seed, writes public/assets/music_winter.mp3). Playback and mute live in src/ui/music.ts; it starts on the first tap.
- Regenerate all models: `/opt/bpy/bin/python art/build_all.py` (writes public/assets/*.glb). Review sheet: `/opt/bpy/bin/python art/lineup.py` (writes previews/art_set.png).
- Set up Blender: `scripts/setup-art-env.sh` (installs bpy 4.5.13 into /opt/bpy).
- Export one family: `/opt/bpy/bin/python art/<tiles|objects|characters|buildings|nature>.py`
- Render a preview: `/opt/bpy/bin/python art/render_preview.py <in.glb> <out.png>`

## Code rules
- src/rules/ is pure TypeScript: no three.js or DOM imports. `step(level, state, action)` returns a new state or null; never mutate state.
- Objects: `stove` (heavy: thick ice only) and `crate` (light: thin ice too). A level has `goal` or `goals` (one ring per object, all must be filled). Preset tile `offset`s must still sum to 0.
- Tile kinds: `land`, `water`, `rock` (boulder: nothing enters), `plate` (opens gates while every plate has an object on it; the keeper does not press it), `hearth` (solid ground that starts cold at offset -1 or -2; give it warmth until it reaches 0 to light it; it cannot be taken from; a gate also needs every hearth lit) and `gate` (blocks like rock until open; needs a plate or a hearth). Goals must be on land or a plate. Offsets must still sum to 0, so a hearth is balanced by open-water tiles (+1) that act as the supply.
- `slide` (polished ice): solid ground like land; the keeper walks on it normally. An object pushed onto it keeps sliding in the push direction until the next tile is missing, rock, a closed gate, another object, the keeper's old tile, or can't carry it; it may slide off onto the shore. `slideEnd` in game.ts. A slide cannot be a goal or carry an offset. Slide levels use a goals-left heuristic in the solver.
- `deep` (deep pond): a water tile (stored as `water` with `Level.depth` 3) whose offset runs -3..+3, so it can take or give three warmth; ringed with pips in the renderer. Use capacity 3. The deep act (slots 23 to 27) and the last two levels need it (their shortest solution takes a deep tile past -1..1, tested).
- Solver: `solve` is A* over macro moves (walk + push/take/give), so big boards work; `solveBfs` is the slow reference. `npm run analyze -- levels/levelN.json` reports par, number of shortest plans and which first moves ruin the level. Later levels must be hard to think through, not just long: few shortest plans, at least 3 legal first moves and a dead-end first move (`npm run test:levels`, known misses listed there). Level ids are not slot numbers: kept levels keep their id so saved best scores survive; play order is `src/levels.ts`.
- Warmth is conserved: all offsets plus the carried unit sum to 0. Tests check this on every level and on random play.
- Levels are JSON in levels/ using hex axial coordinates. `loadLevel` rejects files that break the invariant.
- src/render/ (three.js) and src/ui/ (input, session/undo) may use the DOM; they only read rules state through `Session`. Game logic that can be tested without a browser belongs in src/ui/session.ts or src/rules/.
- Every level must have a solver test. Imports use explicit `.ts` extensions.

## UI rules
- Landscape on phones; portrait shows a rotate prompt. Touch targets are at least 44px. Keep the board clear of the HUD panels (`fitBoard` in src/main.ts); the browser check fails if a tile is covered.
- Warm actions are explicit: take and give are separate intents (`Session.take/give`); `act()` in src/main.ts takes `move|take|give` (`transfer` only for the classic one-warmth button). Mouse (strict, even on one-warmth levels): left-click walks or pushes, right-click takes, middle-click gives, right-button drag of a tile toward the keeper takes, right-button drag from the keeper onto a tile gives. Keyboard: key walks, Shift+key takes, Alt+key gives (unverified against every browser's Alt shortcuts). Touch (`Input` "hold", the default on phones, shown as "Tap + drag" in Options): tap walks or pushes; drag a tile toward the keeper takes (fires on release after 24 px along the tile-to-keeper line, drag back cancels), and to give you press the keeper and drag onto the neighbouring tile (`dragDirection`, within about 26 degrees of a tile); a pill shows the result. There is deliberately no press-and-hold: the timing was easy to misjudge, so a press never depends on how long it lasts. `PressGesture` in src/ui/pointer.ts is the tested state machine. The classic Walk/Warmth buttons (`Input` "touch", Options > Touch controls) split into Take and Give when the stone capacity is above 1. Test-only `?test&capacity=N` overrides the stone size. The UI follows the last pointer type (`body[data-input]`).
- Screens: title (`#splash`, loading bar, Play), level menu (`#menu`, chapters from src/chapters.ts), game, and an options modal, switched with `body[data-screen]`. Saved progress, best scores, tutorial flags and volume live in src/ui/progress.ts (tested, storage-failure safe). `?level=N` skips the title and menu.
- Adding a level: put `levels/levelN.json`, register it in `src/levels.ts`, give it a `par` (its shortest solution, checked by tests/levels.test.ts), list it in a chapter in src/chapters.ts, and add a note in docs/levels.md. The win card must not appear under the finger on the last tap (it is delayed 700 ms).
- Every refusal must say why (`explainRefusal` + `src/ui/messages.ts`); never show a bare "can't do that". Tutorial steps live in `src/ui/tutorial.ts` and are tested.

## Art conventions
- Every model comes from a script in art/. Never commit hand-edited GLBs.
- 1 unit = 1 m, tile radius 1 m, pivot at base centre, apply transforms before export.
- Flat colour materials with fixed names, no image textures. Fixed random seeds.
- Triangle budgets: tile 200, prop 500, building 1,500.
- Previews use Cycles on CPU with the Standard view transform.
- Shared helpers and the colour palette are in art/common.py and art/palette.json. Materials must use palette names; `tests/assets.test.ts` checks budgets, names, pivots and `top` heights from the GLB files in `npm test`.
- The front of a model faces Blender -Y (glTF +Z, towards the camera). Tiles and the sled carry a custom property `top`: the surface height things stand on. The game reads it, so never hard-code tile heights.
- Branches: `main` is what GitHub Pages serves and what playtesters see. Do art and feature work on the dev branch and merge to `main` only when the user says so.
