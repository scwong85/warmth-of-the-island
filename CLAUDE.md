# Warmth of the Islands

Cozy Nordic hex puzzle game in the browser. Design: docs/design.md. Status: docs/m0-report.md, docs/m1-report.md, docs/m2-report.md. Playtest: docs/playtest.md.
Work one milestone at a time; stop and ask for approval at the end of each.

## Commands
- Tests: `npm test` (Vitest). Typecheck: `npm run typecheck`.
- Run the game: `npm run dev` (Vite). Static build: `npm run build`.
- Browser check: `npm run screenshot` plays level 1 headless with Playwright (desktop keyboard + mouse, and landscape phones by tapping only), asserts the UI, and writes previews/m2-*.png. The page exposes a `window.__game` test hook only with `?test` in the URL.
- Deploy: .github/workflows/pages.yml builds and publishes to GitHub Pages on every push to `main` (needs Settings > Pages > Source: GitHub Actions).
- Solve a level: `npm run solve -- levels/level1.json` (prints the shortest solution).
- Set up Blender: `scripts/setup-art-env.sh` (installs bpy 4.5.13 into /opt/bpy).
- Export an asset: `/opt/bpy/bin/python art/<script>.py`
- Render a preview: `/opt/bpy/bin/python art/render_preview.py <in.glb> <out.png>`

## Code rules
- src/rules/ is pure TypeScript: no three.js or DOM imports. `step(level, state, action)` returns a new state or null; never mutate state.
- Warmth is conserved: all offsets plus the carried unit sum to 0. Tests check this on every level and on random play.
- Levels are JSON in levels/ using hex axial coordinates. `loadLevel` rejects files that break the invariant.
- src/render/ (three.js) and src/ui/ (input, session/undo) may use the DOM; they only read rules state through `Session`. Game logic that can be tested without a browser belongs in src/ui/session.ts or src/rules/.
- Every level must have a solver test. Imports use explicit `.ts` extensions.

## UI rules
- Landscape on phones; portrait shows a rotate prompt. Touch targets are at least 44px. Keep the board clear of the HUD panels (`fitBoard` in src/main.ts); the browser check fails if a tile is covered.
- Touch has a Walk/Warmth mode button; desktop keeps right-click and Shift+key.

## Art conventions
- Every model comes from a script in art/. Never commit hand-edited GLBs.
- 1 unit = 1 m, tile radius 1 m, pivot at base centre, apply transforms before export.
- Flat colour materials with fixed names, no image textures. Fixed random seeds.
- Triangle budgets: tile 200, prop 500, building 1,500.
- Previews use Cycles on CPU with the Standard view transform.
