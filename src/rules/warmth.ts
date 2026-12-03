import type { GameState, Level, ObjectType, Season } from "./types.ts";

/** Season base temperature. Winter is 0; other seasons come later. */
export function seasonBase(season: Season): number {
  switch (season) {
    case "winter":
      return 0;
  }
}

/** Land has no temperature of its own and always supports. */
export function temperature(level: Level, state: GameState, tile: number): number {
  return seasonBase(level.season) + (state.offsets[tile] ?? 0);
}

/** The conserved quantity: all offsets plus the carried unit. Must always be 0. */
export function totalWarmth(state: GameState): number {
  return state.offsets.reduce((a, b) => a + b, 0) + state.carried;
}

export type Walker = "player" | ObjectType;

/**
 * What a tile carries:
 *   temperature <= -1  thick ice  -> player and every object
 *   temperature == 0   thin ice   -> player and light objects (crates), not the heavy stove
 *   temperature >= 1   open water -> nothing yet (boats come in milestone 5)
 */
export function supports(level: Level, state: GameState, tile: number, who: Walker): boolean {
  if (level.tileKinds[tile] === "land") return true;
  const t = temperature(level, state, tile);
  if (who === "player") return t <= 0;
  if (who === "crate") return t <= 0; // a crate is light
  return t <= -1; // the stove is heavy
}
