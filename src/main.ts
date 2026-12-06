import { DIRS, type Dir } from "./rules/hex.ts";
import { explainRefusal, loadLevel } from "./rules/game.ts";
import type { Level } from "./rules/types.ts";
import { CHAPTERS } from "./chapters.ts";
import { LEVEL_DEFS } from "./levels.ts";
import { BoardView } from "./render/board.ts";
import { loadAssets, type Assets } from "./render/assets.ts";
import { interpretKey } from "./ui/keys.ts";
import { refusalText, SELF_TILE, TOO_FAR } from "./ui/messages.ts";
import { PressGesture, dragDirection, mouseAction, pointerAction, type Input, type Intent, type Mode } from "./ui/pointer.ts";
import { hintFor, previewOne, type TilePreview } from "./ui/preview.ts";
import { Music, trackFor } from "./ui/music.ts";
import { Progress, type Store } from "./ui/progress.ts";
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
/** The backdrop behind the board, one per season (docs/background-brief*.md). */
const setBackdrop = (season: string): void => {
  document.getElementById("app")!.style.backgroundImage = `url(${import.meta.env.BASE_URL}assets/bg_${season}.jpg)`;
};
setBackdrop("winter");

// ---------------------------------------------------------------- saved progress (Progress guards every read and write: private windows refuse storage)
function safeStorage(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
const progress = new Progress(safeStorage(), LEVEL_DEFS.map((d) => d.id));

// ---------------------------------------------------------------- screens: title, level menu, game
type Screen = "splash" | "menu" | "game";
let screen: Screen = "splash";
document.body.dataset.screen = screen;
function showScreen(next: Screen): void {
  screen = next;
  document.body.dataset.screen = next;
}

// ---------------------------------------------------------------- what is on screen now
const LEVELS: Level[] = LEVEL_DEFS.map(loadLevel); // loadLevel rejects a broken level file
const params = new URLSearchParams(location.search);
const requested = Number(params.get("level"));
const direct = requested >= 1 && requested <= LEVELS.length; // ?level=N skips the title and the menu
if (direct) progress.unlockThrough(requested - 1);

let assets: Assets;
const ready = { value: false };
try {
  assets = await loadAssets(undefined, (done, total) => {
    const pct = Math.round((done / total) * 100);
    $("bar-fill").style.width = `${pct}%`;
    $("bar").setAttribute("aria-valuenow", String(pct));
    $("splash-status").textContent = `Loading… ${pct}%`;
  });
} catch (err) {
  showFatal(`Could not start the game (${err instanceof Error ? err.message : String(err)}). Try reloading the page.`);
  throw err;
}
$("bar-fill").style.width = "100%";
$("splash-status").textContent = "Ready";
($("splash-play") as HTMLButtonElement).disabled = false;

let index = 0;
let level: Level = LEVELS[0]!;
let session = new Session(level);
let view!: BoardView; // set by openLevel; every use is behind screen === "game"
let canvas = $("board") as HTMLCanvasElement;
let mode: Mode = "walk";
/** What a finger means: tap + drag by default, or the classic Walk/Warmth buttons if the player chose them. */
const touchInput = (): Input => (progress.touchScheme === "hold" ? "hold" : "touch");
let input: Input = matchMedia("(pointer: coarse)").matches ? touchInput() : "mouse";
let tutorial: Tutorial | null = null;
let notice: { text: string; until: number } | null = null;
let bubble: { tile: number; until: number } | null = null;
let winRecorded = false;
let winTimer = 0;

const inTutorial = (): boolean => tutorial !== null && !tutorial.done;

// ---------------------------------------------------------------- music
const music = new Music(`${import.meta.env.BASE_URL}assets/${trackFor("winter")}`, progress.volume);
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

type Badge = "L" | "R" | "M";
/** The little key on a marker: a mouse button letter, or for a finger the gesture (tap, drag in, drag out). */
const badge = (k: Badge) => {
  const word = { L: "tap", R: "drag in", M: "drag from you" }[k];
  return input === "hold" ? `<i class="k word ${k}">${word}</i>` : `<i class="k ${k}">${k}</i>`;
};

/** Text of the marker on one neighbouring tile. Mouse and finger show every legal action, classic touch only the current mode. */
function chipFor(walk?: TilePreview, take?: TilePreview, give?: TilePreview): { html: string; cls: string } {
  const lines: string[] = [];
  const usable = (p: TilePreview | undefined): p is TilePreview => p !== undefined && p.kind !== "blocked";
  const withBadge = input !== "touch";
  const short = (e?: string) => (e ?? "").replace("open water", "water").replace(" ice", ""); // keeps neighbouring chips from overlapping
  if (usable(walk)) lines.push(`${withBadge ? badge("L") : ""}${walk.kind === "push" ? "Push" : "Walk"}`);
  if (usable(take)) lines.push(`${withBadge ? badge("R") : ""}Take → ${short(take.effect)}`);
  if (usable(give)) lines.push(`${withBadge ? badge("M") : ""}Give → ${short(give.effect)}`);
  if (lines.length === 0) return { html: "✕", cls: "blocked" };
  const only = lines.length === 1 ? (usable(walk) ? walk.kind : usable(take) ? "take" : "give") : "combo";
  return { html: lines.map((l) => `<span class="ln">${l}</span>`).join(""), cls: only };
}

// ---------------------------------------------------------------- one place that redraws everything
function refresh(): void {
  const state = session.state;
  view.update(state);
  const tut = inTutorial();
  const step = tut ? tutorial!.step : null;

  const chapter = CHAPTERS.find((c) => c.levels.includes(level.id));
  $("lvl-num").textContent = chapter ? `${chapter.name} ${chapter.levels.indexOf(level.id) + 1} of ${chapter.levels.length}` : `Level ${index + 1} of ${LEVELS.length}`;
  $("level-name").textContent = level.name;
  const load = state.objects.find((o) => o.id === level.goals[0]!.object)?.type ?? "stove";
  tags.stove.textContent = load[0]!.toUpperCase() + load.slice(1); // the tag names the load with the first goal
  $("moves").textContent = String(session.moves);
  const full = state.carried >= level.capacity;
  $("stone").classList.toggle("full", full);
  const cap = level.capacity;
  $("stone-text").textContent =
    cap > 1 && state.carried > 0
      ? `Warmstone ${state.carried} of ${cap}${full ? ", full" : ""}. TAKE or GIVE`
      : full
        ? "Warmstone full. Now GIVE it to a tile"
        : "Warmstone empty. First TAKE warmth";

  const multi = level.capacity > 1;
  document.body.dataset.cap = multi ? "multi" : "one";
  $("mode-walk").classList.toggle("active", mode === "walk");
  $("mode-warmth").classList.toggle("active", mode === "warmth");
  $("mode-take").classList.toggle("active", mode === "take");
  $("mode-give").classList.toggle("active", mode === "give");
  $("mode-warmth").classList.toggle("take", !full);
  $("mode-warmth").classList.toggle("give", full);
  $("warmth-sub").textContent = full ? "give" : "take";
  const holdUi = input === "hold";
  const keys = holdUi ? ["tap", "in", "out"] : ["L", "R", "M"];
  const names = holdUi ? ["Tap", "Drag toward you", "Drag from you"] : ["Left-click", "Right-click", "Middle-click"];
  (["l", "r", "m"] as const).forEach((id, n) => {
    $(`mh-${id}-key`).textContent = keys[n]!;
    $(`mh-${id}-key`).classList.toggle("word", holdUi);
    $(`mh-${id}-name`).textContent = names[n]!;
  });
  $("mh-drag").textContent = holdUi ? "" : "Right-drag a tile toward you to take; right-drag from yourself onto a tile to give";
  ($("undo") as HTMLButtonElement).disabled = tut || session.moves === 0;
  ($("restart") as HTMLButtonElement).disabled = tut || session.moves === 0;

  // finishing a level unlocks the next and keeps the best score
  if (session.won && !winRecorded) {
    winRecorded = true;
    progress.complete(index, session.moves);
  }
  const hasNext = index + 1 < LEVELS.length;
  $("win-title").textContent = hasNext ? "Everything is across!" : "Every load is home!";
  const best = progress.best(index);
  const par = LEVEL_DEFS[index]?.par;
  $("win-moves").textContent =
    String(session.moves) +
    (par ? (session.moves <= par ? " ★★ A perfect run!" : ` ★☆ Solved. The shortest is ${par}: try for the second star`) : "") +
    (best !== null && best < session.moves ? `. Your best is ${best}` : "");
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
  $("mode-take").classList.toggle("guided", guideMode === "take");
  $("mode-give").classList.toggle("guided", guideMode === "give");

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
  // on a phone the markers hide the board: only the tutorial gets them
  if (!session.won && (input === "mouse" || tut)) {
    const rows: { tile: number; walk?: TilePreview; take?: TilePreview; give?: TilePreview }[] = [];
    for (const dir of DIRS) {
      const walk = previewOne(level, state, dir, "move") ?? undefined;
      const take = previewOne(level, state, dir, "take") ?? undefined;
      const give = previewOne(level, state, dir, "give") ?? undefined;
      const tile = tileFor(dir);
      if (tile < 0 || (!walk && !take && !give)) continue;
      if (step) {
        if (step.wait.kind !== "action" || step.wait.dir !== dir) continue;
        const t = step.wait.type;
        rows.push(t === "move" ? { tile, walk } : t === "take" ? { tile, take } : { tile, give });
      } else if (input !== "touch") rows.push({ tile, walk, take, give });
      else if (mode === "walk") rows.push({ tile, walk });
      else if (mode === "take" || (mode === "warmth" && state.carried === 0)) take && rows.push({ tile, take });
      else give && rows.push({ tile, give });
    }
    for (const r of rows) {
      const c = chipFor(r.walk, r.take, r.give);
      const el = document.createElement("div");
      el.className = `chip ${c.cls}${step ? " guided" : ""}`;
      el.innerHTML = c.html;
      overlay.appendChild(el);
      chips.push({ el, tile: r.tile });
    }
  }

  renderCoach();
}

/** A reading step of any tutorial (an intro card, or a guided tutorial's Next steps) shows as a dialog in the middle of the board. */
const introOnly = (): boolean => inTutorial() && tutorial!.step.wait.kind === "ack";

/** When the tutorial card last opened: the tap that made it open must not also close it (a phone sends a click after the touch). */
let tipShownAt = 0;
const tipFresh = (): boolean => performance.now() - tipShownAt < 450;

/**
 * Put the tutorial card where it hides least of what the step points at: the middle of the screen if that is clear,
 * otherwise the top or the bottom. Without guides it keeps the keeper, the loads and the rings in view.
 */
function placeTip(): void {
  const tip = $("tip");
  const step = tutorial!.step;
  const tiles: number[] = [];
  const kinds = new Set(step.guides.map((g) => g.kind));
  const all = step.guides.length === 0;
  if (all || kinds.has("keeper")) tiles.push(session.state.player);
  if (all || kinds.has("stove")) tiles.push(...session.state.objects.map((o) => o.tile));
  if (all || kinds.has("goal")) tiles.push(...level.goals.map((g) => g.tile));
  for (const g of step.guides) if (g.kind === "tile") tiles.push(tileFor(g.dir));
  const pts = tiles.map((t) => view.tileToClient(t));
  tip.style.margin = "0";
  tip.style.right = "auto";
  tip.style.bottom = "auto";
  const W = window.innerWidth;
  const H = window.innerHeight;
  // the card's size for a width ("" is its normal width); the height follows the text
  const size = (width: string): [number, number] => {
    tip.style.width = width;
    return [tip.offsetWidth, tip.offsetHeight];
  };
  const [w, h] = size("");
  const side = Math.min(w, Math.max(220, $("left").getBoundingClientRect().width));
  const [ws, hs] = size(`${side}px`);
  // middle first, then above or below; then a narrow card over the left or right panels (on a phone the board fills the screen)
  const options: { x: number; y: number; w: number; h: number; width: string }[] = [
    { x: (W - w) / 2, y: (H - h) / 2, w, h, width: "" },
    { x: (W - w) / 2, y: 12, w, h, width: "" },
    { x: (W - w) / 2, y: H - h - 12, w, h, width: "" },
    { x: 10, y: (H - hs) / 2, w: ws, h: hs, width: `${side}px` },
    { x: W - ws - 10, y: (H - hs) / 2, w: ws, h: hs, width: `${side}px` },
  ].map((o) => ({ ...o, x: Math.max(8, o.x), y: Math.max(8, o.y) }));
  const covered = (o: { x: number; y: number; w: number; h: number }): number =>
    pts.filter((p) => p.x > o.x - 30 && p.x < o.x + o.w + 30 && p.y > o.y - 45 && p.y < o.y + o.h + 30).length;
  let best = options[0]!;
  for (const o of options) if (covered(o) < covered(best)) best = o;
  tip.style.width = best.width;
  tip.style.left = `${best.x}px`;
  tip.style.top = `${best.y}px`;
}

function renderCoach(): void {
  const coach = $("coach");
  const tip = introOnly();
  document.body.classList.toggle("tutoring", inTutorial());
  if (tip && !$("tip").classList.contains("show")) tipShownAt = performance.now();
  $("tip").classList.toggle("show", tip);
  $("tipveil").classList.toggle("show", tip);
  if (tip) {
    const t = tutorial!;
    const many = t.steps.length > 1;
    const last = t.index === t.steps.length - 1;
    $("tip-step").textContent = many ? `Tutorial ${t.index + 1} of ${t.steps.length}` : "New idea";
    $("tip-title").textContent = t.step.title;
    $("tip-text").textContent = t.step.text;
    $("tip-ok").textContent = !many ? "Got it" : last ? "Let's go" : "Next";
    $("tip-skip").style.display = many && !last ? "" : "none";
    placeTip();
  }
  const showNotice = notice !== null && performance.now() < notice.until;
  coach.classList.toggle("bad", showNotice);
  const buttons = $("coach-buttons");
  if (showNotice) {
    $("coach-step").textContent = "";
    $("coach-title").textContent = "Not possible";
    $("coach-text").textContent = notice!.text;
    buttons.style.display = "none";
  } else if (inTutorial() && !tip) {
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
    $("coach-title").textContent =
      level.goals.length > 1 ? "Push each load onto its gold ring" : `Push the ${(level.initial.objects.find((o) => o.id === level.goals[0]!.object) ?? level.initial.objects[0]!).type} onto the gold ring`;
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
  const hold = input === "hold";
  let text = "Read the step on the left, then press Next.";
  if (w.kind === "mode") text = `Press the ${w.mode === "warmth" ? "Warmth" : w.mode === "take" ? "Take" : w.mode === "give" ? "Give" : "Walk"} button on the right to continue.`;
  if (w.kind === "action") {
    if (hold) {
      text =
        w.type === "move"
          ? "Tap the glowing tile to continue."
          : w.type === "take"
            ? "Put a finger on the glowing tile and drag it toward you to continue."
            : "Put a finger on yourself and drag onto the glowing tile to continue.";
    } else if (input === "mouse") {
      const click = w.type === "move" ? "Left-click" : w.type === "take" ? "Right-click" : "Middle-click";
      text = tile === tileFor(w.dir) ? `Use ${click.toLowerCase()} on the glowing tile to continue.` : `${click} the glowing tile to continue.`;
    } else {
      text =
        tile === tileFor(w.dir)
          ? `First press ${w.type === "move" ? "Walk" : level.capacity > 1 ? (w.type === "take" ? "Take" : "Give") : "Warmth"} on the right, then tap the glowing tile.`
          : `${verb} the glowing tile to continue.`;
    }
  }
  refuse(tile, text);
}

// ---------------------------------------------------------------- doing things
function act(kind: Intent | "transfer", dir: Dir): void {
  if (session.won) return;
  // "transfer" is the classic one-warmth button: it takes with an empty stone and gives with a full one
  const type: Intent = kind === "transfer" ? (session.state.carried === 0 ? "take" : "give") : kind;
  const tile = tileFor(dir);
  if (inTutorial()) {
    const w = tutorial!.step.wait;
    if (!(w.kind === "action" && w.type === type && w.dir === dir)) return nudgeTutorial(tile);
  }
  const reason = explainRefusal(level, session.state, { type, dir });
  if (reason) {
    const target = level.neighbors[session.state.player]![dir];
    // pushes and melts are both about the object standing on the target tile
    const thing = session.state.objects.find((o) => o.tile === target)?.type ?? "stove";
    return refuse(tile, refusalText(reason, thing, input));
  }
  if (type === "move") session.move(dir);
  else {
    if (type === "take") session.take(dir);
    else session.give(dir);
    warmthFx(type, tile);
  }
  view.drift(session.lastTrace); // a log floating downstream steps tile by tile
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
  progress.markTutorialSeen(level.id);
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
  if (e.code === "Escape") {
    if (optionsOpen()) closeOptions();
    else if (screen === "game" && introOnly()) dismissTip();
    else if (screen === "game") showMenu();
    else if (screen === "menu") showScreen("splash");
    return;
  }
  if (screen !== "game" || optionsOpen()) return;
  if (introOnly()) {
    // the dialog is open: Enter or Space dismisses it, nothing else acts behind it
    if (e.code === "Enter" || e.code === "Space") {
      e.preventDefault();
      $("tip-ok").click();
    }
    return;
  }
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

// ---------------------------------------------------------------- press, hold and drag
const dragPill = document.createElement("div");
dragPill.className = "dragpill";
overlay.appendChild(dragPill);
interface Press {
  id: number;
  /** "take": pressed a neighbouring tile. "give": pressed the keeper, to drag onto a neighbouring tile. */
  kind: "take" | "give";
  dir: Dir | null;
  tile: number;
  gesture: PressGesture;
  mouse: boolean;
  x0: number;
  y0: number;
  x: number;
  y: number;
  vecs: { dir: Dir; x: number; y: number }[];
}
let press: Press | null = null;

function pressEnd(): void {
  press = null;
  dragPill.classList.remove("show", "take", "give");
}

/**
 * A press went down. On a neighbouring tile: touch tap walks, dragging it toward the keeper takes; the right mouse button
 * clicks to take or drags toward the keeper. On the keeper: dragging onto a neighbouring tile gives it warmth.
 */
function pressStart(e: PointerEvent, tile: number, mouse: boolean): void {
  pressEnd();
  if (session.won || tile < 0) return;
  const dir = dirTo(tile);
  const give = tile === session.state.player;
  if (!give && dir === null) return refuse(tile, TOO_FAR);
  const from = view.tileToClient(session.state.player);
  const vecs: Press["vecs"] = [];
  for (const d of DIRS) {
    const n = level.neighbors[session.state.player]![d]!;
    if (n < 0) continue;
    const p = view.tileToClient(n);
    const l = Math.hypot(p.x - from.x, p.y - from.y) || 1;
    vecs.push({ dir: d, x: (p.x - from.x) / l, y: (p.y - from.y) / l });
  }
  const to = give ? from : view.tileToClient(tile);
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const gesture = new PressGesture({ axis: give ? { x: 1, y: 0 } : { x: (to.x - from.x) / len, y: (to.y - from.y) / len } });
  gesture.down(e.clientX, e.clientY);
  press = { id: e.pointerId, kind: give ? "give" : "take", dir, tile, gesture, mouse, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, vecs };
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* the press still works without capture */
  }
}

function placePill(tile: number): void {
  const p = view.tileToClient(tile);
  dragPill.style.left = `${Math.min(Math.max(p.x, 110), window.innerWidth - 110)}px`;
  dragPill.style.top = `${p.y - 44}px`;
}

/** The finger or right button moved: once it is a drag, show which way it will go. */
function pressMove(e: PointerEvent): void {
  if (!press || e.pointerId !== press.id) return;
  press.gesture.move(e.clientX, e.clientY);
  press.x = e.clientX;
  press.y = e.clientY;
  if (!press.gesture.dragging) return;
  if (press.kind === "give") {
    const dir = dragDirection(press.x - press.x0, press.y - press.y0, press.vecs);
    const target = dir === null ? -1 : level.neighbors[session.state.player]![dir]!;
    dragPill.textContent = dir === null ? "Drag from yourself onto a tile to give it warmth" : "Release to give";
    dragPill.className = `dragpill show ${dir === null ? "" : "give"}`;
    placePill(target >= 0 ? target : press.tile);
    return;
  }
  const intent = press.gesture.dragIntent;
  dragPill.textContent = intent === "take" ? "Release to take" : "Drag the tile toward you to take its warmth";
  dragPill.className = `dragpill show ${intent ?? ""}`;
  placePill(press.tile);
}

function bindCanvas(c: HTMLCanvasElement): void {
  c.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const tile = view.pickTile(e.clientX, e.clientY);
    view.setHover(tile >= 0 && dirTo(tile) !== null ? tile : -1, false);
  });
  c.addEventListener("pointerleave", () => view.setHover(-1));
  c.addEventListener("pointerdown", (e) => {
    const mouse = e.pointerType === "mouse";
    setInput(mouse ? "mouse" : touchInput());
    const tile = view.pickTile(e.clientX, e.clientY);
    if (!mouse && input === "hold") return pressStart(e, tile, false);
    if (mouse && e.button === 2) return pressStart(e, tile, true);
    const action = mouse ? mouseAction(e.button) : pointerAction(e.button, mode);
    if (!action) return;
    if (tile < 0) return;
    const dir = dirTo(tile);
    if (tile === session.state.player) return refuse(tile, SELF_TILE);
    if (dir === null) return refuse(tile, TOO_FAR);
    act(action, dir);
  });
  c.addEventListener("pointermove", pressMove);
  const lift = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return;
    const was = press;
    const result = was.gesture.up();
    pressEnd();
    if (was.kind === "give") {
      if (!was.gesture.dragging) return void refuse(was.tile, SELF_TILE); // a press on yourself that went nowhere: explain
      const dir = dragDirection(was.x - was.x0, was.y - was.y0, was.vecs);
      if (dir === null) return;
      navigator.vibrate?.(12);
      act("give", dir);
      return;
    }
    if (!result || was.dir === null) return;
    if (result.kind === "tap") act(was.mouse ? "take" : "move", was.dir);
    else {
      navigator.vibrate?.(12);
      act(result.intent, was.dir);
    }
  };
  c.addEventListener("pointerup", lift);
  c.addEventListener("pointercancel", () => pressEnd());
  c.addEventListener("contextmenu", (e) => e.preventDefault());
  // a middle click would start the browser's autoscroll
  c.addEventListener("mousedown", (e) => {
    if (e.button === 1) e.preventDefault();
  });
  c.addEventListener("auxclick", (e) => e.preventDefault());
}

