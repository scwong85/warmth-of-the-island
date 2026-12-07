import type { Refusal } from "../rules/game.ts";
import type { Input } from "./pointer.ts";

/** How to take or give with the controls the player is using right now, so a refusal can name the other control. */
export function howTo(what: "take" | "give", input: Input): string {
  if (what === "take") {
    return input === "mouse"
      ? "right-click a tile, or drag toward you with the right button"
      : input === "hold"
        ? "drag a tile toward you"
        : "press Take, then tap a tile";
  }
  return input === "mouse"
    ? "middle-click a tile, or right-drag from yourself onto it"
    : input === "hold"
      ? "drag from yourself onto a tile"
      : "press Give, then tap a tile";
}

/** What the player reads when an action is refused. Every sentence says what to do instead. */
export function refusalText(reason: Refusal, thing = "stove", input: Input = "touch"): string {
  const the = `The ${thing}`;
  const heavy = thing === "stove";
  const texts: Record<Refusal, string> = {
    no_tile: "There is no tile that way. That is the edge of the map.",
    sink_player: `Open water cannot hold you. Freeze it first by taking its warmth: ${howTo("take", input)}.`,
    push_edge: `${the} cannot go that way: there is no ice or land behind it.`,
    push_blocked: `Something is already behind the ${thing}.`,
    push_thin: heavy
      ? "Thin ice is too weak for the heavy stove. Take warmth from it so it freezes thick."
      : "Thin ice should hold a crate. Take warmth from it if it still will not.",
    push_water: `${the} would sink in open water. Freeze that tile first by taking its warmth.`,
    stone_full: `Your warmstone is full. Give its warmth to another tile first: ${howTo("give", input)}.`,
    stone_empty: `Your warmstone is empty. Take warmth from a tile first: ${howTo("take", input)}.`,
    not_water: "Land has no warmth to move. Use an ice or water tile.",
    hearth_take: "A hearth keeps the warmth you give it. Take warmth from ice or water instead.",
    hearth_lit: "The hearth is already lit. Keep your warmth for something else.",
    take_min: "This ice is already as thick as it gets. There is no warmth left to take.",
    give_max: "This tile is already open water. It cannot take any more warmth.",
    melt_object: `${the} is standing on this ice. Warming it would melt it.`,
    rock: "A boulder blocks that tile. Walk around it.",
    gate_closed: "The gate is shut. Cover every stone plate with an object and light every hearth to open it.",
    push_rock: `A boulder is behind the ${thing}. It cannot go that way.`,
    push_gate: `The gate behind the ${thing} is shut. Open it by pressing every plate and lighting every hearth first.`,
    gate_closes: `Moving the ${thing} off its plate would shut the gate on whatever is standing in it.`,
    thaw_take: "The sun stone keeps the warmth you give it. Take warmth from ice or water instead.",
    thaw_lit: "Spring has already come. Keep your warmth for something else.",
    thaw_sinks: `The thaw would warm every pond and sink someone. Move the ${thing} and yourself onto land or thick ice first.`,
    snow_wall: `Snow blocks the way. Give it warmth to melt it to slush: ${howTo("give", input)}.`,
    push_snow: `A wall of snow is behind the ${thing}. Give the snow warmth to melt it first.`,
    rotten_thick: "Rotten ice can't freeze thick. It will hold you and a crate, never the stove.",
    seed_take: "A seed keeps the warmth you give it. Take warmth from ice or water instead.",
    seed_blocked: `The ${thing} is standing on the seed. Move it off before the seed can sprout.`,
    seed_grown: "This seed has already grown into a shrub. Keep your warmth for something else.",
    shrub: "A shrub blocks that tile. Walk around it.",
    push_shrub: `A shrub is behind the ${thing}. It cannot go that way.`,
    mud_stuck: `${the} is stuck in soft mud. Freeze the mud by taking its warmth to free it.`,
    mud_soft: "This mud is already soft. It cannot take any more warmth.",
    log_floating: `A floating log is behind the ${thing}. Nothing goes onto a log; freeze the water under it first to move it.`,
    seal_land: "The seal pup only swims in open water. Melt the tile first by giving it warmth.",
    seal_freeze: "The seal pup is swimming here. Freezing this water would trap it; push the pup on first.",
    unstable: "That would leave something with nothing to stand on.",
  };
  return texts[reason];
}

export const REFUSAL_TEXT: Record<Refusal, string> = Object.fromEntries(
  (["no_tile","sink_player","push_edge","push_blocked","push_thin","push_water","stone_full","stone_empty","not_water","hearth_take","hearth_lit","take_min","give_max","melt_object","rock","gate_closed","push_rock","push_gate","gate_closes","thaw_take","thaw_lit","thaw_sinks","snow_wall","push_snow","rotten_thick","seed_take","seed_blocked","seed_grown","shrub","push_shrub","mud_stuck","mud_soft","log_floating","seal_land","seal_freeze","unstable"] as Refusal[])
    .map((r) => [r, refusalText(r)]),
) as Record<Refusal, string>;

export const TOO_FAR = "Too far. You can only reach the six tiles around you.";

export const SELF_TILE = "You cannot take or give warmth on the tile you are standing on. Pick a tile next to you.";
