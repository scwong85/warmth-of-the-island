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

import { DRAG_PX, GIVE_MS, HOLD_MS, HOLD_SLOP_PX, PressGesture, mouseAction, pointerAction, toggleMode } from "../src/ui/pointer.ts";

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
  const both = { canTake: true, canGive: true, axis: east, fallback: "take" as "take" | "give" };
  const make = (o: Partial<typeof both> = {}) => {
    const g = new PressGesture({ ...both, ...o });
    g.down(100, 100);
    return g;
  };

  it("a quick lift is a tap", () => {
    expect(make().up(120)).toEqual({ kind: "tap" });
  });

  it("with both legal, a hold takes and a longer hold gives, on release", () => {
    const g = make();
    expect(g.autoFire(HOLD_MS)).toBeNull(); // must wait: the player may keep holding to give
    expect(g.holdIntent(HOLD_MS - 1)).toBeNull();
    expect(g.up(HOLD_MS)).toEqual({ kind: "warm", how: "hold", intent: "take" });
    expect(make().up(GIVE_MS - 1)).toEqual({ kind: "warm", how: "hold", intent: "take" });
    expect(make().up(GIVE_MS)).toEqual({ kind: "warm", how: "hold", intent: "give" });
  });

  it("with only one legal, it fires at the first threshold", () => {
    expect(make({ canGive: false }).autoFire(HOLD_MS - 1)).toBeNull();
    expect(make({ canGive: false }).autoFire(HOLD_MS)).toBe("take");
    expect(make({ canTake: false }).autoFire(HOLD_MS)).toBe("give");
  });

  it("with neither legal, the hold tries the fallback so the refusal makes sense", () => {
    expect(make({ canTake: false, canGive: false, fallback: "give" }).autoFire(HOLD_MS)).toBe("give");
  });

  it("dragging toward the keeper takes and away gives, once far enough", () => {
    const toward = make();
    toward.move(100 - DRAG_PX + 1, 100);
    expect(toward.dragIntent).toBeNull();
    toward.move(100 - DRAG_PX, 100);
    expect(toward.up(80)).toEqual({ kind: "warm", how: "drag", intent: "take" });
    const away = make();
    away.move(100 + DRAG_PX, 100);
    expect(away.dragging).toBe(true);
    expect(away.autoFire(HOLD_MS)).toBeNull(); // a drag never becomes a hold
    expect(away.up(2000)).toEqual({ kind: "warm", how: "drag", intent: "give" });
  });

  it("dragging back cancels, and a sideways drag does nothing", () => {
    const g = make();
    g.move(100 + 40, 100);
    g.move(100 + 5, 100);
    expect(g.dragIntent).toBeNull();
    expect(g.up(50)).toBeNull();
    const side = make();
    side.move(100, 100 + 40);
    expect(side.up(50)).toBeNull();
  });

  it("small drift stays a tap", () => {
    const g = make();
    g.move(100 + HOLD_SLOP_PX - 1, 100);
    expect(g.dragging).toBe(false);
    expect(g.up(50)).toEqual({ kind: "tap" });
  });

  it("follows a diagonal axis", () => {
    const d = Math.SQRT1_2;
    const g = make({ axis: { x: d, y: d } });
    g.move(100 + 30, 100 + 30);
    expect(g.up(0)).toEqual({ kind: "warm", how: "drag", intent: "give" });
  });
});