// ---------------------------------------------------------------- switching level
/** Build the board for level i. The old canvas is replaced, so its WebGL context cannot leak. */
function openLevel(i: number): void {
  index = i;
  level = LEVELS[i]!;
  // ?test&capacity=2 lets the browser check exercise a bigger warmstone on the existing levels
  const cap = Number(params.get("capacity"));
  if (params.has("test") && cap >= 1 && cap <= 3) level = { ...level, capacity: cap };
  progress.lastLevel = i;
  music.setTrack(`${import.meta.env.BASE_URL}assets/${trackFor(level.season)}`);
  setBackdrop(level.season);
  showScreen("game");
  session = new Session(level);
  mode = "walk";
  notice = null;
  bubble = null;
  winRecorded = false;
  bubbleEl.classList.remove("show");
  const first = level.initial.objects[0]!.type;
  tags.stove.textContent = first === "crate" ? "Crate" : "Stove";
  tags.stove.classList.toggle("crate", first === "crate");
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
  tutorial = steps && !progress.tutorialSeen(level.id) ? new Tutorial(steps) : null;
  fitBoard();
  refresh();
}

$("mode-walk").addEventListener("click", () => setMode("walk"));
$("mode-warmth").addEventListener("click", () => setMode("warmth"));
$("mode-take").addEventListener("click", () => setMode("take"));
$("mode-give").addEventListener("click", () => setMode("give"));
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
$("help-btn").addEventListener("click", startTutorial);
$("coach-next").addEventListener("click", () => {
  if (!tutorial || !tutorial.onNext()) return;
  if (tutorial.done) endTutorial(false);
  else refresh();
});
$("coach-skip").addEventListener("click", () => endTutorial(true));
$("tip-ok").addEventListener("click", () => {
  if (!tipFresh()) $("coach-next").click();
});
$("tip-skip").addEventListener("click", () => {
  if (!tipFresh()) endTutorial(true);
});

