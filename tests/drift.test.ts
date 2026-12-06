import { describe, expect, it } from "vitest";
import {
  drift,
  explainRefusal,
  legalMoves,
  loadLevel,
  solve,
  solveBfs,
  step,
  stepTrace,
  totalWarmth,
  type Action,
  type GameState,
  type Level,
  type LevelDef,
  type TileKind,
} from "../src/rules/index.ts";

/**
 * Tiny log and river boards, one string per row (odd rows sit half a tile to the right).
 *   L land  R rock  ~ open water (+1)  . thin ice (0)  # thick ice (-1)  N snow wall (-1)  n slush (0)
 *   0-5 open river (+1) flowing in that direction (0 E, 3 W)
 *   a-f thin river ice (0) over a river flowing 0-5;  A-F thick river ice (-1)
 *   k keeper on land  g log on land  x crate on land  G log goal  X crate goal
 * `logs` puts extra logs on any tile (for example afloat), `keeper` moves the keeper.
 */
function board(rows: string[], extra: Partial<LevelDef> & { logs?: [number, number][]; keeper?: [number, number] } = {}): LevelDef {
  const tiles: LevelDef["tiles"] = [];
  const objects: LevelDef["objects"] = [];
  const goals: NonNullable<LevelDef["goals"]> = [];
  let player = { q: 0, r: 0 };
  let logs = 0;
  const KIND: Record<string, [TileKind, number]> = {
    L: ["land", 0], k: ["land", 0], g: ["land", 0], x: ["land", 0], G: ["land", 0], X: ["land", 0],
    R: ["rock", 0], "~": ["water", 1], ".": ["water", 0], "#": ["water", -1], N: ["snowbank", -1], n: ["snowbank", 0],
  };
  rows.forEach((line, r) => {
    [...line].forEach((ch, col) => {
      if (ch === " ") return;
      const q = col - (r - (r & 1)) / 2;
      if (/[0-5a-fA-F]/.test(ch)) {
        const [dir, offset] = /[0-5]/.test(ch) ? [Number(ch), 1] : /[a-f]/.test(ch) ? [ch.charCodeAt(0) - 97, 0] : [ch.charCodeAt(0) - 65, -1];
        tiles.push(offset ? { q, r, kind: "river", offset, dir: dir as Action["dir"] } : { q, r, kind: "river", dir: dir as Action["dir"] });
        return;
      }
      const [kind, offset] = KIND[ch]!;
      tiles.push(offset ? { q, r, kind, offset } : { q, r, kind });
      if (ch === "k") player = { q, r };
      if (ch === "g") objects.push({ id: `log${logs++}`, type: "log", q, r });
      if (ch === "x") objects.push({ id: "crate", type: "crate", q, r });
      if (ch === "G") goals.push({ object: "log0", q, r });
      if (ch === "X") goals.push({ object: "crate", q, r });
    });
  });
  for (const [q, r] of extra.logs ?? []) objects.push({ id: `log${logs++}`, type: "log", q, r });
  if (extra.keeper) player = { q: extra.keeper[0], r: extra.keeper[1] };
  if (goals.length === 0) goals.push({ object: "log0", ...player }); // every level needs a goal
  const { logs: _l, keeper: _k, ...rest } = extra;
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
const log = (s: GameState, id = "log0") => s.objects.find((o) => o.id === id)!.tile;

describe("loading logs and rivers", () => {
  it("needs a dir on every river tile and none elsewhere", () => {
    const def = board(["kgGa"]);
    expect(() => loadLevel({ ...def, tiles: def.tiles.map((t) => (t.kind === "river" ? { ...t, dir: undefined } : t)) })).toThrow(/needs a dir/);
    expect(() => loadLevel({ ...def, tiles: def.tiles.map((t) => (t.kind === "land" ? { ...t, dir: 0 as const } : t)) })).toThrow(/has no dir/);
  });

  it("rejects a river that loops back on itself", () => {
    expect(() => loadLevel(board(["kgGad"]))).toThrow(/loops/);
    expect(() => loadLevel(board(["kgGaa"]))).not.toThrow();
  });

  it("rejects a log that would drift at the start", () => {
    expect(() => loadLevel(board(["kgG0~.", "RRRR##"], { logs: [[3, 0]] }))).toThrow(/would drift/);
    expect(() => loadLevel(board(["kgG0R#", "RRRR#~"], { logs: [[3, 0]] }))).not.toThrow();
  });
});

describe("the log", () => {
  // keeper, log, then open water and land beyond: push the log in and walk across it
  const lv = loadLevel(board(["kg~LG", "RRR#R"]));

  it("floats when pushed onto open water, and the keeper can board it", () => {
    const s = run(lv, [["move", E]]);
    expect(log(s)).toBe(at(lv, 2));
    expect(s.player).toBe(at(lv, 1));
    const on = run(lv, [["move", E]], s); // walks onto the floating log, does not push it
    expect(on.player).toBe(at(lv, 2));
    expect(log(on)).toBe(at(lv, 2));
    expect(run(lv, [["move", E]], on).player).toBe(at(lv, 3)); // and off the other side
  });

  it("is never pushed while afloat, and nothing is pushed onto it", () => {
    const lv2 = loadLevel(board(["kxL~LL", "RRRR#R"], { logs: [[3, 0]] }));
    const s = run(lv2, [["move", E]]); // crate to x=2, next to the floating log
    expect(why(lv2, s, "move", E)).toBe("log_floating");
  });

  it("freezes in when the water under it freezes, and is pushed again", () => {
    let s = run(lv, [["move", E], ["take", E]]); // freeze under the log from the shore
    expect(log(s)).toBe(at(lv, 2));
    s = run(lv, [["move", E]], s); // now a push: the log goes on to x=3
    expect(log(s)).toBe(at(lv, 3));
    expect(s.player).toBe(at(lv, 2));
  });

  it("refloats when warmth goes back under it", () => {
    const s = run(lv, [["move", E], ["take", E], ["give", E]]);
    const on = run(lv, [["move", E]], s);
    expect(on.player).toBe(at(lv, 2)); // boarded, not pushed
    expect(log(on)).toBe(at(lv, 2));
  });

  it("can be frozen in with the keeper on it; the keeper steps off and pushes it", () => {
    const lv3 = loadLevel(board(["kg~~LG", "RRR##R"]));
    let s = run(lv3, [["move", E], ["move", E]]); // log afloat at x=2, keeper on it
    expect(s.player).toBe(at(lv3, 2));
    s = run(lv3, [["take", E], ["move", W], ["take", E]], s); // thin ice at x=3, then freeze under the log
    s = run(lv3, [["move", E]], s); // the frozen-in log is pushed onto the thin ice
    expect(log(s)).toBe(at(lv3, 3));
  });

  it("does not let a crate onto open water", () => {
    const lv4 = loadLevel(board(["kx~LX", "RRR#R"]));
    expect(why(lv4, lv4.initial, "move", E)).toBe("push_water");
  });
});

describe("river drift", () => {
  // log on the shore, then a river flowing east three tiles into a pool, then rock
  const lv = loadLevel(board(["kg000~R", "RR####R"]));

  it("carries a floating log downstream tile by tile after the push", () => {
    const trace = stepTrace(lv, lv.initial, { type: "move", dir: E })!;
    expect(trace.map((s) => log(s))).toEqual([2, 3, 4, 5].map((q) => at(lv, q)));
    expect(step(lv, lv.initial, { type: "move", dir: E })).toEqual(trace[trace.length - 1]);
  });

  it("stops before frozen river ice", () => {
    const lvB = loadLevel(board(["kg00a~R", "RR###RR"]));
    expect(log(run(lvB, [["move", E]]))).toBe(at(lvB, 3));
  });

  it("never drifts on a plain walk", () => {
    const s = run(lv, [["move", E]]);
    for (const { action, state } of legalMoves(lv, s)) {
      if (action.type === "move" && state.objects.every((o, i) => o.tile === s.objects[i]!.tile)) expect(drift(lv, state)).toEqual([]);
    }
  });

  it("carries a keeper riding the log once the ice dam ahead is melted", () => {
    // log afloat at x=2, held by the dam at x=3 (thin river ice); the keeper carries one warmth
    const lr = loadLevel(board(["kL0a0~L", "RR####R"], { logs: [[2, 0]], carried: 1 }));
    let s = run(lr, [["move", E], ["move", E]]); // board the log
    expect(s.player).toBe(at(lr, 2));
    s = run(lr, [["give", E]], s); // melt the dam
    expect(log(s)).toBe(at(lr, 5));
    expect(s.player).toBe(at(lr, 5)); // rode along into the pool
  });

  it("lets one log stop the next", () => {
    const lv2 = loadLevel(board(["kg000~R", "RR####R"], { logs: [[5, 0]] }));
    const s = run(lv2, [["move", E]]);
    expect(log(s, "log0")).toBe(at(lv2, 4));
    expect(log(s, "log1")).toBe(at(lv2, 5));
  });
});

describe("drift always ends and warmth is conserved on random play", () => {
  const boards = [
    board(["kg000~R", "RR####R"]),
    board(["kgL000~L", "R##..R##", "RRgRRRRR"]),
    board(["kgLa0b", "RL1R.R", "R##3#R"]),
    board(["kgLn00~", "RL##R#R"]),
  ];
  for (const [i, def] of boards.entries()) {
    it(`board ${i}`, () => {
      const lv = loadLevel({ ...def, goals: [{ object: "log0", q: 0, r: 0 }] });
      let rng = 12345 + i;
      const rand = () => (rng = (rng * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      for (let game = 0; game < 40; game++) {
        let s = lv.initial;
        for (let n = 0; n < 60; n++) {
          const moves = legalMoves(lv, s);
          if (moves.length === 0) break;
          s = moves[Math.floor(rand() * moves.length)]!.state;
          expect(totalWarmth(s)).toBe(0);
          expect(drift(lv, s)).toEqual([]); // every state step returns is settled
          const tiles = s.objects.map((o) => o.tile);
          expect(new Set(tiles).size).toBe(tiles.length);
        }
      }
    });
  }
});

describe("solver with logs and rivers", () => {
  it("agrees with breadth-first search on small boards", () => {
    for (const def of [
      board(["kg~LG", "RRR#R"]),
      board(["kg00a~LG", "RRR##R#R"]),
      board(["kgL.~LG", "RR#RRRR"]),
      board(["kLRa~LG", "RRR#RRR"], { logs: [[1, 0]] }),
    ]) {
      const lv = loadLevel(def);
      const a = solve(lv).solution;
      const b = solveBfs(lv).solution;
      expect(a?.length).toBe(b?.length);
      if (a) {
        let s: GameState | null = lv.initial;
        for (const act of a) s = s && step(lv, s, act);
        expect(s).not.toBeNull();
      }
    }
  });

  it("walks across a floating log in its plans", () => {
    // the crate is beyond a channel: bridge it with the log, cross, push the crate onto its ring
    const lv = loadLevel(board(["kg~LxX", "RRR#RR"]));
    const r = solve(lv);
    expect(r.solution).not.toBeNull();
    expect(r.solution!.length).toBe(solveBfs(lv).solution!.length);
  });
});
