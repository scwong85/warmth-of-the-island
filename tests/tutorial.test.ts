import { describe, expect, it } from "vitest";
import level1Def from "../levels/level1.json";
import { loadLevel, solve, type LevelDef } from "../src/rules/index.ts";
import { REFUSAL_TEXT } from "../src/ui/messages.ts";
import { LEVEL_DEFS } from "../src/levels.ts";
import { hintFor, previewActions } from "../src/ui/preview.ts";
import { Session } from "../src/ui/session.ts";
import { LEVEL1_TUTORIAL, LEVEL1_TUTORIAL_HOLD, LEVEL1_TUTORIAL_MOUSE, LEVEL2_INTRO, LEVEL3_INTRO, LEVEL4_INTRO, LEVEL7_INTRO, LEVEL8_INTRO, LEVEL12_INTRO, LEVEL14_INTRO, LEVEL31_INTRO, LEVEL26_INTRO, SPRING2_INTRO, SPRING3_INTRO, SPRING11_INTRO, SPRING12_INTRO, SPRING16_INTRO, SPRING18_INTRO, SPRING22_INTRO, SPRING25_INTRO, Tutorial, spring9Tutorial, level11Tutorial, spring1Tutorial, tutorialFor } from "../src/ui/tutorial.ts";

const level = loadLevel(level1Def as LevelDef);

describe("level 11 tutorial (stone of two)", () => {
  const def = LEVEL_DEFS.find((d) => d.id === "level11")!;
  for (const input of ["mouse", "hold", "touch"] as const) {
    it(`${input}: can be played to the end and the level stays winnable`, () => {
      const l11 = loadLevel(def);
      const session = new Session(l11);
      const t = new Tutorial(level11Tutorial(input));
      let guard = 0;
      while (!t.done && guard++ < 50) {
        const w = t.step.wait;
        if (w.kind === "ack") expect(t.onNext()).toBe(true);
        else if (w.kind === "mode") expect(t.onMode(w.mode)).toBe(true);
        else {
          expect(w.type === "move" ? session.move(w.dir) : session.take(w.dir), `step "${t.step.title}"`).toBe(true);
          expect(t.onAction(w.type, w.dir)).toBe(true);
          expect(solve(l11, 2_000_000, session.state).solution).not.toBeNull();
        }
      }
      expect(t.done).toBe(true);
      expect(session.state.carried).toBe(2);
      for (const s of level11Tutorial(input)) {
        expect(s.title.length).toBeLessThanOrEqual(24);
        expect(s.text.length).toBeLessThanOrEqual(190);
      }
    });
  }
  it("is registered for level 11 and 12", () => {
    expect(tutorialFor("level11", "mouse")).toEqual(level11Tutorial("mouse"));
    expect(tutorialFor("level12")).toBe(LEVEL12_INTRO);
    expect(tutorialFor("level14")).toBe(LEVEL14_INTRO);
    expect(tutorialFor("level31")).toBe(LEVEL31_INTRO);
    expect(tutorialFor("level26")).toBe(LEVEL26_INTRO);
    for (const s of [...LEVEL14_INTRO, ...LEVEL31_INTRO, ...LEVEL26_INTRO]) expect(s.text.length).toBeLessThanOrEqual(190);
  });
});

describe("spring 1 tutorial (snowbank)", () => {
  const def = LEVEL_DEFS.find((d) => d.id === "spring1")!;
  for (const input of ["mouse", "hold", "touch"] as const) {
    it(`${input}: can be played to the end, melts the wall and the level stays winnable`, () => {
      const lv = loadLevel(def);
      const session = new Session(lv);
      const t = new Tutorial(spring1Tutorial(input));
      let guard = 0;
      while (!t.done && guard++ < 50) {
        const w = t.step.wait;
        if (w.kind === "ack") expect(t.onNext()).toBe(true);
        else if (w.kind === "mode") expect(t.onMode(w.mode)).toBe(true);
        else {
          const ok = w.type === "move" ? session.move(w.dir) : w.type === "take" ? session.take(w.dir) : session.give(w.dir);
          expect(ok, `step "${t.step.title}"`).toBe(true);
          expect(t.onAction(w.type, w.dir)).toBe(true);
          expect(solve(lv, 2_000_000, session.state).solution).not.toBeNull();
        }
      }
      expect(t.done).toBe(true);
      expect(session.state.carried).toBe(0);
      const bank = lv.tileKinds.indexOf("snowbank");
      expect(session.state.offsets[bank]).toBe(0); // slush now
      for (const s of spring1Tutorial(input)) {
        expect(s.title.length).toBeLessThanOrEqual(24);
        expect(s.text.length).toBeLessThanOrEqual(190);
      }
    });
  }
  it("spring 1 to 3 are registered, with short intro cards", () => {
    expect(tutorialFor("spring1", "hold")).toEqual(spring1Tutorial("hold"));
    expect(tutorialFor("spring2")).toBe(SPRING2_INTRO);
    expect(tutorialFor("spring3")).toBe(SPRING3_INTRO);
    for (const s of [...SPRING2_INTRO, ...SPRING3_INTRO]) expect(s.text.length).toBeLessThanOrEqual(190);
  });
});

