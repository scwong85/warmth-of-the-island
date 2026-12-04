import { describe, expect, it } from "vitest";
import level1Def from "../levels/level1.json";
import { loadLevel, solve, totalWarmth, type LevelDef } from "../src/rules/index.ts";
import { interpretKey } from "../src/ui/keys.ts";
import { Session } from "../src/ui/session.ts";

const level = loadLevel(level1Def as LevelDef);
const key = (code: string, mods: Partial<{ shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }> = {}) =>
  interpretKey({ code, shiftKey: false, ctrlKey: false, metaKey: false, ...mods });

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

  it("shift turns a direction into a transfer", () => {
    expect(key("KeyD", { shiftKey: true })).toEqual({ kind: "transfer", dir: 0 });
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

import { HoldGesture, HOLD_SLOP_PX, mouseAction, pointerAction, toggleMode } from "../src/ui/pointer.ts";

describe("pointerAction", () => {
  it("left click or tap follows the mode", () => {
    expect(pointerAction(0, "walk")).toBe("move");
    expect(pointerAction(0, "warmth")).toBe("transfer");
  });

  it("right click always transfers, other buttons do nothing", () => {
    expect(pointerAction(2, "walk")).toBe("transfer");
    expect(pointerAction(2, "warmth")).toBe("transfer");
    expect(pointerAction(1, "walk")).toBeNull();
  });

  it("toggles between the two modes", () => {
    expect(toggleMode("walk")).toBe("warmth");
    expect(toggleMode("warmth")).toBe("walk");
  });
});

describe("mouseAction", () => {
  it("left click walks or pushes and right click takes or gives, with no mode involved", () => {
    expect(mouseAction(0)).toBe("move");
    expect(mouseAction(2)).toBe("transfer");
    expect(mouseAction(1)).toBeNull();
  });
});

describe("HoldGesture (tap and hold on touch)", () => {
  it("a quick lift is a tap and never fires", () => {
    const g = new HoldGesture();
    g.down(100, 100);
    expect(g.up()).toBe("tap");
    expect(g.fire()).toBe(false); // the timer firing after the lift does nothing
  });

  it("staying down fires once as a hold, and lifting afterwards is not a tap", () => {
    const g = new HoldGesture();
    g.down(100, 100);
    expect(g.fire()).toBe(true);
    expect(g.fire()).toBe(false);
    expect(g.up()).toBeNull();
  });

  it("small drift is fine, a big drift cancels both the tap and the hold", () => {
    const g = new HoldGesture();
    g.down(100, 100);
    expect(g.move(100 + HOLD_SLOP_PX - 1, 100)).toBe(true);
    expect(g.move(100 + HOLD_SLOP_PX + 20, 100)).toBe(false);
    expect(g.fire()).toBe(false);
    expect(g.up()).toBeNull();
  });

  it("can be reused for the next press", () => {
    const g = new HoldGesture();
    g.down(0, 0);
    g.cancel();
    expect(g.pressing).toBe(false);
    g.down(5, 5);
    expect(g.up()).toBe("tap");
  });
});
