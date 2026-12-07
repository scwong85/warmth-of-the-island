import * as THREE from "three";
import type { GameState, Level } from "../rules/types.ts";
import { flowAt, gatesOpen, hearthLit, openWater, snowWall, temperature } from "../rules/warmth.ts";
import type { AssetName } from "./asset-names.ts";
import type { Assets } from "./assets.ts";

const COLORS = {
  goal: 0xf2c14e,
  hover: 0xffffff,
  warmth: 0xffb347,
};

/** Glow colour by how much warmth is stored: 1 amber, 2 orange, 3 white-hot. More levels reuse the last. */
const GLOW_COLORS = [0xffb347, 0xff7a2e, 0xfff1c4];
const glowColor = (level: number): THREE.Color => {
  const i = Math.max(1, Math.min(level, GLOW_COLORS.length));
  return new THREE.Color(GLOW_COLORS[i - 1]);
};
const MAX_STONES = 3;

const TILE_SCALE = 0.96; // model corner radius is 1 m; a thin gap shows between tiles
const SQRT3 = Math.sqrt(3);
const WATER_LOOKS: AssetName[] = ["tile_water", "tile_ice_thin", "tile_ice_thick"];

/** Pointy-top axial -> world. Screen right is +x, screen down is +z. */
export function hexToWorld(q: number, r: number): THREE.Vector3 {
  return new THREE.Vector3(SQRT3 * (q + r / 2), 0, 1.5 * r);
}

interface TileView {
  group: THREE.Group;
  looks: Map<AssetName, THREE.Object3D>;
  shown: AssetName;
  pop: number;
  /** Props that depend on the state: a plate shows pressed or not, a gate shows only while shut. */
  plateOff?: THREE.Object3D;
  plateOn?: THREE.Object3D;
  gate?: THREE.Object3D;
  /** Deep pond marker: a rim ring plus one pip per unit of stored warmth (or debt). */
  deepPips?: THREE.Mesh[];
  /** Cold ground (hearth, sun stone, seed): one prop before it reaches 0, another after (lit, spring, shrub). */
  coldOff?: THREE.Object3D;
  coldOn?: THREE.Object3D;
  /** A frozen river keeps showing its flow: chevrons laid on the ice. */
  riverArrow?: THREE.Object3D;
  /** A sluice's weir; its chevrons turn when the plates change (`flowAt`). */
  sluice?: THREE.Object3D;
}

/** World yaw that turns a model's +x (east) to face hex direction `dir` (0 E, then counter-clockwise). */
const dirYaw = (dir: number): number => (dir * Math.PI) / 3;
/** How far a floating log sits down in the water. */
const LOG_SINK = 0.14;
/** How far the seal pup sits down in the water: it swims with its back showing. */
const SEAL_SINK = 0.2;

/** The props shown on cold ground before and after it is given enough warmth. */
const COLD_PROPS = {
  hearth: ["hearth", "hearth_on"],
  thaw: ["thaw_stone", "thaw_stone_on"],
  seed: ["seed", "shrub"],
} as const satisfies Record<string, readonly [AssetName, AssetName]>;

/** Every look a tile can take, so they can all be built once and switched. */
function looksFor(level: Level, tile: number): AssetName[] {
  const land: AssetName = level.season === "spring" ? "tile_land_spring" : "tile_land";
  switch (level.tileKinds[tile]) {
    case "slide":
      return ["tile_slide"];
    case "water":
      return WATER_LOOKS;
    case "snowbank":
      return ["tile_snowbank", "tile_slush", "tile_water"];
    case "rotten":
      return ["tile_rotten", "tile_water"];
    case "mud":
      return ["tile_mud_frozen", "tile_mud_soft"];
    case "river":
      return ["tile_river", "tile_ice_thin", "tile_ice_thick"];
    default:
      return [land];
  }
}

