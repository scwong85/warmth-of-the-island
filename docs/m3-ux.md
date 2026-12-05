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

## Desktop controls and level 2
- Mouse: left-click always walks or pushes, right-click always takes or gives. No Walk/Warmth switch on desktop; a legend replaces it and each neighbouring tile shows both actions (`L` and `R` badges). The mouse tutorial has no Warmth-button step. Touch keeps the switch.
- Level 2 added, with a level arrows row in the info panel and a Next level button on the win card (see docs/levels.md).
- The win card now appears 700 ms after the last move: on a phone it used to land under the finger and the tap pressed one of its buttons.

## Title, level menu and options
- **Title screen**: shows at once with a loading bar fed by the model loader; Play is disabled until everything is loaded. Play is also the first tap, so music can start.
- **Level menu**: chapters (Winter with levels 1 and 2, Summer shown as coming soon). Locked levels say what opens them. Cards show your best move count and a star when you matched the shortest solution (`par` in the level JSON). The in-game panel has a menu button and an options button; Escape goes back one screen.
- **Options**: music on/off, volume, show tutorials again, erase progress (needs a second tap), and a controls cheat sheet. On phones the card is a two-column grid so Done stays on screen.
- **Progress** (src/ui/progress.ts): unlocked level, last level, best scores, tutorial flags, volume. Every read and write is guarded and falls back to memory when storage is blocked.

## Stored-warmth glow
When the keeper holds warmth they glow: a coloured aura round the body, a pool of light on the ground and a floating warmstone. The glow fades in on a take and out on a give. The colour and size follow the amount stored (1 amber, 2 orange, 3 white-hot, with that many stones circling the head), so levels with a bigger stone can show the level at a glance. Code: `BoardView.frame` in src/render/board.ts (`GLOW_COLORS`).

## Install and offline
The game is an installable web app (Chrome/Edge/Android: browser install option or Options > Install; iPhone/iPad: Share > Add to Home Screen). After one online visit it also runs offline. Progress is kept in localStorage as before. Unlocks are derived from finished levels, so levels added later open for players who already finished the previous last level.

## Touch controls: tap and hold
Research on our own levels (optimal solutions of levels 1 to 10, 233 actions): the Walk/Warmth switch cost 74 extra taps, and 49 of 52 warmth actions target a tile the keeper could also walk onto, so the game cannot guess the intent from context. Auto-switching the mode did no better (73 switches). So touch now copies the mouse: tap = left-click (walk or push), press and hold = right-click (take or give). A ring fills under the finger for 350 ms, a short vibration confirms, lifting early is a tap, drifting more than 12 px cancels. The action chips show "tap" and "hold" badges, and the tutorial teaches holding. The old buttons remain under Options > Touch controls. Checked in the browser with real touch events (`holdPhone` in scripts/screenshot.cjs).


### Update: drag instead of hold
Press-and-hold timing (350 ms to take, 700 ms to give) was easy to misjudge on a real phone. Touch now uses tap = walk or push, drag toward the keeper = take, drag away = give. The hold ring is gone. The classic Walk/Warmth buttons remain an option.

### Update: give starts on the keeper
Taking is unchanged (drag a tile toward the keeper). Giving now starts on the keeper and drags onto the tile that should receive the warmth, instead of dragging the target tile away. The same applies to the right mouse button. `dragDirection` in src/ui/pointer.ts picks the tile; a press on the keeper that does not move still explains "that is you".