describe("spring 9 tutorial (driftwood)", () => {
  it("walks the log into the channel, boards it, and the level stays winnable", () => {
    const lv = loadLevel(LEVEL_DEFS.find((d) => d.id === "spring9")!);
    const session = new Session(lv);
    const t = new Tutorial(spring9Tutorial());
    while (!t.done) {
      const w = t.step.wait;
      if (w.kind === "ack") expect(t.onNext()).toBe(true);
      else if (w.kind === "action") {
        expect(session.move(w.dir), `step "${t.step.title}"`).toBe(true);
        expect(t.onAction(w.type, w.dir)).toBe(true);
        expect(solve(lv, 2_000_000, session.state).solution).not.toBeNull();
      }
    }
    const log = session.state.objects.find((o) => o.type === "log")!;
    expect(session.state.player).toBe(log.tile); // standing on the floating log
    for (const s of spring9Tutorial()) {
      expect(s.title.length).toBeLessThanOrEqual(24);
      expect(s.text.length).toBeLessThanOrEqual(190);
    }
  });
  it("spring 11 and 12 have short intro cards", () => {
    expect(tutorialFor("spring9")).toEqual(spring9Tutorial());
    expect(tutorialFor("spring11")).toBe(SPRING11_INTRO);
    expect(tutorialFor("spring12")).toBe(SPRING12_INTRO);
    expect(tutorialFor("spring16")).toBe(SPRING16_INTRO);
    expect(tutorialFor("spring18")).toBe(SPRING18_INTRO);
    expect(tutorialFor("spring22")).toBe(SPRING22_INTRO);
    expect(tutorialFor("spring25")).toBe(SPRING25_INTRO);
    for (const s of [...SPRING11_INTRO, ...SPRING12_INTRO, ...SPRING16_INTRO, ...SPRING18_INTRO, ...SPRING22_INTRO, ...SPRING25_INTRO]) expect(s.text.length).toBeLessThanOrEqual(190);
  });
});

describe("tutorial script", () => {
  it("can be played to the end with the prescribed actions, and the level stays winnable at every step", () => {
    const session = new Session(level);
    const t = new Tutorial(LEVEL1_TUTORIAL);
    let guard = 0;
    while (!t.done && guard++ < 50) {
      const w = t.step.wait;
      if (w.kind === "ack") expect(t.onNext()).toBe(true);
      else if (w.kind === "mode") expect(t.onMode(w.mode)).toBe(true);
      else {
        const ok = w.type === "move" ? session.move(w.dir) : session.transfer(w.dir);
        expect(ok, `step "${t.step.title}" action must be legal`).toBe(true);
        expect(t.onAction(w.type, w.dir)).toBe(true);
        const r = solve(level, 2_000_000, session.state);
        expect(r.solution, `level must stay winnable after "${LEVEL1_TUTORIAL[t.index - 1]!.title}"`).not.toBeNull();
      }
    }
    expect(t.done).toBe(true);
    expect(session.moves).toBe(3);
  });

  it("takes a transfer as take when the stone is empty and as give when it is full", () => {
    const actions = LEVEL1_TUTORIAL.flatMap((s) => (s.wait.kind === "action" ? [s.wait.type] : []));
    expect(actions).toEqual(["move", "take", "give"]);
  });

  it("only accepts the prescribed action, mode and acknowledgement", () => {
    const t = new Tutorial(LEVEL1_TUTORIAL);
    expect(t.onAction("move", 0)).toBe(false); // step 0 waits for Next
    expect(t.onMode("warmth")).toBe(false);
    while (t.step.wait.kind === "ack") t.onNext();
    expect(t.onAction("move", 3)).toBe(false); // wrong direction
    expect(t.onAction("take", 0)).toBe(false); // wrong type
    expect(t.onAction("move", 0)).toBe(true);
    expect(t.onNext()).toBe(false); // now waits for the Warmth button
    expect(t.onMode("walk")).toBe(false);
    expect(t.onMode("warmth")).toBe(true);
  });

  it("has short text that fits the side card, and a tutorial only for known levels", () => {
    for (const s of [...LEVEL1_TUTORIAL, ...LEVEL1_TUTORIAL_MOUSE, ...LEVEL2_INTRO, ...LEVEL3_INTRO, ...LEVEL4_INTRO, ...LEVEL7_INTRO, ...LEVEL8_INTRO]) {
      expect(s.title.length).toBeLessThanOrEqual(24);
      expect(s.text.length).toBeLessThanOrEqual(190);
    }
    expect(tutorialFor("level1")).toBe(LEVEL1_TUTORIAL);
    expect(tutorialFor("level1", "mouse")).toBe(LEVEL1_TUTORIAL_MOUSE);
    expect(tutorialFor("level2")).toBe(LEVEL2_INTRO);
    expect(tutorialFor("nope")).toBeNull();
  });
});

