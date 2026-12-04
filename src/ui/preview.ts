import { DIRS, type Dir } from "../rules/hex.ts";
import { explainRefusal, step, type Refusal } from "../rules/game.ts";
import type { GameState, Level } from "../rules/types.ts";
import { temperature } from "../rules/warmth.ts";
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
    if (level.tileKinds[tile] === "rock") continue; // a boulder is obvious; a marker would only add noise
    if (mode === "warmth" && level.tileKinds[tile] !== "water") continue;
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
  if (input === "hold") {
    return state.carried === 1
      ? "Step 2 of 2: your warmstone is full. Press and hold another tile next to you to give it the warmth: it gets warmer and melts."
      : "Tap to walk and push. To freeze ice: press and hold a tile next to you to take its warmth (step 1), then hold another tile to give it away (step 2).";
  }
  if (input === "mouse") {
    return state.carried === 1
      ? "Step 2 of 2: your warmstone is full. Right-click another tile next to you to give it the warmth: it gets warmer and melts."
      : "Left-click to walk and push. To freeze ice: right-click a tile next to you to take its warmth (step 1), then right-click another tile to give it away (step 2).";
  }
  if (state.carried === 1) {
    return mode === "warmth"
      ? "Step 2 of 2: your warmstone is full. Tap another tile next to you to give it the warmth: it gets warmer and melts."
      : "Step 2 of 2: your warmstone is full. Press Warmth, then tap a tile next to you to give the warmth away.";
  }
  return mode === "warmth"
    ? "Step 1 of 2: tap an ice or water tile next to you to take its warmth: it gets colder and freezes thicker. Then give the warmth to another tile."
    : "Walk to the stove or crate and push it. If ice is in the way: press Warmth, take warmth from it (step 1), then give that warmth to another tile (step 2).";
}
