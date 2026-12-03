import level1Def from "../levels/level1.json";
import { DIRS, type Dir } from "./rules/hex.ts";
import { loadLevel } from "./rules/game.ts";
import type { LevelDef } from "./rules/types.ts";
import { BoardView } from "./render/board.ts";
import { loadAssets } from "./render/assets.ts";
import { interpretKey } from "./ui/keys.ts";
import { pointerAction, toggleMode, type Mode } from "./ui/pointer.ts";
import { Session } from "./ui/session.ts";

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
let mode: Mode = "walk";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const statusEl = $("status");
let statusTimer = 0;

function say(text: string): void {
  statusEl.textContent = text;
  statusEl.classList.add("show");
  window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => statusEl.classList.remove("show"), 1400);
}

function refresh(): void {
  view.update(session.state);
  $("level-name").textContent = level.name;
  $("moves").textContent = String(session.moves);
  const full = session.state.carried === 1;
  $("stone").classList.toggle("full", full);
  $("stone-text").textContent = full ? "Warmstone full" : "Warmstone empty";
  const warmth = mode === "warmth";
  $("mode").classList.toggle("warmth", warmth);
  $("mode").setAttribute("aria-pressed", String(warmth));
  $("mode-name").textContent = warmth ? (full ? "Give warmth" : "Take warmth") : "Walk";
  ($("undo") as HTMLButtonElement).disabled = session.moves === 0;
  ($("restart") as HTMLButtonElement).disabled = session.moves === 0;
  $("win-moves").textContent = String(session.moves);
  $("win").classList.toggle("show", session.won);
}

function hideIntro(): void {
  $("intro").classList.remove("show");
}

function act(kind: "move" | "transfer", dir: Dir): void {
  const ok = kind === "move" ? session.move(dir) : session.transfer(dir);
  if (ok) {
    hideIntro();
    refresh();
  } else say(session.won ? "Level complete" : "Can't do that");
}

function undo(): void {
  if (session.undo()) refresh();
}

function restart(): void {
  if (session.restart()) refresh();
}

function setMode(next: Mode): void {
  mode = next;
  view.setHover(-1);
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
  if (dir === null) return say("Too far away");
  act(action, dir);
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

$("mode").addEventListener("click", () => setMode(toggleMode(mode)));
$("undo").addEventListener("click", undo);
$("restart").addEventListener("click", restart);
$("win-undo").addEventListener("click", undo);
$("win-restart").addEventListener("click", restart);
$("help-btn").addEventListener("click", () => $("intro").classList.add("show"));
$("intro-ok").addEventListener("click", hideIntro);

/** Keep the board clear of the HUD: fit it between the info panel and the buttons. */
function fitBoard(): void {
  const gap = 10;
  const left = $("top").getBoundingClientRect().right + gap;
  const right = window.innerWidth - $("controls").getBoundingClientRect().left + gap;
  view.setInsets({ left, right, top: 0, bottom: 0 });
}
window.addEventListener("resize", fitBoard);
window.addEventListener("orientationchange", fitBoard);

// Test hook for the Playwright check (?test): where tiles are on screen.
if (new URLSearchParams(location.search).has("test")) {
  (window as unknown as Record<string, unknown>).__game = {
    tiles: () => level.coords.map((_, i) => view.tileToClient(i)),
    neighbor: (dir: Dir) => {
      const t = level.neighbors[session.state.player]![dir]!;
      return t < 0 ? null : view.tileToClient(t);
    },
  };
}

refresh();
fitBoard();
$("intro").classList.add("show");
