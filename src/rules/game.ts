import { DIRS, hexKey, neighbor, type Dir } from "./hex.ts";
import type { Action, GameState, Level, LevelDef, ObjectType, TileKind } from "./types.ts";
import { coldGround, floatingLog, flowAt, gatesOpen, hearthLit, keeperFooting, openWater, snowWall, softMud, sprouted, supports, temperature, thawed, totalWarmth, waterLike } from "./warmth.ts";

/** Build a Level from level JSON. Throws if the file breaks the warmth invariant. */
export function loadLevel(def: LevelDef): Level {
  const index = new Map<string, number>();
  def.tiles.forEach((t, i) => {
    const k = hexKey(t);
    if (index.has(k)) throw new Error(`${def.id}: duplicate tile ${k}`);
    index.set(k, i);
  });
  const at = (h: { q: number; r: number }, what: string): number => {
    const i = index.get(hexKey(h));
    if (i === undefined) throw new Error(`${def.id}: ${what} is not on a tile (${hexKey(h)})`);
    return i;
  };

  const capacity = def.capacity ?? 1;
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 3) throw new Error(`${def.id}: capacity must be 1, 2 or 3`);
  if (!Number.isInteger(def.carried) || def.carried < 0 || def.carried > capacity) throw new Error(`${def.id}: carried warmth must be 0..${capacity}`);
  const offsets = def.tiles.map((t) => t.offset ?? 0);
  const range = def.tiles.map((t) => OFFSET_RANGE[t.kind] ?? ([0, 0] as const));
  def.tiles.forEach((t, i) => {
    const o = offsets[i]!;
    if (coldGround(t.kind)) {
      if (o < -2 || o > -1) throw new Error(`${def.id}: a ${t.kind} starts cold, at offset -1 or -2`);
      return;
    }
    const [lo, hi] = range[i]!;
    if (lo === 0 && hi === 0) {
      if (o !== 0) throw new Error(`${def.id}: ${t.kind} tile with an offset`);
    } else if (o < lo || o > hi) throw new Error(`${def.id}: ${t.kind} offset ${o} out of range ${lo}..${hi}`);
  });
  const isDir = (d: unknown): boolean => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 5;
  def.tiles.forEach((t) => {
    const flows = t.kind === "river" || t.kind === "sluice";
    if (flows ? !isDir(t.dir) : t.dir !== undefined) {
      throw new Error(`${def.id}: ${flows ? `a ${t.kind} tile needs a dir 0..5` : `a ${t.kind} tile has no dir`} (${hexKey(t)})`);
    }
    if (t.kind === "sluice" ? !isDir(t.alt) || t.alt === t.dir : t.alt !== undefined) {
      throw new Error(`${def.id}: ${t.kind === "sluice" ? "a sluice needs an alt 0..5 that differs from its dir" : `a ${t.kind} tile has no alt`} (${hexKey(t)})`);
    }
  });
  if (def.tiles.some((t) => t.kind === "sluice") && !def.tiles.some((t) => t.kind === "plate")) {
    throw new Error(`${def.id}: a sluice needs a plate to turn it`);
  }
  if (def.tiles.filter((t) => t.kind === "thaw").length > 1) throw new Error(`${def.id}: at most one thaw stone`);
  if (def.thawed && def.tiles.some((t) => t.kind === "thaw")) throw new Error(`${def.id}: a level that starts thawed has no thaw stone`);

  const initial: GameState = {
    player: at(def.player, "player"),
    carried: def.carried,
    offsets,
    objects: def.objects.map((o) => ({ id: o.id, type: o.type, tile: at(o, `object ${o.id}`) })),
  };
  if (totalWarmth(initial) !== 0) {
    throw new Error(`${def.id}: offsets plus carried warmth must sum to zero`);
  }

  const goals = def.goals ?? (def.goal ? [def.goal] : []);
  if (goals.length === 0) throw new Error(`${def.id}: no goal`);
  for (const g of goals) {
    if (!def.objects.some((o) => o.id === g.object)) throw new Error(`${def.id}: goal for unknown object ${g.object}`);
  }
  if (new Set(goals.map((g) => g.object)).size !== goals.length) throw new Error(`${def.id}: two goals for one object`);
  if (new Set(goals.map((g) => hexKey(g))).size !== goals.length) throw new Error(`${def.id}: two goals on one tile`);

  const depth = def.tiles.map((t) => (t.kind === "deep" ? 3 : 1));
  const kinds = def.tiles.map((t): TileKind => (t.kind === "deep" ? "water" : t.kind === "sluice" ? "river" : t.kind));
  const lo = range.map(([l]) => l);
  const hi = range.map(([, h]) => h);
  const flow = def.tiles.map((t) => (t.kind === "river" || t.kind === "sluice" ? t.dir! : -1));
  const alt = def.tiles.map((t) => (t.kind === "sluice" ? t.alt! : -1));
  // drift must always end: following the flow from any river tile never comes back to it, with the sluices either way
  for (const f of [flow, flow.map((d, i) => (alt[i]! >= 0 ? alt[i]! : d))]) {
    def.tiles.forEach((t, i) => {
      const seen = new Set<number>();
      for (let at = i; at >= 0 && f[at]! >= 0; at = index.get(hexKey(neighbor(def.tiles[at]!, f[at] as Dir))) ?? -1) {
        if (seen.has(at)) throw new Error(`${def.id}: the river loops back on itself at ${hexKey(t)}`);
        seen.add(at);
      }
    });
  }
  const thaws = kinds.flatMap((k, i) => (k === "thaw" ? [i] : []));
  const plates = kinds.flatMap((k, i) => (k === "plate" ? [i] : []));
  const gates = kinds.flatMap((k, i) => (k === "gate" ? [i] : []));
  const hearths = kinds.flatMap((k, i) => (k === "hearth" ? [i] : []));
  if (gates.length > 0 && plates.length + hearths.length === 0) throw new Error(`${def.id}: a gate needs a plate or a hearth`);
  if (kinds[initial.player] === "rock") throw new Error(`${def.id}: the player starts on a rock`);
  for (const o of initial.objects) {
    if (kinds[o.tile] === "rock" || kinds[o.tile] === "gate") throw new Error(`${def.id}: ${o.id} starts on a ${kinds[o.tile]}`);
  }
  for (const g of goals) {
    const k = kinds[at(g, "goal")];
    if (def.objects.find((o) => o.id === g.object)!.type === "seal") {
      if (k !== "water" && k !== "river") throw new Error(`${def.id}: goal of the seal ${g.object} must be on water`);
    } else if (k !== "land" && k !== "plate" && k !== "mud") throw new Error(`${def.id}: goal of ${g.object} must be on land, a plate or mud`);
  }
  const scenery = def.scenery ?? [];
  for (const sc of scenery) {
    if (index.has(hexKey(sc))) throw new Error(`${def.id}: scenery ${sc.asset} sits on a game tile (${hexKey(sc)})`);
  }

  const level: Level = {
    id: def.id,
    name: def.name,
    season: def.season,
    capacity,
    tileKinds: kinds,
    coords: def.tiles.map((t) => ({ q: t.q, r: t.r })),
    neighbors: def.tiles.map((t) =>
      DIRS.map((d) => index.get(hexKey(neighbor(t, d))) ?? -1),
    ),
    goals: goals.map((g) => ({ object: g.object, tile: at(g, `goal of ${g.object}`) })),
    scenery,
    plates,
    gates,
    hearths,
    depth,
    lo,
    hi,
    flow,
    alt,
    thaws,
    thawedAtStart: def.thawed ?? false,
    initial,
  };
  if (initial.objects.filter((o) => o.tile === initial.player).some((o) => !floatingLog(level, initial, o.tile))) {
    throw new Error(`${def.id}: the player starts on an object`);
  }
  if (!isStable(level, initial)) throw new Error(`${def.id}: something starts on a tile that cannot carry it`);
  if (drift(level, initial).length > 0) throw new Error(`${def.id}: a log or seal starts on open river and would drift`);
  return level;
}

