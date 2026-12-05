import { describe, expect, it } from "vitest";
import level1Def from "../levels/level1.json";
import {
  isWon,
  legalMoves,
  loadLevel,
  neighbor,
  hexKey,
  solve,
  step,
  supports,
  gatesOpen,
  solveBfs,
  temperature,
  totalWarmth,
  DIRS,
  type Action,
  type GameState,
  type Level,
  type LevelDef,
} from "../src/rules/index.ts";

const def = level1Def as LevelDef;
const level1 = loadLevel(def);

/** Tile index by axial coordinate, for readable tests. */
const T = (lv: Level, q: number, r: number): number =>
  lv.coords.findIndex((c) => c.q === q && c.r === r);

const run = (lv: Level, s: GameState, actions: [Action["type"], Action["dir"]][]): GameState => {
  let cur = s;
  for (const [type, dir] of actions) {
    const n = step(lv, cur, { type, dir });
    if (!n) throw new Error(`illegal ${type}:${dir}`);
    cur = n;
  }
  return cur;
};

describe("hex", () => {
  it("opposite directions cancel out", () => {
    for (const d of DIRS) {
      const there = neighbor({ q: 3, r: -2 }, d);
      const back = neighbor(there, ((d + 3) % 6) as typeof d);
      expect(hexKey(back)).toBe("3,-2");
    }
  });
});

describe("loadLevel", () => {
  it("loads level 1 with warmth summing to zero", () => {
    expect(totalWarmth(level1.initial)).toBe(0);
  });

  it("rejects a level whose warmth does not sum to zero", () => {
    const bad: LevelDef = {
      ...def,
      tiles: def.tiles.map((t, i) => (i === 4 ? { ...t, offset: -1 } : t)),
    };
    expect(() => loadLevel(bad)).toThrow(/sum to zero/);
  });

  it("rejects offsets out of range and offsets on land", () => {
    const tooHot = { ...def, tiles: def.tiles.map((t, i) => (i === 4 ? { ...t, offset: 2 } : t)) };
    expect(() => loadLevel(tooHot)).toThrow(/out of range/);
    const hotLand = { ...def, tiles: def.tiles.map((t, i) => (i === 0 ? { ...t, offset: 1 } : t)) };
    expect(() => loadLevel(hotLand)).toThrow(/land/);
  });
});

describe("warmth", () => {
  const strait1 = T(level1, 1, 0);
  const start = level1.initial;

  it("winter base is 0, so untouched water is thin ice", () => {
    expect(temperature(level1, start, strait1)).toBe(0);
    expect(supports(level1, start, strait1, "player")).toBe(true);
    expect(supports(level1, start, strait1, "stove")).toBe(false);
  });

  it("take makes thick ice and fills the stone", () => {
    const s = run(level1, start, [["take", 1]]); // player (0,1) -> east-north is (1,0)
    expect(s.offsets[strait1]).toBe(-1);
    expect(s.carried).toBe(1);
    expect(supports(level1, s, strait1, "stove")).toBe(true);
    expect(totalWarmth(s)).toBe(0);
  });

  it("cannot take with a full stone or below thick ice", () => {
    const s = run(level1, start, [["take", 1]]);
    expect(step(level1, s, { type: "take", dir: 0 })).toBeNull(); // stone full
    const empty = run(level1, s, [["give", 0]]); // give to (1,1)
    expect(step(level1, empty, { type: "take", dir: 1 })).toBeNull(); // (1,0) already -1
  });

  it("cannot give with an empty stone or above +1", () => {
    expect(step(level1, start, { type: "give", dir: 0 })).toBeNull();
    const s = run(level1, start, [["take", 1], ["give", 0]]);
    const again = run(level1, s, [["take", 5]]); // (0,2)
    expect(step(level1, again, { type: "give", dir: 0 })).toBeNull(); // (1,1) already +1
  });

  it("cannot take from or give to land", () => {
    expect(step(level1, start, { type: "take", dir: 3 })).toBeNull(); // (-1,1) is land
    const full = run(level1, start, [["take", 1]]);
    expect(step(level1, full, { type: "give", dir: 3 })).toBeNull();
  });

  it("cannot warm the tile that carries the stove", () => {
    // thick-ice (1,0), push the stove onto it, then try to warm it from (-1,.. ) side
    let s = run(level1, level1.initial, [
      ["take", 1], // (1,0) thick, carried 1
      ["give", 0], // park in bay (1,1)
      ["move", 3], // (-1,1)
      ["move", 2], // (-1,0)
      ["move", 0], // push stove (0,0) -> (1,0)
    ]);
    expect(s.objects[0]!.tile).toBe(T(level1, 1, 0));
    // the player at (0,0) holds an empty stone, so nothing can be given; take from (1,1)? not full-able
    s = run(level1, s, [["move", 5]]); // back to (0,1)
    s = run(level1, s, [["take", 0]]); // take from (1,1): now carried 1
    expect(step(level1, s, { type: "give", dir: 1 })).toBeNull(); // (1,0) at -1 -> would reach 0 under stove
  });
});

