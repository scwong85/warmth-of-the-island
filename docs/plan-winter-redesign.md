# Winter redesign plan (30 levels)

Status: built (December 2026). Based on the level review (solver numbers: par, number of shortest plans, legal and dead first moves). The table below is the plan as written; docs/levels.md has what shipped. Differences from the plan:
- Acts are ordered by par after their intro, so slots 13/14 swapped (Slide to the Plate before Skating Crate) and the hearth act runs One Way Through, Fire on Ice, Two Fires, Plates and Fires.
- The hearth act ends with a new combination board (The Frozen Bay, level46, slot 22) and the deep act has five levels.
- Finale: Two Loads, One Pond (rebuilt as level42, par 36), The Old Harbour (level47, par 38), Grandmother's Hearth (level45, par 57). Two other par-57 finale boards were cut because they were the same board as level45, rotated or with one pond changed.
- Known misses (listed in `npm run test:levels`): Return Trip has no dead first move; Plates and Fires, Two Loads One Pond and The Old Harbour have more than 10 shortest plans; The Frozen Bay has 2 legal first moves and no dead one; The Old Harbour has no dead first move; slots 28 and 29 have par below 39.

## Goals
- Difficulty rises across the chapter, with the hardest level last (today the peak is level 10, par 39).
- A new idea every 3 to 5 levels. Each idea is taught once, then used, then combined.
- Order by warmstone size: stone of 1 for levels 1 to 14 (basics, obstacles, slick ice), stone of 2 for 15 to 21 (hearths), stone of 3 for 22 to 30 (deep pond and finale). A bigger stone loosens the warmth budget, so each new size comes with a new tile that makes the budget tight again.
- No near-duplicate boards. Vary shape and direction: routes that turn back, goals to the north or south, loops, not only start-left to goal-right.

## Targets every non-tutorial level after 10 must meet (tested)
- At most 10 shortest plans. For two-load levels, count plans after merging orders that only swap independent crate and stove moves; otherwise the count is inflated.
- At least one first move that ruins the level.
- At least 3 legal first moves: no opening on rails.
- Par at least that of the previous level in the same act, except an act's first level.
- Finale (28 to 30): par above 39, at most 3 shortest plans.

## Level by level

