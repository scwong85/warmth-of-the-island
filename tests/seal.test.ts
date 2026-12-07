import { describe, expect, it } from "vitest";
import {
  drift,
  explainRefusal,
  legalMoves,
  loadLevel,
  solve,
  solveBfs,
  step,
  temperature,
  totalWarmth,
  type Action,
  type GameState,
  type Level,
  type LevelDef,
  type TileKind,
} from "../src/rules/index.ts";

/**
 * Tiny seal and sluice boards, one string per row (odd rows sit half a tile to the right).
 *   L land  R rock  ~ open water (+1)  . thin ice (0)  # thick ice (-1)  Q plate
 *   0-5 open river (+1) flowing that way (0 E, 3 W);  A-F thick river ice (-1) flowing 0-5
 *   S a sluice; its dir, alt and offset come from `sluice`
 *   k keeper on land  p seal pup on open water (+1)  P the pup's goal, open water (+1)
 *   g log on land  x crate on land  X crate goal on land  c crate on a plate
 */
function board(rows: string[], extra: Partial<LevelDef> & { sluice?: { dir: Action["dir"]; alt: Action["dir"]; offset: number } } = {}): LevelDef {
  const tiles: LevelDef["tiles"] = [];
  const objects: LevelDef["objects"] = [];
  const goals: NonNullable<LevelDef["goals"]> = [];
  let player = { q: 0, r: 0 };
  let logs = 0;
  const KIND: Record<string, [TileKind, number]> = {
    L: ["land", 0], k: ["land", 0], g: ["land", 0], x: ["land", 0], X: ["land", 0], R: ["rock", 0],
    "~": ["water", 1], ".": ["water", 0], "#": ["water", -1], p: ["water", 1], P: ["water", 1], Q: ["plate", 0], c: ["plate", 0],
  };
  rows.forEach((line, r) => {
    [...line].forEach((ch, col) => {
      const q = col - (r - (r & 1)) / 2;
      if (/[0-5]/.test(ch)) return void tiles.push({ q, r, kind: "river", offset: 1, dir: Number(ch) as Action["dir"] });
      if (/[A-F]/.test(ch)) return void tiles.push({ q, r, kind: "river", offset: -1, dir: (ch.charCodeAt(0) - 65) as Action["dir"] });
      if (ch === "S") {
        const sl = extra.sluice!;
        return void tiles.push(sl.offset ? { q, r, kind: "sluice", dir: sl.dir, alt: sl.alt, offset: sl.offset } : { q, r, kind: "sluice", dir: sl.dir, alt: sl.alt });
      }
      const [kind, offset] = KIND[ch]!;
      tiles.push(offset ? { q, r, kind, offset } : { q, r, kind });
      if (ch === "k") player = { q, r };
      if (ch === "p") objects.push({ id: "pup", type: "seal", q, r });
      if (ch === "P") goals.push({ object: "pup", q, r });
      if (ch === "g") objects.push({ id: `log${logs++}`, type: "log", q, r });
      if (ch === "x" || ch === "c") objects.push({ id: "crate", type: "crate", q, r });
      if (ch === "X") goals.push({ object: "crate", q, r });
    });
  });
  // every level needs a goal: rule tests that do not care get one where the pup or the crate already is
  if (goals.length === 0 && objects.length > 0) goals.push({ object: objects[0]!.id, q: objects[0]!.q, r: objects[0]!.r });
  const { sluice: _s, ...rest } = extra;
  return { id: "t", name: "t", season: "spring", tiles, player, carried: 0, capacity: 2, objects, goals, ...rest };
}

const at = (lv: Level, q: number, r = 0) => lv.coords.findIndex((c) => c.q === q && c.r === r);
const E = 0, W = 3;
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
const pup = (s: GameState) => s.objects.find((o) => o.id === "pup")!.tile;

