/** Walk: a tap moves or pushes. Warmth: a tap takes or gives. Touch needs the mode; a mouse does not. */
export type Mode = "walk" | "warmth";
export type Input = "mouse" | "touch";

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
