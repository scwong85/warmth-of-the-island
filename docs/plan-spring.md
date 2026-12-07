# Spring chapter plan (30 levels)

Status: S0 to S5 built (December 2026). S5 closed act 4 at two levels, spring22 and spring23; slot 24 (Deep Thaw, a seal and thaw level) moves into the finale. S6 is the finale, slots 24 to 30. S4: the seal pup and the sluice (rules, refusals `seal_land` and `seal_freeze`, drift for both, tests/seal.test.ts, art: seal, seal_mother, sluice), intro cards for slots 22 and 25 (shown once those levels exist, in S5). Slot 20 redone: par 41, 16 shortest plans (was about 12,000), seed and mud load-bearing; misses listed in docs/levels.md. S3: act 3, spring slots 16 to 21 (`spring16`..`spring21`; seed and mud), intro cards for slots 16 and 18, spring dialogs centred; slot 20 is a known weak level (docs/levels.md). S2: the driftwood log and the river current (rules, refusal `log_floating`, `stepTrace` and the drift animation, log and river art, tests/drift.test.ts) and act 2, spring slots 9 to 15 (`spring9`..`spring15`), with the spring 9 tutorial and cards for slots 11 and 12; known misses against the targets are listed in docs/levels.md. S0: rules, refusals, tests and Blender models for thaw stone, snowbank, rotten ice, seed and mud; spring music loop (music_spring.mp3); backdrop (bg_spring.jpg). S1: act 1, spring slots 1 to 8 (`spring1`..`spring8`), with the spring 1 tutorial and intro cards for slots 2 and 3; every level meets its row and the targets table (docs/levels.md). Follows the winter redesign (docs/plan-winter-redesign.md). Build one milestone at a time and stop for approval after each.

S0 notes: the art for the five tiles (planned for S1) was made with S0: tile_land_spring, tile_snowbank, tile_slush, tile_rotten, tile_mud_frozen, tile_mud_soft, thaw_stone(_on), seed, shrub (art/spring.py, review sheet previews/art_spring.png). Open meltwater reuses tile_water. A sun stone partly warmed (-2 to -1) shows as still cold. Spring levels draw spring ground for every land-like tile and green birch leaves (`Assets.setSeason`).

## Goals
- 30 levels after winter, harder overall: higher par, fewer shortest plans, more dead first moves.
- Spring theme: the thaw, meltwater, rivers, driftwood, mud, first green, seal pups. Seasons only turn forward (design.md).
- Keep every rule from winter: pure deterministic `step`, conserved warmth, A* over macro moves solves every level, every level has a solver test, touch stays tap (walk, push) and drag (take, give).
- Each new idea is taught once, used, then combined. Winter ideas come back as recaps inside combinations, not as reruns.

## Constraints that shape the mechanics
These come from src/rules/ and the solver, and decide what we can build.

| Constraint | Where | What it means for spring |
|---|---|---|
| A* node = state after a push, take or give; walking never makes a node | `macroEdges`, `walkDistances` in solver.ts | Nothing may change while the keeper only walks. Anything that ticks per step (currents every turn, animals that wander, ice that cracks when walked on) breaks the solver and is rejected. Changes may only happen as the result of push, take or give. |
| State = keeper, carried, offsets, object tiles | `stateKey` | Prefer mechanics stored in tile offsets or object positions: they add no new state fields. A new field (timer, facing, counter) multiplies the state space. |
| Warmth conserved: offsets + carried = 0 | `totalWarmth`, `loadLevel` | New warm or cold tiles hold their warmth as an offset, like hearths and deep ponds. |
| State count grows per changing tile: 3 per shallow tile, 7 per deep pond | levels.md | Budget per level: at most about 10 warmth tiles and 3 movable objects, so analyze stays under the 2M node cap. |
| Heuristic is hex distance, or goals-left on slide levels | `heuristic` | Anything that moves an object more than one tile per action (drift) needs the goals-left heuristic to stay admissible. |
| Touch is tap and drag; no hold timing | CLAUDE.md UI rules | New tiles must be used with the existing intents: walk/push, take, give. No new gesture. |
| `isStable` refuses actions that leave something unsupported | game.ts | Reuse it: "you cannot thaw while the stove stands on ice", "you cannot freeze the seal in". Every refusal needs a message. |

