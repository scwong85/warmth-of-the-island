import { LEVEL_DEFS } from "./levels.ts";

export interface Chapter {
  id: string;
  name: string;
  blurb: string;
  /** Level ids in play order. Empty for a chapter that is not built yet. */
  levels: string[];
  soon?: boolean;
}

export const CHAPTERS: Chapter[] = [
  { id: "winter", name: "Winter", blurb: "Ice carries you. Move warmth to build a way across.", levels: ["level1", "level2", "level3", "level4", "level5", "level6", "level7", "level8", "level9", "level10", "level11", "level12", "level13", "level14", "level15", "level16", "level17", "level18", "level19", "level20", "level21", "level22", "level23", "level24", "level25", "level26", "level27", "level28", "level29", "level30"] },
  { id: "summer", name: "Summer", blurb: "Boats and rafts float. Coming in a later update.", levels: [], soon: true },
];

/** Index of a level in play order (LEVEL_DEFS), or -1. */
export function levelIndex(id: string): number {
  return LEVEL_DEFS.findIndex((d) => d.id === id);
}
