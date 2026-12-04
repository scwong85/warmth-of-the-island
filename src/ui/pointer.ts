/** Walk: a tap moves or pushes. Warmth: a tap takes or gives. Touch needs the mode; a mouse does not. */
export type Mode = "walk" | "warmth";
/**
 * mouse  left-click walks, right-click warms.
 * hold   touch with tap = walk or push, press and hold = take or give (the default on phones).
 * touch  touch with the classic Walk/Warmth buttons.
 */
export type Input = "mouse" | "hold" | "touch";

/** Touch and pen: the Walk/Warmth mode decides what a tap does. Right button always transfers. */
export function pointerAction(button: number, mode: Mode): "move" | "transfer" | null {
  if (button === 2) return "transfer";
  if (button === 0) return mode === "walk" ? "move" : "transfer";
  return null;
}

/** Mouse: left click walks or pushes, right click takes or gives, whatever the mode. */
export function mouseAction(button: number): "move" | "transfer" | null {
  if (button === 0) return "move";
  if (button === 2) return "transfer";
  return null;
}

export function toggleMode(mode: Mode): Mode {
  return mode === "walk" ? "warmth" : "walk";
}

/** How long a finger must stay down to count as a hold, and how far it may drift before the press is abandoned. */
export const HOLD_MS = 350;
export const HOLD_SLOP_PX = 12;

/**
 * One finger press on a tile: a quick lift is a tap, staying down for HOLD_MS is a hold, and drifting
 * away cancels it (the player is scrolling or changed their mind). Pure, so it can be tested without a browser.
 */
export class HoldGesture {
  private phase: "idle" | "pressing" | "fired" | "cancelled" = "idle";
  private x = 0;
  private y = 0;

  down(x: number, y: number): void {
    this.phase = "pressing";
    this.x = x;
    this.y = y;
  }

  /** Returns false once the finger has drifted too far and the press is cancelled. */
  move(x: number, y: number): boolean {
    if (this.phase !== "pressing") return this.phase === "fired";
    if (Math.hypot(x - this.x, y - this.y) > HOLD_SLOP_PX) this.phase = "cancelled";
    return this.phase === "pressing";
  }

  /** Call when the hold timer runs out: true if this press should now do its hold action. */
  fire(): boolean {
    if (this.phase !== "pressing") return false;
    this.phase = "fired";
    return true;
  }

  /** Finger lifted: "tap" if it was a quick press, otherwise nothing more to do. */
  up(): "tap" | null {
    const was = this.phase;
    this.phase = "idle";
    return was === "pressing" ? "tap" : null;
  }

  cancel(): void {
    this.phase = "idle";
  }

  get pressing(): boolean {
    return this.phase === "pressing";
  }
}
