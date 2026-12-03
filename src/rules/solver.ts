import { isWon, legalMoves, stateKey } from "./game.ts";
import type { Action, GameState, Level } from "./types.ts";

export interface SolveResult {
  /** Shortest list of actions to win, or null if the level cannot be won. */
  solution: Action[] | null;
  explored: number;
  /** True if the search stopped at maxStates, so null does not prove unsolvable. */
  truncated: boolean;
}

/**
 * Breadth-first search over the whole state space, so the first win is the shortest.
 * `start` lets callers ask "can this position still be won?", for example mid-tutorial.
 */
export function solve(level: Level, maxStates = 2_000_000, start: GameState = level.initial): SolveResult {
  const startKey = stateKey(start);
  const parent = new Map<string, { from: string; action: Action } | null>([[startKey, null]]);
  let frontier = [start];
  let explored = 0;

  if (isWon(level, start)) return { solution: [], explored: 1, truncated: false };

  while (frontier.length > 0) {
    const nextFrontier = [];
    for (const state of frontier) {
      const key = stateKey(state);
      for (const m of legalMoves(level, state)) {
        const k = stateKey(m.state);
        if (parent.has(k)) continue;
        parent.set(k, { from: key, action: m.action });
        explored++;
        if (isWon(level, m.state)) {
          return { solution: pathTo(parent, k), explored, truncated: false };
        }
        if (parent.size >= maxStates) return { solution: null, explored, truncated: true };
        nextFrontier.push(m.state);
      }
    }
    frontier = nextFrontier;
  }
  return { solution: null, explored, truncated: false };
}

function pathTo(
  parent: Map<string, { from: string; action: Action } | null>,
  key: string,
): Action[] {
  const path: Action[] = [];
  let cur: string | undefined = key;
  while (cur !== undefined) {
    const p: { from: string; action: Action } | null | undefined = parent.get(cur);
    if (!p) break;
    path.push(p.action);
    cur = p.from;
  }
  return path.reverse();
}
