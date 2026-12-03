// Usage: npm run analyze -- levels/level7.json
// Difficulty report: par, how many shortest solutions exist, and which first moves are traps.
import { readFileSync } from "node:fs";
import { loadLevel } from "../src/rules/game.ts";
import { analyze, firstMoves } from "../src/rules/solver.ts";
import type { LevelDef } from "../src/rules/types.ts";

const file = process.argv[2] ?? "levels/level1.json";
const level = loadLevel(JSON.parse(readFileSync(file, "utf8")) as LevelDef);
const a = analyze(level);
console.log(`${level.name}: par ${a.par ?? "none"}, ${a.optimalCount} shortest solutions, ${a.explored} states${a.truncated ? " (truncated)" : ""}`);
if (a.par) {
  const fm = firstMoves(level, a.par);
  const count = (v: string) => fm.filter((m) => m.verdict === v).length;
  console.log(
    `first moves: ${fm.length} legal, ${count("optimal")} keep par, ${count("slower")} cost extra, ${count("dead")} are dead ends`,
  );
}