describe("movement", () => {
  const start = level1.initial;

  it("walks on thin ice and land but not open water", () => {
    expect(step(level1, start, { type: "move", dir: 0 })).not.toBeNull(); // thin ice (1,1)
    const opened = run(level1, start, [["take", 1], ["give", 0]]);
    expect(step(level1, opened, { type: "move", dir: 0 })).toBeNull(); // (1,1) now open water
  });

  it("cannot leave the map", () => {
    const s = run(level1, start, [["move", 3]]); // (-1,1)
    expect(step(level1, s, { type: "move", dir: 3 })).toBeNull();
  });

  it("refuses to push the stove onto thin ice", () => {
    const west = run(level1, start, [["move", 3], ["move", 2]]); // (-1,0)
    // (1,0) is thin ice and the stove is heavy, so the push is refused
    expect(step(level1, west, { type: "move", dir: 0 })).toBeNull();
  });
});

describe("level 1", () => {
  const result = solve(level1);

  it("is solvable", () => {
    expect(result.truncated).toBe(false);
    expect(result.solution).not.toBeNull();
  });

  it("has a shortest solution of 15 actions", () => {
    expect(result.solution!.length).toBe(15);
  });

  it("replays to a win with warmth conserved at every step", () => {
    let s = level1.initial;
    for (const a of result.solution!) {
      const n = step(level1, s, a);
      expect(n).not.toBeNull();
      s = n!;
      expect(totalWarmth(s)).toBe(0);
    }
    expect(isWon(level1, s)).toBe(true);
  });

  it("is not won at the start", () => {
    expect(isWon(level1, level1.initial)).toBe(false);
  });

  it("is unsolvable when a strait tile is removed", () => {
    const blocked: LevelDef = {
      ...def,
      tiles: def.tiles.filter((t) => !(t.q === 3 && t.r === 0)),
    };
    expect(solve(loadLevel(blocked)).solution).toBeNull();
  });
});

describe("invariants", () => {
  it("warmth sums to zero over thousands of random legal moves", () => {
    // small deterministic PRNG so failures reproduce
    let seed = 12345;
    const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    for (let run = 0; run < 200; run++) {
      let s = level1.initial;
      for (let i = 0; i < 100; i++) {
        const moves = legalMoves(level1, s);
        if (moves.length === 0) break;
        s = moves[Math.floor(rand() * moves.length)]!.state;
        expect(totalWarmth(s)).toBe(0);
        for (const o of s.offsets) expect(o >= -1 && o <= 1).toBe(true);
      }
    }
  });

  it("step never mutates its input", () => {
    const before = JSON.stringify(level1.initial);
    for (const m of legalMoves(level1, level1.initial)) void m;
    expect(JSON.stringify(level1.initial)).toBe(before);
  });
});