describe("loading seals and sluices", () => {
  it("needs the pup to start in open water", () => {
    expect(() => loadLevel(board(["kp~P", "###R"]))).not.toThrow();
    const def = board(["kp~P", "###R"]);
    expect(() => loadLevel({ ...def, objects: [{ id: "pup", type: "seal", q: 0, r: 1 }] })).toThrow(/cannot carry/);
  });

  it("puts a seal's goal on water and every other goal on land", () => {
    const def = board(["kp~P", "###R"]);
    expect(() => loadLevel({ ...def, goals: [{ object: "pup", q: 0, r: 0 }] })).toThrow(/must be on water/);
    const crate = board(["kxX~", "#RRR"]);
    expect(() => loadLevel({ ...crate, goals: [{ object: "crate", q: 3, r: 0 }] })).toThrow(/land, a plate or mud/);
  });

  it("needs a sluice to have an alt that differs from its dir, and a plate", () => {
    const ok = board(["kpS~RLQ", "##~##RR", "R#PRRRR"], { sluice: { dir: E, alt: 5, offset: 1 } });
    expect(() => loadLevel(ok)).not.toThrow();
    expect(() => loadLevel({ ...ok, tiles: ok.tiles.map((t) => (t.kind === "sluice" ? { ...t, alt: undefined } : t)) })).toThrow(/needs an alt/);
    expect(() => loadLevel({ ...ok, tiles: ok.tiles.map((t) => (t.kind === "sluice" ? { ...t, alt: E } : t)) })).toThrow(/needs an alt/);
    expect(() => loadLevel({ ...ok, tiles: ok.tiles.map((t) => (t.kind === "river" ? { ...t, alt: E } : t)) })).not.toThrow(); // no river tiles here
    expect(() => loadLevel({ ...ok, tiles: ok.tiles.map((t) => (t.kind === "land" && t.q === 0 ? { ...t, alt: E } : t)) })).toThrow(/has no alt/);
    expect(() => loadLevel({ ...ok, tiles: ok.tiles.map((t) => (t.kind === "plate" ? { ...t, kind: "land" as const } : t)) })).toThrow(/needs a plate/);
  });

  it("rejects a river that loops only while the sluice is turned", () => {
    // the sluice flows W off the board, but turned it flows E into a river that flows back W
    expect(() => loadLevel(board(["SDQkxX~~"], { sluice: { dir: W, alt: E, offset: -1 } }))).toThrow(/loops/);
    expect(() => loadLevel(board(["SDQkxX~~"], { sluice: { dir: W, alt: 1, offset: -1 } }))).not.toThrow();
  });
});

describe("the seal pup", () => {
  it("swims one tile when pushed, and the keeper stays put", () => {
    const lv = loadLevel(board(["kp~P", "###R"]));
    const s = run(lv, [["move", E]]);
    expect(pup(s)).toBe(at(lv, 2));
    expect(s.player).toBe(at(lv, 0));
    expect(totalWarmth(s)).toBe(0);
  });

  it("never goes onto ice or land", () => {
    const lv = loadLevel(board(["kp.L", "#RRR"]));
    expect(step(lv, lv.initial, { type: "move", dir: E })).toBeNull();
    expect(why(lv, lv.initial, "move", E)).toBe("seal_land");
    const land = loadLevel(board(["kpL~", "##RR"]));
    expect(why(land, land.initial, "move", E)).toBe("seal_land");
  });

  it("cannot be frozen in", () => {
    const lv = loadLevel(board(["kp.L", "#RRR"]));
    expect(step(lv, lv.initial, { type: "take", dir: E })).toBeNull();
    expect(why(lv, lv.initial, "take", E)).toBe("seal_freeze");
  });

  it("swims on once its way is melted", () => {
    const lv = loadLevel(board(["kp.L", "##RR"], { carried: 1 }));
    // round by the thick ice below, warm the thin ice from there, come back and push
    const s = run(lv, [["move", 5], ["move", E], ["give", 1], ["move", W], ["move", 2], ["move", E]]);
    expect(pup(s)).toBe(at(lv, 2));
    expect(temperature(lv, s, pup(s))).toBeGreaterThanOrEqual(1);
  });

  it("can be pushed from a floating log", () => {
    const lv = loadLevel(board(["kg~p~", "###RR"]));
    const s = run(lv, [["move", E], ["move", E]]); // push the log afloat, step onto it
    expect(s.player).toBe(at(lv, 2));
    const t = run(lv, [["move", E]], s);
    expect(pup(t)).toBe(at(lv, 4));
    expect(t.player).toBe(at(lv, 2));
  });

  it("blocks a load pushed into it", () => {
    const lv = loadLevel(board(["kxp~", "##RR"], { goals: [{ object: "crate", q: 0, r: 0 }] }));
    expect(why(lv, lv.initial, "move", E)).toBe("push_blocked");
  });
});

