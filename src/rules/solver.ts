import { isWon, legalMoves, stateKey, step } from "./game.ts";
import { DIRS } from "./hex.ts";
import type { Action, GameState, Level } from "./types.ts";
import { floatingLog, keeperFooting } from "./warmth.ts";

export interface SolveResult {
  /** Shortest list of actions to win, or null if the level cannot be won. */
  solution: Action[] | null;
  explored: number;
  /** True if the search stopped at maxStates, so null does not prove unsolvable. */
  truncated: boolean;
}

/**
 * Breadth-first search over the whole state space, so the first win is the shortest.
 * `start` lets callers ask "can this position still be won?", for example mid-tutorial.
 */
export function solveBfs(level: Level, maxStates = 2_000_000, start: GameState = level.initial): SolveResult {
  const startKey = stateKey(start);
  const parent = new Map<string, { from: string; action: Action } | null>([[startKey, null]]);
  let frontier = [start];
  let explored = 0;

  if (isWon(level, start)) return { solution: [], explored: 1, truncated: false };

  while (frontier.length > 0) {
    const nextFrontier = [];
    for (const state of frontier) {
      const key = stateKey(state);
      for (const m of legalMoves(level, state)) {
        const k = stateKey(m.state);
        if (parent.has(k)) continue;
        parent.set(k, { from: key, action: m.action });
        explored++;
        if (isWon(level, m.state)) {
          return { solution: pathTo(parent, k), explored, truncated: false };
        }
        if (parent.size >= maxStates) return { solution: null, explored, truncated: true };
        nextFrontier.push(m.state);
      }
    }
    frontier = nextFrontier;
  }
  return { solution: null, explored, truncated: false };
}

function pathTo(
  parent: Map<string, { from: string; action: Action } | null>,
  key: string,
): Action[] {
  const path: Action[] = [];
  let cur: string | undefined = key;
  while (cur !== undefined) {
    const p: { from: string; action: Action } | null | undefined = parent.get(cur);
    if (!p) break;
    path.push(p.action);
    cur = p.from;
  }
  return path.reverse();
}


// ---------------------------------------------------------------- A* over macro moves
//
// A node is a state right after a push, a take or a give. An edge walks the keeper to a spot
// and does one of those three things, so its cost is (steps walked + 1). Walking alone never
// makes a node, which shrinks the search by the number of places the keeper can stand.

interface Edge {
  /** Tile the keeper walks to before acting. */
  at: number;
  action: Action;
  cost: number;
  state: GameState;
}

/** The keeper can walk onto this tile without pushing anything: free footing, or a floating log to board. */
function walkable(level: Level, s: GameState, t: number): boolean {
  if (floatingLog(level, s, t)) return true;
  return !s.objects.some((o) => o.tile === t) && keeperFooting(level, s, t);
}

/** Tiles the keeper can reach without pushing, with their walking distance. */
function walkDistances(level: Level, s: GameState): Map<number, number> {
  const dist = new Map<number, number>([[s.player, 0]]);
  const queue = [s.player];
  for (let i = 0; i < queue.length; i++) {
    const here = queue[i]!;
    for (const d of DIRS) {
      const t = level.neighbors[here]![d]!;
      if (t < 0 || dist.has(t)) continue;
      if (!walkable(level, s, t)) continue;
      dist.set(t, dist.get(here)! + 1);
      queue.push(t);
    }
  }
  return dist;
}

/** Every push, take and give available after some walk, with the walk included in its cost. */
function macroEdges(level: Level, s: GameState): Edge[] {
  const out: Edge[] = [];
  const dist = walkDistances(level, s);
  for (const [at, d] of dist) {
    const here = at === s.player ? s : { ...s, player: at };
    for (const dir of DIRS) {
      const target = level.neighbors[at]![dir]!;
      if (target < 0) continue;
      const pushing = s.objects.some((o) => o.tile === target) && !floatingLog(level, s, target); // boarding a log is a walk
      const types: Action["type"][] = pushing ? ["move", "take", "give"] : ["take", "give"]; // step() drops the illegal ones
      for (const type of types) {
        const action: Action = { type, dir };
        const state = step(level, here, action);
        if (state) out.push({ at, action, cost: d + 1, state });
      }
    }
  }
  return out;
}

