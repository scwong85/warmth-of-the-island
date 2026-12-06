import { isWon, stepTrace } from "../rules/game.ts";
import type { Dir } from "../rules/hex.ts";
import type { GameState, Level } from "../rules/types.ts";

/** One play-through of a level: current state plus an undo stack. No DOM, no rendering. */
export class Session {
  private stack: GameState[];
  /** Every stage of the last action: the state right after it, then one per drift pass (see `stepTrace`). */
  lastTrace: GameState[] = [];

  constructor(readonly level: Level) {
    this.stack = [level.initial];
  }

  get state(): GameState {
    return this.stack[this.stack.length - 1]!;
  }

  /** Number of actions taken, not counting undone ones. */
  get moves(): number {
    return this.stack.length - 1;
  }

  get won(): boolean {
    return isWon(this.level, this.state);
  }

  /** Walk or push. False if the rules refuse, or the level is already won. */
  move(dir: Dir): boolean {
    return this.apply("move", dir);
  }

  take(dir: Dir): boolean {
    return this.apply("take", dir);
  }

  give(dir: Dir): boolean {
    return this.apply("give", dir);
  }

  /** Take warmth if the stone is empty, give it if full (for one-warmth stones and the tests). */
  transfer(dir: Dir): boolean {
    return this.apply(this.state.carried === 0 ? "take" : "give", dir);
  }

  undo(): boolean {
    if (this.stack.length <= 1) return false;
    this.stack.pop();
    return true;
  }

  /** Back to the start. False if already there. */
  restart(): boolean {
    if (this.stack.length <= 1) return false;
    this.stack = [this.level.initial];
    return true;
  }

  private apply(type: "move" | "take" | "give", dir: Dir): boolean {
    if (this.won) return false;
    const trace = stepTrace(this.level, this.state, { type, dir });
    if (!trace) return false;
    this.lastTrace = trace;
    this.stack.push(trace[trace.length - 1]!);
    return true;
  }
}