/** Escape on the dialog: a single card is just read; a longer tutorial is skipped. */
function dismissTip(): void {
  if (tutorial && tutorial.steps.length > 1 && tutorial.index < tutorial.steps.length - 1) endTutorial(true);
  else $("tip-ok").click();
}

/** Hide the info panels (level card, hints, mouse help) and keep only the buttons. Tutorials still show. */
function setInfoHidden(hidden: boolean): void {
  document.body.classList.toggle("noinfo", hidden);
  const btn = $("info-btn");
  btn.setAttribute("aria-pressed", String(hidden));
  btn.setAttribute("aria-label", hidden ? "Show info panels" : "Hide info panels");
  btn.title = hidden ? "Show info" : "Hide info";
  btn.textContent = hidden ? "Show info" : "Hide info";
  progress.infoHidden = hidden;
  fitBoard();
}
$("info-btn").addEventListener("click", () => setInfoHidden(!document.body.classList.contains("noinfo")));
setInfoHidden(progress.infoHidden);

/** Keep the board clear of the HUD: fit it between the left column and the buttons. */
function fitBoard(): void {
  if (screen !== "game") return; // the panels are hidden elsewhere, so there is nothing to measure
  const gap = 10;
  const left = $("left").getBoundingClientRect().right + gap;
  const right = window.innerWidth - $("controls").getBoundingClientRect().left + gap;
  view?.setInsets({ left, right, top: 0, bottom: 0 });
}
window.addEventListener("resize", () => {
  fitBoard();
  if (introOnly()) placeTip();
});
window.addEventListener("orientationchange", fitBoard);