## Research: what good puzzle games teach us

| Game | Idea | What we take |
|---|---|---|
| A Monster's Expedition | Logs roll until they hit an obstacle or fall into water; a log in water becomes a bridge; two logs make a raft ([Wikipedia](https://en.wikipedia.org/wiki/A_Monster%27s_Expedition), [Edge via PressReader](https://www.pressreader.com/australia/edge/20200521/283016876892016)). Very few components, each reused many ways ([Game Developer](https://www.gamedeveloper.com/game-platforms/the-relaxing-open-world-puzzle-design-of-i-a-monster-s-expedition-i-)). | Driftwood log that becomes a bridge in open water. Keep the component count low. |
| Stephen's Sausage Roll, Bonfire Peaks | Irreversible state (cooked, burned) and tight boards where every tile is a bottleneck ([PC Gamer](https://pcgamer.com/bonfire-peaks-review), [MIT thesis on SSR hardness](https://dspace.mit.edu/handle/1721.1/156825)). | One-way changes: thaw stone and seeds. Small boards, every tile used. |
| Baba Is You | Properties like SHIFT (moves what stands on it) and STOP; flipping one rule changes the board. | River current (SHIFT on water). Snowbank: cold is the wall, an inversion of winter where cold is the road. |
| Chip's Challenge | Force floors carry you; traps hold a block until released. | Current carries floating things. Soft mud holds a load until frozen. |
| Toki Tori | Tools that place a bridge or a block where you need it. | Seed: place your own stopper, at a warmth cost. |
| Pokemon ice caves, winter slide levels | Slide until stopped; the stopper is the puzzle. | Spring adds ways to make your own stoppers (shrub, snowbank, mud, frozen river tile). |
| Monument Valley | One switch transforms the whole scene. | Thaw stone: one action changes every water tile at once. Readable because it happens once. |
| Snakebird, Cosmic Express | Hard because few plans exist and many first moves are dead. | Difficulty targets: plan count and dead first moves, measured by `analyze` and `firstMoves`. |
| Patrick's Parabox, Hexcells, Islands of Insight | Recursion; deduction on a hex grid; open-world logic grids. | Not taken: they do not fit pushing and warmth. Hexcells confirms hex boards read well when tile states are few and distinct. |

## Chosen mechanics (8)

