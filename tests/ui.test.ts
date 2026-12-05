import { describe, expect, it } from "vitest";
import level1Def from "../levels/level1.json";
import { loadLevel, solve, totalWarmth, type LevelDef } from "../src/rules/index.ts";
import { interpretKey } from "../src/ui/keys.ts";
import { Session } from "../src/ui/session.ts";

const level = loadLevel(level1Def as LevelDef);
const key = (code: string, mods: Partial<{ shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean }> = {}) =>
  interpretKey({ code, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...mods });

describe("Session", () => {
  it("starts at the initial state with no moves", () => {
    const s = new Session(level);
    expect(s.state).toBe(level.initial);
    expect(s.moves).toBe(0);
    expect(s.won).toBe(false);
  });

  it("counts legal actions and ignores refused ones", () => {
    const s = new Session(level);
    expect(s.move(3)).toBe(true); // west onto land
    expect(s.move(3)).toBe(false); // edge of the map
    expect(s.moves).toBe(1);
  });

  it("transfer takes with an empty stone and gives with a full one", () => {
    const s = new Session(level);
    expect(s.transfer(1)).toBe(true); // take from strait tile (1,0)
    expect(s.state.carried).toBe(1);
    expect(s.transfer(0)).toBe(true); // give to bay tile (1,1)
    expect(s.state.carried).toBe(0);
  });

  it("undo restores the previous state exactly, down to the start", () => {
    const s = new Session(level);
    s.transfer(1);
    const afterTake = s.state;
    s.move(3);
    expect(s.undo()).toBe(true);
    expect(s.state).toBe(afterTake);
    expect(s.undo()).toBe(true);
    expect(s.state).toBe(level.initial);
    expect(s.undo()).toBe(false);
  });

  it("restart returns to the start, and is a no-op there", () => {
    const s = new Session(level);
    expect(s.restart()).toBe(false);
    s.transfer(1);
    s.move(3);
    expect(s.restart()).toBe(true);
    expect(s.state).toBe(level.initial);
    expect(s.moves).toBe(0);
  });

  it("plays the solver's solution to a win, then locks actions but still allows undo", () => {
    const s = new Session(level);
    for (const a of solve(level).solution!) {
      const ok = a.type === "move" ? s.move(a.dir) : s.transfer(a.dir);
      expect(ok).toBe(true);
      expect(totalWarmth(s.state)).toBe(0);
    }
    expect(s.won).toBe(true);
    expect(s.moves).toBe(15);
    expect(s.move(3)).toBe(false);
    expect(s.undo()).toBe(true);
    expect(s.won).toBe(false);
  });
});

describe("interpretKey", () => {
  it("maps the six direction keys", () => {
    expect(key("KeyD")).toEqual({ kind: "move", dir: 0 });
    expect(key("KeyE")).toEqual({ kind: "move", dir: 1 });
    expect(key("KeyQ")).toEqual({ kind: "move", dir: 2 });
    expect(key("KeyA")).toEqual({ kind: "move", dir: 3 });
    expect(key("KeyZ")).toEqual({ kind: "move", dir: 4 });
    expect(key("KeyC")).toEqual({ kind: "move", dir: 5 });
  });

  it("shift takes and alt gives", () => {
    expect(key("KeyD", { shiftKey: true })).toEqual({ kind: "take", dir: 0 });
    expect(key("KeyD", { altKey: true })).toEqual({ kind: "give", dir: 0 });
  });

  it("undo and restart keys, with Ctrl+Z beating the Z direction", () => {
    expect(key("KeyU")).toEqual({ kind: "undo" });
    expect(key("Backspace")).toEqual({ kind: "undo" });
    expect(key("KeyZ", { ctrlKey: true })).toEqual({ kind: "undo" });
    expect(key("KeyZ", { metaKey: true })).toEqual({ kind: "undo" });
    expect(key("KeyR")).toEqual({ kind: "restart" });
  });

  it("ignores other keys and browser shortcuts", () => {
    expect(key("KeyX")).toBeNull();
    expect(key("KeyR", { ctrlKey: true })).toBeNull();
  });
});