describe("seal drift and the sluice", () => {
  const def = board(["kpS~RLQ", "##~##RR", "R#PRRRR"], { sluice: { dir: E, alt: 5, offset: 1 } });

  it("carries the pup along the sluice's dir while the plate is empty", () => {
    const lv = loadLevel({ ...def, goals: [{ object: "pup", q: 3, r: 0 }] });
    const s = run(lv, [["move", E]]);
    expect(pup(s)).toBe(at(lv, 3));
  });

  it("turns the sluice to its alt while every plate is loaded", () => {
    const loaded = { ...def, objects: [...def.objects, { id: "crate", type: "crate" as const, q: 6, r: 0 }] };
    const lv = loadLevel(loaded);
    const trace = run(lv, [["move", E]]);
    expect(pup(trace)).toBe(at(lv, 2, 1));
  });

  it("stops the pup before river ice", () => {
    const lv = loadLevel(board(["kp0AL", "#RRRR"], { goals: [{ object: "pup", q: 2, r: 0 }] }));
    const s = run(lv, [["move", E]]);
    expect(pup(s)).toBe(at(lv, 2));
    expect(drift(lv, s)).toEqual([]);
  });
});

describe("random play with seals and sluices", () => {
  const boards = [
    board(["kp~P", "###R"]),
    board(["kg~p~", "###RR"], { goals: [{ object: "pup", q: 2, r: 0 }] }),
    board(["kpS~RLQ", "##~##xL", "R#PRRRR"], { sluice: { dir: E, alt: 5, offset: 1 } }),
    board(["kp00~P", "#####R"]),
  ];
  for (const [i, def] of boards.entries()) {
    it(`board ${i}: the pup stays in open water, drift settles and warmth is conserved`, () => {
      const lv = loadLevel(def);
      let rng = 777 + i;
      const rand = () => (rng = (rng * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      for (let game = 0; game < 40; game++) {
        let s = lv.initial;
        for (let n = 0; n < 60; n++) {
          for (const type of ["move", "take", "give"] as const) {
            for (const dir of [0, 1, 2, 3, 4, 5] as const) {
              const refused = explainRefusal(lv, s, { type, dir });
              expect(refused === null).toBe(step(lv, s, { type, dir }) !== null);
              expect(refused).not.toBe("unstable"); // every refusal on these boards has a named reason
            }
          }
          const moves = legalMoves(lv, s);
          if (moves.length === 0) break;
          s = moves[Math.floor(rand() * moves.length)]!.state;
          expect(totalWarmth(s)).toBe(0);
          expect(drift(lv, s)).toEqual([]);
          const p = pup(s);
          expect(temperature(lv, s, p)).toBeGreaterThanOrEqual(1);
          expect(["water", "river"]).toContain(lv.tileKinds[p]);
          expect(s.player).not.toBe(p);
        }
      }
    });
  }
});

describe("solver with seals and sluices", () => {
  it("agrees with breadth-first search on small boards", () => {
    for (const def of [
      board(["kp~~P", "####R"]),
      board(["kp00P", "####R"]),
      board(["kg~p~P", "###RRR", "R#RRRR"]),
      board(["kpS~LxQ", "##~##LL", "R#PRRRR"], { sluice: { dir: E, alt: 5, offset: 1 } }), // crate onto the plate, then the pup turns down
    ]) {
      const lv = loadLevel(def);
      const a = solve(lv).solution;
      const b = solveBfs(lv).solution;
      expect(b).not.toBeNull();
      expect(a?.length).toBe(b?.length);
      let s: GameState | null = lv.initial;
      for (const act of a!) s = s && step(lv, s, act);
      expect(s).not.toBeNull();
    }
  });
});
