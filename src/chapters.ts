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
  { id: "winter", name: "Winter", blurb: "Ice carries you. Move warmth to build a way across.", levels: ["level1", "level2", "level3", "level4", "level35", "level36", "level7", "level8", "level9", "level10", "level31", "level32", "level34", "level33", "level11", "level12", "level14", "level19", "level25", "level37", "level38", "level46", "level26", "level28", "level39", "level41", "level40", "level42", "level47", "level45"] },
  { id: "spring", name: "Spring", blurb: "The thaw is coming. Banks of snow, rotten ice and the sun stone.", levels: ["spring1", "spring2", "spring3", "spring4", "spring5", "spring6", "spring7", "spring8", "spring9", "spring10", "spring11", "spring12", "spring13", "spring14", "spring15", "spring16", "spring17", "spring18", "spring19", "spring20", "spring21", "spring22", "spring23"] },
  { id: "summer", name: "Summer", blurb: "Boats and rafts float. Coming in a later update.", levels: [], soon: true },
];

/** Index of a level in play order (LEVEL_DEFS), or -1. */
export function levelIndex(id: string): number {
  return LEVEL_DEFS.findIndex((d) => d.id === id);
}