import { DRAG_PX, HOLD_SLOP_PX, PressGesture, dragDirection, mouseAction, pointerAction, toggleMode } from "../src/ui/pointer.ts";

describe("pointerAction", () => {
  it("left click or tap follows the mode", () => {
    expect(pointerAction(0, "walk")).toBe("move");
    expect(pointerAction(0, "warmth")).toBe("transfer");
    expect(pointerAction(0, "take")).toBe("take");
    expect(pointerAction(0, "give")).toBe("give");
  });

  it("right click always takes, middle click always gives", () => {
    expect(pointerAction(2, "walk")).toBe("take");
    expect(pointerAction(1, "walk")).toBe("give");
    expect(pointerAction(3, "walk")).toBeNull();
  });

  it("toggles between the two modes", () => {
    expect(toggleMode("walk")).toBe("warmth");
    expect(toggleMode("warmth")).toBe("walk");
  });
});

describe("mouseAction (strict buttons)", () => {
  it("left walks or pushes, right takes, middle gives", () => {
    expect(mouseAction(0)).toBe("move");
    expect(mouseAction(2)).toBe("take");
    expect(mouseAction(1)).toBe("give");
    expect(mouseAction(4)).toBeNull();
  });
});

describe("PressGesture", () => {
  const east = { x: 1, y: 0 }; // the tile is to the right of the keeper
  const make = (axis = east) => {
    const g = new PressGesture({ axis });
    g.down(100, 100);
    return g;
  };

  it("a lift without a drag is a tap, however long the press lasted", () => {
    expect(make().up()).toEqual({ kind: "tap" });
  });

  it("dragging a tile toward the keeper takes; dragging away does nothing, once far enough", () => {
    const toward = make();
    toward.move(100 - DRAG_PX + 1, 100);
    expect(toward.dragIntent).toBeNull();
    toward.move(100 - DRAG_PX, 100);
    expect(toward.up()).toEqual({ kind: "warm", intent: "take" });
    const away = make();
    away.move(100 + DRAG_PX, 100);
    expect(away.dragging).toBe(true);
    expect(away.up()).toBeNull();
  });

  it("dragging back cancels, a short drag does nothing, and a sideways drag does nothing", () => {
    const g = make();
    g.move(100 + 40, 100);
    g.move(100 + 5, 100);
    expect(g.up()).toBeNull(); // it was a drag, and dragging back cancels it
    const short = make();
    short.move(100 + HOLD_SLOP_PX + 2, 100);
    expect(short.up()).toBeNull();
    const side = make();
    side.move(100, 100 + 40);
    expect(side.up()).toBeNull();
  });

  it("small drift stays a tap", () => {
    const g = make();
    g.move(100 + HOLD_SLOP_PX - 1, 100);
    expect(g.dragging).toBe(false);
    expect(g.up()).toEqual({ kind: "tap" });
  });

  it("follows a diagonal axis", () => {
    const d = Math.SQRT1_2;
    const g = make({ x: d, y: d });
    g.move(100 - 30, 100 - 30);
    expect(g.up()).toEqual({ kind: "warm", intent: "take" });
  });
});

describe("dragDirection (give: drag from the keeper onto a tile)", () => {
  const vecs = [0, 1, 2, 3, 4, 5].map((d) => ({ dir: d as 0 | 1 | 2 | 3 | 4 | 5, x: Math.cos((d * Math.PI) / 3), y: -Math.sin((d * Math.PI) / 3) }));
  it("picks the neighbour the drag points at once it is long enough", () => {
    expect(dragDirection(DRAG_PX - 1, 0, vecs)).toBeNull();
    expect(dragDirection(DRAG_PX, 0, vecs)).toBe(0);
    expect(dragDirection(-40, 0, vecs)).toBe(3);
    expect(dragDirection(40 * Math.cos(Math.PI / 3), -40 * Math.sin(Math.PI / 3), vecs)).toBe(1);
  });
  it("does nothing when the drag points between tiles", () => {
    const a = Math.PI / 6; // exactly between direction 0 and 1
    expect(dragDirection(40 * Math.cos(a), -40 * Math.sin(a), vecs)).toBeNull();
  });
});