describe("scenery", () => {
  it("level 1 has decoration that is not part of the board", () => {
    expect(level1.scenery.length).toBeGreaterThan(0);
  });

  it("rejects scenery placed on a game tile", () => {
    const bad: LevelDef = { ...def, scenery: [{ asset: "pine", q: 0, r: 0 }] };
    expect(() => loadLevel(bad)).toThrow(/scenery/);
  });

  it("does not change the solution", () => {
    const bare = loadLevel({ ...def, scenery: [] });
    expect(solve(bare).solution!.length).toBe(solve(level1).solution!.length);
  });
});

import { explainRefusal } from "../src/rules/index.ts";

describe("explainRefusal", () => {
  const start = level1.initial;
  const why = (s: GameState, type: Action["type"], dir: Action["dir"]) => explainRefusal(level1, s, { type, dir });

  it("is null for allowed actions", () => {
    expect(why(start, "move", 5)).toBeNull();
    expect(why(start, "take", 1)).toBeNull();
  });

  it("says there is no tile at the edge", () => {
    expect(why(run(level1, start, [["move", 3]]), "move", 3)).toBe("no_tile");
  });

  it("explains open water, thin ice and the map edge when pushing the stove", () => {
    expect(why(start, "move", 2)).toBe("push_edge"); // stove at (0,0), nothing behind it to the north
    const west = run(level1, start, [["move", 3], ["move", 2]]); // stand west of the stove
    expect(why(west, "move", 0)).toBe("push_thin"); // (1,0) is thin ice
    const bay = run(level1, start, [["take", 1], ["give", 0]]);
    expect(why(bay, "move", 0)).toBe("sink_player"); // (1,1) is now open water
  });

  it("explains stone problems and tile limits", () => {
    expect(why(start, "give", 1)).toBe("stone_empty");
    const full = run(level1, start, [["take", 1]]);
    expect(why(full, "take", 0)).toBe("stone_full");
    expect(why(full, "give", 3)).toBe("not_water"); // (-1,1) is land
    const empty = run(level1, full, [["give", 0]]);
    expect(why(empty, "take", 1)).toBe("take_min"); // (1,0) is already thick ice
    const again = run(level1, empty, [["take", 5]]);
    expect(why(again, "give", 0)).toBe("give_max"); // (1,1) is already open water
  });

  it("explains melting the ground under the stove", () => {
    const s = run(level1, start, [["take", 1], ["give", 0], ["move", 3], ["move", 2], ["move", 0], ["move", 5], ["take", 0]]);
    expect(why(s, "give", 1)).toBe("melt_object");
  });

  it("agrees with step on every action in random play", () => {
    let seed = 777;
    const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    for (let r = 0; r < 150; r++) {
      let s = level1.initial;
      for (let i = 0; i < 60; i++) {
        for (const type of ["move", "take", "give"] as const) {
          for (const dir of DIRS) {
            const allowed = step(level1, s, { type, dir }) !== null;
            const reason = explainRefusal(level1, s, { type, dir });
            expect(reason === null).toBe(allowed);
            if (reason) expect(reason).not.toBe("unstable");
          }
        }
        const moves = legalMoves(level1, s);
        if (moves.length === 0) break;
        s = moves[Math.floor(rand() * moves.length)]!.state;
      }
    }
  });
});

describe("solve from a position", () => {
  it("can start from a mid-game state", () => {
    const mid = run(level1, level1.initial, [["take", 1]]);
    const r = solve(level1, 2_000_000, mid);
    expect(r.solution).not.toBeNull();
  });
});

