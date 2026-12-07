import type { Dir } from "./hex.ts";

/** Winter, then spring (docs/plan-spring.md). Summer comes later. */
export type Season = "winter" | "spring";

/**
 * land   always carries everything.
 * water  carries by temperature (thick ice, thin ice, open water).
 * rock   an obstacle: nothing can stand on it or be pushed onto it.
 * plate  like land, and it presses down when an object (not the player) stands on it.
 * gate   a barrier like rock, but it opens while every plate has an object on it and every hearth is lit.
 * slide  polished ice: solid ground, but an object pushed onto it keeps sliding in that direction until something stops it.
 * deep   a deep pond: water that holds up to three warmth each way (offset -3..3); it is stored as a water tile with depth 3.
 * hearth like land, but cold at the start (offset -1 or -2): give it warmth to light it. It cannot give warmth back.
 *
 * Spring tiles (docs/plan-spring.md):
 * thaw     a sun stone: ground, cold at the start (-1 or -2). Give it warmth until 0 and spring comes: every
 *          water-like tile (water, deep, snowbank, rotten, mud) is one warmer for the rest of the level.
 * snowbank water-like, offset -1..1. At temperature -1 or colder it is a snow wall that blocks like a boulder;
 *          at 0 it is slush (thin ice rules); at 1 or more it is meltwater (open water).
 * rotten   rotten ice: water whose offset runs 0..1, so it is never thick. Carries the keeper and crates, not the stove.
 * seed     ground, cold at the start (-1 or -2). Give it warmth until 0 and it sprouts into a shrub that blocks
 *          like a boulder for the rest of the level. Not while anything stands on it.
 * mud      offset -1..0. Carries everyone in both states. Frozen (temperature -1 or colder) it is hard ground;
 *          soft, a load in it is stuck until the mud is frozen again.
 * river    water (offset -1..1) with a fixed flow direction. While open, a floating log or seal on it drifts
 *          downstream after every push, take or give (never after a plain walk) until something stops it.
 * sluice   a river tile with a second direction `alt`, used while every plate has an object on it. In the Level it
 *          is stored as a river with `alt[tile]` set (docs/plan-spring.md, mechanic 9).
 */
export type TileKind =
  | "land" | "water" | "rock" | "plate" | "gate" | "hearth" | "slide" | "deep"
  | "thaw" | "snowbank" | "rotten" | "seed" | "mud" | "river" | "sluice";
/**
 * A stove is heavy (needs thick ice). A crate is light (thin ice carries it too).
 * A log is light like a crate, and on open water it floats: a bridge the keeper can stand on, never pushed while afloat.
 * A seal pup lives in open water only. Pushing it makes it swim one tile on while the keeper stays where they are.
 */
export type ObjectType = "stove" | "crate" | "log" | "seal";

/** Decoration assets a level may place off the board. */
export type SceneryAssetName = "cottage" | "pine" | "birch" | "seal_mother";

/** Level file format (levels/*.json). */
export interface LevelDef {
  id: string;
  name: string;
  /** Shortest solution in actions, checked by tests/levels.test.ts. Shown on the level menu. */
  par?: number;
  season: Season;
  /**
   * `dir` is the flow direction of a river or sluice tile (0 E, 1 NE, 2 NW, 3 W, 4 SW, 5 SE), and only they have one.
   * `alt` is a sluice's direction while every plate is loaded.
   */
  tiles: { q: number; r: number; kind: TileKind; offset?: number; dir?: Dir; alt?: Dir }[];
  player: { q: number; r: number };
  /** Warmth in the stone at the start, 0..capacity. */
  carried: number;
  /** How much warmth the stone holds, 1 to 3. Defaults to 1. */
  capacity?: number;
  objects: { id: string; type: ObjectType; q: number; r: number }[];
  /** Spring levels only: start after the thaw (every water-like tile one warmer). */
  thawed?: boolean;
  /** One goal: this object must end on this tile (land, a plate or mud; open water for a seal). Use `goals` when several objects must arrive. */
  goal?: { object: string; q: number; r: number };
  goals?: { object: string; q: number; r: number }[];
  /** Decoration only, drawn on a rock islet off the board. Never affects the rules. */
  scenery?: { asset: SceneryAssetName; q: number; r: number }[];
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
  scenery: { asset: SceneryAssetName; q: number; r: number }[];
  /** Tiles of kind plate and gate, so the rules need not scan every tile. */
  plates: number[];
  gates: number[];
  hearths: number[];
  /** How far each tile's offset may go either way: 3 on a deep pond, otherwise 1. */
  depth: number[];
  /** Lowest and highest offset each tile may reach by taking and giving (equal where warmth cannot move). */
  lo: number[];
  hi: number[];
  /** Flow direction of each river tile, -1 elsewhere. */
  flow: number[];
  /** A sluice's direction while every plate is loaded, -1 elsewhere (`flowAt`). */
  alt: number[];
  /** Thaw stones; spring comes once any of them reaches offset 0. */
  thaws: number[];
  /** The level starts after the thaw. */
  thawedAtStart: boolean;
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
  /** Per-tile temperature offset, within level.lo..level.hi. Land-like tiles stay 0. */
  offsets: number[];
  objects: GameObject[];
}

export type ActionType = "move" | "take" | "give";

export interface Action {
  type: ActionType;
  dir: Dir;
}
