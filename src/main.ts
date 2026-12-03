import { DIRS, type Dir } from "./rules/hex.ts";
import { explainRefusal, loadLevel } from "./rules/game.ts";
import type { Level } from "./rules/types.ts";
import { LEVEL_DEFS } from "./levels.ts";
import { BoardView } from "./render/board.ts";
import { loadAssets, type Assets } from "./render/assets.ts";
import { interpretKey } from "./ui/keys.ts";
import { REFUSAL_TEXT, SELF_TILE, TOO_FAR } from "./ui/messages.ts";
import { mouseAction, pointerAction, type Input, type Mode } from "./ui/pointer.ts";
import { hintFor, previewActions, type TilePreview } from "./ui/preview.ts";
import { Music } from "./ui/music.ts";
import { Session } from "./ui/session.ts";
import { Tutorial, tutorialFor } from "./ui/tutorial.ts";

/** Show a startup or runtime failure on screen, so a tester can report it from a phone. */
function showFatal(text: string): void {
  let el = document.getElementById("loading");
  if (!el) {
    el = document.createElement("div");
    el.id = "loading";
    document.body.appendChild(el);
  }
  el.textContent = text;
  el.classList.add("error");
}
window.addEventListener("error", (e) => showFatal(`Something went wrong: ${e.message}`));
window.addEventListener("unhandledrejection", (e) => showFatal(`Something went wrong: ${String(e.reason)}`));

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const overlay = $("overlay");
const bubbleEl = $("bubble");
document.getElementById("app")!.style.backgroundImage = `url(${import.meta.env.BASE_URL}assets/bg_winter.jpg)`;

// ---------------------------------------------------------------- saved progress (every read and write is guarded: private windows refuse storage)
const KEY_UNLOCKED = "warmth.unlocked";
const KEY_LEVEL = "warmth.level";
function readNum(key: string, fallback: number): number {
  try {
    const n = Number(localStorage.getItem(key));
    return Number.isFinite(n) && localStorage.getItem(key) !== null ? n : fallback;
  } catch {
    return fallback;
  }
}
function writeStore(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}
const seenKey = (id: string) => `warmth.tutorialSeen.${id}`;
function tutorialSeen(id: string): boolean {
  try {
    return localStorage.getItem(seenKey(id)) === "1";
  } catch {
    return false; // just show the tutorial
  }
}

// ---------------------------------------------------------------- what is on screen now
const LEVELS: Level[] = LEVEL_DEFS.map(loadLevel); // loadLevel rejects a broken level file
let assets: Assets;
try {
  assets = await loadAssets();
} catch (err) {
  showFatal(`Could not start the game (${err instanceof Error ? err.message : String(err)}). Try reloading the page.`);
  throw err;
}

const params = new URLSearchParams(location.search);
const requested = Number(params.get("level"));
let unlocked = readNum(KEY_UNLOCKED, 0); // highest level index the player may open
if (requested >= 1 && requested <= LEVELS.length) unlocked = Math.max(unlocked, requested - 1);
unlocked = Math.min(unlocked, LEVELS.length - 1);

let index = 0;
let level: Level = LEVELS[0]!;
let session = new Session(level);
let view!: BoardView;
let canvas = $("board") as HTMLCanvasElement;
let mode: Mode = "walk";
let input: Input = matchMedia("(pointer: coarse)").matches ? "touch" : "mouse";
let tutorial: Tutorial | null = null;
let notice: { text: string; until: number } | null = null;
let bubble: { tile: number; until: number } | null = null;
let winRecorded = false;
let winTimer = 0;

const inTutorial = (): boolean => tutorial !== null && !tutorial.done;

