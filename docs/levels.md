# Levels

Play order is in `src/levels.ts` (and the winter chapter in `src/chapters.ts`). Finishing a level unlocks the next; progress is kept in localStorage (`warmth.unlocked`, `warmth.level`). `?level=2` opens the second level in play order directly (used by tests).

Ids are not slot numbers. Best scores are saved by id, so after the winter redesign (docs/plan-winter-redesign.md) the kept levels keep their old ids and new boards have new ids (31 and up). Below, levels are listed by slot (their place in play order), with the id in brackets.

Difficulty is measured, not guessed: `npm run analyze -- levels/levelN.json` gives par, the number of shortest plans and which first moves ruin the level. `npm run test:levels` checks the redesign targets (few shortest plans, at least 3 legal first moves, at least one of them a dead end) on every level after slot 10 that is not an intro. It takes a long time, so it is not part of `npm test`. Known misses are listed in that test and below.

Stars: one for finishing, a second for matching the shortest solution.

## Act 1: stone of one (slots 1 to 10)

### 1. Grandmother's Stove (level1, par 15)
Straight strait of three tiles. Teaches walk, take, give and push. Has the action tutorial.

### 2. The Far Pier (level2, par 24)
The stove is pushed east across the strait, then must turn south at the pier. That needs four thick-ice tiles over the whole route but warmth for only three at a time (the carried unit plus three bay tiles).

The idea it teaches: thin ice holds you, so you can walk ahead and freeze the far end of the route before the stove has moved, and warmth can be put wherever it will not be in the way later. Tests (`tests/levels.test.ts`) check that removing any one bay tile makes the level unsolvable, and that the shortest solution freezes the far tile (4,1) while the stove is still at the start.

### 3 to 6: crate and several goals
A **crate** is light: thin ice (temperature 0) carries it and the player; the stove still needs thick ice; open water sinks all. A level may list `goals` (one ring per object); it is won when every object sits on its own ring.

| Slot | Name (id) | Par | Idea |
|---|---|---|---|
| 3 | Light Load (level3) | 10 | Crate only. Take the warmth of the open-water tile so the crate can ride the thin ice. |
| 4 | Two Loads (level4) | 18 | Stove and crate cross the same strait. Two rings. Intro, so one legal first move is fine. |
| 5 | Crossed Currents (level35) | 27 | The stove's lane needs a second thick tile and the crate's lane has open water in it: take that warmth and put it back where it no longer blocks. 18 shortest plans (two loads), 4 of 22 first moves ruin it. |
| 6 | Return Trip (level36) | 29 | The goal is up and right of the start, but rocks block every direct push: the stove goes east, climbs, and is pushed back west along the top. 5 plans. Known miss: no first move ruins it (with a stone of one, any take can be given back). |

### 7 to 10: boulders, plate and gate, corridors
**Boulder** (rock: nothing walks or is pushed onto it), **stone plate** and **gate** (shut until every plate has an object on it; the keeper alone does not press it).

| Slot | Name (id) | Par | Idea |
|---|---|---|---|
| 7 | Boulder Maze (level7) | 19 | Boulders force turns; only one shortest plan. |
| 8 | The Gate (level8) | 21 | The crate must end on the plate to hold the gate open for the stove. |
| 9 | Narrow Ways (level9) | 33 | Two shortest plans, and some first moves ruin the level. |
| 10 | The Long Way Round (level10) | 39 | Tight corridors, a long detour, and a dead-end first move. Peak of act 1. |

## Act 2: slick ice, still a stone of one (slots 11 to 14)
A pushed load keeps sliding on `slide` tiles until a boulder, another load, open water or the shore stops it. On every one, replacing the slides with land changes par (tested), and each later one also needs warmth moved.

| Slot | Name (id) | Par | Plans | Idea |
|---|---|---|---|---|
| 11 | Slick Ice (level31) | 15 | 1 | Intro card. The lane shoots the stove past the goal, so it is pushed up onto a second slide and back in. |
| 12 | Glass Road (level32) | 23 | 1 | The slide means the stove cannot rest where a flat route would turn: carry it on and come back round. |
| 13 | Slide to the Plate (level34) | 27 | 1 | Slide the crate onto the plate to hold the gate, freeze a thin tile, and push the stove up through the gate. 4 of 14 first moves ruin it. |
| 14 | Skating Crate (level33) | 31 | 6 | The crate skates first and is walked round to its ring before the stove rides the same lane. Peak of the act. |

## Act 3: stone of two and hearths (slots 15 to 22)
With a stone of two, a one-warmth stone cannot finish slots 15 and 16 (tested). The **hearth** is a cold tile (offset -1 or -2) that only takes warmth; lit at 0, it opens every gate that has no plate left to press. Each cold hearth is balanced by open water, the pond that feeds the fire.

| Slot | Name (id) | Par | Idea |
|---|---|---|---|
| 15 | A Bigger Stone (level11) | 15 | Guided tutorial: take from two tiles without giving. |
| 16 | Two at Once (level12) | 21 | Intro card "Carry two": the dump pools are far away, so freeze two tiles before walking over. |
| 17 | The Cold Hearth (level14) | 12 | Intro card. The first hearth. |
| 18 | One Way Through (level19) | 22 | A hearth gate where only one line of play wins at par. |
| 19 | Fire on Ice (level25) | 23 | A cold hearth plus slides. |
| 20 | Two Fires (level37) | 25 | The start is far right and the goal far left behind the gate; one hearth top right, one bottom left, so warmth is ferried both ways. 6 plans, 5 dead first moves. |
| 21 | Plates and Fires (level38) | 28 | The gate needs the crate on the far plate and a -2 hearth lit; pushing the crate west first ruins it. Known miss: 24 shortest plans (two loads). |
| 22 | The Frozen Bay (level46) | 30 | Peak of the act: hearth, plate, gate, slide and crate together on a tall U-shaped board. The keeper starts walled in by open water. Known miss: only 2 legal first moves, neither ruins it; 10 plans. |

