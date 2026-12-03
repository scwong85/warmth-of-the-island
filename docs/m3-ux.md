# Milestone 3 UX: making the game self-explanatory

Playtest feedback: players did not know who they control, what the goal is, what each action does, or what take/give warmth mean, and "Can't do that" explained nothing.

## What changed
- **Tutorial** (8 steps, `src/ui/tutorial.ts`): names the keeper, stove and goal, then walks the player through Walk, Take warmth and Give warmth by having them do each one on a glowing tile. Only the prescribed input is accepted; anything else gets a hint. Shown on first visit (remembered in localStorage), replay with the Tutorial button, Skip resets the level. A test checks the script is playable and the level stays winnable.
- **Labels on the board**: "You", "Stove", "Goal" tags at the start.
- **Action chips**: every neighbouring tile shows what a tap does there: Walk, Push, Take -> thick ice, Give -> open water, or a grey cross.
- **Walk / Warmth control**: two labelled segments; the Warmth one says "take" or "give" depending on whether the stone is full.
- **Specific refusals**: `explainRefusal` (rules, agrees with `step` in a 150-run fuzz test) gives a reason; shown in a red bubble at the tile, in the left card, and as a red tile flash.
- **Hint**: outside the tutorial the left card gives advice for the current position (`hintFor`).

## Checks
`npm test` (100 tests), `npm run typecheck`, `npm run screenshot` (updated: tutorial by taps on two phones, refusal bubble, chips). Screenshots: previews/m3-*.png.

## Follow-ups
- Tapping your own tile says so instead of "too far". Take/give is spelled out as step 1 / step 2 in the stone line and hints.
- Warmth animation: an orb flies from the tile to you on take and from you to the tile on give, with a "colder"/"warmer" label.
- Music: generated loop (Am-F-C-G pad, music-box melody), ~58 s, off until first tap, mute button next to Tutorial, choice remembered.
