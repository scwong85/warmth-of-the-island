/** Walk: a tap moves or pushes. Warmth: a tap takes or gives. Touch needs the mode; a mouse does not. */
export type Mode = "walk" | "warmth" | "take" | "give";
/**
 * mouse  left-click walks, right-click takes, middle-click gives (drag with the right button works like touch).
 * hold   touch with tap = walk or push, hold = take, longer hold = give, drag toward = take, drag away = give.
 * touch  touch with the classic Walk/Warmth buttons (Warmth splits into Take and Give when the stone holds more than one).
 */
export type Input = "mouse" | "hold" | "touch";
export type Intent = "move" | "take" | "give";
export type Warm = "take" | "give";

/**
 * Classic touch: the Walk/Warmth mode decides what a tap does. "warmth" picks take or give by itself (one-warmth stones);
 * "take" and "give" are explicit. A right button always takes, a middle button always gives.
 */
export function pointerAction(button: number, mode: Mode): Intent | "transfer" | null {
  if (button === 2) return "take";
  if (button === 1) return "give";
  if (button !== 0) return null;
  return mode === "walk" ? "move" : mode === "warmth" ? "transfer" : mode;
}

/** Mouse, strict: left walks or pushes, right takes, middle gives. */
export function mouseAction(button: number): Intent | null {
  return button === 0 ? "move" : button === 2 ? "take" : button === 1 ? "give" : null;
}

export function toggleMode(mode: Mode): Mode {
  return mode === "walk" ? "warmth" : "walk";
}

/** A finger must stay down this long to count as a hold (take), twice that to give; it may drift this far first. */
export const HOLD_MS = 350;
export const GIVE_MS = 700;
export const HOLD_SLOP_PX = 12;
/** Distance along the keeper-to-tile line a drag needs before it counts. */
export const DRAG_PX = 24;

export interface PressOptions {
  canTake: boolean;
  canGive: boolean;
  /** Unit vector on screen pointing from the keeper to the pressed tile. */
  axis: { x: number; y: number };
  /** Which action to try when neither is legal, so the refusal reads sensibly. */
  fallback: Warm;
}

export type PressResult = { kind: "tap" } | { kind: "warm"; how: "hold" | "drag"; intent: Warm } | null;

/**
 * One press on a neighbouring tile. A quick lift is a tap (walk or push). Staying down takes after HOLD_MS and,
 * when both take and give are legal, gives after GIVE_MS. Dragging toward the keeper takes, away from the keeper gives.
 * Pure, so it can be tested without a browser.
 */
export class PressGesture {
  private x0 = 0;
  private y0 = 0;
  private along = 0;
  private across = 0;
  private drag = false;

  constructor(private readonly o: PressOptions) {}

  down(x: number, y: number): void {
    this.x0 = x;
    this.y0 = y;
    this.along = 0;
    this.across = 0;
    this.drag = false;
  }

  move(x: number, y: number): void {
    const dx = x - this.x0;
    const dy = y - this.y0;
    this.along = dx * this.o.axis.x + dy * this.o.axis.y;
    this.across = dx * -this.o.axis.y + dy * this.o.axis.x;
    if (Math.hypot(dx, dy) > HOLD_SLOP_PX) this.drag = true;
  }

  /** True once the finger has moved enough that this is a drag, not a tap or hold. */
  get dragging(): boolean {
    return this.drag;
  }

  /** What releasing now would do as a drag. Dragging back toward the start cancels it. */
  get dragIntent(): Warm | null {
    if (!this.drag || Math.abs(this.along) < DRAG_PX || Math.abs(this.along) < Math.abs(this.across)) return null;
    return this.along < 0 ? "take" : "give";
  }

  /** What a hold of this many milliseconds would do, or null if it is not long enough yet. */
  holdIntent(ms: number): Warm | null {
    const { canTake, canGive, fallback } = this.o;
    if (ms < HOLD_MS) return null;
    if (canTake && canGive) return ms >= GIVE_MS ? "give" : "take";
    return canTake ? "take" : canGive ? "give" : fallback;
  }

  /** When only one warm action is legal there is nothing to wait for: fire it at the first threshold. */
  autoFire(ms: number): Warm | null {
    if (this.drag || (this.o.canTake && this.o.canGive)) return null;
    return this.holdIntent(ms);
  }

  /** Finger lifted after `ms` milliseconds. */
  up(ms: number): PressResult {
    if (this.drag) {
      const intent = this.dragIntent;
      return intent ? { kind: "warm", how: "drag", intent } : null;
    }
    const intent = this.holdIntent(ms);
    return intent ? { kind: "warm", how: "hold", intent } : { kind: "tap" };
  }
}
