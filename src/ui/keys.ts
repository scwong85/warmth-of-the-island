import type { Dir } from "../rules/hex.ts";

export type Command =
  | { kind: "move"; dir: Dir }
  | { kind: "take"; dir: Dir }
  | { kind: "give"; dir: Dir }
  | { kind: "undo" }
  | { kind: "restart" };

/**
 * Keys for a pointy-top board, laid out like the six neighbours on screen:
 *     Q E
 *    A   D
 *     Z C
 * Plain key = move, Shift + key = take warmth, Alt + key = give warmth.
 * Undo: U, Backspace or Ctrl/Cmd+Z. Restart: R.
 */
const DIR_KEYS: Record<string, Dir> = {
  KeyD: 0,
  KeyE: 1,
  KeyQ: 2,
  KeyA: 3,
  KeyZ: 4,
  KeyC: 5,
};

export function interpretKey(e: {
  code: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}): Command | null {
  if (e.code === "KeyZ" && (e.ctrlKey || e.metaKey)) return { kind: "undo" };
  if (e.ctrlKey || e.metaKey) return null;
  if (e.code === "KeyU" || e.code === "Backspace") return { kind: "undo" };
  if (e.code === "KeyR") return { kind: "restart" };
  const dir = DIR_KEYS[e.code];
  if (dir === undefined) return null;
  return { kind: e.altKey ? "give" : e.shiftKey ? "take" : "move", dir };
}
