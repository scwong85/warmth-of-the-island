import type { Refusal } from "../rules/game.ts";

/** What the player reads when an action is refused. Every sentence says what to do instead. */
export const REFUSAL_TEXT: Record<Refusal, string> = {
  no_tile: "There is no tile that way. That is the edge of the map.",
  sink_player: "Open water cannot hold you. Take warmth from it to freeze it first.",
  push_edge: "The stove cannot go that way: there is no ice or land behind it.",
  push_blocked: "Something is already behind the stove.",
  push_thin: "Thin ice is too weak for the heavy stove. Take warmth from it so it freezes thick.",
  push_water: "The stove would sink in open water. Freeze that tile first by taking its warmth.",
  stone_full: "Your warmstone is full. Give its warmth to another tile first.",
  stone_empty: "Your warmstone is empty. Take warmth from a tile first.",
  not_water: "Land has no warmth to move. Use an ice or water tile.",
  take_min: "This ice is already as thick as it gets. There is no warmth left to take.",
  give_max: "This tile is already open water. It cannot take any more warmth.",
  melt_stove: "The stove is standing on this ice. Warming it would melt it.",
  unstable: "That would leave something with nothing to stand on.",
};

export const TOO_FAR = "Too far. You can only reach the six tiles around you.";

export const SELF_TILE = "You cannot take or give warmth on the tile you are standing on. Pick a tile next to you.";
