import { DIRS, hexKey, neighbor } from "./hex.ts";
import type { Action, GameState, Level, LevelDef } from "./types.ts";
import { supports, temperature, totalWarmth } from "./warmth.ts";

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

  const offsets = def.tiles.map((t) => t.offset ?? 0);
  def.tiles.forEach((t, i) => {
    const o = offsets[i]!;
    if (o < -1 || o > 1) throw new Error(`${def.id}: offset ${o} out of range`);
    if (t.kind === "land" && o !== 0) throw new Error(`${def.id}: land tile with an offset`);
  });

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

  const scenery = def.scenery ?? [];
  for (const sc of scenery) {
    if (index.has(hexKey(sc))) throw new Error(`${def.id}: scenery ${sc.asset} sits on a game tile (${hexKey(sc)})`);
  }

  return {
    id: def.id,
    name: def.name,
    season: def.season,
    tileKinds: def.tiles.map((t) => t.kind),
    coords: def.tiles.map((t) => ({ q: t.q, r: t.r })),
    neighbors: def.tiles.map((t) =>
      DIRS.map((d) => index.get(hexKey(neighbor(t, d))) ?? -1),
    ),
    goals: goals.map((g) => ({ object: g.object, tile: at(g, `goal of ${g.object}`) })),
    scenery,
    initial,
  };
}

/** True when everyone and everything stands on something that carries it. */
function isStable(level: Level, s: GameState): boolean {
  if (!supports(level, s, s.player, "player")) return false;
  for (const o of s.objects) {
    if (o.tile === s.player) return false;
    if (!supports(level, s, o.tile, o.type)) return false;
  }
  return true;
}

/**
 * Apply one action. Returns the new state, or null when the action is not allowed.
 *
 * move  Walk onto an adjacent tile that carries you. Walking into an object pushes it
 *       one tile further, if that tile exists, is empty and carries the object.
 * take  Lift 1 warmth from an adjacent water tile (offset -1 is the floor). Needs an empty stone.
 * give  Put 1 warmth into an adjacent water tile (offset +1 is the ceiling). Needs a full stone.
 *
 * An action is refused if it would leave the player or an object on a tile that
 * no longer carries it, so warming a tile under the stove is impossible.
 */
export function step(level: Level, s: GameState, a: Action): GameState | null {
  const target = level.neighbors[s.player]![a.dir]!;
  if (target < 0) return null;

  let next: GameState;
  switch (a.type) {
    case "move": {
      let objects = s.objects;
      const pushed = s.objects.findIndex((o) => o.tile === target);
      if (pushed >= 0) {
        const dest = level.neighbors[target]![a.dir]!;
        if (dest < 0 || s.objects.some((o) => o.tile === dest)) return null;
        objects = s.objects.map((o, i) => (i === pushed ? { ...o, tile: dest } : o));
      }
      next = { ...s, player: target, objects };
      break;
    }
    case "take": {
      if (s.carried !== 0 || level.tileKinds[target] !== "water") return null;
      if (s.offsets[target]! <= -1) return null;
      next = { ...s, carried: 1, offsets: withOffset(s.offsets, target, -1) };
      break;
    }
    case "give": {
      if (s.carried !== 1 || level.tileKinds[target] !== "water") return null;
      if (s.offsets[target]! >= 1) return null;
      next = { ...s, carried: 0, offsets: withOffset(s.offsets, target, +1) };
      break;
    }
  }
  return isStable(level, next) ? next : null;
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
  | "take_min" // ice is already as thick as it gets
  | "give_max" // tile is already open water
  | "melt_object" // warming this tile would drop the object standing on it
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
        if (s.objects.some((o) => o.tile === dest)) return "push_blocked";
        if (!supports(level, s, dest, pushed.type)) {
          return temperature(level, s, dest) === 0 ? "push_thin" : "push_water";
        }
        return "unstable";
      }
      return supports(level, s, target, "player") ? "unstable" : "sink_player";
    }
    case "take":
      if (s.carried !== 0) return "stone_full";
      if (level.tileKinds[target] !== "water") return "not_water";
      return s.offsets[target]! <= -1 ? "take_min" : "unstable";
    case "give":
      if (s.carried !== 1) return "stone_empty";
      if (level.tileKinds[target] !== "water") return "not_water";
      if (s.offsets[target]! >= 1) return "give_max";
      return s.objects.some((o) => o.tile === target) ? "melt_object" : "unstable";
  }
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