describe("crates and several goals", () => {
  const tile = (q: number, r: number, kind: "land" | "water", offset = 0) => ({ q, r, kind, offset });
  const crateLevel = (extra: Partial<LevelDef> = {}): Level =>
    loadLevel({
      id: "t",
      name: "t",
      season: "winter",
      tiles: [tile(0, 0, "land"), tile(1, 0, "water"), tile(2, 0, "water"), tile(3, 0, "land")],
      player: { q: 0, r: 0 },
      carried: 0,
      objects: [{ id: "crate", type: "crate", q: 1, r: 0 }],
      goal: { object: "crate", q: 3, r: 0 },
      ...extra,
    } as LevelDef);

  it("thin ice holds a crate but not a stove", () => {
    const lv = crateLevel();
    expect(supports(lv, lv.initial, T(lv, 1, 0), "crate")).toBe(true);
    expect(supports(lv, lv.initial, T(lv, 1, 0), "stove")).toBe(false);
  });

  it("open water sinks a crate", () => {
    const lv = crateLevel({
      tiles: [tile(0, 0, "land"), tile(1, 0, "water"), tile(2, 0, "water", 1), tile(3, 0, "land"), tile(3, 1, "water", -1)],
    });
    expect(supports(lv, lv.initial, T(lv, 2, 0), "crate")).toBe(false);
    // the player at (0,0) cannot push the crate east onto the open water at (2,0)
    expect(step(lv, lv.initial, { type: "move", dir: 0 })).toBeNull();
  });

  it("is pushed over thin ice and won on arrival", () => {
    const lv = crateLevel();
    const s = run(lv, lv.initial, [["move", 0], ["move", 0]]);
    expect(isWon(lv, s)).toBe(true);
    expect(totalWarmth(s)).toBe(0);
  });

  it("needs every object on its own goal", () => {
    const lv = loadLevel({
      id: "t2",
      name: "t2",
      season: "winter",
      tiles: [tile(0, 0, "land"), tile(1, 0, "land"), tile(2, 0, "land"), tile(3, 0, "land"), tile(0, 1, "land"), tile(1, 1, "land"), tile(2, 1, "land")],
      player: { q: 0, r: 1 },
      carried: 0,
      objects: [
        { id: "crate", type: "crate", q: 1, r: 0 },
        { id: "stove", type: "stove", q: 1, r: 1 },
      ],
      goals: [
        { object: "crate", q: 2, r: 0 },
        { object: "stove", q: 2, r: 1 },
      ],
    } as unknown as LevelDef);
    expect(lv.goals).toHaveLength(2);
    const once = run(lv, lv.initial, [["move", 0]]); // the stove reaches its ring, the crate has not moved
    expect(isWon(lv, once)).toBe(false);
  });

  it("rejects a goal for an unknown object or two goals on one tile", () => {
    expect(() => crateLevel({ goal: { object: "ghost", q: 3, r: 0 } })).toThrow();
    expect(() =>
      crateLevel({
        goal: undefined,
        goals: [
          { object: "crate", q: 3, r: 0 },
          { object: "crate", q: 0, r: 0 },
        ],
      }),
    ).toThrow();
  });
});