/** Offsets a tile may hold, as [lowest, highest]; cold ground starts at -1 or -2 and only goes up. Kinds not listed stay at 0. */
const OFFSET_RANGE: Partial<Record<TileKind, readonly [number, number]>> = {
  water: [-1, 1],
  deep: [-3, 3],
  snowbank: [-1, 1],
  rotten: [0, 1],
  mud: [-1, 0],
  river: [-1, 1],
  sluice: [-1, 1],
  hearth: [-2, 0],
  thaw: [-2, 0],
  seed: [-2, 0],
};

/** Tiles you can take warmth from (cold ground keeps what it is given). */
function takeable(kind: TileKind | undefined): boolean {
  return waterLike(kind);
}

/**
 * True when everyone and everything stands on something that carries it. The keeper shares a tile only with a log:
 * one afloat, or one frozen in under their feet (they step off, and it is an ordinary load again).
 */
function isStable(level: Level, s: GameState): boolean {
  if (!keeperFooting(level, s, s.player)) return false;
  for (const o of s.objects) {
    if (o.tile === s.player && o.type !== "log") return false;
    if (!supports(level, s, o.tile, o.type)) return false;
  }
  return true;
}

/**
 * Drift after a push, take or give: every log afloat and every seal on an open river tile moves one tile downstream
 * (`flowAt`: a sluice follows the plates), in object order, while the next tile exists, holds no object and is open
 * water. A keeper standing on a drifting log rides along. Passes repeat until nothing moves; the result lists the
 * state after each pass (empty if nothing drifts). Rivers never loop either way (`loadLevel`), and nothing that
 * drifts can stand on a plate, so the sluices hold still during drift and it always ends.
 */
