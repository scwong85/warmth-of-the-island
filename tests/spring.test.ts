import { describe, expect, it } from "vitest";
import {
  DIRS,
  explainRefusal,
  legalMoves,
  loadLevel,
  solve,
  solveBfs,
  snowWall,
  sprouted,
  step,
  temperature,
  thawed,
  totalWarmth,
  type Action,
  type GameState,
  type Level,
  type LevelDef,
  type TileKind,
} from "../src/rules/index.ts";

/**
 * Tiny spring boards drawn as text, one string per row (odd rows sit half a tile to the right).
 *   L land  R rock  P plate  ~ open water (+1)  . thin ice (0)  # thick ice (-1)
 *   T thaw stone (-1)  N snow wall (snowbank -1)  n slush (snowbank 0)  O rotten ice (0)  o rotten water (+1)
 *   Y seed (-1)  M frozen mud (-1)  m soft mud (0)
 *   k keeper on land  K keeper on thin ice  s stove  c crate (both on land)  S stove goal  C crate goal (land)
 */
function board(rows: string[], extra: Partial<LevelDef> = {}): LevelDef {
  const tiles: LevelDef["tiles"] = [];
  const objects: LevelDef["objects"] = [];
  const goals: NonNullable<LevelDef["goals"]> = [];
  let player = { q: 0, r: 0 };
  const KIND: Record<string, [TileKind, number]> = {
    L: ["land", 0], k: ["land", 0], s: ["land", 0], c: ["land", 0], S: ["land", 0], C: ["land", 0],
    R: ["rock", 0], P: ["plate", 0], "~": ["water", 1], ".": ["water", 0], K: ["water", 0], "#": ["water", -1],
    T: ["thaw", -1], N: ["snowbank", -1], n: ["snowbank", 0], O: ["rotten", 0], o: ["rotten", 1],
    Y: ["seed", -1], M: ["mud", -1], m: ["mud", 0],
  };
  rows.forEach((line, r) => {
    [...line].forEach((ch, col) => {
      if (ch === " ") return;
      const q = col - (r - (r & 1)) / 2;
      const [kind, offset] = KIND[ch]!;
      tiles.push(offset ? { q, r, kind, offset } : { q, r, kind });
      if (ch === "k" || ch === "K") player = { q, r };
      if (ch === "s") objects.push({ id: "stove", type: "stove", q, r });
      if (ch === "c") objects.push({ id: "crate", type: "crate", q, r });
      if (ch === "S") goals.push({ object: "stove", q, r });
      if (ch === "C") goals.push({ object: "crate", q, r });
    });
  });
  return { id: "t", name: "t", season: "spring", tiles, player, carried: 0, objects, goals, ...extra };
}

const at = (lv: Level, q: number, r = 0) => lv.coords.findIndex((c) => c.q === q && c.r === r);
const E = 0, W = 3; // directions along a row
function run(lv: Level, actions: [Action["type"], Action["dir"]][], from: GameState = lv.initial): GameState {
  let s = from;
  for (const [type, dir] of actions) {
    const n = step(lv, s, { type, dir });
    if (!n) throw new Error(`refused: ${type} ${dir} (${explainRefusal(lv, s, { type, dir })})`);
    s = n;
  }
  return s;
}
const why = (lv: Level, s: GameState, type: Action["type"], dir: Action["dir"]) => explainRefusal(lv, s, { type, dir });

describe("loading spring tiles", () => {
  it("rejects offsets outside each tile's range", () => {
    const bad = (kind: TileKind, offset: number) => () =>
      loadLevel({ ...board(["kcC"]), tiles: [...board(["kcC"]).tiles, { q: 5, r: 0, kind, offset }, { q: 6, r: 0, kind: "water", offset: -offset }] });
    expect(bad("rotten", -1)).toThrow(/rotten offset/);
    expect(bad("mud", 1)).toThrow(/mud offset/);
    expect(bad("snowbank", 2)).toThrow(/snowbank offset/);
    expect(bad("thaw", 0)).toThrow(/starts cold/);
    expect(bad("seed", 0)).toThrow(/starts cold/);
  });

  it("allows one thaw stone, and none in a level that starts thawed", () => {
    expect(() => loadLevel(board(["~kTcC~T"]))).toThrow(/one thaw stone/);
    expect(() => loadLevel(board(["~kTcC"], { thawed: true }))).toThrow(/starts thawed/);
  });

  it("puts goals only on land, plates or mud", () => {
    const def = board(["kcYL~"]);
    expect(() => loadLevel({ ...def, goals: [{ object: "crate", q: 2, r: 0 }] })).toThrow(/goal of crate/);
    expect(() => loadLevel({ ...board(["kcmL"]), goals: [{ object: "crate", q: 2, r: 0 }] })).not.toThrow();
  });
});