// ---------------------------------------------------------------- music
const music = new Music(`${import.meta.env.BASE_URL}assets/music_winter.mp3`);
function paintMusic(): void {
  const b = $("music");
  b.textContent = music.on ? "♪" : "♪̸";
  b.style.opacity = music.on ? "1" : "0.55";
  b.setAttribute("aria-pressed", String(music.on));
  b.title = music.on ? "Music on" : "Music off";
}
paintMusic();
window.addEventListener("keydown", () => music.unlock());
$("music").addEventListener("click", () => {
  music.toggle();
  paintMusic();
});

// ---------------------------------------------------------------- markers on the board
function makeTag(text: string, cls: string): HTMLElement {
  const el = document.createElement("div");
  el.className = `tag ${cls}`;
  el.textContent = text;
  overlay.appendChild(el);
  return el;
}
const tags = {
  keeper: makeTag("You", "keeper"),
  stove: makeTag("Stove", "stove"),
  goal: makeTag("Goal", "goal"),
};

let chips: { el: HTMLElement; tile: number }[] = [];

function tileFor(dir: Dir): number {
  return level.neighbors[session.state.player]![dir]!;
}

const badge = (k: "L" | "R") => `<i class="k ${k}">${k}</i>`;

/** Text of the marker on one neighbouring tile. A mouse shows both buttons, touch shows only the current mode. */
function chipFor(walk: TilePreview | undefined, warm: TilePreview | undefined): { html: string; cls: string } {
  const lines: string[] = [];
  const usable = (p: TilePreview | undefined): p is TilePreview => p !== undefined && p.kind !== "blocked";
  const withBadge = input === "mouse";
  if (usable(walk)) lines.push(`${withBadge ? badge("L") : ""}${walk.kind === "push" ? "Push" : "Walk"}`);
  const short = (e?: string) => (e ?? "").replace("open water", "water").replace(" ice", ""); // keeps neighbouring chips from overlapping
  if (usable(warm)) lines.push(`${withBadge ? badge("R") : ""}${warm.kind === "take" ? "Take" : "Give"} → ${short(warm.effect)}`);
  if (lines.length === 0) return { html: "✕", cls: "blocked" };
  const only = lines.length === 1 ? (usable(walk) ? walk.kind : warm!.kind) : "combo";
  return { html: lines.map((l) => `<span class="ln">${l}</span>`).join(""), cls: only };
}