export function drift(level: Level, s: GameState): GameState[] {
  const passes: GameState[] = [];
  let cur = s;
  for (;;) {
    let moved = false;
    let objects = cur.objects;
    let player = cur.player;
    for (let i = 0; i < objects.length; i++) {
      const o = objects[i]!;
      if (o.type !== "log" && o.type !== "seal") continue;
      const d = flowAt(level, cur, o.tile);
      if (d < 0 || !openWater(level, cur, o.tile)) continue;
      const next = level.neighbors[o.tile]![d]!;
      if (next < 0 || objects.some((x) => x.tile === next) || !openWater(level, cur, next)) continue;
      if (player === o.tile) player = next;
      objects = objects.map((x, k) => (k === i ? { ...x, tile: next } : x));
      moved = true;
    }
    if (!moved) return passes;
    cur = { ...cur, player, objects };
    passes.push(cur);
  }
}

/**
 * Apply one action. Returns the new state, or null when the action is not allowed.
 *
 * move  Walk onto an adjacent tile that carries you. Walking into an object pushes it
 *       one tile further, if that tile exists, is empty and carries the object. A seal is pushed
 *       without the keeper moving: it swims on and the keeper stays put.
 * take  Lift 1 warmth from an adjacent water tile (offset -1 is the floor). Needs room in the stone.
 * give  Put 1 warmth into an adjacent water tile (offset +1 is the ceiling). Needs warmth in the stone.
 *
 * An action is refused if it would leave the player or an object on a tile that
 * no longer carries it, so warming a tile under the stove is impossible.
 */
export function step(level: Level, s: GameState, a: Action): GameState | null {
  const trace = stepTrace(level, s, a);
  return trace ? trace[trace.length - 1]! : null;
}

/**
 * Like `step`, but returns every stage: the state right after the action, then one state per drift pass, so the
 * renderer can show a log floating downstream tile by tile. The last entry is what `step` returns.
 */
