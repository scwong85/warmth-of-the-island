/** Saved progress and player options. No DOM: the storage is passed in, so tests can use a plain object. */
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const K = {
  unlocked: "warmth.unlocked",
  level: "warmth.level",
  best: (id: string) => `warmth.best.${id}`,
  seen: (id: string) => `warmth.tutorialSeen.${id}`,
  volume: "warmth.volume",
  touch: "warmth.touchScheme",
  info: "warmth.infoHidden",
};

/**
 * Everything is read and written through try/catch: private windows and blocked site data make storage throw.
 * A memory copy keeps the session consistent when that happens, so the game still works, it just forgets on reload.
 */
export class Progress {
  private memory = new Map<string, string>();

  constructor(
    private store: Store | null,
    private levelIds: string[],
  ) {}

  private read(key: string): string | null {
    try {
      const v = this.store?.getItem(key) ?? null;
      if (v !== null) return v;
    } catch {
      /* fall through to memory */
    }
    return this.memory.get(key) ?? null;
  }

  private write(key: string, value: string): void {
    this.memory.set(key, value);
    try {
      this.store?.setItem(key, value);
    } catch {
      /* memory copy is enough for this session */
    }
  }

  private erase(key: string): void {
    this.memory.delete(key);
    try {
      this.store?.removeItem(key);
    } catch {
      /* ignore */
    }
  }

  private num(key: string): number | null {
    const raw = this.read(key);
    if (raw === null || raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }

  /** Highest level index the player may open. Level 1 is always open. */
  get unlocked(): number {
    const n = this.num(K.unlocked) ?? 0;
    // Derived from finished levels too, so levels added later open for players who already beat the old last one.
    let furthest = -1;
    this.levelIds.forEach((_, i) => {
      if (this.completed(i)) furthest = i;
    });
    return Math.max(0, Math.min(Math.floor(Math.max(n, furthest + 1)), this.levelIds.length - 1));
  }

  isUnlocked(index: number): boolean {
    return index >= 0 && index <= this.unlocked;
  }

  /** Make sure `index` can be opened (used by ?level=N and tests). */
  unlockThrough(index: number): void {
    const i = Math.max(0, Math.min(index, this.levelIds.length - 1));
    if (i > this.unlocked) this.write(K.unlocked, String(i));
  }

  /** The level to resume on. */
  get lastLevel(): number {
    const n = this.num(K.level) ?? 0;
    return Math.max(0, Math.min(Math.floor(n), this.unlocked));
  }

  set lastLevel(index: number) {
    this.write(K.level, String(index));
  }

  /** Fewest moves the player has finished a level in, or null if never finished. */
  best(index: number): number | null {
    const id = this.levelIds[index];
    return id === undefined ? null : this.num(K.best(id));
  }

  completed(index: number): boolean {
    return this.best(index) !== null;
  }

  /** Record a win: keeps the best move count and unlocks the next level. */
  complete(index: number, moves: number): { newBest: boolean } {
    const id = this.levelIds[index];
    if (id === undefined) return { newBest: false };
    const old = this.best(index);
    const newBest = old === null || moves < old;
    if (newBest) this.write(K.best(id), String(moves));
    if (index + 1 < this.levelIds.length) this.unlockThrough(index + 1);
    return { newBest };
  }

  tutorialSeen(id: string): boolean {
    return this.read(K.seen(id)) === "1";
  }

  markTutorialSeen(id: string): void {
    this.write(K.seen(id), "1");
  }

  /** Show the tutorials again from the next time each level is opened. */
  resetTutorials(): void {
    for (const id of this.levelIds) this.erase(K.seen(id));
  }

  /** Touch controls: "hold" (tap walks, hold warms) or "buttons" (Walk/Warmth switch). */
  get touchScheme(): "hold" | "buttons" {
    return this.read(K.touch) === "buttons" ? "buttons" : "hold";
  }

  set touchScheme(v: "hold" | "buttons") {
    this.write(K.touch, v);
  }

  /** The info panels (level card, hints, mouse help) are hidden; only the buttons show. */
  get infoHidden(): boolean {
    return this.read(K.info) === "1";
  }

  set infoHidden(v: boolean) {
    this.write(K.info, v ? "1" : "0");
  }

  /** Music volume 0..1. */
  get volume(): number {
    const n = this.num(K.volume);
    return n === null ? 0.35 : Math.max(0, Math.min(1, n));
  }

  set volume(v: number) {
    this.write(K.volume, String(Math.max(0, Math.min(1, v))));
  }

  /** Erase levels finished, best scores and tutorial flags. Options such as volume are kept. */
  reset(): void {
    this.erase(K.unlocked);
    this.erase(K.level);
    for (const id of this.levelIds) {
      this.erase(K.best(id));
      this.erase(K.seen(id));
    }
  }
}
