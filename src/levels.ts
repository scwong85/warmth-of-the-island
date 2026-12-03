import level1Def from "../levels/level1.json";
import level2Def from "../levels/level2.json";
import type { LevelDef } from "./rules/types.ts";

/** Play order. Finishing a level unlocks the next one. */
export const LEVEL_DEFS: LevelDef[] = [level1Def as LevelDef, level2Def as LevelDef];