export function stepTrace(level: Level, s: GameState, a: Action): GameState[] | null {
  const target = level.neighbors[s.player]![a.dir]!;
  if (target < 0) return null;

  let next: GameState;
  switch (a.type) {
    case "move": {
      let objects = s.objects;
      const pushed = s.objects.findIndex((o) => o.tile === target);
      if (pushed >= 0 && floatingLog(level, s, target)) {
        // a floating log is a bridge: walking into it boards it. A plain walk never makes anything drift.
        next = { ...s, player: target };
        return isStable(level, next) ? [next] : null;
      }
      if (pushed >= 0 && s.objects[pushed]!.type === "seal") {
        // the pup swims one tile on; the keeper stays where they are (the pup's tile is open water)
        const dest = level.neighbors[target]![a.dir]!;
        if (dest < 0 || s.objects.some((o) => o.tile === dest)) return null;
        next = { ...s, objects: s.objects.map((o, i) => (i === pushed ? { ...o, tile: dest } : o)) };
        break;
      }
      if (pushed >= 0) {
        const dest = level.neighbors[target]![a.dir]!;
        if (dest < 0 || s.objects.some((o) => o.tile === dest)) return null;
        if (softMud(level, s, target)) return null; // stuck in soft mud until it is frozen
        const end = slideEnd(level, s, s.objects[pushed]!.type, dest, a.dir);
        objects = s.objects.map((o, i) => (i === pushed ? { ...o, tile: end } : o));
      }
      next = { ...s, player: target, objects };
      if (pushed < 0) return isStable(level, next) ? [next] : null; // a plain walk
      break;
    }
    case "take": {
      if (s.carried >= level.capacity || !takeable(level.tileKinds[target])) return null;
      if (s.offsets[target]! <= level.lo[target]!) return null;
      next = { ...s, carried: s.carried + 1, offsets: withOffset(s.offsets, target, -1) };
      break;
    }
    case "give": {
      const kind = level.tileKinds[target];
      if (s.carried <= 0 || !(takeable(kind) || coldGround(kind))) return null;
      if (s.offsets[target]! >= level.hi[target]!) return null;
      if (kind === "seed" && s.objects.some((o) => o.tile === target)) return null; // nothing may stand on a sprout
      next = { ...s, carried: s.carried - 1, offsets: withOffset(s.offsets, target, +1) };
      break;
    }
  }
  const trace = [next, ...drift(level, next)];
  return isStable(level, trace[trace.length - 1]!) ? trace : null;
}

/**
 * Where an object ends up after being pushed onto `dest`. On ordinary ground it stops there. On a slide it keeps
 * going in the same direction while the next tile exists, is free, is not a rock or a gate, and carries it.
 */
export function slideEnd(level: Level, s: GameState, type: ObjectType, dest: number, dir: Dir): number {
  let at = dest;
  while (level.tileKinds[at] === "slide") {
    const next = level.neighbors[at]![dir]!;
    if (next < 0 || next === s.player) break;
    const kind = level.tileKinds[next];
    if (kind === "rock" || kind === "gate") break;
    if (s.objects.some((o) => o.tile === next)) break;
    if (!supports(level, s, next, type)) break;
    at = next;
  }
  return at;
}

function withOffset(offsets: number[], tile: number, delta: number): number[] {
  const copy = offsets.slice();
  copy[tile] = copy[tile]! + delta;
  return copy;
}

/** Why an action is refused. The UI turns each code into a sentence for the player. */
export type Refusal =
  | "no_tile" // nothing in that direction
  | "sink_player" // open water would not hold you
  | "push_edge" // no tile behind the object
  | "push_blocked" // something else is behind the object
  | "push_thin" // thin ice is too weak for the heavy stove
  | "push_water" // the object would sink in open water
  | "stone_full" // tried to take with a full stone
  | "stone_empty" // tried to give with an empty stone
  | "not_water" // land has no warmth to move
  | "hearth_take" // a hearth cannot give its warmth back
  | "hearth_lit" // the hearth is already lit
  | "take_min" // ice is already as thick as it gets
  | "give_max" // tile is already open water
  | "melt_object" // warming this tile would drop the object standing on it
  | "rock" // an obstacle is in the way
  | "gate_closed" // the gate is shut: press every plate with an object
  | "push_rock" // an obstacle is behind the object
  | "push_gate" // a closed gate is behind the object
  | "gate_closes" // this would shut the gate with something standing in it
  | "thaw_take" // a thaw stone keeps the warmth you give it
  | "thaw_lit" // spring has already come
  | "thaw_sinks" // the thaw would sink the keeper or a load
  | "snow_wall" // a snow wall blocks the way
  | "push_snow" // a snow wall is behind the object
  | "rotten_thick" // rotten ice cannot freeze thick
  | "seed_take" // a seed keeps the warmth you give it
  | "seed_blocked" // something stands on the seed
  | "seed_grown" // the seed has already sprouted
  | "shrub" // a shrub blocks that tile
  | "push_shrub" // a shrub is behind the object
  | "mud_stuck" // the object is stuck in soft mud
  | "mud_soft" // the mud is already soft
  | "log_floating" // a floating log is behind the object: nothing is pushed onto a log
  | "seal_land" // a seal pup only swims in open water
  | "seal_freeze" // freezing the water under the pup
  | "unstable"; // refused for a reason not listed above