/** Hex distance between two tiles. */
function hexDist(level: Level, a: number, b: number): number {
  const p = level.coords[a]!;
  const q = level.coords[b]!;
  const dq = p.q - q.q;
  const dr = p.r - q.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

/**
 * Lower bound on the pushes still needed: each push moves one object one tile. On slick ice one push can carry a load
 * several tiles, and on a river a log or a seal drifts on its own, so those loads count only 1 while they are off their goal.
 */
function heuristic(level: Level, s: GameState): number {
  const slides = level.tileKinds.includes("slide");
  const rivers = level.tileKinds.includes("river");
  let h = 0;
  for (const g of level.goals) {
    const o = s.objects.find((x) => x.id === g.object)!;
    if (o.tile === g.tile) continue;
    h += slides || (rivers && (o.type === "log" || o.type === "seal")) ? 1 : hexDist(level, o.tile, g.tile);
  }
  return h;
}

/** Binary min-heap on (f, then deeper g first). */
class Heap<T extends { f: number; g: number }> {
  private a: T[] = [];
  get size(): number {
    return this.a.length;
  }
  private less(x: T, y: T): boolean {
    return x.f < y.f || (x.f === y.f && x.g > y.g);
  }
  push(v: T): void {
    const a = this.a;
    a.push(v);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(a[i]!, a[p]!)) break;
      [a[i], a[p]] = [a[p]!, a[i]!];
      i = p;
    }
  }
  pop(): T | undefined {
    const a = this.a;
    if (a.length === 0) return undefined;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.less(a[l]!, a[m]!)) m = l;
        if (r < a.length && this.less(a[r]!, a[m]!)) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m]!, a[i]!];
        i = m;
      }
    }
    return top;
  }
}

interface Node {
  state: GameState;
  g: number;
  f: number;
  parent: string | null;
  at: number;
  action: Action | null;
}

/** The moves that walk from one tile to another without pushing. */
function walkPath(level: Level, s: GameState, to: number): Action[] {
  if (s.player === to) return [];
  const from = new Map<number, { prev: number; dir: Action["dir"] }>();
  const queue = [s.player];
  const seen = new Set<number>([s.player]);
  for (let i = 0; i < queue.length; i++) {
    const here = queue[i]!;
    for (const d of DIRS) {
      const t = level.neighbors[here]![d]!;
      if (t < 0 || seen.has(t)) continue;
      if (!walkable(level, s, t)) continue;
      seen.add(t);
      from.set(t, { prev: here, dir: d });
      if (t === to) {
        const path: Action[] = [];
        for (let c = to; c !== s.player; c = from.get(c)!.prev) path.push({ type: "move", dir: from.get(c)!.dir });
        return path.reverse();
      }
      queue.push(t);
    }
  }
  throw new Error("walkPath: unreachable tile");
}

/**
 * Shortest solution, found with A* over macro moves, so large boards stay tractable.
 * The result is a list of single actions, walking included, that replays through `step`.
 * `start` lets callers ask "can this position still be won?", for example mid-tutorial.
 */
export function solve(level: Level, maxStates = 2_000_000, start: GameState = level.initial): SolveResult {
  if (isWon(level, start)) return { solution: [], explored: 1, truncated: false };
  const startKey = stateKey(start);
  const nodes = new Map<string, Node>([[startKey, { state: start, g: 0, f: heuristic(level, start), parent: null, at: start.player, action: null }]]);
  const open = new Heap<{ key: string; f: number; g: number }>();
  open.push({ key: startKey, f: nodes.get(startKey)!.f, g: 0 });
  const closed = new Set<string>();
  let explored = 0;
  for (;;) {
    const top = open.pop();
    if (!top) return { solution: null, explored, truncated: false };
    const node = nodes.get(top.key)!;
    if (top.g !== node.g || closed.has(top.key)) continue; // stale heap entry
    closed.add(top.key);
    if (isWon(level, node.state)) return { solution: rebuild(level, nodes, top.key), explored, truncated: false };
    for (const e of macroEdges(level, node.state)) {
      const k = stateKey(e.state);
      const g = node.g + e.cost;
      const known = nodes.get(k);
      if (known && known.g <= g) continue;
      const n: Node = { state: e.state, g, f: g + heuristic(level, e.state), parent: top.key, at: e.at, action: e.action };
      nodes.set(k, n);
      open.push({ key: k, f: n.f, g });
      explored++;
    }
    if (nodes.size >= maxStates) return { solution: null, explored, truncated: true };
  }
}

