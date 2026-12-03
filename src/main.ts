import level1Def from "../levels/level1.json";
import { DIRS, type Dir } from "./rules/hex.ts";
import { explainRefusal, loadLevel } from "./rules/game.ts";
import type { LevelDef } from "./rules/types.ts";
import { BoardView } from "./render/board.ts";
import { loadAssets } from "./render/assets.ts";
import { interpretKey } from "./ui/keys.ts";
import { REFUSAL_TEXT, SELF_TILE, TOO_FAR } from "./ui/messages.ts";
import { pointerAction, type Mode } from "./ui/pointer.ts";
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

const level = loadLevel(level1Def as LevelDef);
const session = new Session(level);
const canvas = document.getElementById("board") as HTMLCanvasElement;
const loading = document.getElementById("loading")!;
let view: BoardView;
try {
  view = new BoardView(canvas, level, await loadAssets());
  loading.remove();
} catch (err) {
  showFatal(`Could not start the game (${err instanceof Error ? err.message : String(err)}). Try reloading the page.`);
  throw err;
}

document.getElementById("app")!.style.backgroundImage = `url(${import.meta.env.BASE_URL}assets/bg_winter.jpg)`;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const overlay = $("overlay");
const bubbleEl = $("bubble");

const music = new Music(`${import.meta.env.BASE_URL}assets/music_winter.mp3`);
function paintMusic(): void {
  const b = $("music");
  b.textContent = music.on ? "♪" : "♪̸";
  b.style.opacity = music.on ? "1" : "0.55";
  b.setAttribute("aria-pressed", String(music.on));
  b.title = music.on ? "Music on" : "Music off";
}
paintMusic();
window.addEventListener("pointerdown", () => music.unlock());
window.addEventListener("keydown", () => music.unlock());
$("music").addEventListener("click", () => {
  music.toggle();
  paintMusic();
});

let mode: Mode = "walk";
let tutorial: Tutorial | null = null;
let notice: { text: string; until: number } | null = null;
let bubble: { tile: number; until: number } | null = null;

const inTutorial = (): boolean => tutorial !== null && !tutorial.done;

// ---------------------------------------------------------------- remembering the tutorial
const SEEN_KEY = `warmth.tutorialSeen.${level.id}`;
function tutorialSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false; // private windows can refuse storage; just show the tutorial
  }
}
function markTutorialSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, "1");
  } catch {
    /* ignore */
  }
}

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

function chipLabel(p: TilePreview): string {
  switch (p.kind) {
    case "walk":
      return "Walk";
    case "push":
      return "Push";
    case "take":
      return `Take<small>→ ${p.effect}</small>`;
    case "give":
      return `Give<small>→ ${p.effect}</small>`;
    case "blocked":
      return "✕";
  }
}

function tileFor(dir: Dir): number {
  return level.neighbors[session.state.player]![dir]!;
}

