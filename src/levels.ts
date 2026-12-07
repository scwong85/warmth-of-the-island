import level1Def from "../levels/level1.json";
import level2Def from "../levels/level2.json";
import level3Def from "../levels/level3.json";
import level4Def from "../levels/level4.json";
import level35Def from "../levels/level35.json";
import level36Def from "../levels/level36.json";
import level7Def from "../levels/level7.json";
import level8Def from "../levels/level8.json";
import level9Def from "../levels/level9.json";
import level10Def from "../levels/level10.json";
import level31Def from "../levels/level31.json";
import level32Def from "../levels/level32.json";
import level34Def from "../levels/level34.json";
import level33Def from "../levels/level33.json";
import level11Def from "../levels/level11.json";
import level12Def from "../levels/level12.json";
import level14Def from "../levels/level14.json";
import level19Def from "../levels/level19.json";
import level25Def from "../levels/level25.json";
import level37Def from "../levels/level37.json";
import level38Def from "../levels/level38.json";
import level46Def from "../levels/level46.json";
import level26Def from "../levels/level26.json";
import level28Def from "../levels/level28.json";
import level39Def from "../levels/level39.json";
import level41Def from "../levels/level41.json";
import level40Def from "../levels/level40.json";
import level42Def from "../levels/level42.json";
import level47Def from "../levels/level47.json";
import level45Def from "../levels/level45.json";
import spring1Def from "../levels/spring1.json";
import spring2Def from "../levels/spring2.json";
import spring3Def from "../levels/spring3.json";
import spring4Def from "../levels/spring4.json";
import spring5Def from "../levels/spring5.json";
import spring6Def from "../levels/spring6.json";
import spring7Def from "../levels/spring7.json";
import spring8Def from "../levels/spring8.json";
import spring9Def from "../levels/spring9.json";
import spring10Def from "../levels/spring10.json";
import spring11Def from "../levels/spring11.json";
import spring12Def from "../levels/spring12.json";
import spring13Def from "../levels/spring13.json";
import spring14Def from "../levels/spring14.json";
import spring15Def from "../levels/spring15.json";
import spring16Def from "../levels/spring16.json";
import spring17Def from "../levels/spring17.json";
import spring18Def from "../levels/spring18.json";
import spring19Def from "../levels/spring19.json";
import spring20Def from "../levels/spring20.json";
import spring21Def from "../levels/spring21.json";
import spring22Def from "../levels/spring22.json";
import spring23Def from "../levels/spring23.json";
import type { LevelDef } from "./rules/types.ts";

/**
 * Play order. Finishing a level unlocks the next one. Ids are not slot numbers: best scores are kept by id,
 * so kept levels keep their old id after the winter redesign (docs/plan-winter-redesign.md).
 */
export const LEVEL_DEFS: LevelDef[] = [
  level1Def as LevelDef,
  level2Def as LevelDef,
  level3Def as LevelDef,
  level4Def as LevelDef,
  level35Def as LevelDef,
  level36Def as LevelDef,
  level7Def as LevelDef,
  level8Def as LevelDef,
  level9Def as LevelDef,
  level10Def as LevelDef,
  level31Def as LevelDef,
  level32Def as LevelDef,
  level34Def as LevelDef,
  level33Def as LevelDef,
  level11Def as LevelDef,
  level12Def as LevelDef,
  level14Def as LevelDef,
  level19Def as LevelDef,
  level25Def as LevelDef,
  level37Def as LevelDef,
  level38Def as LevelDef,
  level46Def as LevelDef,
  level26Def as LevelDef,
  level28Def as LevelDef,
  level39Def as LevelDef,
  level41Def as LevelDef,
  level40Def as LevelDef,
  level42Def as LevelDef,
  level47Def as LevelDef,
  level45Def as LevelDef,
  spring1Def as LevelDef,
  spring2Def as LevelDef,
  spring3Def as LevelDef,
  spring4Def as LevelDef,
  spring5Def as LevelDef,
  spring6Def as LevelDef,
  spring7Def as LevelDef,
  spring8Def as LevelDef,
  spring9Def as LevelDef,
  spring10Def as LevelDef,
  spring11Def as LevelDef,
  spring12Def as LevelDef,
  spring13Def as LevelDef,
  spring14Def as LevelDef,
  spring15Def as LevelDef,
  spring16Def as LevelDef,
  spring17Def as LevelDef,
  spring18Def as LevelDef,
  spring19Def as LevelDef,
  spring20Def as LevelDef,
  spring21Def as LevelDef,
  spring22Def as LevelDef,
  spring23Def as LevelDef,
];
