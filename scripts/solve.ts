// Usage: npm run solve -- levels/level1.json
import { readFileSync } from "node:fs";
import { loadLevel } from "../src/rules/game.ts";
import { solve } from "../src/rules/solver.ts";
import type { LevelDef } from "../src/rules/types.ts";

const file = process.argv[2] ?? "levels/level1.json";
const level = loadLevel(JSON.parse(readFileSync(file, "utf8")) as LevelDef);
const { solution, explored, truncated } = solve(level);
if (!solution) {
  console.log(truncated ? "search truncated" : "UNSOLVABLE", `(${explored} states)`);
  process.exit(1);
}
console.log(`${level.name}: ${solution.length} actions, ${explored} states explored`);
console.log(solution.map((a) => `${a.type}:${a.dir}`).join(" "));
