# Milestone 2 report: grey-box playable

## Result: passed

Level 1 is playable in the browser with undo and restart. `npm run dev` starts it, `npm run build` makes a static build. `npm test` runs 30 tests and `npm run typecheck` is clean. `npm run screenshot` drives the real page in headless Chromium and asserts the checks below.

## How it plays

- **Board:** fixed angled orthographic camera, pointy-top hexes, grey-box solids.
  - Land is grey. Pale ice (thick) carries the stove. Light-blue ice (thin) carries only you. Dark blue is open water.
  - Ice changes height as well as colour, and eases between states.
  - The gold ring marks the goal. An orange orb above the player shows a full warmstone.
- **Mouse:** click a neighbouring tile to walk or push. Right-click one to take or give warmth. Hovering a neighbour highlights it. A click on a far tile says "Too far away".
- **Keyboard:** Q E A D Z C match the six neighbours on screen. Shift plus the key takes or gives warmth. U, Backspace or Ctrl/Cmd+Z undoes. R restarts.
- **Feedback:** move counter, warmstone status, "Can't do that" for refused actions, and a win panel with Undo and Play again.

## What the browser check covers

Plays the solver's 15-action solution by keyboard and checks that:
- the move count reaches 15 and the win panel appears
- undo from the win screen removes one move and hides the panel
- restart resets to 0
- a refused action shows a message
- right-click takes warmth, left-click walks, a distant click is rejected and costs no move
- there are no console or page errors

Screenshots: `previews/m2-start.png`, `m2-mid.png`, `m2-win.png`.

## Structure added

- `src/ui/session.ts`: current state plus undo stack, no DOM. Unit tested, including playing the solution and undoing out of a win.
- `src/ui/keys.ts`: key mapping, unit tested.
- `src/render/board.ts`: three.js view. `src/main.ts` wires input, view and HUD.

## Not verified

- Only desktop Chromium was tested, in software rendering, so frame rate on a real machine is unknown.
- Whether it feels good to play: that is the milestone 3 playtest.
- Touch input is out of scope for version 1.

## Open items for the playtest

- The three level 1 findings from the milestone 1 report still stand (stone holds the last unit, thin ice is walkable, one-tile pushes).
- The six-key layout and the right-click for take/give are my first guesses. Watch whether testers find them without help.
- The goal marker is the only hint about where to go. Check whether people understand the ice colours from the help text alone.