function rebuild(level: Level, nodes: Map<string, Node>, goalKey: string): Action[] {
  const chain: Node[] = [];
  for (let k: string | null = goalKey; k !== null; k = nodes.get(k)!.parent) chain.push(nodes.get(k)!);
  chain.reverse();
  const out: Action[] = [];
  for (let i = 1; i < chain.length; i++) {
    const before = nodes.get(chain[i]!.parent!)!.state;
    out.push(...walkPath(level, before, chain[i]!.at), chain[i]!.action!);
  }
  return out;
}

export interface Analysis {
  /** Length of the shortest solution, or null if none was found. */
  par: number | null;
  /** How many different shortest plans there are, ignoring which way the keeper walks. Few means nobody stumbles onto one. */
  optimalCount: number;
  explored: number;
  truncated: boolean;
}

const COUNT_CAP = 1e9;

/**
 * Finds par, then counts the shortest plans: every sequence of pushes, takes and gives
 * (with the walks between them) that wins in par actions. Few plans means a level that has to be thought through.
 */
export function analyze(level: Level, maxStates = 2_000_000, start: GameState = level.initial): Analysis {
  const first = solve(level, maxStates, start);
  if (first.truncated) return { par: null, optimalCount: 0, explored: first.explored, truncated: true };
  if (!first.solution) return { par: null, optimalCount: 0, explored: first.explored, truncated: false };
  const par = first.solution.length;
  if (par === 0) return { par: 0, optimalCount: 1, explored: 1, truncated: false };

  // Dijkstra limited to nodes that could still finish within par, counting paths as it goes.
  const startKey = stateKey(start);
  const info = new Map<string, { state: GameState; g: number; count: number }>([[startKey, { state: start, g: 0, count: 1 }]]);
  const open = new Heap<{ key: string; f: number; g: number }>();
  open.push({ key: startKey, f: 0, g: 0 });
  const done = new Set<string>();
  let total = 0;
  while (open.size > 0) {
    const top = open.pop()!;
    const node = info.get(top.key)!;
    if (top.g !== node.g || done.has(top.key)) continue;
    done.add(top.key);
    if (isWon(level, node.state)) {
      if (node.g === par) total = Math.min(COUNT_CAP, total + node.count);
      continue;
    }
    for (const e of macroEdges(level, node.state)) {
      const g = node.g + e.cost;
      if (g + heuristic(level, e.state) > par) continue;
      const k = stateKey(e.state);
      const known = info.get(k);
      if (!known || g < known.g) {
        info.set(k, { state: e.state, g, count: node.count });
        open.push({ key: k, f: g, g });
      } else if (g === known.g) {
        known.count = Math.min(COUNT_CAP, known.count + node.count);
      }
    }
    if (info.size >= maxStates) return { par, optimalCount: total, explored: info.size, truncated: true };
  }
  return { par, optimalCount: total, explored: info.size, truncated: false };
}

export interface FirstMove {
  action: Action;
  /** "optimal" keeps the shortest solution, "slower" still wins but not in par, "dead" can never win. */
  verdict: "optimal" | "slower" | "dead" | "unknown";
}

/** For every first push, take or give (after any walk): does it keep par, cost extra moves, or ruin the level? */
export function firstMoves(level: Level, par: number, maxStates = 2_000_000): FirstMove[] {
  return macroEdges(level, level.initial).map(({ action, cost, state }) => {
    const r = solve(level, maxStates, state);
    if (r.truncated) return { action, verdict: "unknown" as const };
    if (!r.solution) return { action, verdict: "dead" as const };
    return { action, verdict: cost + r.solution.length === par ? ("optimal" as const) : ("slower" as const) };
  });
}
