# Plan: a stone that holds two warmth, and gestures that choose give or take

Status: steps 1 and 2 done (measurement, rules and solver support for `capacity`; no UI or level uses it yet). Steps 3 to 5 not built. Decided with the user; build when asked.

## Why
With a one-warmth stone the game never has to ask "take or give?": empty means take, full means give. With room for two, a half-full stone can legally do either on a thin-ice tile. Controls must say which, without bringing back a mode switch (see "Touch controls: tap and hold" in docs/m3-ux.md for the data behind that).

## Rules and engine
- `LevelDef.capacity` (1 to 3, default 1). `carried` becomes 0..capacity. Conservation stays: all offsets plus carried sum to 0.
- `take` needs carried < capacity, `give` needs carried > 0 (other conditions unchanged: water tile, offset limits, no melting an object).
- `GameState.carried` type widens from `0 | 1` to `number`; `stateKey`, `totalWarmth`, `loadLevel` validation, `explainRefusal` ("stone full" now means full to capacity), tutorial and messages follow.
- Solver: `macroEdges` currently picks take or give from `carried`. It must offer both when both are legal. Re-run the BFS cross-check test, `analyze`, and the A* heuristic (still admissible).
- The keeper glow and orbiting stones already show 1 to 3 (amber, orange, white-hot); the HUD text "Warmstone empty/full" becomes "Warmth 1 of 2".
- UI actions become explicit: `act("take" | "give" | "move", dir)` instead of deriving take/give from `carried`.

## Gestures (same idea on touch, mouse and keyboard)

### Touch
- **Tap**: walk or push (unchanged).
- **Press and hold, duration decides**: hold to ~0.35 s = **take** (ring fills blue); keep holding to ~0.7 s = **give** (ring turns orange, second vibration). The action fires on release, or at the first threshold when only one of the two is legal (so one-warmth levels still fire at 0.35 s and nothing gets slower).
- **Drag toward or away**: press an adjacent tile and drag toward the keeper = **take** (pull warmth in); drag away from the keeper = **give** (push warmth out). Fires on release once the finger has travelled ~24 px along that line, so dragging back cancels. An arrow on the tile shows the direction (in = blue, out = orange). Drag needs no waiting, so it is the quicker gesture; hold stays as the simple one.
- Drifting sideways more than the slop still cancels (HoldGesture gets a drag axis).

### Mouse (the same drag gesture, plus buttons)
- Left-click: walk or push. **Right-click: take. Middle-click: give.**
- Right-button drag toward the keeper = take, away = give, exactly like touch. (Left-drag does nothing.)
- Hover chips show `L` walk, `R` take, `M` give, and only the ones that are legal.

### Keyboard
- Shift + key = take, Alt + key = give (Q E A D Z C = the six directions). Check Alt+letter against browser menu shortcuts; fall back to Ctrl+Shift if needed.

### Classic touch buttons (Options > Touch controls)
- The Warmth button splits into Take and Give.

## Tutorial
- Level 1 (one warmth): teaches drag first ("Drag the glowing tile toward you to take its warmth", "Drag a tile away from you to give it"), then mentions that holding also works. Mouse version: right-click to take, middle-click to give, or drag with the right button.
- The first multi-warmth level gets its own intro card: "Your stone holds two warmth", with a guided step for a short hold (take) and a long hold (give), and one for the drag pair. Texts stay under the 190 character limit; the tutorial test plays every script through the session and checks the level stays winnable.
- Refusals name the gesture: "Your stone is full. Give with a long hold, a drag away, or a middle-click."

## Tests and checks
- `HoldGesture` unit tests: short hold = take, long hold = give, drag in = take, drag out = give, drag back cancels, only-one-legal fires at 0.35 s.
- Rules tests for capacity 2: take twice, give once, refusals at both limits, conservation on random play, solver cross-check on a capacity-2 level.
- Browser check: touch drag and hold with CDP touch events; mouse middle-click and right-button drag with Playwright.

## Measurement (step 1, done)
The existing levels 1 to 10 were solved with the stone set to capacity 2 and 3 (only the capacity changed), and every warmth action in the optimal solution was checked: was the opposite action also legal on that tile?
- Capacity 2: 41 warmth actions in 208 actions, and **18 of the 41 (44%) were ambiguous**, about 1 action in 12 overall. Capacity 3: similar (levels 1, 2, 4, 5, 6 show 2 to 4 ambiguous per level).
- So the game cannot infer take or give from context, and the gesture has to choose almost every time a half-full stone is used. Drag and hold duration are core controls, not a safety net, and the first two-warmth level needs a proper tutorial.
- A bigger stone shortens the old levels (level 9 goes from 33 to 24 actions, level 10 from 39 to 30), so levels must be designed for the capacity, not just re-labelled.
- Solve times stay fine (levels 5 and 6 take about 15 to 25 s at capacity 2, the rest under 4 s).

## Order of work
1. Measure first: with a capacity-2 prototype level set, count how often the half-full thin-ice case is the best move (same method as the controls research). If rare, drag and hold duration are a safety net; if common, they are core and the tutorial gets a dedicated level.
2. Rules, solver and tests for capacity.
3. Gesture layer (touch drag, hold duration, mouse buttons and drag, keyboard) behind the existing `HoldGesture` state machine.
4. Tutorial and refusal text.
5. Two or three levels that need two warmth (for example a stove lane that needs two frozen tiles before the keeper can leave), checked with `npm run analyze`.

## Decisions
- **Strict mouse buttons (decided):** right-click always takes and middle-click always gives, in every level including one-warmth levels. A refusal names the other button ("Your stone is full. Give with a middle-click, a long hold or a drag away").

## Still open
- Is 0.35 s then 0.7 s the right pair of thresholds? They are constants to tune on a real phone.

## Status: steps 3 and 4 built
Gesture layer, strict mouse buttons (L walk, R take, M give, right-drag), Shift take / Alt give, hold stages, drag, classic Take/Give buttons, tutorial and refusal wording are in. Browser check covers a two-warmth stone via `?test&capacity=2`. Open: tune 350/700 ms on a real phone; confirm Alt+letter on Windows browsers. Step 5 (levels that need two warmth) not started.
