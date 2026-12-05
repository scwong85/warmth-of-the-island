# Levels

Play order is in `src/levels.ts`. Finishing a level unlocks the next; progress is kept in localStorage (`warmth.unlocked`, `warmth.level`). `?level=2` opens a level directly (used by tests).

## 1. Grandmother's Stove (15 moves)
Straight strait of three tiles. Teaches walk, take, give and push. Has the action tutorial.

## 2. The Far Pier (24 moves)
The stove is pushed east across the strait, then must turn south at the pier. That needs four thick-ice tiles over the whole route but warmth for only three at a time (the carried unit plus three bay tiles).

The idea it teaches: thin ice holds you, so you can walk ahead and freeze the far end of the route before the stove has moved, and warmth can be put wherever it will not be in the way later. Tests (`tests/levels.test.ts`) check that removing any one bay tile makes the level unsolvable, and that the shortest solution freezes the far tile (4,1) while the stove is still at the start.

Note: design.md sketched level 2 around a boat. Boats need summer (milestone 5), so this level is a winter puzzle for now and the boat idea moves later.

## Levels 3 to 6 (crate and several goals)

New rules: a **crate** is light. Thin ice (temperature 0) carries it and the player; the stove still needs thick ice; open water sinks all. A level may list `goals` (one ring per object); it is won when every object sits on its own ring. Solver states grow as 3^water tiles, so keep each level under about 8 water tiles (2M state cap).

| # | Name | Par | Idea |
|---|------|-----|------|
| 3 | Light Load | 10 | Crate only. One tile of the strait starts as open water; take its warmth (it becomes thin ice, which the crate rides) and give it to the pre-frozen tile. |
| 4 | Two Loads | 18 | Stove and crate cross the same strait. The crate rides thin ice, the stove needs a thick lane. Two rings. |
| 5 | The Wide Strait | 25 | A four-tile strait with one open-water tile and one pre-frozen tile in different lanes. Warmth must be recycled. |
| 6 | Crossed Currents | 29 | The pre-frozen tile is on the far side from where the open water is: the keeper must first rebalance the strait before pushing anything. |

Next mechanic ideas: seasons and boats (design milestone 5), locked/fixed tiles, a second warmstone.

## Levels 7 to 10 (obstacles, plate and gate, corridors)

New tiles: **boulder** (rock: nothing walks or is pushed onto it), **stone plate** and **gate** (the gate is shut until every plate has an object on it; the keeper alone does not press it). Boards are bigger (9x5) and mostly corridors, so the number of water tiles stays small and the solver stays fast.

| # | Name | Par | Idea |
|---|------|-----|------|
| 7 | Boulder Maze | 19 | Boulders force turns: the stove and the crate go in different directions, and only one shortest plan exists. |
| 8 | The Gate | 21 | The crate must end on the plate to hold the gate open for the stove. |
| 9 | Narrow Ways | 33 | Two shortest plans, and some first moves ruin the level. |
| 10 | The Long Way Round | 39 | Tight corridors, a long detour, and a dead-end first move. |

Difficulty is measured, not guessed: `npm run analyze -- levels/levelN.json`. Levels 9 and 10 are tested to have at most 10 shortest plans and a first move that makes the level unwinnable. Levels were found by hill-climbing layouts from solvable skeletons (par high, few shortest plans), then judged by hand.

Stars: one for finishing, a second for matching the shortest solution.

Next mechanic ideas: deep pond (warmth bank), sliding ice, seasons and boats (summer chapter).

## Levels for the two-warmth stone (capacity 2)
Found with a hill-climb generator whose score is "capacity 2 saves a lot versus capacity 1", then checked by `tests/levels.test.ts`: a one-warmth stone cannot finish any of them. All three are 9 to 10 columns by 5 rows with a rock border and a stove only.
- **Level 11, A Bigger Stone** (par 15, 2 shortest plans): two strait tiles to freeze and nowhere near to dump warmth. The shortest solution takes from both tiles and never gives. Guided tutorial (walk, take, step on the ice, take again), with Take/Walk button steps for classic touch.
- **Level 12, Two at Once** (par 21, 28 plans): a three-tile strait with the dump pools far away. Intro card about the long hold (give).
- **Level 13, Warm Hands** (par 23, 52 plans): the same idea with boulders in the way. No intro.

