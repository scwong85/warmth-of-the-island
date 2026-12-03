import { DIRS, type Dir } from "../rules/hex.ts";
import { explainRefusal, step, type Refusal } from "../rules/game.ts";
import type { GameState, Level } from "../rules/types.ts";
import { temperature } from "../rules/warmth.ts";
import type { Mode } from "./pointer.ts";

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
  return t <= -1 ? "thick ice" : t === 0 ? "thin ice" : "open water";
}

/**
 * Preview of every neighbouring tile in the current mode. Land is skipped in Warmth
 * mode, because there is nothing to take or give there and a marker would only add noise.
 */
export function previewActions(level: Level, state: GameState, mode: Mode): TilePreview[] {
  const out: TilePreview[] = [];
  for (const dir of DIRS) {
    const tile = level.neighbors[state.player]![dir]!;
    if (tile < 0) continue;
    const type = mode === "walk" ? "move" : state.carried === 0 ? "take" : "give";
    if (mode === "warmth" && level.tileKinds[tile] === "land") continue;
    const next = step(level, state, { type, dir });
    if (!next) {
      out.push({ dir, tile, kind: "blocked", reason: explainRefusal(level, state, { type, dir })! });
    } else if (type === "move") {
      out.push({ dir, tile, kind: state.objects.some((o) => o.tile === tile) ? "push" : "walk" });
    } else {
      out.push({ dir, tile, kind: type, effect: lookName(level, next, tile) });
    }
  }
  return out;
}

/** One line of advice for the current situation, shown when no tutorial is running. */
export function hintFor(level: Level, state: GameState, mode: Mode): string {
  if (previewActions(level, state, "walk").some((p) => p.kind === "push")) {
    return "The stove is next to you. In Walk mode, walk into it to push it one tile.";
  }
  if (state.carried === 1) {
    return mode === "warmth"
      ? "Your warmstone is full. Tap a nearby tile to give it the warmth: it gets warmer and melts."
      : "Your warmstone is full. Press Warmth, then tap a nearby tile to give it the warmth.";
  }
  return mode === "warmth"
    ? "Tap a nearby ice or water tile to take its warmth: it gets colder and freezes thicker."
    : "Walk to the stove and push it. If ice is in the way, press Warmth to freeze it.";
}