// ---------------------------------------------------------------- one place that redraws everything
function refresh(): void {
  const state = session.state;
  view.update(state);
  const tut = inTutorial();
  const step = tut ? tutorial!.step : null;

  $("lvl-num").textContent = `Level ${index + 1} of ${LEVELS.length}`;
  $("level-name").textContent = level.name;
  ($("lvl-prev") as HTMLButtonElement).disabled = index === 0;
  ($("lvl-next") as HTMLButtonElement).disabled = index >= unlocked;
  $("moves").textContent = String(session.moves);
  const full = state.carried === 1;
  $("stone").classList.toggle("full", full);
  $("stone-text").textContent = full ? "Warmstone full. Now GIVE it to a tile" : "Warmstone empty. First TAKE warmth";

  $("mode-walk").classList.toggle("active", mode === "walk");
  $("mode-warmth").classList.toggle("active", mode === "warmth");
  $("mode-warmth").classList.toggle("take", !full);
  $("mode-warmth").classList.toggle("give", full);
  $("warmth-sub").textContent = full ? "give" : "take";
  $("mh-right").textContent = full ? "Give warmth" : "Take warmth";
  ($("undo") as HTMLButtonElement).disabled = tut || session.moves === 0;
  ($("restart") as HTMLButtonElement).disabled = tut || session.moves === 0;

  // finishing a level unlocks the next
  if (session.won && !winRecorded) {
    winRecorded = true;
    if (index + 1 < LEVELS.length && index + 1 > unlocked) {
      unlocked = index + 1;
      writeStore(KEY_UNLOCKED, String(unlocked));
      ($("lvl-next") as HTMLButtonElement).disabled = false;
    }
  }
  const hasNext = index + 1 < LEVELS.length;
  $("win-title").textContent = hasNext ? "The stove is across!" : "Every stove is home!";
  $("win-moves").textContent = String(session.moves);
  $("win-next").style.display = hasNext ? "" : "none";
  // The win card appears a moment after the last move. Shown at once, it would land under the finger and the
  // tap that finishes the level would also press one of its buttons.
  if (session.won) {
    if (winTimer === 0 && !$("win").classList.contains("show")) {
      winTimer = window.setTimeout(() => {
        winTimer = 0;
        if (session.won) $("win").classList.add("show");
      }, 700);
    }
  } else {
    window.clearTimeout(winTimer);
    winTimer = 0;
    $("win").classList.remove("show");
  }

  // tutorial guides
  const guideTiles: number[] = [];
  let guideMode: Mode | null = null;
  const guided = { keeper: false, stove: false, goal: false };
  for (const g of step?.guides ?? []) {
    if (g.kind === "tile") guideTiles.push(tileFor(g.dir));
    else if (g.kind === "mode") guideMode = g.mode;
    else guided[g.kind] = true;
  }
  view.setGuides(guideTiles);
  $("mode-walk").classList.toggle("guided", guideMode === "walk");
  $("mode-warmth").classList.toggle("guided", guideMode === "warmth");

  // name the things: always at first, so nobody has to guess who "you" are
  const early = !tut && !session.won;
  tags.keeper.classList.toggle("show", guided.keeper || (early && session.moves < 4));
  tags.stove.classList.toggle("show", guided.stove || (early && session.moves < 2));
  tags.goal.classList.toggle("show", guided.goal || (early && session.moves < 2));
  tags.keeper.classList.toggle("guided", guided.keeper);
  tags.stove.classList.toggle("guided", guided.stove);
  tags.goal.classList.toggle("guided", guided.goal);

  // what a click or tap on each neighbouring tile would do
  for (const c of chips) c.el.remove();
  chips = [];
  if (!session.won) {
    const walkAll = previewActions(level, state, "walk");
    const warmAll = previewActions(level, state, "warmth");
    const rows: { tile: number; walk?: TilePreview; warm?: TilePreview }[] = [];
    for (const dir of DIRS) {
      const walk = walkAll.find((p) => p.dir === dir);
      const warm = warmAll.find((p) => p.dir === dir);
      const tile = (walk ?? warm)?.tile;
      if (tile === undefined) continue;
      if (step) {
        if (step.wait.kind !== "action" || step.wait.dir !== dir) continue;
        rows.push(step.wait.type === "move" ? { tile, walk } : { tile, warm });
      } else if (input === "mouse") rows.push({ tile, walk, warm });
      else rows.push(mode === "walk" ? { tile, walk } : { tile, warm });
    }
    for (const r of rows) {
      const c = chipFor(r.walk, r.warm);
      // touch in Warmth mode skips land: nothing to take or give there
      if (input === "touch" && !step && mode === "warmth" && !r.warm) continue;
      const el = document.createElement("div");
      el.className = `chip ${c.cls}${step ? " guided" : ""}`;
      el.innerHTML = c.html;
      overlay.appendChild(el);
      chips.push({ el, tile: r.tile });
    }
  }

  renderCoach();
}

function renderCoach(): void {
  const coach = $("coach");
  const showNotice = notice !== null && performance.now() < notice.until;
  coach.classList.toggle("bad", showNotice);
  const buttons = $("coach-buttons");
  if (showNotice) {
    $("coach-step").textContent = "";
    $("coach-title").textContent = "Not possible";
    $("coach-text").textContent = notice!.text;
    buttons.style.display = "none";
  } else if (inTutorial()) {
    const t = tutorial!;
    const step = t.step;
    const last = t.index === t.steps.length - 1;
    $("coach-step").textContent = t.steps.length > 1 ? `Tutorial ${t.index + 1} of ${t.steps.length}` : "New idea";
    $("coach-title").textContent = step.title;
    $("coach-text").textContent = step.text;
    buttons.style.display = "flex";
    $("coach-next").style.display = step.wait.kind === "ack" ? "" : "none";
    $("coach-next").textContent = last ? "Let's go" : "Next";
    $("coach-skip").style.display = last ? "none" : "";
  } else {
    $("coach-step").textContent = "Goal";
    $("coach-title").textContent = "Push the stove onto the gold ring";
    $("coach-text").textContent = hintFor(level, session.state, mode, input);
    buttons.style.display = "none";
  }
}

