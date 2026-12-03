import level1Def from "../levels/level1.json";
import level2Def from "../levels/level2.json";
import level3Def from "../levels/level3.json";
import level4Def from "../levels/level4.json";
import level5Def from "../levels/level5.json";
import level6Def from "../levels/level6.json";
import type { LevelDef } from "./rules/types.ts";

/** Play order. Finishing a level unlocks the next one. */
export const LEVEL_DEFS: LevelDef[] = [level1Def as LevelDef, level2Def as LevelDef,
  level3Def as LevelDef,
  level4Def as LevelDef,
  level5Def as LevelDef,
  level6Def as LevelDef,
];