// pointer type decides the controls even before the first click on the board
window.addEventListener(
  "pointerdown",
  (e) => {
    music.unlock();
    setInput(e.pointerType === "mouse" ? "mouse" : touchInput());
  },
  true,
);

/** Keep the markers glued to the tiles and characters, which move and rescale. */
function layout(): void {
  if (screen !== "game") return void requestAnimationFrame(layout);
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
    ready: () => ready.value,
    screen: () => screen,
    levelId: () => level.id,
    self: () => view.tileToClient(session.state.player),
    onLog: () => session.state.objects.some((o) => o.type === "log" && o.tile === session.state.player),
    tiles: () => level.coords.map((_, i) => view.tileToClient(i)),
    neighbor: (dir: Dir) => {
      const t = tileFor(dir);
      return t < 0 ? null : view.tileToClient(t);
    },
  };
}

// ---------------------------------------------------------------- level menu
function showMenu(): void {
  renderMenu();
  showScreen("menu");
}

function renderMenu(): void {
  const host = $("chapters");
  host.textContent = "";
  for (const chapter of CHAPTERS) {
    const sec = document.createElement("section");
    sec.className = `chapter${chapter.soon ? " soon" : ""}`;
    const h = document.createElement("h3");
    h.textContent = `${chapter.name}${chapter.soon ? " · coming soon" : ""}`;
    const blurb = document.createElement("p");
    blurb.className = "blurb";
    blurb.textContent = chapter.blurb;
    sec.append(h, blurb);
    const grid = document.createElement("div");
    grid.className = "levels";
    for (const id of chapter.levels) {
      const i = LEVEL_DEFS.findIndex((d) => d.id === id);
      const def = LEVEL_DEFS[i]!;
      const open = progress.isUnlocked(i);
      const best = progress.best(i);
      const perfect = best !== null && def.par !== undefined && best <= def.par;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lvl";
      b.dataset.index = String(i);
      b.disabled = !open;
      if (best !== null) b.classList.add("done");
      if (perfect) b.classList.add("star");
      if (open && i === progress.lastLevel) b.classList.add("current");
      const num = document.createElement("b");
      num.textContent = open ? String(i + 1) : "🔒";
      const name = document.createElement("span");
      name.className = "nm";
      name.textContent = def.name;
      const sub = document.createElement("small");
      sub.textContent = !open
        ? `Finish level ${i} to open`
        : best === null
          ? `New · shortest ${def.par ?? "?"} moves`
          : `${perfect ? "★★ Perfect" : "★☆ Solved"} · best ${best} · shortest ${def.par ?? "?"}`;
      b.append(num, name, sub);
      b.addEventListener("click", () => openLevel(i));
      grid.append(b);
    }
    sec.append(grid);
    host.append(sec);
  }
}

