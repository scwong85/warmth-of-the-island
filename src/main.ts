import level1Def from "../levels/level1.json";
import { DIRS, type Dir } from "./rules/hex.ts";
import { loadLevel } from "./rules/game.ts";
import type { LevelDef } from "./rules/types.ts";
import { BoardView } from "./render/board.ts";
import { interpretKey } from "./ui/keys.ts";
import { Session } from "./ui/session.ts";

const level = loadLevel(level1Def as LevelDef);
const session = new Session(level);
const canvas = document.getElementById("board") as HTMLCanvasElement;
const view = new BoardView(canvas, level);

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
  ($("undo") as HTMLButtonElement).disabled = session.moves === 0;
  ($("restart") as HTMLButtonElement).disabled = session.moves === 0;
  $("win-moves").textContent = String(session.moves);
  $("win").classList.toggle("show", session.won);
}

function act(kind: "move" | "transfer", dir: Dir): void {
  const ok = kind === "move" ? session.move(dir) : session.transfer(dir);
  if (ok) refresh();
  else say(session.won ? "Level complete" : "Can't do that");
}

function undo(): void {
  if (session.undo()) refresh();
}

function restart(): void {
  if (session.restart()) refresh();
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

/** Direction from the player to a clicked tile, if it is a neighbour. */
function dirTo(tile: number): Dir | null {
  const d = DIRS.find((dir) => level.neighbors[session.state.player]![dir] === tile);
  return d === undefined ? null : d;
}

canvas.addEventListener("pointermove", (e) => {
  const tile = view.pickTile(e.clientX, e.clientY);
  view.setHover(tile >= 0 && dirTo(tile) !== null ? tile : -1);
});
canvas.addEventListener("pointerleave", () => view.setHover(-1));
canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 && e.button !== 2) return;
  const tile = view.pickTile(e.clientX, e.clientY);
  if (tile < 0) return;
  const dir = dirTo(tile);
  if (dir === null) return say("Too far away");
  act(e.button === 0 ? "move" : "transfer", dir);
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

$("undo").addEventListener("click", undo);
$("restart").addEventListener("click", restart);
$("win-undo").addEventListener("click", undo);
$("win-restart").addEventListener("click", restart);

refresh();