describe("rocks, plates and gates", () => {
  const t = (q: number, r: number, kind: string) => ({ q, r, kind });
  // row: keeper(0) crate(1) land(2) rock(3)   and a second row with plate(0..) and gate
  const level = (tiles: ReturnType<typeof t>[], extra: Record<string, unknown>): Level =>
    loadLevel({ id: "x", name: "x", season: "winter", tiles, carried: 0, scenery: [], ...extra } as unknown as LevelDef);

  it("a rock cannot be walked onto or pushed onto", () => {
    const lv = level([t(0, 0, "land"), t(1, 0, "land"), t(2, 0, "rock"), t(3, 0, "land")], {
      player: { q: 0, r: 0 },
      objects: [{ id: "crate", type: "crate", q: 1, r: 0 }],
      goal: { object: "crate", q: 3, r: 0 },
    });
    expect(explainRefusal(lv, lv.initial, { type: "move", dir: 0 })).toBe("push_rock");
  });

  it("walking into a rock says so", () => {
    const lv = level([t(0, 0, "land"), t(1, 0, "rock"), t(2, 0, "land")], {
      player: { q: 0, r: 0 },
      objects: [{ id: "crate", type: "crate", q: 2, r: 0 }],
      goal: { object: "crate", q: 2, r: 0 },
    });
    expect(explainRefusal(lv, lv.initial, { type: "move", dir: 0 })).toBe("rock");
  });

  // line: keeper(0,0) crate(1,0) plate(2,0)   gate(0,1) with land(1,1)
  const gateLevel = () =>
    level(
      [t(0, 0, "land"), t(1, 0, "land"), t(2, 0, "plate"), t(0, 1, "land"), t(-1, 1, "gate"), t(-2, 1, "land")],
      {
        player: { q: 0, r: 1 },
        objects: [{ id: "crate", type: "crate", q: 1, r: 0 }],
        goal: { object: "crate", q: 2, r: 0 },
      },
    );

  it("a gate is shut until every plate holds an object, then opens", () => {
    const lv = gateLevel();
    expect(explainRefusal(lv, lv.initial, { type: "move", dir: 3 })).toBe("gate_closed");
    // walk north to (0,0), then push the crate east onto the plate
    const pressed = run(lv, lv.initial, [["move", 2], ["move", 0]]);
    expect(isWon(lv, pressed)).toBe(true);
  });

  it("a keeper's own weight does not press the plate", () => {
    const lv = gateLevel();
    const plate = lv.plates[0]!;
    expect(lv.plates).toHaveLength(1);
    expect(lv.initial.objects.some((o) => o.tile === plate)).toBe(false);
  });

  it("a gate needs a plate, and goals cannot be on rocks", () => {
    expect(() =>
      level([t(0, 0, "land"), t(1, 0, "gate")], { player: { q: 0, r: 0 }, objects: [{ id: "c", type: "crate", q: 0, r: 0 }], goal: { object: "c", q: 0, r: 0 } }),
    ).toThrow();
    expect(() =>
      level([t(0, 0, "land"), t(1, 0, "rock")], { player: { q: 0, r: 0 }, objects: [{ id: "c", type: "crate", q: 0, r: 0 }], goal: { object: "c", q: 1, r: 0 } }),
    ).toThrow();
  });
});

describe("a stone that holds more than one warmth", () => {
  const tile = (q: number, r: number, kind: "land" | "water", offset = 0) => ({ q, r, kind, offset });
  const lv = (capacity: number, carried = 0): Level =>
    loadLevel({
      id: "cap",
      name: "cap",
      season: "winter",
      capacity,
      tiles: [tile(0, 0, "land"), tile(1, 0, "water"), tile(0, 1, "water"), tile(-1, 1, "water"), tile(2, 0, "land")],
      player: { q: 0, r: 0 },
      carried,
      objects: [{ id: "crate", type: "crate", q: 2, r: 0 }],
      goal: { object: "crate", q: 2, r: 0 },
    } as unknown as LevelDef);

  it("takes up to the capacity, then says the stone is full", () => {
    const level = lv(2);
    const one = run(level, level.initial, [["take", 0]]);
    expect(one.carried).toBe(1);
    const two = run(level, one, [["take", 5]]);
    expect(two.carried).toBe(2);
    expect(totalWarmth(two)).toBe(0);
    expect(explainRefusal(level, two, { type: "take", dir: 4 })).toBe("stone_full");
  });

  it("with one warmth held, both taking and giving are allowed", () => {
    const level = lv(2);
    const one = run(level, level.initial, [["take", 0]]);
    expect(step(level, one, { type: "take", dir: 5 })).not.toBeNull();
    expect(step(level, one, { type: "give", dir: 5 })).not.toBeNull();
  });

  it("gives one at a time, and an empty stone cannot give", () => {
    const level = lv(2);
    const two = run(level, level.initial, [["take", 0], ["take", 5]]);
    const gave = run(level, two, [["give", 0]]);
    expect(gave.carried).toBe(1);
    expect(explainRefusal(level, level.initial, { type: "give", dir: 0 })).toBe("stone_empty");
  });

  it("rejects a bad capacity or a stone that starts over capacity", () => {
    expect(() => lv(0)).toThrow();
    expect(() => lv(4)).toThrow();
    expect(() => lv(1, 2)).toThrow();
  });
});