// ---------------------------------------------------------------- options
const optionsEl = $("options");
const optionsOpen = (): boolean => optionsEl.classList.contains("show");
let resetArmed = 0;

function paintOptions(): void {
  const m = $("opt-music");
  m.textContent = music.on ? "On" : "Off";
  m.setAttribute("aria-pressed", String(music.on));
  ($("opt-volume") as HTMLInputElement).value = String(Math.round(progress.volume * 100));
  $("opt-touch").textContent = progress.touchScheme === "hold" ? "Tap + drag" : "Walk/Warmth buttons";
  const r = $("opt-reset");
  r.classList.toggle("armed", resetArmed !== 0);
  r.textContent = resetArmed !== 0 ? "Tap again to erase" : "Erase";
}
function openOptions(): void {
  resetArmed = 0;
  paintOptions();
  optionsEl.classList.add("show");
}
function closeOptions(): void {
  window.clearTimeout(resetArmed);
  resetArmed = 0;
  optionsEl.classList.remove("show");
}
$("btn-options").addEventListener("click", openOptions);
$("menu-options").addEventListener("click", openOptions);
$("splash-options").addEventListener("click", openOptions);
$("opt-close").addEventListener("click", closeOptions);
optionsEl.addEventListener("pointerdown", (e) => {
  if (e.target === optionsEl) closeOptions(); // a tap outside the card closes it
});
$("opt-music").addEventListener("click", () => {
  music.toggle();
  paintMusic();
  paintOptions();
});
$("opt-volume").addEventListener("input", (e) => {
  const v = Number((e.target as HTMLInputElement).value) / 100;
  progress.volume = v;
  music.setVolume(v);
});
$("opt-touch").addEventListener("click", () => {
  progress.touchScheme = progress.touchScheme === "hold" ? "buttons" : "hold";
  if (input !== "mouse") setInput(touchInput());
  paintOptions();
});
$("opt-tutorials").addEventListener("click", () => {
  progress.resetTutorials();
  const b = $("opt-tutorials");
  b.textContent = "Will show again ✓";
  window.setTimeout(() => (b.textContent = "Show again"), 1800);
});
$("opt-reset").addEventListener("click", () => {
  if (resetArmed === 0) {
    resetArmed = window.setTimeout(() => {
      resetArmed = 0;
      paintOptions();
    }, 4000);
    paintOptions();
    return;
  }
  window.clearTimeout(resetArmed);
  resetArmed = 0;
  progress.reset();
  paintOptions();
  $("opt-reset").textContent = "Erased ✓";
  renderMenu();
});

