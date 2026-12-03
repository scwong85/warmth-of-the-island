import * as THREE from "three";
import type { GameState, Level } from "../rules/types.ts";
import { temperature } from "../rules/warmth.ts";

/** Grey-box look: plain solids, colour and height show what a tile carries. */
const COLORS = {
  background: 0xdfe8ee,
  land: 0x8a8f86,
  thickIce: 0xe8f6ff,
  thinIce: 0x9ccfe6,
  water: 0x2f6c9a,
  player: 0xe07a3f,
  stove: 0x2b2b2b,
  warmth: 0xffb347,
  goal: 0xf2c14e,
  hover: 0xffffff,
};

const TILE_RADIUS = 0.96; // corner radius; spacing is sqrt(3), so a thin gap remains
const SQRT3 = Math.sqrt(3);

/** Pointy-top axial -> world. Screen right is +x, screen down is +z. */
export function hexToWorld(q: number, r: number): THREE.Vector3 {
  return new THREE.Vector3(SQRT3 * (q + r / 2), 0, 1.5 * r);
}

interface TileView {
  mesh: THREE.Mesh;
  material: THREE.MeshLambertMaterial;
  height: number;
  color: THREE.Color;
}

export class BoardView {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private raycaster = new THREE.Raycaster();
  private tiles: TileView[] = [];
  private player: THREE.Mesh;
  private warmthOrb: THREE.Mesh;
  private objectMeshes = new Map<string, THREE.Mesh>();
  private hoverRing: THREE.Mesh;
  private center = new THREE.Vector3();
  private extent = { x: 1, z: 1 };
  private targets = {
    player: new THREE.Vector3(),
    objects: new Map<string, THREE.Vector3>(),
    tileHeights: [] as number[],
    tileColors: [] as THREE.Color[],
  };
  private insets = { left: 0, right: 0, top: 0, bottom: 0 };
  private raf = 0;
  private last = performance.now();

  constructor(private canvas: HTMLCanvasElement, private level: Level) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.scene.background = new THREE.Color(COLORS.background);

    this.scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-4, 10, 5);
    this.scene.add(sun);

    // tiles
    const geo = new THREE.CylinderGeometry(TILE_RADIUS, TILE_RADIUS, 1, 6);
    geo.translate(0, 0.5, 0); // base at y = 0, unit height; scaled per tile
    level.coords.forEach((c) => {
      const material = new THREE.MeshLambertMaterial({ color: COLORS.land });
      const mesh = new THREE.Mesh(geo, material);
      mesh.position.copy(hexToWorld(c.q, c.r));
      this.scene.add(mesh);
      this.tiles.push({ mesh, material, height: 0.4, color: new THREE.Color(COLORS.land) });
    });

    // layout bounds for the camera
    const box = new THREE.Box3();
    level.coords.forEach((c) => box.expandByPoint(hexToWorld(c.q, c.r)));
    box.getCenter(this.center);
    this.extent = { x: box.max.x - box.min.x + 1.5 * SQRT3, z: box.max.z - box.min.z + 3 };

    // goal marker: a flat ring on the goal tile
    const goalPos = hexToWorld(level.coords[level.goalTile]!.q, level.coords[level.goalTile]!.r);
    const goal = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.68, 6),
      new THREE.MeshBasicMaterial({ color: COLORS.goal, side: THREE.DoubleSide }),
    );
    goal.rotation.x = -Math.PI / 2;
    goal.rotation.z = Math.PI / 6;
    goal.position.set(goalPos.x, 0.43, goalPos.z);
    this.scene.add(goal);

    // hover ring
    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 0.9, 6),
      new THREE.MeshBasicMaterial({ color: COLORS.hover, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.rotation.z = Math.PI / 6;
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);

    // player and warmth orb
    this.player = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.3, 0.7, 16),
      new THREE.MeshLambertMaterial({ color: COLORS.player }),
    );
    this.scene.add(this.player);
    this.warmthOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 12),
      new THREE.MeshBasicMaterial({ color: COLORS.warmth }),
    );
    this.scene.add(this.warmthOrb);

    // objects (grey boxes)
    for (const o of level.initial.objects) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.7, 0.8),
        new THREE.MeshLambertMaterial({ color: COLORS.stove }),
      );
      this.scene.add(m);
      this.objectMeshes.set(o.id, m);
    }

    this.update(level.initial, true);
    this.resize();
    window.addEventListener("resize", this.resize);
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Point the view at a new game state. Movement is animated; `snap` skips that. */
  update(state: GameState, snap = false): void {
    const L = this.level;
    this.targets.tileHeights = [];
    this.targets.tileColors = [];
    L.coords.forEach((_, i) => {
      let h = 0.4;
      let color = COLORS.land;
      if (L.tileKinds[i] === "water") {
        const t = temperature(L, state, i);
        if (t <= -1) {
          h = 0.4;
          color = COLORS.thickIce;
        } else if (t === 0) {
          h = 0.2;
          color = COLORS.thinIce;
        } else {
          h = 0.06;
          color = COLORS.water;
        }
      }
      this.targets.tileHeights[i] = h;
      this.targets.tileColors[i] = new THREE.Color(color);
    });

    const top = (tile: number) => this.targets.tileHeights[tile]!;
    const place = (tile: number, lift: number) => {
      const c = L.coords[tile]!;
      const p = hexToWorld(c.q, c.r);
      p.y = top(tile) + lift;
      return p;
    };
    this.targets.player.copy(place(state.player, 0.35));
    for (const o of state.objects) {
      this.targets.objects.set(o.id, place(o.tile, 0.35));
    }
    this.warmthOrb.visible = state.carried === 1;

    if (snap) {
      this.tiles.forEach((t, i) => {
        t.height = this.targets.tileHeights[i]!;
        t.color.copy(this.targets.tileColors[i]!);
        this.applyTile(t);
      });
      this.player.position.copy(this.targets.player);
      for (const [id, m] of this.objectMeshes) m.position.copy(this.targets.objects.get(id)!);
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
    const hit = this.raycaster.intersectObjects(this.tiles.map((t) => t.mesh))[0];
    return hit ? this.tiles.findIndex((t) => t.mesh === hit.object) : -1;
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
    this.hoverRing.position.set(p.x, this.targets.tileHeights[tile]! + 0.02, p.z);
    this.hoverRing.visible = true;
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.renderer.dispose();
  }

  private applyTile(t: TileView): void {
    t.mesh.scale.y = t.height;
    t.material.color.copy(t.color);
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
    p.y = this.targets.tileHeights[tile]!;
    p.project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: rect.left + ((p.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - p.y) / 2) * rect.height,
    };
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
    const needZ = this.extent.z / Math.sin(tilt) + 1.5;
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
    const k = 1 - Math.exp(-dt * 18); // ease towards targets
    this.tiles.forEach((t, i) => {
      t.height += (this.targets.tileHeights[i]! - t.height) * k;
      t.color.lerp(this.targets.tileColors[i]!, k);
      this.applyTile(t);
    });
    this.player.position.lerp(this.targets.player, k);
    for (const [id, m] of this.objectMeshes) m.position.lerp(this.targets.objects.get(id)!, k);
    this.warmthOrb.position.set(this.player.position.x, this.player.position.y + 0.65, this.player.position.z);
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.frame);
  };
}