describe("snowbank", () => {
  const lv = loadLevel(board(["~kNcC"]));

  it("is a wall while cold: nothing walks or is pushed into it", () => {
    expect(snowWall(lv, lv.initial, at(lv, 2))).toBe(true);
    expect(why(lv, lv.initial, "move", E)).toBe("snow_wall");
    const wall = loadLevel(board(["kcNC~"]));
    expect(why(wall, wall.initial, "move", E)).toBe("push_snow");
  });

  it("melts to slush with one warmth, which carries the keeper and a crate", () => {
    const s = run(lv, [["take", W], ["give", E], ["move", E], ["move", E]]);
    expect(temperature(lv, s, at(lv, 2))).toBe(0);
    expect(s.objects[0]!.tile).toBe(at(lv, 4));
    expect(solve(lv).solution!.length).toBe(4);
  });

  it("cannot be frozen back into a wall under someone", () => {
    const two = loadLevel(board(["~kNcC"], { capacity: 2 }));
    const onSlush = run(two, [["take", W], ["give", E], ["move", E], ["move", W]]); // keeper back on land, slush empty
    expect(step(two, onSlush, { type: "take", dir: E })).not.toBeNull(); // empty slush freezes back to a wall
    const crateOn = loadLevel(board(["kcnC"]));
    const pushed = run(crateOn, [["move", E]]); // crate onto slush
    expect(step(crateOn, pushed, { type: "take", dir: E })).toBeNull();
  });

  it("stops a load sliding on slick ice", () => {
    const def = board(["kc  NL"]);
    def.tiles.push({ q: 2, r: 0, kind: "slide" }, { q: 3, r: 0, kind: "slide" }, { q: 6, r: 0, kind: "water", offset: 1 });
    def.goals = [{ object: "crate", q: 5, r: 0 }];
    const slid = loadLevel(def);
    const s = run(slid, [["move", E]]);
    expect(s.objects[0]!.tile).toBe(at(slid, 3));
  });
});

describe("rotten ice", () => {
  it("never freezes thick: the crate crosses, the stove cannot", () => {
    const crate = loadLevel(board(["kcOC"]));
    expect(solve(crate).solution!.length).toBe(2);
    const s = run(crate, [["move", E]]);
    expect(why(crate, s, "take", E)).toBe("rotten_thick"); // thin is as cold as it gets, crate or not
    const stove = loadLevel(board(["ksOS"]));
    expect(why(stove, stove.initial, "move", E)).toBe("push_thin");
    expect(solve(stove).solution).toBeNull();
  });

  it("refuses to give up warmth below thin ice", () => {
    const lv = loadLevel(board(["kOcC"]));
    expect(why(lv, lv.initial, "take", E)).toBe("rotten_thick");
    const open = loadLevel(board(["kocC#"]));
    expect(step(open, open.initial, { type: "take", dir: E })).not.toBeNull();
  });
});

describe("seed", () => {
  const lv = loadLevel(board(["~kYcC"]));

  it("is ground until it sprouts", () => {
    expect(solve(lv).solution!.length).toBe(2);
    expect(why(lv, lv.initial, "take", E)).toBe("seed_take");
  });

  it("sprouts into a shrub that blocks for good", () => {
    const s = run(lv, [["take", W], ["give", E]]);
    expect(sprouted(lv, s, at(lv, 2))).toBe(true);
    expect(why(lv, s, "move", E)).toBe("shrub");
    expect(why(lv, { ...s, carried: 1 }, "give", E)).toBe("seed_grown");
    const behind = loadLevel(board(["~kcYC"]));
    const grown = run(behind, [["take", W]]);
    const sproutedBehind = { ...grown, offsets: grown.offsets.map((o, i) => (i === at(behind, 3) ? 0 : o)), carried: 0 };
    expect(why(behind, sproutedBehind, "move", E)).toBe("push_shrub");
  });

  it("will not sprout under a load", () => {
    const def = board(["~kLYC"]);
    def.objects = [{ id: "crate", type: "crate", q: 3, r: 0 }];
    const onSeed = loadLevel(def);
    const s = run(onSeed, [["take", W], ["move", E]]);
    expect(why(onSeed, s, "give", E)).toBe("seed_blocked");
  });
});