$("splash-play").addEventListener("click", showMenu);
$("menu-back").addEventListener("click", () => showScreen("splash"));
$("btn-menu").addEventListener("click", showMenu);
$("win-menu").addEventListener("click", showMenu);

// ---------------------------------------------------------------- installable app (PWA)
interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
let installPrompt: InstallPrompt | null = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); // keep it for the Install button in the options
  installPrompt = e as InstallPrompt;
  $("opt-install-row").hidden = false;
});
window.addEventListener("appinstalled", () => {
  installPrompt = null;
  $("opt-install-row").hidden = true;
});
$("opt-install").addEventListener("click", async () => {
  if (!installPrompt) return;
  const p = installPrompt;
  installPrompt = null;
  $("opt-install-row").hidden = true;
  await p.prompt();
  await p.userChoice.catch(() => undefined);
});

// The service worker makes the game work offline. Not in dev or in the browser check (?test), so those stay predictable.
if ("serviceWorker" in navigator && import.meta.env.PROD && !params.has("test")) {
  navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`)
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => {
      // the first visit loaded everything before the worker took over: ask it to keep a copy of those files
      const urls = performance.getEntriesByType("resource").map((r) => r.name);
      reg.active?.postMessage({ type: "warm", urls: [...urls, new URL("assets/music_winter.mp3", location.href).href] });
    })
    .catch(() => undefined);
}

document.body.dataset.input = input;
ready.value = true;
if (direct) openLevel(requested - 1);
requestAnimationFrame(layout);