## Act 4: the deep pond, stone of three (slots 23 to 27)
A ringed `deep` tile holds up to three warmth each way (offset -3..3) and the stone holds three. On each, the shortest solution takes the pond past what a shallow pond could hold (tested).

| Slot | Name (id) | Par | Plans | Idea |
|---|---|---|---|---|
| 23 | Deep Pond (level26) | 23 | 36 | Intro card. Freeze a corridor river and dump the extra in the deep pond. |
| 24 | Hearth by the Pond (level28) | 21 | 2 | A full deep pond feeds a hearth that needs two. 5 of 19 first moves ruin it. |
| 25 | Pond in the Way (level39) | 22 | 8 | A full pond needs four warmth out and the stone holds three: dump one in the only thick tile, freeze a thin tile, then take the last unit. |
| 26 | Deep and Slick (level41) | 26 | 3 | Drain the pond before pushing the stove, or the slide shoots it into the full pond and seals the way. |
| 27 | The Deep Gate (level40) | 31 | 2 | Push the stove over the empty pond first, drain the full pond for the crate's way to the plate, pour two of that back into the first pond, and bring the stove back over it. |

## Finale (slots 28 to 30)

| Slot | Name (id) | Stone | Par | Plans | Idea |
|---|---|---|---|---|---|
| 28 | Two Loads, One Pond (level42) | 3 | 36 | 35 | Both rings in one dead-end lane, so the crate must go first; the pond must reach 0 for the crate and -1 for the stove. Known miss: 35 plans. |
| 29 | The Old Harbour (level47) | 3 | 38 | 24 | An arch: freezing the +3 pond for the stove takes four warmth, so three go into the two hearths first, with the crate on the plate on the way. Known miss: 24 plans and no first move ruins it. |
| 30 | Grandmother's Hearth (level45) | 3 | 57 | 4 | Light grandmother's hearth from the deep pond, bring the crate the long way round on the slide to its ring on the plate, freeze the thin ice and walk the stove home through the gate. The hardest level of winter (tested). |

Boards came from hill-climbing searches (score: high par, few shortest plans) started from hand-made skeletons, then checked by hand. Levels after slot 14 are mostly too big for the slow breadth-first solver, so the A* solver is checked by replaying its solution.

## Spring, act 1: breakup (spring slots 1 to 8, stone of one)

Spring follows winter in play order (`src/levels.ts`, chapter `spring` in `src/chapters.ts`), with ids `spring1` to `spring8`. The new tiles and their rules are in docs/plan-spring.md and CLAUDE.md. `tests/levels.test.ts` ("spring act 1") checks each level's par range, that every new tile is load-bearing (turning it into its winter twin at the same offset changes par: snowbank and rotten ice become water, slick ice becomes land) and that the shortest solution lights the sun stone where there is one. `npm run test:levels` also checks the targets table: at most the row's number of shortest plans and, from slot 2, at least 3 legal first moves with one dead end. All eight pass.

| Slot | Name (id) | Par | Plans | First moves (dead) | Idea |
|---|---|---|---|---|---|
| 1 | Snowbanks (spring1) | 16 | 3 | 7 (1) | Guided tutorial. The warmth taken from the stove's thin-ice tile melts the snow wall on the only way round the stove. |
| 2 | The Thaw Stone (spring2) | 24 | 3 | 13 (4) | Intro card. Three banks in a row and one spare warmth: push the stove over the frozen strait first, then light the sun stone, walk through the slush and freeze one meltwater tile to stand on for the last push. Thawing first leaves the strait too thin. |
| 3 | Rotten Ice (spring3) | 20 | 6 | 10 (3) | Intro card. The crate crosses the rotten ice; the stove cannot, so it goes the long way over ice you freeze. |
| 4 | Before the Thaw (spring4) | 26 | 4 | 10 (3) | Stove round the rotten ice first, crate to its last solid tile, then the thaw turns its two snow walls to slush. |
| 5 | Wall of Snow (spring5) | 29 | 3 | 9 (2) | Freeze the slush at the end of the slick lane back into a wall so the crate stops in front of it; that warmth melts the wall on the keeper's way. |
| 6 | Banks and Gates (spring6) | 30 | 3 | 4 (1) | One warmth, two walls: melt the first, push the crate through, refreeze it and spend the same warmth on the second, so the crate reaches the plate that opens the stove's gate. |
| 7 | Spring Fire (spring7) | 34 | 2 | 15 (1) | Light the hearth at the end of a thin-ice spur while it still holds you, take the stove through the gate, then light the sun stone and use the slush banks for the last push. |
| 8 | Breakup (spring8) | 36 | 4 | 10 (3) | Act peak: stove round the rotten ice, crate to the edge of its banks, the thaw, the crate onto the plate, and the stove through the gate and down the slick lane. |

Boards were made by hand from small skeletons (and two short hill-climbs), each checked with the solver. Slots 3, 4 and 8 share the stove's way round the rotten ice; slot 4 is the same idea upside down.
