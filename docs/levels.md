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

## Spring, act 2: driftwood (spring slots 9 to 15, stone of two)

The driftwood log and the river current (rules in CLAUDE.md and docs/plan-spring.md, tests in tests/drift.test.ts). `tests/levels.test.ts` ("spring act 2") checks each level's par range, the stone of two, and that the log and the river are load-bearing: turning every log into a crate, or every river tile into still water at the same offset, changes par or makes the level impossible (a crate cannot start afloat). `npm run test:levels` checks the targets table as in act 1.

| Slot | Name (id) | Par | Plans | First moves (dead) | Idea |
|---|---|---|---|---|---|
| 9 | Driftwood (spring9) | 18 | 1 | 4 (3) | Guided: the stone starts full, so the channel cannot be frozen. Walk the log round two corners, push it into the channel, step onto it and cross; spend the warmth melting the snow on the crate's way. |
| 10 | Frozen In (spring10) | 24 | 1 | 7 (1) | The log is frozen into the pond ice. Push it round, freeze the pond in its way, and set it afloat in the deep channel (three warmth deep: a stone of two cannot freeze it) as the only bridge. Pushing it into the north corner first ruins the level. |
| 11 | The River (spring11) | 22 | 1 | 3 (0) | Intro card. Push the log into the river and it drifts down to a deep pool (three warmth deep) and stops there as a bridge to the crate. Known miss: no first move ruins the level, because the river can be frozen and crossed without the log at a cost. |
| 12 | Ice Dam (spring12) | 32 | 6 | 4 (1) | Short card. The stone starts full and there is nothing cold to spend it on, so the river cannot be frozen to walk across. Push the log against the frozen dam, step onto it, melt the dam and ride to the island, then spend the rest on the snow along the crate's way. Pushing the log into the west corner first ruins the level. |
| 13 | Two Rafts (spring13) | 34 | 3 | 4 (1) | The river ends at the island, but the bank only touches its second-last tile. Send both logs down: the first stops at the end, the second stops against it, and the two make a bridge. Pushing the first log west traps it in the corner. |
| 14 | Thaw the River (spring14) | 35 | 5 | many (several) | The river is thin ice bending round a rock, so the log cannot be pushed along it. Push the stove over the thick ice first, then light the sun stone: the thaw opens the whole river, the log drifts round the bend, and it is frozen in and pushed to its ring. Lighting the sun stone first thins the stove's ice and ruins the level. Known miss: 5 shortest plans (the plan asked for 4). |
| 15 | Logjam (spring15) | 34 | 3 | 5 (1) | Ice Dam's crossing, then the log has a second job: freeze it in at the river's end and push it onto the plate, which opens the gate on the crate's way. Pushing the log into the west corner ruins the level. Known misses: par 34 (the plan asked for 40-46) and one dead first move (the plan asked for 2). Longer versions, with a stove that must first be pushed onto a plate or a second log, reached par 38-40 but needed more than the 2M-node solver budget. |

## Spring, act 3: seed and mud (spring slots 16 to 21, stone of two)

The seed (cold ground that grows a shrub at 0, blocking for good) and mud (carries everyone, but a load in soft mud cannot be pushed until it is frozen). `tests/levels.test.ts` ("spring act 3") checks each level's par range, the stone of two, and that every new tile is load-bearing: turning seeds into hearths, mud into water at the same offset, slides into land, rivers into water or logs into crates changes par or makes the level impossible. Intro cards for slots 16 and 18.

| Slot | Name (id) | Par | Plans | Idea |
|---|---|---|---|---|
| 16 | First Green (spring16) | 18-22 | 8 max | Intro card. Warm a seed beside the slide so the shrub stops the stove where the slide would carry it past. |
| 17 | Hedge Row (spring17) | 26-30 | 6 max | Log down a river onto a deep pool, then a shrub grown at the end of the slide as a stop. Known miss: the river twin ties on par. |
| 18 | Spring Mud (spring18) | 22-26 | 6 max | Intro card. The stove must cross soft mud: take the mud's warmth to freeze it, after spending some of the stone first. |
| 19 | Mud Brake (spring19) | 33 | 6 | Mud stops a slide that would otherwise carry the crate on; the stone starts full, so it is spent before mud can be frozen. 8 first moves, 3 dead. Known miss: 6 shortest plans (target 5). |
| 20 | Seeds and Fire (spring20) | 41 | 16 | Redone in S4. The stove goes through the gate that the hearth opens; the same small supply must light the hearth, freeze the soft mud on its way and not wake the seed. 12 first moves, 2 dead. Seed and mud are load-bearing (seed twin unsolvable, mud twin par 45). Known misses: par 41 (target 30-36) and 16 shortest plans (target 6); still far tighter than the first version (about 12,000 plans). |
| 21 | Meadow (spring21) | 41 | 4 | Finale: seed, mud, slide and log together; the log crosses the river, the shrub stops the crate. Known misses: par 41 sits at the low end of 42-48 and 4 shortest plans (target 3). |

## Spring, act 4: seal bay (spring slots 22 and 23, stone of two; cut from five levels in December 2026)

The seal pup (rules in CLAUDE.md, tests in tests/seal.test.ts). Seal levels are slow to analyse and search, so the act was cut to slots 22 to 24 and the sluice moved to the finale (docs/plan-spring.md, "Decision"). A seal has no winter twin (only a seal's goal may sit on water), so the act's tests check par, the stone of two and the river twin where there is a river.

| Slot | Name (id) | Par | Plans | Idea |
|---|---|---|---|---|
| 22 | Seal Pup (spring22) | 18 | 5 | Intro card. Push the pup along a channel of thin ice: open each tile in its way with warmth taken from behind it, and freeze the tile it leaves so you can follow. 14 legal first moves, none ruins it (known miss: the plan asked for one dead first move; this is the intro). |
| 23 | Against the Stream (spring23) | 26 | 4 | A thick river tile sits between the pup and its goal: give it warmth and the current carries the pup on; freeze the next tile to stop it at the ring. River twin (still water) is par 27. 10 legal first moves, none ruins it (known miss: dead first moves, target 1). |
| 24 | Deep Thaw (not built) | | | Moved into the finale (S6). Random search and the generator did not find a solvable seal, thaw and deep-pond board in range within the solver budget; it may be redesigned as a single-load seal and thaw level. |
