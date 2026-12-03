# Milestone 1 report: rules engine, winter only

## Result: passed

`npm test` runs 20 tests, all passing, and `npm run typecheck` is clean. The solver finds a 15-action solution to level 1 (5,320 states explored, under a second). Warmth sums to zero after every action, checked on the solution and on 200 random 100-move playthroughs.

## Rules as implemented (src/rules/)

- **Grid:** axial hex coordinates. Directions 0-5 start east and go counter-clockwise. Tiles are `land` or `water`. Positions outside the level are void.
- **Temperature:** winter base 0 plus the tile offset (-1..1). Land has no offset and always carries.
- **Carrying:** thick ice (temp <= -1) carries the player and heavy objects (the stove). Thin ice (0) carries only the player. Open water (>= 1) carries nothing yet.
- **Actions:** `move`, `take`, `give`, each in one of six directions.
  - `take` and `give` act on an adjacent water tile. The stone holds 0 or 1, and offsets stay within -1..1.
  - Walking into the stove pushes it one tile, if the next tile exists, is empty and carries it.
- **Refusal:** any action that would leave the player or an object on a tile that no longer carries them is refused. So you cannot warm the tile under the stove.
- **Not built yet:** season stone, summer, boats and rafts, undo (a UI concern, since states are immutable).

## Level 1 (levels/level1.json)

Four land tiles on the near side, a three-tile strait, a far shore tile as the goal, and three bay tiles next to the player's start. The solver's shortest solution is 15 actions.

## Findings for the playtest decision (milestone 3)

1. **The warmstone absorbs one unit.** The shortest solution ends with the stone still full, so only two of the three bay tiles are needed. The design text implies all three. Decide whether that is fine or whether level 1 should require all three.
2. **Thin ice lets you walk the strait.** At offset 0 the strait carries the player, so only the stove needs thick ice. This matches the written rules and makes the player's path easy. The puzzle is entirely about the stove.
3. **The stove moves one tile per push.** "Sled" is not modelled as sliding. I can add sliding on ice later if the grey-box feel needs it.
4. **The level is short and linear.** Fifteen actions with one dominant idea fits a tutorial, as the design risks table says. The trade-off should come in level 2.