describe("refusal text", () => {
  it("has a sentence for every refusal, each ending in a full stop", () => {
    for (const text of Object.values(REFUSAL_TEXT)) {
      expect(text.length).toBeGreaterThan(20);
      expect(text.endsWith(".")).toBe(true);
    }
  });
});

describe("previewActions", () => {
  const start = level.initial;

  it("labels walking, pushing and blocked neighbours in Walk mode", () => {
    const p = previewActions(level, start, "walk");
    const by = (dir: number) => p.find((x) => x.dir === dir)!;
    expect(by(0).kind).toBe("walk"); // thin ice east
    expect(by(2).kind).toBe("blocked"); // stove, nothing behind it
    expect(by(2).reason).toBe("push_edge");
    expect(by(3).kind).toBe("walk"); // land west
  });

  it("shows take with its result in Warmth mode, and skips land", () => {
    const p = previewActions(level, start, "warmth");
    expect(p.every((x) => x.kind === "take")).toBe(true);
    expect(p.find((x) => x.dir === 1)!.effect).toBe("thick ice"); // strait tile (1,0)
    expect(p.find((x) => x.dir === 0)!.effect).toBe("thick ice");
    expect(p.some((x) => x.dir === 3)).toBe(false); // land
  });

  it("shows give with a full stone, and what the tile becomes", () => {
    const s = new Session(level);
    s.transfer(1);
    const p = previewActions(level, s.state, "warmth");
    expect(p.find((x) => x.dir === 0)!.kind).toBe("give");
    expect(p.find((x) => x.dir === 0)!.effect).toBe("open water");
    // giving back to the tile just frozen is allowed: it warms from thick to thin ice
    expect(p.find((x) => x.dir === 1)!.kind).toBe("give");
    expect(p.find((x) => x.dir === 1)!.effect).toBe("thin ice");
  });

  it("hints at Warmth at the start, and at pushing once the stove can move", () => {
    expect(hintFor(level, level.initial, "walk")).toMatch(/Warmth/);
    const s = new Session(level);
    s.transfer(1); // freeze (1,0)
    s.move(3); // walk west, stone still full
    expect(hintFor(level, s.state, "warmth")).toMatch(/full/);
    const t = new Session(level);
    t.transfer(1);
    t.transfer(0); // park the warmth in a bay
    t.move(3);
    t.move(2); // west of the stove, thick ice behind it
    expect(previewActions(level, t.state, "walk").find((x) => x.dir === 0)!.kind).toBe("push");
    expect(hintFor(level, t.state, "walk")).toMatch(/push/);
  });
});

describe("mouse tutorial", () => {
  it("has no Warmth-button step, is playable, and says click instead of tap", () => {
    expect(LEVEL1_TUTORIAL_MOUSE.some((s) => s.wait.kind === "mode")).toBe(false);
    const session = new Session(level);
    const t = new Tutorial(LEVEL1_TUTORIAL_MOUSE);
    let guard = 0;
    while (!t.done && guard++ < 50) {
      const w = t.step.wait;
      if (w.kind === "ack") t.onNext();
      else if (w.kind === "action") {
        expect(w.type === "move" ? session.move(w.dir) : session.transfer(w.dir)).toBe(true);
        t.onAction(w.type, w.dir);
      }
    }
    expect(t.done).toBe(true);
    expect(session.moves).toBe(3);
    for (const s of LEVEL1_TUTORIAL_MOUSE) expect(s.text).not.toMatch(/\bTap\b|\btap\b|Press Warmth/);
  });

  it("gives mouse hints that name the buttons", () => {
    expect(hintFor(level, level.initial, "walk", "mouse")).toMatch(/Left-click.*right-click/); // the stove cannot be pushed north, so general advice
    const full = new Session(level);
    full.transfer(1); // take from the strait: the stone is now full
    expect(hintFor(level, full.state, "walk", "mouse")).toMatch(/Middle-click another tile/);
  });
});

describe("tap and hold tutorial", () => {
  it("has no Warmth button step, and teaches holding", () => {
    expect(LEVEL1_TUTORIAL_HOLD.some((s) => s.wait.kind === "mode")).toBe(false);
    expect(LEVEL1_TUTORIAL_HOLD.some((s) => /hold/i.test(s.text))).toBe(true);
    expect(tutorialFor("level1", "hold")).toBe(LEVEL1_TUTORIAL_HOLD);
  });

  it("can be played to the end and leaves the level winnable", () => {
    const session = new Session(level);
    const t = new Tutorial(LEVEL1_TUTORIAL_HOLD);
    let guard = 0;
    while (!t.done && guard++ < 50) {
      const w = t.step.wait;
      if (w.kind === "ack") t.onNext();
      else if (w.kind === "action") {
        expect(w.type === "move" ? session.move(w.dir) : session.transfer(w.dir)).toBe(true);
        expect(t.onAction(w.type, w.dir)).toBe(true);
      }
    }
    expect(t.done).toBe(true);
    expect(solve(level, 2_000_000, session.state).solution).not.toBeNull();
  });

  it("has hints for the drag scheme", () => {
    const s = new Session(level);
    expect(hintFor(level, s.state, "walk", "hold")).toMatch(/drag/i);
  });
});