## Hearth levels (capacity 2)
The hearth is a cold tile (offset -1 or -2) that only takes warmth. Lit at 0, it opens every gate that has no plate left to press. Because offsets must sum to zero, each cold hearth is balanced by an open-water tile (+1): the pond that feeds the fire.
- **Level 14, The Cold Hearth** (par 12, 2 plans): the first hearth. The open-water strait takes two takes to freeze, then one give lights the hearth while the other unit stays in the stone. Intro card.
- **Level 15, Two Fires** (par 19, 6 plans): two hearths and two open-water tiles. Both fires must burn before the gate opens.
Honest note: giving one while keeping one is a shortcut here (the shortest solution saves 1 to 2 actions over never giving from a full stone), not strictly forced. The hearth does force a give, because the gate cannot open otherwise.

## Levels 16 to 20 (capacity 2, found by the hill-climb generator)
Generated on rock-bordered boards with a stone of two, scoring `par - 2.5 * log2(shortest plans)`. With a stone of two, short boards get solved quickly, so these are not much longer than before: the difficulty is in how few plans there are and in combining hearths, plates, crates and detours, not in raw par.
- **16, Frozen Fire** (par 20, 3 plans): hearth gate with boulders and scattered pools.
- **17, Plates and Pines** (par 20, 4 plans): crate on a plate plus the stove through the gate.
- **18, Twin Fires** (par 23, 12 plans): two hearths, and the crate has its own ring.
- **19, One Way Through** (par 22, exactly 1 shortest plan): a hearth gate where only one line of play wins at par.
- **20, The Long Fire** (par 31, 32 plans): the longest, a hearth gate with a crate ring on the near side.
Levels 16 to 20 are not cross-checked against the slow breadth-first solver (too many states); the A* solver is checked by replaying the solution.

## Levels 21 to 25: slick ice

A pushed load keeps sliding on `slide` tiles until a boulder, another load, open water or the shore stops it. Each level has exactly one shortest plan; flat ground would give a different par (tested).

- 21 Slick Ice (par 15): the intro card. Slide the stove to the ring.
- 22 Glass Road (17): a chain of slides, so the stop tile decides everything.
- 23 Skating Crate (17): a crate that must be stopped by a boulder. Only one legal first move.
- 24 Slide to the Plate (16): a slid crate opens the gate. Only one legal first move.
- 25 Fire on Ice (23): a cold hearth plus slides; the only slide level with a hearth.

## Levels 26 to 30: the deep pond

A ringed `deep` tile holds up to three warmth each way (offset -3..3) and the stone holds three. Each level uses the deep pond in a different way, and its shortest solution takes the pond past what a shallow pond could hold (tested). Boards came from a hill-climbing search (`par - 2.5*log2(plans)`, with the deep pond required) and hand-built patterns.

- 26 Deep Pond (par 23, 36 plans): intro card. A corridor river of four thin tiles: freeze them and dump the extra in the deep pond you stand on.
- 27 Pond in the Way (20, 6 plans): a full deep pond (+3) sits in the stove's path. Draining it takes four warmth, more than the stone holds, and the only places to put it are thick-ice tiles you still need. Only one legal first move.
- 28 Hearth by the Pond (21, 2 plans): a gate opens only when a hearth that needs two warmth is lit; a full deep pond is the supply. 5 of 19 first moves ruin the level.
- 29 Two Loads, One Pond (29, about 26k plans, since the crate and stove moves can be done in many orders): the crate needs a full deep pond drained to thin, the stove needs a half-deep pond frozen thick. One of the two first moves is a dead end.
- 30 The Deep Gate (31, 652 plans): the crate crosses a full deep pond to reach the plate, and that warmth has to go into the other deep pond, which is also the stove's bridge, so you must push the stove across before it melts. 3 of 16 first moves ruin the level.