| Slot | Level | Source | Stone | New idea | Target par | Notes |
|---|---|---|---|---|---|---|
| 1 | Grandmother's Stove | keep 1 | 1 | walk, take, give, push | 15 | Tutorial. |
| 2 | The Far Pier | keep 2 | 1 | freeze ahead | 24 | Best early level. |
| 3 | Light Load | keep 3 | 1 | crate, preset ice | 10 | Short breather is fine. |
| 4 | Two Loads | keep 4 | 1 | two rings | 18 | Intro, so one legal first move is acceptable. |
| 5 | Crossed Currents | redesign 6, absorbs 5 | 1 | rebalance and recycle | 25-30 | Today 418 plans and one first move. Tighten to at most 10 plans and 3 or more first moves. Level 5 The Wide Strait is cut. |
| 6 | Return Trip | new | 1 | route turns back | 25-30 | The goal sits behind or beside the start: the stove goes out and comes back around. First board that is not left to right. |
| 7 | Boulder Maze | keep 7 | 1 | boulders | 19 | 1 plan, 2 dead first moves. |
| 8 | The Gate | keep 8 | 1 | plate and gate | 21 | |
| 9 | Narrow Ways | keep 9 | 1 | | 33 | |
| 10 | The Long Way Round | keep 10 | 1 | | 39 | Peak of act 1. |
| 11 | Slick Ice | rebuild 21 | 1 | slide | 15-20 | Intro card. Rebuilt with a stone of one: the slide does not need a bigger stone, and a tight budget makes it harder. |
| 12 | Glass Road | rebuild 22 | 1 | | 22-28 | |
| 13 | Skating Crate | rebuild 23 | 1 | slide stopped by a boulder | 25-30 | Today it has only one legal first move: fix. |
| 14 | Slide to the Plate | rebuild 24 | 1 | slide plus plate | 30-36 | Peak of the slide act. Today one legal first move and par 16: fix. |
| 15 | A Bigger Stone | keep 11 | 2 | stone of two | 15 | Guided tutorial. |
| 16 | Two at Once | keep 12 | 2 | | 21 | Rewrite the intro card: "Give some back" teaches giving one and keeping one, which no level forces. Make it "carry two before you give". |
| 17 | The Cold Hearth | keep 14 | 2 | hearth | 12 | Intro card. |
| 18 | Two Fires | keep 15 | 2 | | 19-24 | Reshape so the hearths are not in the same top row as 14 to 20 today. |
| 19 | Plates and Fires | new, from 17 and 18 | 2 | plate and hearth both needed | 25-30 | Vertical layout: the goal is north or south of the start. Replaces Plates and Pines and Twin Fires. |
| 20 | One Way Through | keep 19 | 2 | | 22-28 | 1 plan; retune the board shape away from the shared skeleton if it stays too similar. |
| 21 | Fire on Ice | keep 25 | 2 | slide plus hearth | 25-30 | Peak of the hearth act. |
| 22 | Deep Pond | keep 26 | 3 | deep pond, stone of three | 23 | Intro card. A plain corridor is fine for an intro. |
| 23 | Pond in the Way | redesign 27 | 3 | full pond as an obstacle | 22-28 | Keep the idea (draining takes more than the stone holds). Fix: today it has one legal first move. |
| 24 | Hearth by the Pond | keep 28 | 3 | pond feeds a hearth | 21-26 | Best of the current deep levels (2 plans, 5 dead first moves). |
| 25 | The Deep Gate | keep 30 | 3 | pond as a bridge and a sink | 31 | Tighten from 652 plans. |
| 26 | Deep and Slick | new | 3 | deep pond plus slide | 30-36 | The two never meet today. Idea: a slide lane that runs across the pond, so the stove glides only while the pond stays frozen. |
| 27 | Two Loads, One Pond | keep 29 | 3 | | 29-34 | Its ~26k plans are mostly crate and stove moves in a different order. Keep only if the merged plan count meets the target; otherwise replace. |
| 28 | The Frozen Bay | new finale | 2 | crate, plate, hearth, slide | above 39 | Finale part 1. Stone of two, so the budget stays tight. |
| 29 | The Old Harbour | new finale | 3 | deep pond, hearth, plate, gate | above 42 | Finale part 2. |
| 30 | Grandmother's Hearth | new finale | 3 | everything | above 45 | Bookend to level 1: bring the stove home and light grandmother's hearth. At most 3 plans. |

Cut: The Wide Strait (5), Warm Hands (13, a near-copy of 12), Frozen Fire (16), Plates and Pines (17), Twin Fires (18), The Long Fire (20). Their ideas are covered by the kept or new levels.

## Risks
- Slick ice with a stone of one may be too easy or have no good boards. Fallback: keep slick ice with a stone of two, after the hearth levels.
- The finale boards are large. Solver states grow quickly with water tiles (3 per shallow tile, 7 per deep pond), so the generator may be slow. Fallback: fewer water tiles, more rock and corridor walls.
- Two-load plan counts need the merged-order metric (see the targets).
- Saved progress: best scores are keyed by level id, and unlocking is by position. Keep each kept level's id (so its best score survives) and order them in `src/levels.ts`. New levels get new ids. Players who had unlocked far ahead keep that position.
- The browser check names levels 14, 21 and 26 by number; update it with the new slots.

## Milestones (stop for approval after each)
1. Reorder and cut: new order in `src/levels.ts` and `src/chapters.ts`, rewritten level 16 intro card, tests and browser check updated. No new boards.
2. Slide act: rebuild slots 11 to 14 with a stone of one.
3. Middle redesigns: slots 5, 6, 18, 19, 23, 25, 26, 27.
4. Finale: slots 28 to 30, plus a test that enforces the targets above on every level after 10.
