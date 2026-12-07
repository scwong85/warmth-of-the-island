import type { Dir } from "../rules/hex.ts";
import type { Input, Mode } from "./pointer.ts";

/** What a step points at. Tile guides are a direction from where the keeper stands. */
export type Guide =
  | { kind: "keeper" }
  | { kind: "stove" }
  | { kind: "goal" }
  | { kind: "tile"; dir: Dir }
  | { kind: "mode"; mode: Mode };

export type Wait =
  | { kind: "ack" } // press Next
  | { kind: "mode"; mode: Mode } // press the Walk or Warmth button
  | { kind: "action"; type: "move" | "take" | "give"; dir: Dir };

export interface TutorialStep {
  title: string;
  text: string;
  guides: Guide[];
  wait: Wait;
}

/**
 * Level 1 tutorial. The three action steps are real moves on the real board, chosen so the
 * level is still winnable afterwards (tests/tutorial.test.ts checks this with the solver).
 * Keeper starts at (0,1), the stove at (0,0), the three strait tiles are to the east.
 */
export const LEVEL1_TUTORIAL: TutorialStep[] = [
  {
    title: "This is you",
    text: "You are the island keeper, the one in the orange coat. You can move to the tiles around you.",
    guides: [{ kind: "keeper" }],
    wait: { kind: "ack" },
  },
  {
    title: "Your job",
    text: "Grandmother needs her iron stove at her cottage. Push it onto the gold ring on the far shore.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
  {
    title: "The problem",
    text: "The stove is heavy. Land and thick ice hold it. Light-blue thin ice holds only you, and dark water holds nothing.",
    guides: [],
    wait: { kind: "ack" },
  },
  {
    title: "Walk",
    text: "To move, tap a tile next to you. Tap the glowing tile to step onto the thin ice.",
    guides: [{ kind: "tile", dir: 0 }],
    wait: { kind: "action", type: "move", dir: 0 },
  },
  {
    title: "Switch to Warmth",
    text: "You carry a warmstone that can hold warmth. Press Warmth to use it instead of walking.",
    guides: [{ kind: "mode", mode: "warmth" }],
    wait: { kind: "mode", mode: "warmth" },
  },
  {
    title: "Take warmth",
    text: "Tap the glowing tile to take its warmth. A colder tile freezes into thick ice that can carry the stove.",
    guides: [{ kind: "tile", dir: 2 }],
    wait: { kind: "action", type: "take", dir: 2 },
  },
  {
    title: "Give warmth",
    text: "Your stone is full. Tap the glowing tile to give the warmth away. It melts into water. Warmth is only moved, never made.",
    guides: [{ kind: "tile", dir: 4 }],
    wait: { kind: "action", type: "give", dir: 4 },
  },
  {
    title: "Your turn",
    text: "Freeze the other two strait tiles the same way: take warmth from each, give it to the water. Then walk into the stove to push it across. Undo is always there.",
    guides: [],
    wait: { kind: "ack" },
  },
];

/** Same lesson for a mouse: no Warmth button, so clicks do the choosing. */
export const LEVEL1_TUTORIAL_MOUSE: TutorialStep[] = LEVEL1_TUTORIAL.filter((s) => s.wait.kind !== "mode").map((s) => {
  switch (s.title) {
    case "Walk":
      return { ...s, text: "To move, left-click a tile next to you. Left-click the glowing tile to step onto the thin ice." };
    case "Take warmth":
      return {
        ...s,
        text: "You carry a warmstone. Right-click the glowing tile to take its warmth (or hold the right button and drag toward you). A colder tile freezes into thick ice that can carry the stove.",
      };
    case "Give warmth":
      return {
        ...s,
        text: "Your stone is full. Middle-click the glowing tile to give the warmth away (or hold the right button and drag from yourself onto it). It melts into water. Warmth is only moved, never made.",
      };
    case "Your turn":
      return {
        ...s,
        text: "Freeze the other two strait tiles the same way: right-click to take warmth from each, middle-click to give it to the water. Left-click the stove to push it across. Undo is always there.",
      };
    default:
      return s;
  }
});

/** Level 2 has no new controls, only a new idea, so it gets one short note. */
export const LEVEL2_INTRO: TutorialStep[] = [
  {
    title: "A longer crossing",
    text: "The stove must turn the corner at the pier. You will not have enough warmth to freeze every tile at once, so plan where it goes. Thin ice holds you, so you can walk ahead.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Level 3 brings in the crate: light, so thin ice carries it. */
export const LEVEL3_INTRO: TutorialStep[] = [
  {
    title: "A light crate",
    text: "Crates are light: thin ice carries them, but open water still sinks them. Push the crate to the gold ring and freeze only what you must.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Level 4 has two goals: each load needs its own ring. */
export const LEVEL4_INTRO: TutorialStep[] = [
  {
    title: "Two loads, two rings",
    text: "The stove and the crate each have a gold ring. The level is won only when both are on their rings. The stove still needs thick ice.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Level 7 brings in boulders, which block every walk and push. */
export const LEVEL7_INTRO: TutorialStep[] = [
  {
    title: "Boulders in the way",
    text: "Boulders cannot be walked through or pushed. A push only goes straight, so to turn a load around a corner, walk round it first and push from the other side.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Level 8 brings in the plate and the gate. */
export const LEVEL8_INTRO: TutorialStep[] = [
  {
    title: "The stone plate",
    text: "A shut gate guards the stove's ring. Push the crate onto the stone plate and the gate opens, but only while the plate stays covered. The crate must end on the plate.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Touch with tap and drag: no Warmth button, so dragging in or out does the choosing. */
export const LEVEL1_TUTORIAL_HOLD: TutorialStep[] = LEVEL1_TUTORIAL.filter((s) => s.wait.kind !== "mode").map((s) => {
  switch (s.title) {
    case "Take warmth":
      return {
        ...s,
        text: "You carry a warmstone. Put a finger on the glowing tile and drag it toward you to take its warmth. A colder tile freezes into thick ice that can carry the stove.",
      };
    case "Give warmth":
      return {
        ...s,
        text: "Your stone is full. Put a finger on yourself and drag onto the glowing tile to give the warmth away. It melts into water. Warmth is only moved, never made.",
      };
    case "Your turn":
      return {
        ...s,
        text: "Freeze the other two strait tiles the same way: drag a tile toward you to take its warmth, drag from yourself onto another to give it to the water. Tap the stove to push it across. Undo is always there.",
      };
    default:
      return s;
  }
});

/** Level 14 brings in the hearth: a cold tile that only takes warmth and opens the gate once lit. */
export const LEVEL14_INTRO: TutorialStep[] = [
  {
    title: "A cold hearth",
    text: "The gate stays shut until the hearth is lit. Give the hearth one warmth and it burns for good. It keeps what you give it, so you cannot take warmth back out of it.",
    guides: [{ kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Level 26 brings in the deep pond: a bigger store of warmth, in either direction. */
export const LEVEL26_INTRO: TutorialStep[] = [
  {
    title: "Deep pond",
    text: "A ringed pond is deep: it can give up to three warmth, or take up to three. Use the big pond to hold warmth your stone cannot carry. The pips show how much it holds.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Level 31 (eleventh in play order) brings in slick ice: a pushed load keeps sliding until something stops it. */
export const LEVEL31_INTRO: TutorialStep[] = [
  {
    title: "Slick ice",
    text: "Polished ice is solid, but a load pushed onto it keeps sliding until something stops it: a boulder, another load, open water or the shore. You walk on it normally.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Level 12 has no scripted moves: it says that a bigger stone saves trips, because two tiles can be frozen before warmth is put down. */
export const LEVEL12_INTRO: TutorialStep[] = [
  {
    title: "Carry two",
    text: "The pools that take warmth are far away. Freeze two tiles before you walk over to put the warmth down, and you save a long trip every time.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/**
 * Level 11 brings in the stone that holds two. The scripted moves are the start of its shortest
 * solution: walk to the strait, take warmth from the first tile, step onto it, take from the next.
 * No warmth is ever given away, which one unit could not do. Classic touch needs the Take and Walk buttons.
 */
const LEVEL11_ACTIONS: ["move" | "take", Dir][] = [["move", 5], ["move", 0], ["move", 1], ["take", 0], ["move", 0], ["take", 0]];
export function level11Tutorial(input: Input): TutorialStep[] {
  const takeText: Record<Input, string> = {
    mouse: "Right-click the glowing tile to take its warmth. It freezes thick.",
    hold: "Drag the glowing tile toward you to take its warmth. It freezes thick.",
    touch: "Tap the glowing tile to take its warmth. It freezes thick.",
  };
  const steps: TutorialStep[] = [
    {
      title: "A bigger stone",
      text: "Your warmstone now holds two warmth. Take from two tiles without giving any away, and you can freeze two tiles before you ever put warmth down.",
      guides: [{ kind: "keeper" }],
      wait: { kind: "ack" },
    },
  ];
  let prev: "move" | "take" = "move";
  for (const [type, dir] of LEVEL11_ACTIONS) {
    if (input === "touch" && type !== prev) {
      const mode = type === "take" ? "take" : "walk";
      steps.push({
        title: type === "take" ? "Press Take" : "Press Walk",
        text: type === "take" ? "Take and Give are separate buttons now. Press Take on the right." : "Press Walk on the right to move again.",
        guides: [{ kind: "mode", mode }],
        wait: { kind: "mode", mode },
      });
    }
    steps.push(
      type === "move"
        ? { title: "Walk", text: "Walk to the glowing tile.", guides: [{ kind: "tile", dir }], wait: { kind: "action", type, dir } }
        : { title: "Take warmth", text: takeText[input], guides: [{ kind: "tile", dir }], wait: { kind: "action", type, dir } },
    );
    prev = type;
  }
  steps.push({
    title: "Two in the stone",
    text: "The stone shows 2 of 2. Both tiles are thick ice now. Walk back, push the stove across, and watch the glow around you.",
    guides: [],
    wait: { kind: "ack" },
  });
  return steps;
}

/**
 * Spring 1 brings in the snowbank. The scripted moves are the start of its shortest solution: walk to the
 * thin ice the stove must cross, take its warmth (it freezes thick), walk to the snow wall and give the warmth
 * to it (it melts to slush you can walk through). Classic touch needs the Warmth and Walk buttons.
 */
const SPRING1_ACTIONS: ["move" | "take" | "give", Dir][] = [["move", 3], ["move", 3], ["take", 3], ["move", 2], ["move", 3], ["give", 3]];
export function spring1Tutorial(input: Input): TutorialStep[] {
  const takeText: Record<Input, string> = {
    mouse: "The stove must cross this thin ice. Right-click it to take its warmth: it freezes thick.",
    hold: "The stove must cross this thin ice. Drag it toward you to take its warmth: it freezes thick.",
    touch: "The stove must cross this thin ice. Tap it to take its warmth: it freezes thick.",
  };
  const giveText: Record<Input, string> = {
    mouse: "Middle-click the snow wall to give it the warmth. It melts to slush, which holds you like thin ice.",
    hold: "Drag from yourself onto the snow wall to give it the warmth. It melts to slush, which holds you like thin ice.",
    touch: "Tap the snow wall to give it the warmth. It melts to slush, which holds you like thin ice.",
  };
  const steps: TutorialStep[] = [
    {
      title: "Spring is coming",
      text: "The ice is going out and the wind has piled the snow into banks. Grandmother's stove still has to cross the strait before the thaw.",
      guides: [{ kind: "stove" }, { kind: "goal" }],
      wait: { kind: "ack" },
    },
    {
      title: "A wall of snow",
      text: "A deep snowbank is a wall: nobody gets through. Give it one warmth and it slumps to slush. Give it more and it is meltwater.",
      guides: [],
      wait: { kind: "ack" },
    },
  ];
  let prev: "move" | "take" | "give" = "move";
  for (const [type, dir] of SPRING1_ACTIONS) {
    if (input === "touch" && (type === "move") !== (prev === "move")) {
      const mode = type === "move" ? "walk" : "warmth";
      steps.push({
        title: type === "move" ? "Press Walk" : "Press Warmth",
        text: type === "move" ? "Press Walk to move again." : "Press Warmth to use your warmstone.",
        guides: [{ kind: "mode", mode }],
        wait: { kind: "mode", mode },
      });
    }
    steps.push(
      type === "move"
        ? { title: "Walk", text: "Walk to the glowing tile.", guides: [{ kind: "tile", dir }], wait: { kind: "action", type, dir } }
        : type === "take"
          ? { title: "Take warmth", text: takeText[input], guides: [{ kind: "tile", dir }], wait: { kind: "action", type, dir } }
          : { title: "Melt the wall", text: giveText[input], guides: [{ kind: "tile", dir }], wait: { kind: "action", type, dir } },
    );
    prev = type;
  }
  steps.push({
    title: "Your turn",
    text: "One warmth did two jobs: the ice is thick and the wall is slush. Walk through, get behind the stove and push it home.",
    guides: [],
    wait: { kind: "ack" },
  });
  return steps;
}

/** Spring 2 brings in the sun stone. */
export const SPRING2_INTRO: TutorialStep[] = [
  {
    title: "The sun stone",
    text: "Give the sun stone warmth and spring comes: every bank, pond and patch of ice is one warmer for good. Banks turn to slush, but thick ice turns thin. Bring the stove across first.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Spring 3 brings in rotten ice. */
export const SPRING3_INTRO: TutorialStep[] = [
  {
    title: "Rotten ice",
    text: "Grey rotten ice is never thick: you cannot take its warmth. It holds you and the crate, never the stove. Give it warmth and it opens to water.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Spring 16 brings in the seed. */
export const SPRING16_INTRO: TutorialStep[] = [
  {
    title: "The seed",
    text: "A seed is cold ground that keeps the warmth you give it. When it warms up it grows a shrub that blocks for good. Grow one where the stove must stop.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Spring 18 brings in soft mud. */
export const SPRING18_INTRO: TutorialStep[] = [
  {
    title: "Soft mud",
    text: "Mud carries everything, but a load in soft mud cannot be pushed. Take the mud's warmth to freeze it. That needs room in your stone, so spend some warmth first.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Spring 22 brings in the seal pup (S4). */
export const SPRING22_INTRO: TutorialStep[] = [
  {
    title: "The seal pup",
    text: "The pup only swims in open water. Walk into it and it swims one tile on while you stay put. Melt its way, but keep ice to stand on beside it.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Spring 25 brings in the sluice (S4). */
export const SPRING25_INTRO: TutorialStep[] = [
  {
    title: "The sluice",
    text: "A sluice turns the river while every plate has a load on it. Take the load off and the current turns back. Set it before you send the log down.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Spring 9 brings in the driftwood log: walk the log round to the channel, push it in and step onto it. */
export const SPRING9_ACTIONS: [Dir, string][] = [
  [0, "Walk into the log to push it, like a crate. Logs are light: thin ice carries them too."],
  [1, "Walk round it."],
  [5, "Push it down toward the channel."],
  [4, "Walk round again."],
  [0, "Push it along."],
  [5, "One more step round."],
  [1, "Push it into the open water. It floats there instead of sinking."],
  [1, "A floating log is a bridge. Step onto it: walking into a floating log never pushes it."],
];

export function spring9Tutorial(): TutorialStep[] {
  return [
    {
      title: "Driftwood",
      text: "The crate is across the channel, and your warmstone is already full, so you cannot freeze the water. A log washed up on the shore. Logs float.",
      guides: [{ kind: "stove" }, { kind: "goal" }],
      wait: { kind: "ack" },
    },
    ...SPRING9_ACTIONS.map(([dir, text], i): TutorialStep => ({
      title: i === SPRING9_ACTIONS.length - 1 ? "Step onto the log" : i % 2 === 0 ? "Push the log" : "Walk",
      text,
      guides: [{ kind: "tile", dir }],
      wait: { kind: "action", type: "move", dir },
    })),
    {
      title: "Your turn",
      text: "Cross to the far shore. Melt the snow in the crate's way with the warmth you carry, then push the crate onto the ring.",
      guides: [],
      wait: { kind: "ack" },
    },
  ];
}

/** Spring 11 brings in the river. */
export const SPRING11_INTRO: TutorialStep[] = [
  {
    title: "The river",
    text: "Arrows show the river's flow. After a push, take or give, a floating log drifts downstream until ice, rock, the bank or another log stops it. Freeze a tile ahead to choose where.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

/** Spring 12: riding a log. */
export const SPRING12_INTRO: TutorialStep[] = [
  {
    title: "Ride the log",
    text: "Stand on a floating log and you drift with it. Melt the ice dam ahead while you stand on the log, and the river carries you both.",
    guides: [{ kind: "stove" }, { kind: "goal" }],
    wait: { kind: "ack" },
  },
];

export function tutorialFor(levelId: string, input: Input = "touch"): TutorialStep[] | null {
  if (levelId === "level1") return input === "mouse" ? LEVEL1_TUTORIAL_MOUSE : input === "hold" ? LEVEL1_TUTORIAL_HOLD : LEVEL1_TUTORIAL;
  if (levelId === "level2") return LEVEL2_INTRO;
  if (levelId === "level3") return LEVEL3_INTRO;
  if (levelId === "level4") return LEVEL4_INTRO;
  if (levelId === "level7") return LEVEL7_INTRO;
  if (levelId === "level8") return LEVEL8_INTRO;
  if (levelId === "level11") return level11Tutorial(input);
  if (levelId === "level12") return LEVEL12_INTRO;
  if (levelId === "level14") return LEVEL14_INTRO;
  if (levelId === "level31") return LEVEL31_INTRO;
  if (levelId === "level26") return LEVEL26_INTRO;
  if (levelId === "spring1") return spring1Tutorial(input);
  if (levelId === "spring2") return SPRING2_INTRO;
  if (levelId === "spring3") return SPRING3_INTRO;
  if (levelId === "spring9") return spring9Tutorial();
  if (levelId === "spring11") return SPRING11_INTRO;
  if (levelId === "spring12") return SPRING12_INTRO;
  if (levelId === "spring16") return SPRING16_INTRO;
  if (levelId === "spring18") return SPRING18_INTRO;
  if (levelId === "spring22") return SPRING22_INTRO;
  if (levelId === "spring25") return SPRING25_INTRO;
  return null;
}

/** Progress through a list of steps. Pure, so it can be tested without a browser. */
export class Tutorial {
  index = 0;

  constructor(readonly steps: TutorialStep[]) {}

  get step(): TutorialStep {
    return this.steps[this.index]!;
  }

  get done(): boolean {
    return this.index >= this.steps.length;
  }

  /** Called when the player acts. Returns true if it was the step's action. */
  onAction(type: "move" | "take" | "give", dir: Dir): boolean {
    const w = this.step.wait;
    if (this.done || w.kind !== "action" || w.type !== type || w.dir !== dir) return false;
    this.index++;
    return true;
  }

  onMode(mode: Mode): boolean {
    const w = this.step.wait;
    if (this.done || w.kind !== "mode" || w.mode !== mode) return false;
    this.index++;
    return true;
  }

  onNext(): boolean {
    if (this.done || this.step.wait.kind !== "ack") return false;
    this.index++;
    return true;
  }
}
