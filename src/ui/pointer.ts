/** Walk: a tap moves or pushes. Warmth: a tap takes or gives. Right-click always transfers. */
export type Mode = "walk" | "warmth";

export function pointerAction(button: number, mode: Mode): "move" | "transfer" | null {
  if (button === 2) return "transfer";
  if (button === 0) return mode === "walk" ? "move" : "transfer";
  return null;
}

export function toggleMode(mode: Mode): Mode {
  return mode === "walk" ? "warmth" : "walk";
}
