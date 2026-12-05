import type { Dir } from "./hex.ts";

/** Version 1 has winter only. Summer is added in milestone 5. */
export type Season = "winter";

/**
 * land   always carries everything.
 * water  carries by temperature (thick ice, thin ice, open water).
 * rock   an obstacle: nothing can stand on it or be pushed onto it.
 * plate  like land, and it presses down when an object (not the player) stands on it.
 * gate   a barrier like rock, but it opens while every plate has an object on it and every hearth is lit.
 * slide  polished ice: solid ground, but an object pushed onto it keeps sliding in that direction until something stops it.
 * deep   a deep pond: water that holds up to three warmth each way (offset -3..3); it is stored as a water tile with depth 3.
 * hearth like land, but cold at the start (offset -1 or -2): give it warmth to light it. It cannot give warmth back.
 */
export type TileKind = "land" | "water" | "rock" | "plate" | "gate" | "hearth" | "slide" | "deep";
/** A stove is heavy (needs thick ice). A crate is light (thin ice carries it too). */
export type ObjectType = "stove" | "crate";

/** Level file format (levels/*.json). */
export interface LevelDef {
  id: string;
  name: string;
  /** Shortest solution in actions, checked by tests/levels.test.ts. Shown on the level menu. */
  par?: number;
  season: Season;
  tiles: { q: number; r: number; kind: TileKind; offset?: number }[];
  player: { q: number; r: number };
  /** Warmth in the stone at the start, 0..capacity. */
  carried: number;
  /** How much warmth the stone holds, 1 to 3. Defaults to 1. */
  capacity?: number;
  objects: { id: string; type: ObjectType; q: number; r: number }[];
  /** One goal: this object must end on this tile. Use `goals` when several objects must arrive. */
  goal?: { object: string; q: number; r: number };
  goals?: { object: string; q: number; r: number }[];
  /** Decoration only, drawn on a rock islet off the board. Never affects the rules. */
  scenery?: { asset: "cottage" | "pine" | "birch"; q: number; r: number }[];
}

/** Static, immutable level data. Tiles are addressed by index everywhere else. */
export interface Level {
  id: string;
  name: string;
  season: Season;
  tileKinds: TileKind[];
  coords: { q: number; r: number }[];
  /** neighbors[tile][dir] is a tile index, or -1 when there is no tile. */
  neighbors: number[][];
  /** Most warmth the stone can hold. */
  capacity: number;
  /** Every object that must end on its tile, all at once, to win. */
  goals: { object: string; tile: number }[];
  scenery: { asset: "cottage" | "pine" | "birch"; q: number; r: number }[];
  /** Tiles of kind plate and gate, so the rules need not scan every tile. */
  plates: number[];
  gates: number[];
  hearths: number[];
  /** How far each tile's offset may go either way: 3 on a deep pond, otherwise 1. */
  depth: number[];
  initial: GameState;
}

export interface GameObject {
  id: string;
  type: ObjectType;
  tile: number;
}

/** Everything that changes during play. Never mutated: step() returns a new one. */
export interface GameState {
  player: number;
  /** Warmth held in the warmstone, 0..level.capacity. */
  carried: number;
  /** Per-tile temperature offset in -1..1. Only water tiles and hearths (cold, -2..-1) may leave 0. */
  offsets: number[];
  objects: GameObject[];
}

export type ActionType = "move" | "take" | "give";

export interface Action {
  type: ActionType;
  dir: Dir;
}