/** What a tile should look like in a given state. Land never changes. */
function lookFor(level: Level, state: GameState, tile: number): AssetName {
  const kind = level.tileKinds[tile];
  const t = temperature(level, state, tile);
  if (kind === "snowbank") return snowWall(level, state, tile) ? "tile_snowbank" : t === 0 ? "tile_slush" : "tile_water";
  if (kind === "rotten") return t <= 0 ? "tile_rotten" : "tile_water";
  if (kind === "mud") return t <= -1 ? "tile_mud_frozen" : "tile_mud_soft";
  if (kind !== "water" && kind !== "river") return looksFor(level, tile)[0]!;
  if (t <= -1) return "tile_ice_thick";
  if (t === 0) return "tile_ice_thin";
  return kind === "river" ? "tile_river" : "tile_water";
}

function group_y(tile: TileView, y: number): void {
  const ring = tile.group.getObjectByName("deepring");
  if (ring) ring.position.y = y;
}

export class BoardView {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private raycaster = new THREE.Raycaster();
  private tiles: TileView[] = [];
  private tops: number[] = [];
  private keeper: THREE.Object3D;
  private keeperYaw = 0;
  private keeperYawTarget = 0;
  private lastPlayerTile: number;
  private stones: THREE.Object3D[] = [];
  private stoneLight: THREE.PointLight;
  /** Warmth stored in the keeper's stone, and the eased value the glow follows. */
  private carry = 0;
  private glow = 0;
  private aura: THREE.Mesh;
  private halo: THREE.Mesh;
  private units = new Map<string, THREE.Object3D>();
  private logs = new Set<string>();
  private logYaw = new Map<string, number>();
  /** Drift being shown: the states still to step through, one tile at a time, and the time on the current one. */
  private steps: GameState[] = [];
  private stepClock = 0;
  private state: GameState;
  private shadows = new Map<THREE.Object3D, THREE.Mesh>();
  private hoverRing: THREE.Mesh;
  private flashRing: THREE.Mesh;
  private flashLife = 0;
  private guideRings: THREE.Mesh[] = [];
  private goalPos = new THREE.Vector3();
  private center = new THREE.Vector3();
  private extent = { x: 1, z: 1 };
  private targets = {
    player: new THREE.Vector3(),
    units: new Map<string, THREE.Vector3>(),
  };
  private insets = { left: 0, right: 0, top: 0, bottom: 0 };
  private raf = 0;
  private last = performance.now();
  private time = 0;

