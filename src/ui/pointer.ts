import type { Dir } from "../rules/hex.ts";
/** Walk: a tap moves or pushes. Warmth: a tap takes or gives. Touch needs the mode; a mouse does not. */
export type Mode = "walk" | "warmth" | "take" | "give";
/**
 * mouse  left-click walks, right-click takes, middle-click gives (drag with the right button works like touch).
 * hold   touch with tap = walk or push, drag a tile toward the keeper = take, drag from the keeper onto a tile = give (no timing involved).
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

/** A press may drift this far and still be a tap; farther is a drag. */
export const HOLD_SLOP_PX = 12;
/** Distance along the keeper-to-tile line a drag needs before it counts. */
export const DRAG_PX = 24;

export interface PressOptions {
  /** Unit vector on screen pointing from the keeper to the pressed tile. */
  axis: { x: number; y: number };
}

export type PressResult = { kind: "tap" } | { kind: "warm"; intent: Warm } | null;

/**
 * One press on a neighbouring tile. A lift without a drag is a tap (walk or push; for the right mouse button, take).
 * Dragging toward the keeper takes; dragging away or sideways does nothing, and dragging back cancels.
 * Giving is the other direction: start on the keeper and drag onto a neighbouring tile (see `dragDirection`).
 * There is no hold: how long a press lasts never matters. Pure, so it can be tested without a browser.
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

  /** True once the finger has moved enough that this is a drag, not a tap. */
  get dragging(): boolean {
    return this.drag;
  }

  /** What releasing now would do as a drag. Dragging back toward the start cancels it. */
  get dragIntent(): "take" | null {
    if (!this.drag || this.along > -DRAG_PX || Math.abs(this.along) < Math.abs(this.across)) return null;
    return "take";
  }

  /** Finger lifted. */
  up(): PressResult {
    if (this.drag) {
      const intent = this.dragIntent;
      return intent ? { kind: "warm", intent } : null;
    }
    return { kind: "tap" };
  }
}

/**
 * Giving: the press starts on the keeper and drags onto a neighbouring tile. `vecs` are unit vectors on screen from the
 * keeper to each neighbouring tile. Returns the direction of the tile the drag points at, or null while the drag is
 * too short or points between tiles.
 */
export function dragDirection(dx: number, dy: number, vecs: { dir: Dir; x: number; y: number }[]): Dir | null {
  const len = Math.hypot(dx, dy);
  if (len < DRAG_PX) return null;
  let best: Dir | null = null;
  let bestCos = 0.9; // within about 26 degrees of a tile, so a drag between two tiles does nothing
  for (const v of vecs) {
    const cos = (dx * v.x + dy * v.y) / len;
    if (cos > bestCos) {
      bestCos = cos;
      best = v.dir;
    }
  }
  return best;
}