// ---------------------------------------------------------------- telling the player why not
function refuse(tile: number, text: string): void {
  const now = performance.now();
  notice = { text, until: now + 5000 };
  bubble = { tile, until: now + 4000 };
  bubbleEl.textContent = text;
  bubbleEl.classList.add("show");
  if (tile >= 0) view.flash(tile);
  refresh();
  window.setTimeout(refresh, 5100); // go back to the normal hint
}

/** During the tutorial, say what to do instead of the thing that was tried. */
function nudgeTutorial(tile: number): void {
  const w = tutorial!.step.wait;
  const verb = input === "mouse" ? "Left-click" : "Tap";
  let text = "Read the step on the left, then press Next.";
  if (w.kind === "mode") text = `Press the ${w.mode === "warmth" ? "Warmth" : "Walk"} button on the right to continue.`;
  if (w.kind === "action") {
    if (input === "mouse") {
      const click = w.type === "move" ? "Left-click" : "Right-click";
      text = tile === tileFor(w.dir) ? `Use ${click.toLowerCase()} on the glowing tile to continue.` : `${click} the glowing tile to continue.`;
    } else {
      text =
        tile === tileFor(w.dir)
          ? `First press ${w.type === "move" ? "Walk" : "Warmth"} on the right, then tap the glowing tile.`
          : `${verb} the glowing tile to continue.`;
    }
  }
  refuse(tile, text);
}

// ---------------------------------------------------------------- doing things
function act(kind: "move" | "transfer", dir: Dir): void {
  if (session.won) return;
  const type = kind === "move" ? "move" : session.state.carried === 0 ? "take" : "give";
  const tile = tileFor(dir);
  if (inTutorial()) {
    const w = tutorial!.step.wait;
    if (!(w.kind === "action" && w.type === type && w.dir === dir)) return nudgeTutorial(tile);
  }
  const reason = explainRefusal(level, session.state, { type, dir });
  if (reason) return refuse(tile, REFUSAL_TEXT[reason]);
  if (kind === "move") session.move(dir);
  else {
    session.transfer(dir);
    warmthFx(type as "take" | "give", tile);
  }
  notice = null;
  bubble = null;
  bubbleEl.classList.remove("show");
  if (inTutorial()) tutorial!.onAction(type, dir);
  if (tutorial?.done) return endTutorial(false);
  refresh();
}

/** Show warmth moving: an orb flies from the tile to you on take, and from you to the tile on give. */
function warmthFx(type: "take" | "give", tile: number): void {
  const me = view.tileToClient(session.state.player);
  const there = view.tileToClient(tile);
  const [from, to] = type === "take" ? [there, me] : [me, there];
  const orb = document.createElement("div");
  orb.className = "orb";
  orb.style.left = `${from.x}px`;
  orb.style.top = `${from.y - 10}px`;
  overlay.appendChild(orb);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const fly = orb.animate(
    [
      { transform: "translate(0,0) scale(.6)", opacity: 0.2 },
      { transform: "translate(0,-14px) scale(1.2)", opacity: 1, offset: 0.2 },
      { transform: `translate(${dx}px,${dy}px) scale(1)`, opacity: 1, offset: 0.85 },
      { transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: 0 },
    ],
    { duration: 800, easing: "ease-in-out" },
  );
  fly.onfinish = () => orb.remove();
  const label = document.createElement("div");
  label.className = `fx ${type === "take" ? "cold" : "hot"}`;
  label.textContent = type === "take" ? "colder" : "warmer";
  label.style.left = `${there.x}px`;
  label.style.top = `${there.y - 4}px`;
  overlay.appendChild(label);
  const rise = label.animate(
    [
      { transform: "translate(-50%,-50%)", opacity: 0 },
      { transform: "translate(-50%,-50%)", opacity: 1, offset: 0.25 },
      { transform: "translate(-50%,-34px)", opacity: 0 },
    ],
    { duration: 1100, easing: "ease-out" },
  );
  rise.onfinish = () => label.remove();
  const stone = $("stone");
  stone.classList.remove("pop");
  void stone.offsetWidth;
  stone.classList.add("pop");
}

