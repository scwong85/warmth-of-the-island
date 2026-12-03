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