// ---------------------------------------------------------------- one place that redraws everything
function refresh(): void {
  const state = session.state;
  view.update(state);
  const tut = inTutorial();
  const step = tut ? tutorial!.step : null;

  $("level-name").textContent = level.name;
  $("moves").textContent = String(session.moves);
  const full = state.carried === 1;
  $("stone").classList.toggle("full", full);
  $("stone-text").textContent = full ? "Warmstone full. Now GIVE it to a tile" : "Warmstone empty. First TAKE warmth";

  $("mode-walk").classList.toggle("active", mode === "walk");
  $("mode-warmth").classList.toggle("active", mode === "warmth");
  $("mode-warmth").classList.toggle("take", !full);
  $("mode-warmth").classList.toggle("give", full);
  $("warmth-sub").textContent = full ? "give" : "take";
  ($("undo") as HTMLButtonElement).disabled = tut || session.moves === 0;
  ($("restart") as HTMLButtonElement).disabled = tut || session.moves === 0;
  $("win-moves").textContent = String(session.moves);
  $("win").classList.toggle("show", session.won);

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

  // what a tap on each neighbouring tile would do
  for (const c of chips) c.el.remove();
  chips = [];
  if (!session.won) {
    let previews: TilePreview[] = [];
    if (step === null) previews = previewActions(level, state, mode);
    else if (step.wait.kind === "action") {
      const w = step.wait;
      previews = previewActions(level, state, w.type === "move" ? "walk" : "warmth").filter((p) => p.dir === w.dir);
    }
    for (const p of previews) {
      const el = document.createElement("div");
      el.className = `chip ${p.kind}${step ? " guided" : ""}`;
      el.innerHTML = chipLabel(p);
      overlay.appendChild(el);
      chips.push({ el, tile: p.tile });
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
    $("coach-step").textContent = `Tutorial ${t.index + 1} of ${t.steps.length}`;
    $("coach-title").textContent = step.title;
    $("coach-text").textContent = step.text;
    buttons.style.display = "flex";
    $("coach-next").style.display = step.wait.kind === "ack" ? "" : "none";
    $("coach-next").textContent = last ? "Let's go" : "Next";
    $("coach-skip").style.display = last ? "none" : "";
  } else {
    $("coach-step").textContent = "Goal";
    $("coach-title").textContent = "Push the stove onto the gold ring";
    $("coach-text").textContent = hintFor(level, session.state, mode);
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
  let text = "Read the step on the left, then press Next.";
  if (w.kind === "mode") text = `Press the ${w.mode === "warmth" ? "Warmth" : "Walk"} button on the right to continue.`;
  if (w.kind === "action") {
    text =
      tile === tileFor(w.dir)
        ? `First press ${w.type === "move" ? "Walk" : "Warmth"} on the right, then tap the glowing tile.`
        : "Tap the glowing tile to continue.";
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
  const steps = tutorialFor(level.id);
  if (!steps) return;
  session.restart();
  mode = "walk";
  notice = null;
  tutorial = new Tutorial(steps);
  refresh();
}

function endTutorial(restartLevel: boolean): void {
  tutorial = null;
  markTutorialSeen();
  if (restartLevel) {
    session.restart();
    mode = "walk";
  }
  refresh();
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

canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  const tile = view.pickTile(e.clientX, e.clientY);
  view.setHover(tile >= 0 && dirTo(tile) !== null ? tile : -1, mode === "warmth");
});
canvas.addEventListener("pointerleave", () => view.setHover(-1));
canvas.addEventListener("pointerdown", (e) => {
  const action = pointerAction(e.button, mode);
  if (!action) return;
  const tile = view.pickTile(e.clientX, e.clientY);
  if (tile < 0) return;
  const dir = dirTo(tile);
  if (tile === session.state.player) return refuse(tile, SELF_TILE);
  if (dir === null) return refuse(tile, TOO_FAR);
  act(action, dir);
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

$("mode-walk").addEventListener("click", () => setMode("walk"));
$("mode-warmth").addEventListener("click", () => setMode("warmth"));
$("undo").addEventListener("click", undo);
$("restart").addEventListener("click", restart);
$("win-undo").addEventListener("click", undo);
$("win-restart").addEventListener("click", restart);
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
  view.setInsets({ left, right, top: 0, bottom: 0 });
}
window.addEventListener("resize", fitBoard);
window.addEventListener("orientationchange", fitBoard);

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
if (new URLSearchParams(location.search).has("test")) {
  (window as unknown as Record<string, unknown>).__game = {
    self: () => view.tileToClient(session.state.player),
    tiles: () => level.coords.map((_, i) => view.tileToClient(i)),
    neighbor: (dir: Dir) => {
      const t = tileFor(dir);
      return t < 0 ? null : view.tileToClient(t);
    },
  };
}

if (!tutorialSeen()) {
  const steps = tutorialFor(level.id);
  if (steps) tutorial = new Tutorial(steps);
}
fitBoard();
refresh();
requestAnimationFrame(layout);