function setMode(next: Mode): void {
  mode = next;
  view.setHover(-1);
  if (inTutorial()) tutorial!.onMode(next);
  refresh();
}

function undo(): void {
  if (inTutorial()) return;
  if (session.undo()) refresh();
}

function restart(): void {
  if (inTutorial()) return;
  if (session.restart()) refresh();
}

function startTutorial(): void {
  const steps = tutorialFor(level.id, input);
  if (!steps) return;
  session.restart();
  mode = "walk";
  notice = null;
  tutorial = new Tutorial(steps);
  refresh();
}

function endTutorial(restartLevel: boolean): void {
  tutorial = null;
  writeStore(seenKey(level.id), "1");
  if (restartLevel) {
    session.restart();
    mode = "walk";
  }
  refresh();
}

/** Mouse or touch: the controls and the hints follow whichever the player is using. */
function setInput(next: Input): void {
  if (next === input) return;
  input = next;
  document.body.dataset.input = input;
  fitBoard();
  if (inTutorial()) startTutorial(); // the tutorial text differs, so start it again with the right wording
  else refresh();
}

window.addEventListener("keydown", (e) => {
  const cmd = interpretKey(e);
  if (!cmd) return;
  e.preventDefault();
  if (e.repeat) return;
  if (cmd.kind === "undo") undo();
  else if (cmd.kind === "restart") restart();
  else act(cmd.kind, cmd.dir);
});

/** Direction from the player to a tapped tile, if it is a neighbour. */
function dirTo(tile: number): Dir | null {
  const d = DIRS.find((dir) => level.neighbors[session.state.player]![dir] === tile);
  return d === undefined ? null : d;
}

function bindCanvas(c: HTMLCanvasElement): void {
  c.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const tile = view.pickTile(e.clientX, e.clientY);
    view.setHover(tile >= 0 && dirTo(tile) !== null ? tile : -1, false);
  });
  c.addEventListener("pointerleave", () => view.setHover(-1));
  c.addEventListener("pointerdown", (e) => {
    setInput(e.pointerType === "mouse" ? "mouse" : "touch");
    const action = e.pointerType === "mouse" ? mouseAction(e.button) : pointerAction(e.button, mode);
    if (!action) return;
    const tile = view.pickTile(e.clientX, e.clientY);
    if (tile < 0) return;
    const dir = dirTo(tile);
    if (tile === session.state.player) return refuse(tile, SELF_TILE);
    if (dir === null) return refuse(tile, TOO_FAR);
    act(action, dir);
  });
  c.addEventListener("contextmenu", (e) => e.preventDefault());
}

// ---------------------------------------------------------------- switching level
/** Build the board for level i. The old canvas is replaced, so its WebGL context cannot leak. */
function openLevel(i: number): void {
  index = i;
  level = LEVELS[i]!;
  writeStore(KEY_LEVEL, String(i));
  session = new Session(level);
  mode = "walk";
  notice = null;
  bubble = null;
  winRecorded = false;
  bubbleEl.classList.remove("show");
  for (const c of chips) c.el.remove();
  chips = [];

  if (view) {
    view.renderer.forceContextLoss();
    view.dispose();
    const fresh = document.createElement("canvas");
    fresh.id = "board";
    canvas.replaceWith(fresh);
    canvas = fresh;
  }
  try {
    view = new BoardView(canvas, level, assets);
  } catch (err) {
    showFatal(`Could not draw the board (${err instanceof Error ? err.message : String(err)}). Try reloading the page.`);
    throw err;
  }
  bindCanvas(canvas);

  const steps = tutorialFor(level.id, input);
  tutorial = steps && !tutorialSeen(level.id) ? new Tutorial(steps) : null;
  fitBoard();
  refresh();
}

