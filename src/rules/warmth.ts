import type { GameState, Level, ObjectType, Season, TileKind } from "./types.ts";

/** Season base temperature. Winter and spring both start at 0; spring turns warmer once a thaw stone is lit. */
export function seasonBase(season: Season): number {
  switch (season) {
    case "winter":
    case "spring":
      return 0;
  }
}

/** Tiles whose temperature is base plus offset, so the thaw warms them. Hearths, thaw stones and seeds read only their offset. */
export function waterLike(kind: TileKind | undefined): boolean {
  return kind === "water" || kind === "snowbank" || kind === "rotten" || kind === "mud" || kind === "river";
}

/** Open water a log can float on: a water-like tile (not mud, which always carries) at temperature 1 or warmer. */
export function openWater(level: Level, state: GameState, tile: number): boolean {
  const kind = level.tileKinds[tile];
  return waterLike(kind) && kind !== "mud" && temperature(level, state, tile) >= 1;
}

/** The log on this tile, if it floats there. The keeper may stand on it; it is never pushed while afloat. */
export function floatingLog(level: Level, state: GameState, tile: number): boolean {
  return state.objects.some((o) => o.tile === tile && o.type === "log") && openWater(level, state, tile);
}

/** Can the keeper stand here? Ground or ice that carries them, or a floating log. Objects are not checked. */
export function keeperFooting(level: Level, state: GameState, tile: number): boolean {
  return supports(level, state, tile, "player") || floatingLog(level, state, tile);
}

/** Ground that starts cold and is given warmth until it reaches 0: hearth, thaw stone, seed. It never gives warmth back. */
export function coldGround(kind: TileKind | undefined): boolean {
  return kind === "hearth" || kind === "thaw" || kind === "seed";
}

/** Spring has come: the level started thawed, or a thaw stone has been given enough warmth to reach 0. */
export function thawed(level: Level, state: GameState): boolean {
  return level.thawedAtStart || level.thaws.some((t) => (state.offsets[t] ?? 0) >= 0);
}

/** Land has no temperature of its own and always supports. Water-like tiles are one warmer after the thaw. */
export function temperature(level: Level, state: GameState, tile: number): number {
  const base = seasonBase(level.season) + (waterLike(level.tileKinds[tile]) && thawed(level, state) ? 1 : 0);
  return base + (state.offsets[tile] ?? 0);
}

/** The conserved quantity: all offsets plus the carried unit. Must always be 0. */
export function totalWarmth(state: GameState): number {
  return state.offsets.reduce((a, b) => a + b, 0) + state.carried;
}

export type Walker = "player" | ObjectType;

/** A hearth is lit once it has been given enough warmth to reach 0. */
export function hearthLit(state: GameState, tile: number): boolean {
  return (state.offsets[tile] ?? 0) >= 0;
}

/** A seed has sprouted into a shrub (offset 0): it blocks like a boulder. */
export function sprouted(level: Level, state: GameState, tile: number): boolean {
  return level.tileKinds[tile] === "seed" && (state.offsets[tile] ?? 0) >= 0;
}

/** A snowbank at temperature -1 or colder is a wall of snow: nothing enters it. */
export function snowWall(level: Level, state: GameState, tile: number): boolean {
  return level.tileKinds[tile] === "snowbank" && temperature(level, state, tile) <= -1;
}

/** Soft mud (temperature 0 or warmer): a load standing in it cannot be pushed. */
export function softMud(level: Level, state: GameState, tile: number): boolean {
  return level.tileKinds[tile] === "mud" && temperature(level, state, tile) >= 0;
}

/** Every plate has an object on it (and there is at least one plate): a sluice turns to its `alt` direction. */
export function platesLoaded(level: Level, state: GameState): boolean {
  return level.plates.length > 0 && level.plates.every((p) => state.objects.some((o) => o.tile === p));
}

/** Which way the current runs on this tile now: a sluice follows `alt` while every plate is loaded. -1 off the river. */
export function flowAt(level: Level, state: GameState, tile: number): number {
  const alt = level.alt[tile] ?? -1;
  return alt >= 0 && platesLoaded(level, state) ? alt : level.flow[tile]!;
}

/** Gates are open while there is at least one plate or hearth, every plate has an object on it and every hearth is lit. */
export function gatesOpen(level: Level, state: GameState): boolean {
  if (level.plates.length + level.hearths.length === 0) return false;
  return level.plates.every((p) => state.objects.some((o) => o.tile === p)) && level.hearths.every((h) => hearthLit(state, h));
}

/**
 * What a tile carries:
 *   temperature <= -1  thick ice  -> player and every object
 *   temperature == 0   thin ice   -> player and light objects (crates), not the heavy stove
 *   temperature >= 1   open water -> nothing yet (boats come in milestone 5)
 * A snowbank is a wall when thick, slush when thin, meltwater when open. Mud carries everyone, frozen or soft.
 * A seed is ground until it sprouts, then a shrub that blocks.
 * A log is carried by ice like a crate, and floats on open water. (The keeper stands on a floating log: `keeperFooting`.)
 * A seal pup is the other way round: only open water carries it, never ice, mud or land.
 */
export function supports(level: Level, state: GameState, tile: number, who: Walker): boolean {
  if (who === "seal") return openWater(level, state, tile);
  switch (level.tileKinds[tile]) {
    case "land":
    case "plate":
    case "hearth":
    case "slide":
    case "thaw":
    case "mud":
      return true;
    case "rock":
      return false;
    case "seed":
      return !sprouted(level, state, tile);
    case "gate":
      return gatesOpen(level, state);
    case "snowbank":
      if (snowWall(level, state, tile)) return false;
      break;
    default:
      break;
  }
  const t = temperature(level, state, tile);
  if (who === "log") return true; // light on ice, and afloat on open water
  if (who === "player") return t <= 0;
  if (who === "crate") return t <= 0; // a crate is light
  return t <= -1; // the stove is heavy
}
