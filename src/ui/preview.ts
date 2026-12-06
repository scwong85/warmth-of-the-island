import { DIRS, type Dir } from "../rules/hex.ts";
import { explainRefusal, step, type Refusal } from "../rules/game.ts";
import type { GameState, Level } from "../rules/types.ts";
import { coldGround, floatingLog, temperature, waterLike } from "../rules/warmth.ts";
import type { Input, Mode } from "./pointer.ts";

export type PreviewKind = "walk" | "push" | "take" | "give" | "blocked";

/** What tapping one of the six neighbouring tiles would do right now. */
export interface TilePreview {
  dir: Dir;
  tile: number;
  kind: PreviewKind;
  /** For take and give: what the tile turns into, for example "thick ice". */
  effect?: string;
  reason?: Refusal;
}

export function lookName(level: Level, state: GameState, tile: number): string {
  const t = temperature(level, state, tile);
  const kind = level.tileKinds[tile];
  if (kind === "snowbank") return t <= -1 ? "snow wall" : t === 0 ? "slush" : "meltwater";
  if (kind === "mud") return t <= -1 ? "frozen mud" : "soft mud";
  return t <= -1 ? "thick ice" : t === 0 ? "thin ice" : "open water";
}

/** What giving warmth to cold ground does once it reaches 0. */
const COLD_EFFECT = { hearth: "lit", thaw: "spring", seed: "sprouts" } as const;

/** What one explicit action toward one neighbour would do, or null when there is no tile to act on. */
export function previewOne(level: Level, state: GameState, dir: Dir, type: "move" | "take" | "give"): TilePreview | null {
  const tile = level.neighbors[state.player]![dir]!;
  if (tile < 0 || level.tileKinds[tile] === "rock") return null; // a boulder is obvious; a marker would only add noise
  const kind = level.tileKinds[tile];
  if (type === "give" && (kind === "hearth" || kind === "thaw" || kind === "seed")) {
    const next = step(level, state, { type, dir });
    if (!next) return { dir, tile, kind: "blocked", reason: explainRefusal(level, state, { type, dir })! };
    return { dir, tile, kind: "give", effect: next.offsets[tile]! >= 0 ? COLD_EFFECT[kind] : "warmer" };
  }
  if (type === "take" && coldGround(kind)) return null; // nothing to take from a hearth, sun stone or seed
  if (type !== "move" && !waterLike(kind)) return null; // land has no warmth to move
  const next = step(level, state, { type, dir });
  if (!next) return { dir, tile, kind: "blocked", reason: explainRefusal(level, state, { type, dir })! };
  if (type === "move") {
    const push = state.objects.some((o) => o.tile === tile) && !floatingLog(level, state, tile); // a floating log is boarded
    return { dir, tile, kind: push ? "push" : "walk" };
  }
  return { dir, tile, kind: type, effect: lookName(level, next, tile) };
}

/**
 * Preview of every neighbouring tile in the current mode. Land is skipped in Warmth
 * mode, because there is nothing to take or give there and a marker would only add noise.
 * Mode "warmth" picks take or give by whether the stone is empty; "take" and "give" are explicit.
 */
export function previewActions(level: Level, state: GameState, mode: Mode): TilePreview[] {
  const type =
    mode === "walk" ? "move" : mode === "warmth" ? (state.carried === 0 ? "take" : "give") : mode;
  const out: TilePreview[] = [];
  for (const dir of DIRS) {
    const p = previewOne(level, state, dir, type);
    if (p) out.push(p);
  }
  return out;
}

/**
 * Advice for the current situation, shown when no tutorial is running.
 * With a mouse there is no mode, so the advice names the buttons instead.
 */
export function hintFor(level: Level, state: GameState, mode: Mode, input: Input = "touch"): string {
  if (previewActions(level, state, "walk").some((p) => p.kind === "push")) {
    return input === "mouse"
      ? "A load is next to you. Left-click it to push it one tile."
      : input === "hold"
        ? "A load is next to you. Tap it to push it one tile."
        : "A load is next to you. In Walk mode, walk into it to push it one tile.";
  }
  const multi = level.capacity > 1;
  if (input === "hold") {
    if (multi) {
      return `Your warmstone holds ${level.capacity} units (${state.carried} now). Tap to walk. Drag a tile toward you to take warmth; drag from yourself onto a tile to give it.`;
    }
    return state.carried > 0
      ? "Step 2 of 2: your warmstone is full. Drag from yourself onto a tile next to you to give it the warmth: it gets warmer and melts."
      : "Tap to walk and push. To freeze ice: drag a tile next to you toward you to take its warmth (step 1), then drag from yourself onto another tile to give it away (step 2).";
  }
  if (input === "mouse") {
    if (multi) {
      return `Your warmstone holds ${level.capacity} units (${state.carried} now). Left-click walks, right-click takes warmth, middle-click gives it. Right-drag a tile toward you takes; right-drag from yourself onto a tile gives.`;
    }
    return state.carried > 0
      ? "Step 2 of 2: your warmstone is full. Middle-click another tile next to you to give it the warmth: it gets warmer and melts."
      : "Left-click to walk and push. To freeze ice: right-click a tile next to you to take its warmth (step 1), then middle-click another tile to give it away (step 2).";
  }
  if (multi) {
    return `Your warmstone holds ${level.capacity} units (${state.carried} now). Press Take or Give, then tap a tile next to you.`;
  }
  if (state.carried > 0) {
    return mode === "warmth"
      ? "Step 2 of 2: your warmstone is full. Tap another tile next to you to give it the warmth: it gets warmer and melts."
      : "Step 2 of 2: your warmstone is full. Press Warmth, then tap a tile next to you to give the warmth away.";
  }
  return mode === "warmth"
    ? "Step 1 of 2: tap an ice or water tile next to you to take its warmth: it gets colder and freezes thicker. Then give the warmth to another tile."
    : "Walk to the stove or crate and push it. If ice is in the way: press Warmth, take warmth from it (step 1), then give that warmth to another tile (step 2).";
}