### 1. Thaw stone (seasons turn)
- Tile `thaw`: solid ground, starts cold at offset -1 (or -2 for an expensive thaw). Give warmth like a hearth; it cannot be taken back. At offset 0 spring has come: the season base becomes 1 for the rest of the level.
- Base 1 means every water tile is one warmer: thick ice becomes thin, thin becomes open. Shallow tiles (-1..1) can no longer be thick ice, so after the thaw only a deep pond at -2 or colder, land, or mud carries the stove.
- Conservation: unchanged. The invariant is still offsets + carried = 0; the sun's warmth is the base, not an offset (as design.md already defines seasons).
- Refused if the result would sink the keeper or a load (`isStable`). So you must stand on land or thick ice, and the stove must be off shallow ice first. Message: "The thaw would sink the stove. Move it to land first."
- Puzzles: do everything that needs ice first, then thaw for open water (logs, seals) or to melt every snowbank at once. Thaw too early is a dead first move.
- Interactions: snowbanks all melt; mud goes soft; frozen river tiles start flowing (drift runs after the thaw); hearths and seeds are unaffected (they read their own offset).
- Cost: rules small (base comes from the thaw tile's offset, no new state). Solver: none. Art: carved sun stone, two states. UI: one big board-wide animation, intro card. Tutorial: one guided step.
- Risk: after the thaw the stove has few places to go, so post-thaw stove levels need deep ponds. Keep one thaw stone per level.

### 2. Snowbank (cold blocks)
- Tile `snowbank`: a water-like tile, offset -1..1. At temperature -1 or colder it is a drift of snow and blocks like a boulder. At 0 it is slush (thin ice rules). At 1 or warmer it is meltwater (open water).
- The inversion of winter: here cold is the wall. Taking from slush rebuilds the wall.
- Puzzles: open a way by giving; close it behind a slide so the stove stops ("build a stopper"); a bank is also a warmth sink and supply.
- Interactions: the thaw melts every bank at once; a bank stops slides and drift; a bank next to a plate can lock a load in place.
- Cost: rules small (one case in `supports`, slide and drift stop at it). Solver: 3 states per bank, like water. Art: snow mound tile with three looks. Refusals: "Snow blocks the way. Give it warmth to melt it."
- Risk: players may read the mound as land. Use a tall, soft white shape with no ice shine.

### 3. Rotten ice (minor variant)
- Tile `rotten`: water whose offset runs 0..1. It is never thick: thin ice or open water.
- Puzzles: the crate and the keeper may cross, the stove may not; it can give only one warmth. Cheap way to route the stove.
- Cost: almost none (a per-tile minimum offset). Art: grey, cracked ice. Refusal: "Rotten ice can't freeze thick."

### 4. Driftwood log (floating bridge)
- Object `log`, light like a crate on land, plates and ice (temperature 0 or colder).
- Pushed onto open water, a log floats there instead of being refused. A floating log is a bridge: the keeper may walk onto it and stand on it (the one case where the keeper and an object share a tile). Walking into a floating log boards it; a floating log is never pushed.
- Freeze the water under a floating log (take, temperature 0 or colder) and it is frozen in: an ordinary light load on ice, pushable again once the keeper steps off. Give warmth under a log on ice and it floats again (unlike a crate, which is refused).
- The stove and crates never go onto a log.
- Puzzles: bridge a channel you must keep open for later; freeze, move and re-melt a log to reuse it; a log as a stopper for drift.
- Cost: rules medium (`isStable` and `walkDistances` allow the keeper on a floating log; push refused into a floating log). Solver: one more object, no new fields. Art: log, floating bob animation. Tutorial: intro card plus a guided "step onto the log".
- Risk: sharing a tile touches the renderer and session code. Test it like the gate rules.

### 5. River current
- Tile `river` with a fixed direction: a water tile (offset -1..1). While open (temperature 1 or more) it flows; frozen it is ordinary ice.
- After every push, take or give (never after a plain walk), floating things (logs, seal pups) on open river tiles drift: each moves downstream, one tile at a time, while the next tile exists, is free of objects and is open water. Objects settle in id order, repeated until nothing moves. If the keeper stands on a drifting log, he rides along.
- The keeper never blocks drift and is never moved by water alone, so walking changes nothing and macro moves stay valid. `loadLevel` rejects river loops so drift always ends.
- Puzzles: freeze one tile downstream to choose where a log stops; melt an ice dam ahead of your own log and ride; the thaw starts every frozen river at once, so line logs up before it.
- Interactions: a shrub, snowbank, rock or frozen tile is a stopper; a log is a stopper for the next log; seal pups drift too.
- Cost: rules medium (a `settle` pass in `step`). Solver: no new state; switch to the goals-left heuristic when a level has rivers. Art: river tile with a readable arrow ripple (direction must read at phone size). UI: drift animation after the action. Tutorial: intro card.
- Risk: readability of long drifts; keep rivers short (3 to 5 tiles) and show the path on hover/press.

### 6. Seed (sprouting plants)
- Tile `seed`: ground that starts cold at offset -1 (or -2). Give warmth; at offset 0 it sprouts into a shrub, which blocks like a boulder for the rest of the level. It cannot give warmth back.
- Before it sprouts, it is land (walk on it, push loads over it). Giving is refused while anything stands on it: "Something is in the way of the sprout."
- Puzzles: place your own stopper for a slide or drift, at a warmth cost; a wrong sprout walls off a route forever (dead first moves come naturally).
- Cost: rules small (like a hearth, `supports` reads the offset). Solver: no new state. Art: bud and shrub (birch sapling). Tutorial: intro card.
- Risk: one-way walls make dead ends; undo covers it.

### 7. Soft mud
- Tile `mud`: offset -1..0. Frozen (temperature -1 or colder) it is hard ground. Soft (0 or warmer) it carries everything, stove included, but a load that enters soft mud is stuck: it cannot be pushed until the mud is frozen again. Slides and drift end on mud.
- The keeper walks on mud in both states.
- Puzzles: the stove may cross a soft spot only by sinking in, freezing it, and pushing out (costs a warmth round trip); mud as a brake at the end of a slide lane; a load stuck on purpose next to a plate.
- Interactions: the thaw makes all mud soft (base 1), which can trap loads; mud is a small warmth bank (one unit).
- Cost: rules small (push refused out of soft mud). Solver: 2 states per mud tile. Art: two textures. Refusal: "The stove is stuck in soft mud. Freeze the mud to free it."

### 8. Seal pup (a load that needs water)
- Object `seal`: floats in open water only (temperature 1 or more), never on ice or land. Push it from an adjacent tile (land, ice or a floating log). Pushing it onto ice or land is refused. Freezing the water under it is refused ("You'd freeze the pup in").
- Goals for a seal may sit on water (an exception to the goal rule, only for seals): the pup's ring is next to its mother.
- Puzzles: the inverse of the stove. The pup needs a melted channel; the keeper needs a frozen path beside it to push from. Both come from the same budget.
- Interactions: drifts in rivers; a log can be both the keeper's footing and the pup's stopper; after the thaw open water is everywhere, so seal levels pair well with the thaw.
- Cost: rules small to medium (new support rule, goal check). Solver: one more object. Art: seal pup and mother (scenery). Tutorial: intro card.
- Risk: pushing from a floating log means the keeper and the log are in the water too; test the combination.

## Rejected ideas

| Idea | Why not |
|---|---|
| Currents that move things every turn | Walking would change state, so macro moves break and the solver needs every walk step as a node. Also a hidden timer in the state. Drift on actions only (mechanic 5) keeps the theme. |
| Animals that wander on their own | Same problem, plus readability. The seal pup only moves when pushed or drifting. |
| Rain or floods on a timer | Needs a turn counter in the state (multiplies it by the turn count) and feels real-time. |
| Spreading floods (water fills neighbours) | Changes many tiles per action, hard to read and to conserve. |
| Ice that cracks when walked on | Changes state during a walk; breaks macro moves. |
| Rowing boats | A new move type that moves the keeper and an object; summer owns boats (design.md). The log ride gives a taste. |
| Linked pools that level out | Deterministic, but several tiles change per action and players can't predict it on a phone. |
| Random weather, melting by time | Breaks determinism and the solver. |
| Wind | Autumn's mechanic (design.md). |
| Press and hold controls | Dropped in winter for timing errors (CLAUDE.md). |

## Rules summary for implementers
- `TileKind` adds `thaw`, `snowbank`, `rotten`, `river` (plus a `dir`), `seed`, `mud`. `ObjectType` adds `log`, `seal`. `Season` adds `spring`; base is 0 until a thaw tile is at offset 0 or more, then 1. Optional `LevelDef.thawed: true` starts a level after the thaw.
- Offset ranges: thaw -2..0, seed -2..0, snowbank -1..1, rotten 0..1, river -1..1, mud -1..0. `loadLevel` checks each.
- `step` order: apply the action, then `settle` (drift), then `isStable`. `slideEnd` stops at snowbank walls, shrubs and mud.
- `explainRefusal` codes to add: `thaw_sinks`, `snow_wall`, `rotten_thick`, `log_floating`, `seed_blocked`, `mud_stuck`, `seal_land`, `seal_freeze`, `thaw_lit`.
- Solver: `walkDistances` and `walkPath` allow floating logs; heuristic = goals-left when the level has rivers or slides; state key unchanged.
- Tests: conservation on random play with every new tile; BFS cross-check on small boards per mechanic; drift always ends; refusal agrees with `step`.

## Arc structure

| Act | Slots | Stone | Teaches | Recaps from winter |
|---|---|---|---|---|
| 1 Breakup | 1-8 | 1 | snowbank, thaw stone, rotten ice | stove, crate, slide, plate and gate, hearth |
| 2 Driftwood | 9-15 | 2 | log, river current, riding | stone of two, gate |
| 3 Meadow | 16-21 | 2 | seed, mud | slide, hearth, plate |
| 4 Seal Bay | 22-26 | 2-3 | seal pup | deep pond, stone of three |
| 5 Finale | 27-30 | 2-3 | combinations only | everything |

Stone size starts back at 1: a tight budget makes the new tiles hard, and each bigger stone comes with a new warmth sink (seeds, mud, deep pond) that keeps it tight.

## Level by level

Par and plan targets are for the shortest solution from `npm run analyze`; two-load levels count plans after merging orders that only swap independent moves.

| Slot | Working name | Mechanics | Stone | The idea to find | Target par | Max plans | Intro |
|---|---|---|---|---|---|---|---|
| 1 | Snowbanks | snowbank, stove | 1 | Cold is the wall: melt the bank with warmth taken from the strait you need frozen anyway. | 14-18 | any | Guided tutorial |
| 2 | The Thaw Stone | thaw, snowbank | 1 | Three banks, one warmth: get the stove across first, then light the thaw to melt them all. Thawing first is dead. | 20-24 | 10 | Intro card |
| 3 | Rotten Ice | rotten, crate, stove | 1 | Rotten ice never holds the stove: the crate takes the short way, the stove the long one. | 20-25 | 10 | Short card |
| 4 | Before the Thaw | thaw, rotten, crate, stove | 1 | Two loads, one thaw: place the stove, then thaw so the crate's banks melt, but not before the crate is on its last solid tile. | 26-30 | 8 | none |
| 5 | Wall of Snow | snowbank, slide | 1 | Freeze slush back into a bank to stop a sliding stove. | 26-32 | 6 | none |
| 6 | Banks and Gates | snowbank, plate, gate | 1 | A bank refrozen behind the crate keeps it on the plate path; the order of melting decides everything. | 30-34 | 6 | none |
| 7 | Spring Fire | thaw, hearth, gate | 1 | The hearth and the thaw want the same warmth; light the hearth while ice still holds you, then thaw. | 32-36 | 5 | none |
| 8 | Breakup | thaw, snowbank, rotten, slide, gate | 1 | Act peak: an exact order of melt, slide, refreeze, thaw. | 36-42 | 4 | none |
| 9 | Driftwood | log | 2 | Push the log into open water and walk across it. | 16-20 | any | Intro card + guided step |
| 10 | Frozen In | log | 2 | Freeze under the log to free it, move it, melt again to set it as a bridge elsewhere. | 24-28 | 8 | none |
| 11 | The River | river, log | 2 | The log drifts until stopped; freeze one tile downstream to choose where it lands. | 22-26 | 8 | Intro card |
| 12 | Ice Dam | river, log (ride) | 2 | Stand on the log, melt the ice dam ahead, ride to the far shore. | 26-32 | 6 | Short card |
| 13 | Two Rafts | log x2, river, crate | 2 | The first log is the stopper for the second; the crate crosses on thin ice beside them. | 30-36 | 5 | none |
| 14 | Thaw the River | river, thaw, log, stove | 2 | Stove across first; line up the logs on frozen river; the thaw starts the whole river at once. | 34-40 | 4 | none |
| 15 | Logjam | log, river, snowbank, plate, gate | 2 | Act peak: a log jam made on purpose holds the crate's path open. | 40-46 | 3 | none |
| 16 | First Green | seed, slide | 2 | Grow a shrub where the stove must stop. | 18-22 | 8 | Intro card |
| 17 | Hedge Row | seed, river, log | 2 | Grow the stopper for a drifting log; the wrong sprout walls the river forever. | 26-30 | 6 | none |
| 18 | Spring Mud | mud, stove | 2 | The stove may enter soft mud but must be frozen out; plan the round trip. | 22-26 | 6 | Intro card |
| 19 | Mud Brake | mud, slide, crate | 2 | Soft mud at the end of a slide lane is a brake; freeze it again to send the load on. | 30-34 | 5 | none |
| 20 | Seeds and Fire | seed, mud, hearth, gate | 2 | Warmth split three ways: the fire, the stopper, the soft spot. | 34-40 | 4 | none |
| 21 | Meadow | seed, mud, slide, log | 2 | Act peak: build two stoppers and one bridge with four warmth. | 42-48 | 3 | none |
| 22 | Seal Pup | seal | 2 | Melt the pup's channel but keep a frozen path beside it to push from. | 20-24 | 8 | Intro card |
| 23 | Against the Stream | seal, river | 2 | The river pushes the pup the wrong way: freeze the river ahead to stop it, then push. | 30-34 | 5 | none |
| 24 | Deep Thaw | deep pond, thaw, stove | 3 | After the thaw only a deep pond at -2 or colder holds the stove: bank the cold there first. | 32-38 | 4 | Short recap card |
| 25 | Mother Seal | seal, log, river | 3 | The pup and the raft share one channel; the log is your footing and the pup's stopper. | 38-44 | 3 | none |
| 26 | Flood Plain | seal, mud, snowbank, thaw | 3 | Act peak: thaw at the one moment the stove is safe and the pup's banks all melt together. | 44-50 | 3 | none |
| 27 | The Breakup | thaw, log, river, snowbank, rotten, stove | 2 | Finale 1: stove home on a tight stone of two before the river runs. | 48-54 | 3 | none |
| 28 | Green Shore | seed, mud, seal, river, hearth | 3 | Finale 2: stoppers you grow decide where the pup and the log end. | 50-56 | 2 | none |
| 29 | The Last Floe | deep pond, thaw, log ride, crate, stove | 3 | Finale 3: ride the last floe after banking the stove's cold in the deep pond. | 54-60 | 2 | none |
| 30 | Grandmother's Garden | everything | 3 | Bookend: stove into the cottage before the thaw, then thaw, float the log, bring the pup home, grow the garden hedge. | 58-70 | 1 | Story card only |

Winter for comparison: finale par 40-50 with at most 3 plans; act peaks 36-39. Spring act peaks are 40-50 and its finale 48-70 with 1 to 3 plans.

Rows 22 to 30 above are the first sketch; the revised plan below replaces them.

## Remaining levels, revised plan (slots 22 to 30, December 2026)

### What acts 2 and 3 taught us
- Length is not difficulty, and long boards do not fit the budget. Act peaks missed their par (slot 15: 34 for 40-46; slot 21: 41 for 42-48) because every board long enough blew the 2M-node cap, and the twin check (which explores the whole space when the twin is unsolvable) is the first thing to break. So par targets drop and the difficulty comes from interactions: one object with two jobs, irreversible steps (seed, thaw) whose order matters, and warmth that several sinks compete for.
- Slot 20 (Seeds and Fire) is too loose (about 12,000 shortest plans). It is redone in S4 with the lessons below: a single corridor through the gate, the hearth and the seed fed from one small supply.
- What made puzzles hard without making them big: a full stone at the start (you must find somewhere to spend before you can freeze), a stopper you have to build (shrub, frozen dam, refrozen bank), and a tile that serves the keeper first and a load later.

### New mechanic 9: sluice (a river switched by a plate)
- Tile `sluice`: a river tile with two directions, `dir` (plate empty) and `alt` (every plate loaded). It is a river in every other way: offset -1..1, frozen it holds like ice, open it drifts floating loads. One or two per level.
- Why: drift becomes something you route, not just something you stop. Where a log or the pup ends depends on a load you placed earlier on a plate, and a load lifted off the plate switches it back. Puzzles get a second layer (set the switch, send the raft, reset the switch) on a small board.
- Rules: `drift` reads the direction from the state (plates loaded or not); `loadLevel` rejects loops in either setting and loads that would drift at the start in either setting. Nothing else changes: the switch is the existing plate rule, so the state key is unchanged and the solver needs no new state.
- Readability: the arrow on the tile turns with an animation when the plate changes; the drift path preview already planned for rivers shows the current route.
- Winter twin for the load-bearing test: a river fixed at `dir`.
- Cost: rules small (direction lookup, load check for both settings), art one tile (river with a wooden gate), refusal none new.

### Seal pup (mechanic 8, as planned, with decisions)
- Object `seal`: only in open water (temperature 1 or more). Pushed like a load from any tile the keeper stands on, including a floating log. Onto ice or land is refused (`seal_land`); freezing or taking from its tile is refused (`seal_freeze`). On a river or sluice it drifts like a floating log. The keeper never stands on it.
- A seal's goal ring is on water. The thaw helps it (more open water) and hurts the stove: seal levels are where the thaw's order matters most.
- Winter twin: seal to log (a log floats too but can also be pushed on ice and stood on), so a seal level whose twin keeps par did not need the pup.
- Random-play test: a seal is never on a tile below temperature 1, and never on land.

### Level by level (revised)

| Slot | Working name | Mechanics | Stone | The idea to find | Target par | Max plans | Card |
|---|---|---|---|---|---|---|---|
| 22 | Seal Pup | seal | 2 | Melt the pup's channel but keep a frozen path beside it to push from: the same warmth cannot do both. | 18-22 | 8 | Intro card |
| 23 | Against the Stream | seal, river | 2 | The current carries the pup away from its mother; freeze the tile below it as a stop, push it across, then melt the stop to let it ride the last stretch. | 24-28 | 5 | none |
| 24 | Deep Thaw | deep, thaw, stove, seal | 3 | After the thaw only a deep pond at -2 holds the stove: bank its cold first, take the stove across, then thaw so the pup's bay opens. | 28-34 | 4 | Recap card (deep) |
| 25 | The Sluice | sluice, log, plate, crate | 2 | Intro. The crate on the plate turns the river; send the log down the other branch as a bridge, then take the crate off and on again to bring the second branch back. | 24-30 | 5 | Intro card |
| 26 | Mother Seal | seal, log, river, sluice | 3 | Act peak: the log is your raft and the pup's stopper; the sluice decides which bay each of them reaches, and the plate's load is the crate you also need at its ring. | 34-42 | 3 | none |
| 27 | The Breakup | thaw, log, river, snowbank, rotten, stove | 2 | Finale 1: the stove home over the last thick ice before the thaw runs the river, with the log riding the melt to the far shore. | 36-44 | 3 | none |
| 28 | Green Shore | seed, mud, seal, sluice | 3 | Finale 2: two stoppers you grow decide where the pup and the log end; mud holds the switch load still while the river runs. | 38-46 | 2 | none |
| 29 | The Last Floe | deep, thaw, log ride, crate, stove | 3 | Finale 3: bank the stove's cold in the deep pond, thaw, then ride the last floe to bring the crate home. | 40-48 | 2 | none |
| 30 | Grandmother's Garden | everything, in four small rooms | 3 | Bookend: stove into the cottage before the thaw, then thaw, float the log, bring the pup home, grow the garden hedge. Rooms joined by gates so the solver sees one room's choices at a time. | 44-56 | 1-2 | Story card only |
| 20 | Seeds and Fire (redo) | seed, mud, hearth, gate | 2 | One supply feeds the hearth, the shrub and the soft spot, through a single gate corridor. | 30-36 | 6 | none |

Targets: at least 3 legal first moves and 1 dead (from slot 26, at least 4 and 2); every new tile load-bearing against its twin; warmth tiles at most 10; at most 3 movable objects (4 only in slot 30, in separate rooms); `analyze` and every twin under 2M nodes. Finale par drops from 48-70 to 36-56; difficulty is held by the plan count (2 or fewer from slot 28) and dead first moves instead.

### Decision (December 2026): act 4 is cut to three levels

Seal levels are slow to analyse (a 3-row board with a seal and a river takes about a minute to analyse, and the generator manages a few boards an hour), so act 4 is cut to slots 22 to 24 (seal, seal and river, deep thaw). The sluice moves into the finale, which grows to six levels, slots 25 to 30. Slot numbers and names are unchanged; only the act boundary moves:

| Act | Slots | Stone | Teaches | Recaps |
|---|---|---|---|---|
| 4 Seal Bay | 22-24 | 2-3 | seal pup | river, deep pond, thaw |
| 5 Finale | 25-30 | 2-3 | sluice (slot 25), then combinations | everything |

Update (user decision after S5): act 4 closed at slots 22 and 23, because a seal level with a thaw stone and a deep pond was too big for the search tools. Slot 24 (Deep Thaw) joins the finale, so the finale is seven levels, slots 24 to 30, and is built together with the sluice levels in S6. Slot 24 may be redesigned as a single-load seal and thaw level.

Milestones: S5 was act 4 (22-23); S6 is the finale (24-30) and the difficulty sweep. Slot 25's intro card (`SPRING25_INTRO`) is already written. Slot 26 (Mother Seal) is now the first finale level, not an act peak: its targets drop to par 30-38 and 3 plans.

### How the finale stays inside the budget
- Rooms: slot 30 is built as four small rooms joined by gates that open in a fixed order (plate, hearth, thaw), so each room is a small puzzle and the solver's frontier stays narrow.
- Rock corridors and one-tile chokepoints, at most 10 warmth tiles, a stone of two where three would add states without adding ideas.
- Twins checked first: a design is only kept once every twin finishes under 2M nodes.
- If a level cannot reach its target within the budget, it ships at the best par found and the miss is listed in docs/levels.md, as in acts 2 and 3.

## Difficulty targets (tested)

| Target | Winter | Spring |
|---|---|---|
| Max shortest plans, non-tutorial levels | 10 after slot 10 | 10 from slot 2, 6 from slot 5, 3 from slot 15, 1 at slot 30 |
| Dead first moves | at least 1 after slot 10 | at least 1 from slot 2, at least 2 from slot 15, at least 3 in the finale |
| Legal first moves | at least 3 | at least 3 (4 from slot 15) |
| Par rises within an act | yes | yes, and each act peak beats the previous one |
| Finale par | above 39 | 48 and up |
| Mechanic is load-bearing | slides tested | every new tile: replacing it with its plain winter twin (snowbank to water, log to crate, river to water, seed to land, mud to land) changes par or makes the level unsolvable |

## Solver budget per level
- Warmth tiles: at most 10 (shallow and snowbank count 3, mud and rotten 2, deep 7, thaw and seed count 2 to 3 but only go up).
- Movable objects: at most 3 (stove, crate, log, seal), 4 only in the finale with tight corridors.
- `analyze` must finish under 2M nodes on a single core in under a minute; the generator runs at most one search at a time.

## Milestones (stop for approval after each)

| # | Build | Done when |
|---|---|---|
| S0 | Offset-only tiles: thaw, snowbank, rotten, seed, mud. Rules, refusals, messages, solver checks, BFS cross-check on tiny boards. | Tests pass; conservation on random play with every tile. No levels yet. |
| S1 | Act 1 (slots 1-8): boards from the hill-climb generator plus hand edits, art for the five tiles, spring chapter in src/chapters.ts with new ids `spring1`..`spring30`, intro cards, slot 1 tutorial. | Each level meets its row and the targets table; browser check plays spring 1. |
| S2 | Log and river: shared keeper tile, `settle`, goals-left heuristic, drift animation, log and river art. Act 2 (9-15). | Drift always ends (test); riding replays through `step`; act 2 meets targets. |
| S3 | Act 3 (16-21) with seed and mud art. | Targets met; load-bearing tests for seed and mud. |
| S4 | Seal pup and sluice: rules, refusals (`seal_land`, `seal_freeze`), drift for both, tests (seal never below temperature 1 on random play; sluice loop check in both settings; BFS cross-check on tiny boards), art (seal pup, mother as scenery, sluice tile), intro cards for slots 22 and 25. Slot 20 redone. | Tests pass; slot 20 meets its revised row. No new levels besides slot 20. |
| S5 | Act 4 (22-24, cut from 22-26 by the December 2026 decision above). | Each level meets its revised row or lists its miss; load-bearing tests for seal and sluice; browser check plays slot 22's card. |
| S6 | Finale (25-30, six levels: the sluice, then combinations), the difficulty test over all spring levels, docs/levels.md notes. | Every spring level passes the targets test or lists its miss; playtest of slots 1, 9, 16, 22 and 30 by at least 2 people. |

## How to verify difficulty
For each level, record in docs/levels.md and check in tests/levels.test.ts:
- **par** from `solve` (equals `par` in the JSON).
- **shortest plans** from `analyze`, merged across independent load orders on multi-load levels.
- **first moves** from `firstMoves`: number legal, number dead, number optimal.
- **load-bearing**: par with the new tile swapped for its winter twin.
- Generator score as in winter, `par - 2.5 * log2(plans)`, plus +3 per dead first move, with the act's required mechanics enforced. Pick by hand from the top boards; reject boards that look like an earlier one.

## Risks
- After the thaw, shallow ice cannot hold the stove. That is the theme (move the stove before spring), but post-thaw stove puzzles depend on deep ponds and land.
- Keeper and log on one tile touches rules, renderer, session and input. Build it behind tests first (S2).
- Drift is the least readable rule. Keep rivers short, show the drift path while a push or give is pressed, and animate tile by tile.
- Plan counts with three or four objects inflate; use the merged-order metric.
- Large finale boards may hit the 2M cap. Fallback: more rock and corridors, fewer warmth tiles, a stone of two.
- Saved progress: spring uses new ids, so winter best scores and unlocks are untouched; spring unlocks after winter slot 30.
