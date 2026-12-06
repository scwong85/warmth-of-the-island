import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ASSET_NAMES } from "../src/render/asset-names.ts";
import palette from "../art/palette.json";

/** Read the JSON chunk of a .glb without any 3D library. */
function readGlb(name: string) {
  const buf = readFileSync(`public/assets/${name}.glb`);
  expect(buf.toString("ascii", 0, 4)).toBe("glTF");
  const jsonLen = buf.readUInt32LE(12);
  expect(buf.toString("ascii", 16, 20)).toBe("JSON");
  return JSON.parse(buf.toString("utf8", 20, 20 + jsonLen)) as {
    materials: { name: string }[];
    meshes: { primitives: { indices?: number; attributes: { POSITION: number } }[] }[];
    accessors: { count: number; min?: number[]; max?: number[] }[];
    nodes: { extras?: { top?: number } }[];
  };
}

function triangles(g: ReturnType<typeof readGlb>): number {
  let n = 0;
  for (const m of g.meshes) for (const p of m.primitives) n += g.accessors[p.indices!]!.count / 3;
  return n;
}

/** Bounding box of all positions, glTF axes (y is up). */
function bounds(g: ReturnType<typeof readGlb>) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const m of g.meshes) {
    for (const p of m.primitives) {
      const a = g.accessors[p.attributes.POSITION]!;
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i]!, a.min![i]!);
        max[i] = Math.max(max[i]!, a.max![i]!);
      }
    }
  }
  return { min, max };
}

const budget = (name: string) => (name.startsWith("tile_") ? 200 : name === "cottage" ? 1500 : 500);

describe.each(ASSET_NAMES)("asset %s", (name) => {
  it("exists and is under its triangle budget", () => {
    expect(existsSync(`public/assets/${name}.glb`)).toBe(true);
    expect(triangles(readGlb(name))).toBeLessThanOrEqual(budget(name));
  });

  it("uses only named palette materials", () => {
    const names = readGlb(name).materials.map((m) => m.name);
    expect(names.length).toBeGreaterThan(0);
    for (const n of names) expect(Object.keys(palette)).toContain(n);
  });

  it("has its pivot at the base centre", () => {
    const { min, max } = bounds(readGlb(name));
    expect(Math.abs(min[1]!)).toBeLessThan(0.01); // sits on y = 0
    if (!["sled", "stove"].includes(name)) {
      expect(Math.abs((min[0]! + max[0]!) / 2)).toBeLessThan(0.15);
      expect(Math.abs((min[2]! + max[2]!) / 2)).toBeLessThan(0.15);
    }
  });
});

describe("tiles", () => {
  const tiles = ASSET_NAMES.filter((n) => n.startsWith("tile_"));

  it.each(tiles)("%s is a pointy-top hexagon with radius 1 m", (name) => {
    const { min, max } = bounds(readGlb(name));
    expect(max[2]! - min[2]!).toBeGreaterThan(1.9); // corner to corner along z
    expect(max[2]! - min[2]!).toBeLessThan(2.05);
    expect(max[0]! - min[0]!).toBeGreaterThan(1.7); // flat to flat along x
    expect(max[0]! - min[0]!).toBeLessThan(1.8);
  });

  it.each([...tiles, "sled"])("%s declares the height things stand on", (name) => {
    const top = readGlb(name).nodes.find((n) => n.extras?.top !== undefined)?.extras?.top;
    expect(top).toBeGreaterThan(0);
  });

  it("ice types differ in thickness: water < thin < thick", () => {
    const top = (n: string) => readGlb(n).nodes.find((x) => x.extras?.top !== undefined)!.extras!.top!;
    expect(top("tile_water")).toBeLessThan(top("tile_ice_thin"));
    expect(top("tile_ice_thin")).toBeLessThan(top("tile_ice_thick"));
  });
});

describe("music", () => {
  it.each(["winter", "spring"] as const)("the %s loop exists (scripts/make-music.py)", async (season) => {
    const { trackFor } = await import("../src/ui/music.ts");
    expect(existsSync(`public/assets/${trackFor(season)}`)).toBe(true);
  });
});

describe("backdrops", () => {
  it.each(["winter", "spring"])("the %s backdrop exists", (season) => {
    expect(existsSync(`public/assets/bg_${season}.jpg`)).toBe(true);
  });
});