/** null if the action is allowed, otherwise the reason it is not. Agrees with `step` exactly. */
export function explainRefusal(level: Level, s: GameState, a: Action): Refusal | null {
  if (step(level, s, a)) return null;
  const target = level.neighbors[s.player]![a.dir]!;
  if (target < 0) return "no_tile";
  switch (a.type) {
    case "move": {
      const pushed = s.objects.find((o) => o.tile === target);
      if (pushed) {
        const dest = level.neighbors[target]![a.dir]!;
        if (dest < 0) return "push_edge";
        if (floatingLog(level, s, dest)) return "log_floating";
        if (s.objects.some((o) => o.tile === dest)) return "push_blocked";
        if (pushed.type === "seal") return supports(level, s, dest, "seal") ? "unstable" : "seal_land";
        if (softMud(level, s, target)) return "mud_stuck";
        if (level.tileKinds[dest] === "rock") return "push_rock";
        if (snowWall(level, s, dest)) return "push_snow";
        if (sprouted(level, s, dest)) return "push_shrub";
        if (level.tileKinds[dest] === "gate" && !gatesOpen(level, s)) return "push_gate";
        if (!supports(level, s, dest, pushed.type)) {
          return temperature(level, s, dest) === 0 ? "push_thin" : "push_water";
        }
        return closesGate(level, s, target, slideEnd(level, s, pushed.type, dest, a.dir)) ? "gate_closes" : "unstable";
      }
      if (level.tileKinds[target] === "rock") return "rock";
      if (level.tileKinds[target] === "gate" && !gatesOpen(level, s)) return "gate_closed";
      if (snowWall(level, s, target)) return "snow_wall";
      if (sprouted(level, s, target)) return "shrub";
      return keeperFooting(level, s, target) ? "unstable" : "sink_player";
    }
    case "take": {
      const kind = level.tileKinds[target];
      if (s.carried >= level.capacity) return "stone_full";
      if (kind === "hearth") return "hearth_take";
      if (kind === "thaw") return "thaw_take";
      if (kind === "seed") return "seed_take";
      if (!takeable(kind)) return "not_water";
      if (s.offsets[target]! <= level.lo[target]!) return kind === "rotten" ? "rotten_thick" : "take_min";
      if (s.objects.some((o) => o.tile === target && o.type === "seal")) return "seal_freeze";
      return "unstable";
    }
    case "give": {
      const kind = level.tileKinds[target];
      if (s.carried <= 0) return "stone_empty";
      if (kind === "hearth") return hearthLit(s, target) ? "hearth_lit" : "unstable";
      if (kind === "thaw") return thawed(level, s) ? "thaw_lit" : "thaw_sinks";
      if (kind === "seed") {
        if (sprouted(level, s, target)) return "seed_grown";
        return s.objects.some((o) => o.tile === target) ? "seed_blocked" : "unstable";
      }
      if (!takeable(kind)) return "not_water";
      if (s.offsets[target]! >= level.hi[target]!) return kind === "mud" ? "mud_soft" : "give_max";
      return s.objects.some((o) => o.tile === target) ? "melt_object" : "unstable";
    }
  }
}

/** Would pushing the object from `from` to `to` release a plate and shut a gate that something stands in? */
function closesGate(level: Level, s: GameState, from: number, to: number): boolean {
  if (!gatesOpen(level, s)) return false;
  const objects = s.objects.map((o) => (o.tile === from ? { ...o, tile: to } : o));
  const after = { ...s, objects };
  if (gatesOpen(level, after)) return false;
  return level.gates.some((g) => g === from || objects.some((o) => o.tile === g));
}

export function isWon(level: Level, s: GameState): boolean {
  return level.goals.every((g) => s.objects.some((o) => o.id === g.object && o.tile === g.tile));
}

/** Every action that is currently allowed, with its result. */
export function legalMoves(level: Level, s: GameState): { action: Action; state: GameState }[] {
  const out: { action: Action; state: GameState }[] = [];
  for (const type of ["move", "take", "give"] as const) {
    for (const dir of DIRS) {
      const action: Action = { type, dir };
      const state = step(level, s, action);
      if (state) out.push({ action, state });
    }
  }
  return out;
}

/** Stable string identity of a state, for the solver and for tests. */
export function stateKey(s: GameState): string {
  return `${s.player}|${s.carried}|${s.offsets.join(",")}|${s.objects.map((o) => o.tile).join(",")}`;
}