describe("soft mud", () => {
  const lv = loadLevel(board(["ksmLS"]));

  it("carries the stove, then holds it until frozen", () => {
    const s = run(lv, [["move", E]]);
    expect(s.objects[0]!.tile).toBe(at(lv, 2));
    expect(why(lv, s, "move", E)).toBe("mud_stuck");
    const freed = run(lv, [["take", E], ["move", E], ["move", E]], s);
    expect(freed.objects[0]!.tile).toBe(at(lv, 4));
    expect(solve(lv).solution!.length).toBe(4);
  });

  it("takes only one warmth and is soft at 0", () => {
    const frozen = loadLevel(board(["kML~cC"]));
    expect(why(frozen, frozen.initial, "take", E)).toBe("take_min");
    const soft = loadLevel(board(["kmLcC"]));
    expect(why(soft, { ...soft.initial, carried: 1 }, "give", E)).toBe("mud_soft");
  });
});

describe("thaw stone", () => {
  const lv = loadLevel(board(["~kTN~LcC"]));

  it("brings spring: every water-like tile is one warmer", () => {
    expect(thawed(lv, lv.initial)).toBe(false);
    const s = run(lv, [["take", W], ["give", E]]);
    expect(thawed(lv, s)).toBe(true);
    expect(snowWall(lv, s, at(lv, 3))).toBe(false); // the snow wall is slush now
    expect(temperature(lv, s, at(lv, 3))).toBe(0);
    expect(temperature(lv, s, at(lv, 0))).toBe(1); // the pond warmed even though its offset is 0
    expect(why(lv, { ...s, carried: 1 }, "give", E)).toBe("thaw_lit");
    expect(why(lv, s, "take", E)).toBe("thaw_take");
  });

  it("is refused when it would sink the keeper", () => {
    const thin = loadLevel(board(["~KTcC"]));
    const s = run(thin, [["take", W]]);
    expect(why(thin, s, "give", E)).toBe("thaw_sinks");
  });

  it("a level can start thawed", () => {
    const warm = loadLevel(board(["k.cC"], { thawed: true }));
    expect(temperature(warm, warm.initial, at(warm, 1))).toBe(1);
    expect(why(warm, warm.initial, "move", E)).toBe("sink_player");
  });
});

describe("spring rules on random play", () => {
  // Every spring tile on one board, with a stove and a crate and a stone of two.
  const lv = loadLevel(
    board(["RRRRRRRRR", "R~sLTNmcR", "RYL~kO~OR", "R~MnLCLSR", "RRRRRRRRR"], { capacity: 2 }),
  );

  it("conserves warmth, keeps offsets in range, and explains every refusal", () => {
    let seed = 777;
    const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    for (let game = 0; game < 60; game++) {
      let s = lv.initial;
      for (let i = 0; i < 80; i++) {
        for (const type of ["move", "take", "give"] as const) {
          for (const dir of DIRS) {
            const ok = step(lv, s, { type, dir }) !== null;
            expect(explainRefusal(lv, s, { type, dir }) === null).toBe(ok);
          }
        }
        const moves = legalMoves(lv, s);
        if (moves.length === 0) break;
        s = moves[Math.floor(rand() * moves.length)]!.state;
        expect(totalWarmth(s)).toBe(0);
        s.offsets.forEach((o, t) => {
          const cold = lv.tileKinds[t] === "thaw" || lv.tileKinds[t] === "seed";
          expect(o).toBeLessThanOrEqual(lv.hi[t]!);
          expect(o).toBeGreaterThanOrEqual(cold ? -2 : lv.lo[t]!);
        });
        for (const who of [s.player, ...s.objects.map((o) => o.tile)]) {
          expect(snowWall(lv, s, who)).toBe(false);
          expect(sprouted(lv, s, who)).toBe(false);
        }
      }
    }
  }, 60_000);
});

describe("the A* solver agrees with breadth-first search on tiny spring boards", () => {
  const boards: [string, LevelDef][] = [
    ["snowbank", board(["~kNcC"])],
    ["rotten ice", board(["kcOC"])],
    ["seed", board(["~kYcC"])],
    ["mud", board(["ksmLS"])],
    ["thaw", board(["~kTN~LcC"])],
    ["thaw melts a wall in the way", board(["~kTLNcC", " ~"])],
    ["thin ice, seed and soft mud", board(["RRRRRRR", "R~kYLR", "RLsmLSR", "RRRRRRR"], { capacity: 2 })],
  ];
  for (const [name, def] of boards) {
    it(`${name}: same par`, () => {
      const lv = loadLevel(def);
      const a = solve(lv);
      const b = solveBfs(lv);
      expect(a.solution).not.toBeNull();
      expect(b.solution!.length).toBe(a.solution!.length);
    });
  }
});
