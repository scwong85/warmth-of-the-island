import { describe, expect, it } from "vitest";
import { CHAPTERS, levelIndex } from "../src/chapters.ts";
import { LEVEL_DEFS } from "../src/levels.ts";
import { Progress, type Store } from "../src/ui/progress.ts";

const memoryStore = (): Store & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
};
const brokenStore: Store = {
  getItem() {
    throw new Error("blocked");
  },
  setItem() {
    throw new Error("blocked");
  },
  removeItem() {
    throw new Error("blocked");
  },
};
const ids = ["a", "b", "c"];

describe("Progress", () => {
  it("starts with only the first level open", () => {
    const p = new Progress(memoryStore(), ids);
    expect(p.unlocked).toBe(0);
    expect(p.isUnlocked(0)).toBe(true);
    expect(p.isUnlocked(1)).toBe(false);
    expect(p.lastLevel).toBe(0);
    expect(p.best(0)).toBeNull();
  });

  it("completing a level unlocks the next and keeps the best score", () => {
    const store = memoryStore();
    const p = new Progress(store, ids);
    expect(p.complete(0, 20)).toEqual({ newBest: true });
    expect(p.unlocked).toBe(1);
    expect(p.complete(0, 25)).toEqual({ newBest: false });
    expect(p.complete(0, 15)).toEqual({ newBest: true });
    expect(p.best(0)).toBe(15);
    expect(p.completed(0)).toBe(true);
    expect(p.completed(1)).toBe(false);
    p.complete(2, 9); // last level: nothing after it to unlock
    expect(p.unlocked).toBe(2);
    expect(new Progress(store, ids).best(0)).toBe(15); // survives a reload
  });

  it("opens a level added after the player finished what used to be the last one", () => {
    const store = memoryStore();
    const old = new Progress(store, ["a", "b", "c"]);
    old.complete(0, 5);
    old.complete(1, 5);
    old.complete(2, 5); // the old last level
    const updated = new Progress(store, ["a", "b", "c", "d", "e"]);
    expect(updated.isUnlocked(3)).toBe(true);
    expect(updated.isUnlocked(4)).toBe(false);
  });

  it("remembers the touch control scheme, defaulting to tap and hold", () => {
    const store = memoryStore();
    const p = new Progress(store, ids);
    expect(p.touchScheme).toBe("hold");
    p.touchScheme = "buttons";
    expect(new Progress(store, ids).touchScheme).toBe("buttons");
    store.setItem("warmth.touchScheme", "nonsense");
    expect(new Progress(store, ids).touchScheme).toBe("hold");
  });

  it("never unlocks past the last level and ignores nonsense in storage", () => {
    const store = memoryStore();
    store.setItem("warmth.unlocked", "99");
    store.setItem("warmth.volume", "abc");
    store.setItem("warmth.level", "");
    const p = new Progress(store, ids);
    expect(p.unlocked).toBe(2);
    expect(p.volume).toBe(0.35);
    expect(p.lastLevel).toBe(0);
    p.unlockThrough(50);
    expect(p.unlocked).toBe(2);
  });

  it("resumes on the last level but never on a locked one", () => {
    const p = new Progress(memoryStore(), ids);
    p.lastLevel = 2;
    expect(p.lastLevel).toBe(0);
    p.unlockThrough(2);
    expect(p.lastLevel).toBe(2);
  });

  it("remembers whether the info panels are hidden, defaulting to shown", () => {
    const store = new Map<string, string>();
    const mem = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    const p = new Progress(mem, ["level1"]);
    expect(p.infoHidden).toBe(false);
    p.infoHidden = true;
    expect(new Progress(mem, ["level1"]).infoHidden).toBe(true);
    p.infoHidden = false;
    expect(new Progress(mem, ["level1"]).infoHidden).toBe(false);
  });

  it("clamps the volume", () => {
    const p = new Progress(memoryStore(), ids);
    p.volume = 4;
    expect(p.volume).toBe(1);
    p.volume = -1;
    expect(p.volume).toBe(0);
    p.volume = 0.5;
    expect(p.volume).toBe(0.5);
  });

  it("tracks tutorials and can show them again", () => {
    const p = new Progress(memoryStore(), ids);
    expect(p.tutorialSeen("a")).toBe(false);
    p.markTutorialSeen("a");
    expect(p.tutorialSeen("a")).toBe(true);
    p.resetTutorials();
    expect(p.tutorialSeen("a")).toBe(false);
  });

  it("reset erases progress and tutorials but keeps options", () => {
    const p = new Progress(memoryStore(), ids);
    p.complete(0, 12);
    p.markTutorialSeen("a");
    p.volume = 0.8;
    p.reset();
    expect(p.unlocked).toBe(0);
    expect(p.best(0)).toBeNull();
    expect(p.tutorialSeen("a")).toBe(false);
    expect(p.volume).toBe(0.8);
  });

  it("keeps working in memory when storage is blocked, and with no storage at all", () => {
    for (const store of [brokenStore, null]) {
      const p = new Progress(store, ids);
      p.complete(0, 18);
      p.markTutorialSeen("b");
      p.volume = 0.2;
      expect(p.unlocked).toBe(1);
      expect(p.best(0)).toBe(18);
      expect(p.tutorialSeen("b")).toBe(true);
      expect(p.volume).toBe(0.2);
      p.reset();
      expect(p.unlocked).toBe(0);
    }
  });
});

describe("chapters", () => {
  it("list every level exactly once, in play order, with a par", () => {
    const listed = CHAPTERS.flatMap((c) => c.levels);
    expect(listed).toEqual(LEVEL_DEFS.map((d) => d.id));
    for (const id of listed) expect(levelIndex(id)).toBeGreaterThanOrEqual(0);
    for (const d of LEVEL_DEFS) expect(d.par).toBeGreaterThan(0);
  });

  it("marks chapters without levels as coming soon", () => {
    for (const c of CHAPTERS) expect(c.levels.length === 0).toBe(c.soon === true);
  });
});
