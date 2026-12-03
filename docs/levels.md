# Levels

Play order is in `src/levels.ts`. Finishing a level unlocks the next; progress is kept in localStorage (`warmth.unlocked`, `warmth.level`). `?level=2` opens a level directly (used by tests).

## 1. Grandmother's Stove (15 moves)
Straight strait of three tiles. Teaches walk, take, give and push. Has the action tutorial.

## 2. The Far Pier (24 moves)
The stove is pushed east across the strait, then must turn south at the pier. That needs four thick-ice tiles over the whole route but warmth for only three at a time (the carried unit plus three bay tiles).

The idea it teaches: thin ice holds you, so you can walk ahead and freeze the far end of the route before the stove has moved, and warmth can be put wherever it will not be in the way later. Tests (`tests/levels.test.ts`) check that removing any one bay tile makes the level unsolvable, and that the shortest solution freezes the far tile (4,1) while the stove is still at the start.

Note: design.md sketched level 2 around a boat. Boats need summer (milestone 5), so this level is a winter puzzle for now and the boat idea moves later.