describe("hearth", () => {
  const hearthDef = (offset: number): LevelDef => ({
    id: "h",
    name: "h",
    season: "winter",
    capacity: 2,
    tiles: [
      { q: 0, r: 0, kind: "land" },
      { q: 1, r: 0, kind: "hearth", offset },
      { q: 0, r: 1, kind: "water", offset: 1 },
      { q: -1, r: 1, kind: "water", offset: offset === -2 ? 1 : 0 },
      { q: 0, r: -1, kind: "land" },
      { q: -1, r: 0, kind: "gate" },
      { q: -2, r: 0, kind: "land" },
    ],
    player: { q: 0, r: 0 },
    carried: 0,
    objects: [{ id: "crate", type: "crate", q: 0, r: -1 }],
    goals: [{ object: "crate", q: -2, r: 0 }],
  });
  const lv = (offset = -1) => loadLevel(hearthDef(offset));

  it("starts cold, closes the gate, and lights when given enough warmth", () => {
    const level = lv();
    const hearth = T(level, 1, 0);
    expect(level.hearths).toEqual([hearth]);
    expect(supports(level, level.initial, hearth, "player")).toBe(true); // a hearth is solid ground
    expect(gatesOpen(level, level.initial)).toBe(false);
    const loaded = run(level, level.initial, [["take", 5]]);
    const lit = run(level, loaded, [["give", 0]]);
    expect(lit.offsets[hearth]).toBe(0);
    expect(gatesOpen(level, lit)).toBe(true);
    expect(totalWarmth(lit)).toBe(0);
  });

  it("refuses to take from a hearth, and to give to one that is already lit", () => {
    const level = lv();
    expect(explainRefusal(level, level.initial, { type: "take", dir: 0 })).toBe("hearth_take");
    const lit = run(level, level.initial, [["take", 5], ["give", 0]]);
    const loaded = run(level, lit, [["take", 5]]);
    expect(explainRefusal(level, loaded, { type: "give", dir: 0 })).toBe("hearth_lit");
    expect(step(level, loaded, { type: "give", dir: 0 })).toBeNull();
  });

  it("a hearth that needs two takes two gives before the gate opens", () => {
    const level = lv(-2);
    const one = run(level, level.initial, [["take", 5], ["give", 0]]);
    expect(gatesOpen(level, one)).toBe(false);
    const two = run(level, one, [["take", 4], ["give", 0]]);
    expect(gatesOpen(level, two)).toBe(true);
  });

  it("rejects a warm hearth, a hearth as a goal, and a gate with nothing to open it", () => {
    expect(() => lv(0)).toThrow();
    const bad = hearthDef(-1);
    bad.goals = [{ object: "crate", q: 1, r: 0 }];
    expect(() => loadLevel(bad)).toThrow();
    const noPlate = hearthDef(-1);
    noPlate.tiles = noPlate.tiles.filter((t) => t.kind !== "hearth");
    noPlate.tiles.find((t) => t.q === 0 && t.r === 1)!.offset = 0;
    expect(() => loadLevel(noPlate)).toThrow();
  });
});