$("mode-walk").addEventListener("click", () => setMode("walk"));
$("mode-warmth").addEventListener("click", () => setMode("warmth"));
$("undo").addEventListener("click", undo);
$("restart").addEventListener("click", restart);
$("win-undo").addEventListener("click", undo);
$("win-restart").addEventListener("click", () => {
  session.restart();
  winRecorded = true;
  refresh();
});
$("win-next").addEventListener("click", () => {
  if (index + 1 < LEVELS.length) openLevel(index + 1);
});
$("lvl-prev").addEventListener("click", () => {
  if (index > 0) openLevel(index - 1);
});
$("lvl-next").addEventListener("click", () => {
  if (index < unlocked) openLevel(index + 1);
});
$("help-btn").addEventListener("click", startTutorial);
$("coach-next").addEventListener("click", () => {
  if (!tutorial || !tutorial.onNext()) return;
  if (tutorial.done) endTutorial(false);
  else refresh();
});
$("coach-skip").addEventListener("click", () => endTutorial(true));

/** Keep the board clear of the HUD: fit it between the left column and the buttons. */
function fitBoard(): void {
  const gap = 10;
  const left = $("left").getBoundingClientRect().right + gap;
  const right = window.innerWidth - $("controls").getBoundingClientRect().left + gap;
  view?.setInsets({ left, right, top: 0, bottom: 0 });
}
window.addEventListener("resize", fitBoard);
window.addEventListener("orientationchange", fitBoard);

// pointer type decides the controls even before the first click on the board
window.addEventListener(
  "pointerdown",
  (e) => {
    music.unlock();
    setInput(e.pointerType === "mouse" ? "mouse" : "touch");
  },
  true,
);

/** Keep the markers glued to the tiles and characters, which move and rescale. */
function layout(): void {
  const place = (el: HTMLElement, p: { x: number; y: number }, dy = 0) => {
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y + dy}px`;
  };
  for (const c of chips) place(c.el, view.tileToClient(c.tile));
  place(tags.keeper, view.anchor("keeper"));
  place(tags.stove, view.anchor("stove"));
  place(tags.goal, view.anchor("goal"));
  if (bubble) {
    if (performance.now() > bubble.until) {
      bubble = null;
      bubbleEl.classList.remove("show");
    } else {
      const p = bubble.tile >= 0 ? view.tileToClient(bubble.tile) : view.anchor("keeper");
      const x = Math.min(Math.max(p.x, 120), window.innerWidth - 120);
      place(bubbleEl, { x, y: p.y }, -26);
    }
  }
  requestAnimationFrame(layout);
}

// Test hook for the Playwright check (?test): where tiles are on screen.
if (params.has("test")) {
  (window as unknown as Record<string, unknown>).__game = {
    levelId: () => level.id,
    self: () => view.tileToClient(session.state.player),
    tiles: () => level.coords.map((_, i) => view.tileToClient(i)),
    neighbor: (dir: Dir) => {
      const t = tileFor(dir);
      return t < 0 ? null : view.tileToClient(t);
    },
  };
}

document.body.dataset.input = input;
const startIndex = requested >= 1 && requested <= LEVELS.length ? requested - 1 : Math.min(readNum(KEY_LEVEL, 0), unlocked);
openLevel(Math.max(0, Math.min(startIndex, LEVELS.length - 1)));
$("loading")?.remove();
requestAnimationFrame(layout);