  constructor(private canvas: HTMLCanvasElement, private level: Level, private assets: Assets) {
    assets.setSeason(level.season);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); // transparent: the page behind it is the backdrop
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xaab6c4, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.9);
    sun.position.set(-4, 10, 5);
    this.scene.add(sun);

    // tiles: land is fixed, water tiles hold all three looks and show one
    level.coords.forEach((c, i) => {
      const group = new THREE.Group();
      group.position.copy(hexToWorld(c.q, c.r));
      group.scale.set(TILE_SCALE, 1, TILE_SCALE);
      group.userData.tile = i;
      const names = looksFor(level, i);
      const looks = new Map<AssetName, THREE.Object3D>();
      for (const n of names) {
        const m = assets.clone(n);
        m.visible = false;
        group.add(m);
        looks.set(n, m);
      }
      const view: TileView = { group, looks, shown: names[0]!, pop: 0 };
      const kind = level.tileKinds[i];
      const prop = (name: AssetName, scale = 1): THREE.Object3D => {
        const o = assets.clone(name);
        o.position.y = assets.top("tile_land");
        o.scale.setScalar(scale);
        group.add(o);
        return o;
      };
      if (kind === "river") {
        const yaw = dirYaw(level.flow[i]!);
        looks.get("tile_river")!.rotation.y = yaw; // the chevrons point downstream
        view.riverArrow = assets.clone("river_arrow");
        view.riverArrow.rotation.y = yaw;
        group.add(view.riverArrow);
        if (level.alt[i]! >= 0) {
          view.sluice = assets.clone("sluice");
          group.add(view.sluice);
        }
      }
      if (kind === "rock") prop("boulder", 0.8);
      if (kind === "plate") {
        view.plateOff = prop("plate");
        view.plateOn = prop("plate_on");
      }
      if (kind === "gate") view.gate = prop("gate");
      if (kind === "hearth" || kind === "thaw" || kind === "seed") {
        view.coldOff = prop(COLD_PROPS[kind][0]);
        view.coldOn = prop(COLD_PROPS[kind][1]);
      }
      if (level.depth[i] === 3) {
        const mat = new THREE.MeshBasicMaterial({ color: 0x2f6f9f, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.93, 6), mat);
        ring.rotation.x = -Math.PI / 2;
        ring.rotation.z = Math.PI / 6;
        ring.name = "deepring";
        group.add(ring);
        view.deepPips = [0, 1, 2].map((k) => {
          const pip = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), new THREE.MeshBasicMaterial({ color: 0x2f6f9f, side: THREE.DoubleSide }));
          pip.rotation.x = -Math.PI / 2;
          pip.position.set((k - 1) * 0.3, 0, 0.62);
          group.add(pip);
          return pip;
        });
      }
      this.scene.add(group);
      this.tiles.push(view);
    });

    // scenery on rock islets just off the board
    for (const sc of level.scenery) {
      const p = hexToWorld(sc.q, sc.r);
      const rock = assets.clone("tile_rock");
      rock.position.copy(p);
      rock.scale.set(TILE_SCALE, 1, TILE_SCALE);
      this.scene.add(rock);
      const item = assets.clone(sc.asset);
      item.position.set(p.x, assets.top("tile_rock"), p.z);
      this.scene.add(item);
    }

    // bounds for the camera: the board and its scenery
    const box = new THREE.Box3();
    level.coords.forEach((c) => box.expandByPoint(hexToWorld(c.q, c.r)));
    level.scenery.forEach((c) => box.expandByPoint(hexToWorld(c.q, c.r)));
    box.getCenter(this.center);
    this.extent = { x: box.max.x - box.min.x + 1.1 * SQRT3, z: box.max.z - box.min.z + 3 };

    // goal markers: a flat ring on each goal tile
    for (const g of level.goals) {
      const gp = hexToWorld(level.coords[g.tile]!.q, level.coords[g.tile]!.r);
      const goal = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 0.68, 6),
        new THREE.MeshBasicMaterial({ color: COLORS.goal, side: THREE.DoubleSide }),
      );
      goal.rotation.x = -Math.PI / 2;
      goal.rotation.z = Math.PI / 6;
      goal.position.set(gp.x, assets.top(lookFor(level, level.initial, g.tile)) + 0.015, gp.z);
      if (this.goalPos.lengthSq() === 0) this.goalPos.copy(goal.position);
      this.scene.add(goal);
    }

    // hover ring
    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 0.9, 6),
      new THREE.MeshBasicMaterial({ color: COLORS.hover, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.rotation.z = Math.PI / 6;
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);

    // red ring that flashes on a tile when an action there is refused
    this.flashRing = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.95, 6),
      new THREE.MeshBasicMaterial({ color: 0xe5484d, side: THREE.DoubleSide, transparent: true, opacity: 0 }),
    );
    this.flashRing.rotation.x = -Math.PI / 2;
    this.flashRing.rotation.z = Math.PI / 6;
    this.flashRing.visible = false;
    this.scene.add(this.flashRing);

    // the keeper, and the warmstone that floats above them when carried
    this.keeper = assets.clone("keeper");
    this.scene.add(this.keeper);
    this.addShadow(this.keeper, 0.32);
    for (let i = 0; i < MAX_STONES; i++) {
      const st = assets.clone("warmstone");
      st.scale.setScalar(1.15);
      st.visible = false;
      this.scene.add(st);
      this.stones.push(st);
    }
    // a soft additive glow round the keeper's body, and a pool of light on the ground under them
    const glowMat = () =>
      new THREE.MeshBasicMaterial({ color: COLORS.warmth, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    this.aura = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), glowMat());
    this.aura.visible = false;
    this.scene.add(this.aura);
    this.halo = new THREE.Mesh(new THREE.CircleGeometry(0.8, 28), glowMat());
    this.halo.rotation.x = -Math.PI / 2;
    this.halo.visible = false;
    this.scene.add(this.halo);
    this.stoneLight = new THREE.PointLight(COLORS.warmth, 3, 3.2, 1.5);
    this.scene.add(this.stoneLight);
    this.lastPlayerTile = level.initial.player;

    // objects: a stove rides on a sled, a crate sits on the ice by itself, a log floats
    this.state = level.initial;
    for (const o of level.initial.objects) {
      const g = new THREE.Group();
      if (o.type === "log") {
        g.add(assets.clone("log"));
        this.addShadow(g, 0.55);
        this.logs.add(o.id);
        this.logYaw.set(o.id, 0);
      } else if (o.type === "crate") {
        g.add(assets.clone("crate"));
        this.addShadow(g, 0.42);
      } else if (o.type === "seal") {
        g.add(assets.clone("seal"));
      } else {
        g.add(assets.clone("sled"));
        const stove = assets.clone("stove");
        stove.position.y = assets.top("sled");
        g.add(stove);
        this.addShadow(g, 0.62);
      }
      this.scene.add(g);
      this.units.set(o.id, g);
    }

    this.update(level.initial, true);
    this.resize();
    window.addEventListener("resize", this.resize);
    this.raf = requestAnimationFrame(this.frame);
  }

  private addShadow(owner: THREE.Object3D, radius: number): void {
    const s = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 20),
      new THREE.MeshBasicMaterial({ color: 0x1c2a36, transparent: true, opacity: 0.2, depthWrite: false }),
    );
    s.rotation.x = -Math.PI / 2;
    s.scale.set(1, 0.8, 1);
    this.scene.add(s);
    this.shadows.set(owner, s);
  }

  /**
   * Show a drift: the states after an action, one per drift pass, ending with the state `update` will be given.
   * Things then move one tile at a time instead of gliding straight to the end.
   */
  drift(trace: GameState[]): void {
    this.steps = trace.length > 1 ? trace.slice() : [];
    this.stepClock = 0;
  }

  /** Point the view at a new game state. Movement is animated; `snap` skips that. */
  update(state: GameState, snap = false): void {
    const L = this.level;
    if (snap || this.steps[this.steps.length - 1] !== state) this.steps = []; // undo, restart or a new action
    this.state = state;
    const open = gatesOpen(L, state);
    L.coords.forEach((_, i) => {
      const tile = this.tiles[i]!;
      if (tile.gate) tile.gate.visible = !open;
      if (tile.plateOn) {
        const pressed = state.objects.some((o) => o.tile === i);
        tile.plateOn.visible = pressed;
        tile.plateOff!.visible = !pressed;
      }
      if (tile.coldOn) {
        const lit = hearthLit(state, i); // reached 0: lit, spring, or sprouted
        tile.coldOn.visible = lit;
        tile.coldOff!.visible = !lit;
      }
      const look = lookFor(L, state, i);
      if (look !== tile.shown || snap) {
        for (const [n, m] of tile.looks) m.visible = n === look;
        if (look !== tile.shown && !snap) tile.pop = 1; // little bounce when the ice changes
        tile.shown = look;
      }
      this.tops[i] = this.assets.top(look);
      if (tile.riverArrow) {
        tile.riverArrow.visible = look !== "tile_river";
        tile.riverArrow.position.y = this.tops[i]! + 0.004;
      }
      if (tile.sluice) {
        // the current follows the plates: turn the chevrons on the water and on the ice, and the weir across them
        const yaw = dirYaw(flowAt(L, state, i));
        tile.looks.get("tile_river")!.rotation.y = yaw;
        tile.riverArrow!.rotation.y = yaw;
        tile.sluice.rotation.y = yaw + Math.PI / 2;
        tile.sluice.position.y = this.tops[i]!;
      }
      if (tile.deepPips) {
        const o = state.offsets[i]!;
        const y = this.tops[i]! + 0.02;
        group_y(tile, y);
        tile.deepPips.forEach((pip, k) => {
          pip.visible = k < Math.abs(o);
          (pip.material as THREE.MeshBasicMaterial).color.setHex(o < 0 ? 0xdff3ff : 0x1d4f78);
          pip.position.y = y;
        });
      }
    });

    this.setTargets(this.steps[0] ?? state);
    this.carry = Number(state.carried);
    this.stoneLight.visible = this.carry > 0;

    if (snap) {
      this.keeper.position.copy(this.targets.player);
      for (const [id, u] of this.units) u.position.copy(this.targets.units.get(id)!);
    }
  }

  /** Where the keeper and every object should glide to for a state (a step of a drift, or the final state). */
  private setTargets(state: GameState): void {
    const L = this.level;
    const place = (tile: number) => {
      const c = L.coords[tile]!;
      const p = hexToWorld(c.q, c.r);
      p.y = this.tops[tile]!;
      return p;
    };
    let keeperLift = 0;
    for (const o of state.objects) {
      const p = place(o.tile);
      if (o.type === "log") {
        const afloat = openWater(L, state, o.tile);
        if (afloat) p.y -= LOG_SINK;
        if (o.tile === state.player) keeperLift = p.y - this.tops[o.tile]! + this.assets.top("log");
        const flow = flowAt(L, state, o.tile);
        if (flow >= 0) this.logYaw.set(o.id, dirYaw(flow)); // a log on a river lies along the current
      }
      if (o.type === "seal") p.y -= SEAL_SINK;
      this.targets.units.set(o.id, p);
    }
    this.targets.player.copy(place(state.player));
    this.targets.player.y += keeperLift;

    if (state.player !== this.lastPlayerTile) {
      const from = L.coords[this.lastPlayerTile]!;
      const to = L.coords[state.player]!;
      const a = hexToWorld(from.q, from.r);
      const b = hexToWorld(to.q, to.r);
      // the model faces +z (towards the camera); turn it towards where it is going
      this.keeperYawTarget = Math.atan2(b.x - a.x, b.z - a.z);
      this.lastPlayerTile = state.player;
    }
  }

  /** Index of the tile under a pointer position, or -1. */
  pickTile(clientX: number, clientY: number): number {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const isShown = (o: THREE.Object3D | null): boolean => {
      for (let n = o; n; n = n.parent) if (!n.visible) return false;
      return true;
    };
    const hits = this.raycaster.intersectObjects(
      this.tiles.map((t) => t.group),
      true,
    );
    for (const h of hits) {
      if (!isShown(h.object)) continue; // hidden looks still sit in the scene
      for (let n: THREE.Object3D | null = h.object; n; n = n.parent) {
        if (typeof n.userData.tile === "number") return n.userData.tile;
      }
    }
    return -1;
  }

  /** Pulsing gold rings on the tiles the tutorial points at. An empty list clears them. */
  setGuides(tiles: number[]): void {
    for (const r of this.guideRings) this.scene.remove(r);
    this.guideRings = tiles.map((tile) => {
      const c = this.level.coords[tile]!;
      const p = hexToWorld(c.q, c.r);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.72, 0.94, 6),
        new THREE.MeshBasicMaterial({ color: 0xffc933, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = Math.PI / 6;
      ring.position.set(p.x, this.tops[tile]! + 0.03, p.z);
      this.scene.add(ring);
      return ring;
    });
  }

  /** Flash a tile red for a moment, to show where a refused action was aimed. */
  flash(tile: number): void {
    const c = this.level.coords[tile]!;
    const p = hexToWorld(c.q, c.r);
    this.flashRing.position.set(p.x, this.tops[tile]! + 0.04, p.z);
    this.flashRing.visible = true;
    this.flashLife = 1;
  }

  /** Screen position (client pixels) just above the keeper, the load that has the first goal ("stove"), or that goal. */
  anchor(what: "keeper" | "stove" | "goal"): { x: number; y: number } {
    const v = new THREE.Vector3();
    if (what === "keeper") v.copy(this.keeper.position).add(new THREE.Vector3(0, this.carry > 0 ? 1.5 : 1.15, 0));
    else if (what === "stove") v.copy((this.units.get(this.level.goals[0]!.object) ?? [...this.units.values()][0]!).position).add(new THREE.Vector3(0, 1.0, 0));
    else v.copy(this.goalPos).add(new THREE.Vector3(0, 1.0, 0));
    return this.toClient(v);
  }

  private toClient(world: THREE.Vector3): { x: number; y: number } {
    const p = world.clone().project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height };
  }

  /** Highlight a tile, or pass -1 to clear. Warmth mode uses the warmth colour. */
  setHover(tile: number, warmth = false): void {
    if (tile < 0) {
      this.hoverRing.visible = false;
      return;
    }
    (this.hoverRing.material as THREE.MeshBasicMaterial).color.set(warmth ? COLORS.warmth : COLORS.hover);
    const c = this.level.coords[tile]!;
    const p = hexToWorld(c.q, c.r);
    this.hoverRing.position.set(p.x, this.tops[tile]! + 0.02, p.z);
    this.hoverRing.visible = true;
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.renderer.dispose();
  }

  /** Screen area (in CSS px) covered by HUD panels. The board is fitted into the rest. */
  setInsets(insets: { left: number; right: number; top: number; bottom: number }): void {
    this.insets = insets;
    this.resize();
  }

  /** Where the middle of a tile's top face is on screen, in client pixels. */
  tileToClient(tile: number): { x: number; y: number } {
    const c = this.level.coords[tile]!;
    const p = hexToWorld(c.q, c.r);
    p.y = this.tops[tile]!;
    return this.toClient(p);
  }

  private resize = (): void => {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    const { left, right, top, bottom } = this.insets;
    const usableW = Math.max(w - left - right, 1);
    const usableH = Math.max(h - top - bottom, 1);
    // Fixed angled view: from the south, tilted down. Fit the whole board in the free area.
    const tilt = Math.atan2(10, 7);
    // ground depth shrinks by sin(tilt) on screen; add room for tall things like the cottage
    const needZ = (this.extent.z - 1) * Math.sin(tilt) + 1.6;
    const u = Math.max(this.extent.x / usableW, needZ / usableH); // world units per pixel
    const W = u * w;
    const H = u * h;
    // shift the frustum so the board centre lands in the middle of the free area
    const dx = (left + usableW / 2 - w / 2) * u;
    const dy = (top + usableH / 2 - h / 2) * u;
    this.camera.left = -W / 2 - dx;
    this.camera.right = W / 2 - dx;
    this.camera.top = H / 2 + dy;
    this.camera.bottom = -H / 2 + dy;
    this.camera.position.set(this.center.x, 10, this.center.z + 7);
    this.camera.lookAt(this.center);
    this.camera.updateProjectionMatrix();
  };

  private frame = (now: number): void => {
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.time += dt;
    const k = 1 - Math.exp(-dt * 18); // ease towards targets

    // tiles: bounce when the ice changes
    for (const t of this.tiles) {
      t.pop *= Math.exp(-dt * 9);
      if (t.pop < 0.002) t.pop = 0;
      t.group.scale.y = 1 + 0.22 * Math.sin(t.pop * Math.PI);
    }

    // keeper: glide to the target tile, turn towards the direction of travel
    const toGo = this.keeper.position.distanceTo(this.targets.player);
    this.keeper.position.lerp(this.targets.player, k);
    const hop = Math.sin(Math.min(toGo / 1.7, 1) * Math.PI) * 0.12;
    let dYaw = this.keeperYawTarget - this.keeperYaw;
    dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw)); // shortest way round
    this.keeperYaw += dYaw * (1 - Math.exp(-dt * 14));
    this.keeper.rotation.y = this.keeperYaw;

    // drift: step to the next tile once the last move has mostly played out
    if (this.steps.length > 0) {
      this.stepClock += dt;
      if (this.stepClock > 0.2) {
        this.stepClock = 0;
        this.steps.shift();
        this.setTargets(this.steps[0] ?? this.state);
      }
    }

    for (const [id, u] of this.units) {
      u.position.lerp(this.targets.units.get(id)!, k);
      if (this.logs.has(id)) {
        const o = this.state.objects.find((x) => x.id === id)!;
        const bob = openWater(this.level, this.state, o.tile) ? Math.sin(this.time * 2.2 + o.tile) * 0.02 : 0;
        u.children[0]!.position.y = bob;
        let d = this.logYaw.get(id)! - u.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        u.rotation.y += d * (1 - Math.exp(-dt * 8));
      }
    }

    // warmstone bobs above the keeper's head and hops when they walk
    const kp = this.keeper.position;
    const head = new THREE.Vector3(kp.x, kp.y + hop + 1.12 + Math.sin(this.time * 2.4) * 0.04, kp.z);
    this.stones.forEach((st, i) => {
      st.visible = i < this.carry;
      if (!st.visible) return;
      if (this.carry === 1) st.position.copy(head);
      else {
        // several stones circle the head, so the amount stored can be counted at a glance
        const a = this.time * 1.6 + (i * 2 * Math.PI) / this.carry;
        st.position.set(head.x + Math.cos(a) * 0.3, head.y + Math.sin(this.time * 2.4 + i) * 0.03, head.z + Math.sin(a) * 0.3);
      }
      st.rotation.y = this.time * 1.2;
    });
    this.stoneLight.position.copy(head);
    this.stoneLight.intensity = 2 + this.carry * 1.5;
    this.stoneLight.color.copy(glowColor(Math.max(1, this.carry)));

    // glow: fades in when warmth is taken, out when it is given; colour and size grow with the amount
    this.glow += (this.carry - this.glow) * (1 - Math.exp(-dt * 6));
    const on = this.glow > 0.02;
    this.aura.visible = this.halo.visible = on;
    if (on) {
      const level = Math.max(1, Math.round(this.carry || this.glow));
      const strength = Math.min(1, this.glow) * (0.85 + 0.15 * Math.sin(this.time * 4.2));
      const col = glowColor(level);
      const size = 1 + 0.28 * (level - 1) + 0.04 * Math.sin(this.time * 4.2);
      const am = this.aura.material as THREE.MeshBasicMaterial;
      am.color.copy(col);
      am.opacity = (0.22 + 0.08 * level) * strength;
      this.aura.position.set(kp.x, kp.y + hop + 0.5, kp.z);
      this.aura.scale.set(size, size * 1.2, size);
      const hm = this.halo.material as THREE.MeshBasicMaterial;
      hm.color.copy(col);
      hm.opacity = (0.5 + 0.1 * level) * strength;
      this.halo.position.set(kp.x, kp.y + 0.03, kp.z);
      this.halo.scale.setScalar(size * 1.1);
    }

    const pulse = 1 + 0.08 * Math.sin(this.time * 5);
    for (const r of this.guideRings) r.scale.setScalar(pulse);
    if (this.flashLife > 0) {
      this.flashLife = Math.max(0, this.flashLife - dt * 1.3);
      (this.flashRing.material as THREE.MeshBasicMaterial).opacity = Math.min(1, this.flashLife * 1.5);
      this.flashRing.visible = this.flashLife > 0;
    }

    for (const [owner, shadow] of this.shadows) {
      shadow.position.set(owner.position.x, owner.position.y + 0.012, owner.position.z);
    }
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.frame);
  };
}