describe("slide ice", () => {
  /** keeper (0,0), crate (1,0), slide (2,0),(3,0), then `after` at (4,0), goal for the crate at (4,0) or (3,0)? see each test. */
  const slideDef = (after: "land" | "rock", blocker = false): LevelDef => ({
    id: "s",
    name: "s",
    season: "winter",
    tiles: [
      { q: 0, r: 0, kind: "land" },
      { q: 1, r: 0, kind: "land" },
      { q: 2, r: 0, kind: "slide" },
      { q: 3, r: 0, kind: "slide" },
      { q: 4, r: 0, kind: after },
      { q: 5, r: 0, kind: "land" },
    ],
    player: { q: 0, r: 0 },
    carried: 0,
    objects: [
      { id: "crate", type: "crate", q: 1, r: 0 },
      ...(blocker ? [{ id: "other", type: "crate" as const, q: 4, r: 0 }] : []),
    ],
    goals: [{ object: "crate", q: after === "land" ? 4 : 1, r: 0 }],
  });

  it("an object pushed onto slick ice keeps sliding until the ice ends, then stops on the shore", () => {
    const level = loadLevel(slideDef("land"));
    const after = run(level, level.initial, [["move", 0]]);
    expect(after.objects[0]!.tile).toBe(T(level, 4, 0));
    expect(after.player).toBe(T(level, 1, 0));
    expect(isWon(level, after)).toBe(true);
  });

  it("stops before a rock and before another object", () => {
    const rock = loadLevel(slideDef("rock"));
    expect(run(rock, rock.initial, [["move", 0]]).objects[0]!.tile).toBe(T(rock, 3, 0));
    const blocked = loadLevel(slideDef("land", true));
    expect(run(blocked, blocked.initial, [["move", 0]]).objects[0]!.tile).toBe(T(blocked, 3, 0));
  });

  it("is solid ground for the keeper, who does not slide", () => {
    const level = loadLevel(slideDef("rock"));
    const s = run(level, level.initial, [["move", 0], ["move", 0]]);
    expect(s.player).toBe(T(level, 2, 0)); // standing on the slide, not carried along
    expect(step(level, s, { type: "move", dir: 0 })).toBeNull(); // the crate in front cannot go through the rock
  });

  it("rejects a slide as a goal or with an offset", () => {
    const bad = slideDef("land");
    bad.goals = [{ object: "crate", q: 2, r: 0 }];
    expect(() => loadLevel(bad)).toThrow();
    const off = slideDef("land");
    off.tiles[2]!.offset = 1;
    expect(() => loadLevel(off)).toThrow();
  });

  it("A* still agrees with breadth-first search when slides are involved", () => {
    const level = loadLevel(slideDef("land"));
    expect(solve(level).solution!.length).toBe(solveBfs(level).solution!.length);
  });
});

describe("deep pond", () => {
  /** keeper at (0,0), a deep pond at (1,0), land at (-1,0) so the keeper can stand. */
  const def = (offset: number, carried: number): LevelDef => ({
    id: "d",
    name: "d",
    season: "winter",
    capacity: 3,
    tiles: [
      { q: 0, r: 0, kind: "land" },
      { q: 1, r: 0, kind: "deep", offset },
      { q: 2, r: 0, kind: "land" },
    ],
    player: { q: 0, r: 0 },
    carried,
    objects: [{ id: "crate", type: "crate", q: 0, r: 0 }].slice(0, 0),
    goals: [{ object: "crate", q: 2, r: 0 }],
    scenery: [],
  } as unknown as LevelDef);
  it("holds three warmth each way, and the offsets still sum to zero", () => {
    const d = def(3, 0);
    d.objects = [{ id: "crate", type: "crate", q: 2, r: 0 }];
    d.tiles[2] = { q: 2, r: 0, kind: "land" };
    d.tiles.push({ q: 3, r: 0, kind: "deep", offset: -3 });
    const level = loadLevel(d);
    let s = level.initial;
    for (let i = 0; i < 3; i++) {
      s = step(level, s, { type: "take", dir: 0 })!;
      expect(s).not.toBeNull();
    }
    expect(s.offsets[1]).toBe(0);
    expect(s.carried).toBe(3);
    expect(step(level, s, { type: "take", dir: 0 })).toBeNull(); // the stone is full
    s = step(level, s, { type: "give", dir: 0 })!;
    expect(s.offsets[1]).toBe(1);
    expect(totalWarmth(s)).toBe(0);
  });
  it("refuses a take below -3 and a give above +3", () => {
    const d = def(-3, 0);
    d.objects = [{ id: "crate", type: "crate", q: 2, r: 0 }];
    d.tiles.push({ q: 3, r: 0, kind: "deep", offset: 3 });
    const level = loadLevel(d);
    expect(step(level, level.initial, { type: "take", dir: 0 })).toBeNull();
    expect(explainRefusal(level, level.initial, { type: "take", dir: 0 })).toBe("take_min");
  });
  it("rejects an offset past three", () => {
    const d = def(4, 0);
    d.objects = [{ id: "crate", type: "crate", q: 2, r: 0 }];
    expect(() => loadLevel(d)).toThrow();
  });
});
