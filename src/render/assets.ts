import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ASSET_NAMES, type AssetName } from "./asset-names.ts";
import type { Season } from "../rules/types.ts";

/**
 * Season colour swaps, by material name (design doc: seasons swap material colours).
 * A material not listed for a season keeps its palette colour.
 */
const SEASON_COLORS: Record<Season, Record<string, number>> = {
  winter: { birch_leaf: 0xcfdde6 }, // frost-laden branches
  spring: {}, // fresh leaves: the palette colours
};

export class Assets {
  private season: Season | null = null;

  constructor(
    private scenes: Record<AssetName, THREE.Object3D>,
    private tops: Record<AssetName, number>,
    /** Each shared material with its palette colour, for season swaps. */
    private materials: Map<THREE.MeshStandardMaterial, number> = new Map(),
  ) {
    this.setSeason("winter");
  }

  /** Recolour the shared materials for a season. Clones share materials, so this changes every model at once. */
  setSeason(season: Season): void {
    if (season === this.season) return;
    this.season = season;
    const swap = SEASON_COLORS[season];
    for (const [mat, base] of this.materials) mat.color.setHex(swap[mat.name] ?? base);
  }

  /** A new instance. Geometry and materials are shared between instances. */
  clone(name: AssetName): THREE.Object3D {
    return this.scenes[name].clone(true);
  }

  /** Height of the surface things stand on, from the model's `top` property (metres). */
  top(name: AssetName): number {
    return this.tops[name];
  }
}

/** Loads every model. `onProgress` is called after each one, for the loading bar. */
export async function loadAssets(
  base = `${import.meta.env.BASE_URL}assets/`,
  onProgress?: (done: number, total: number) => void,
): Promise<Assets> {
  let done = 0;
  const loader = new GLTFLoader();
  const scenes = {} as Record<AssetName, THREE.Object3D>;
  const tops = {} as Record<AssetName, number>;
  const materials = new Map<THREE.MeshStandardMaterial, number>();
  await Promise.all(
    ASSET_NAMES.map(async (name) => {
      const gltf = await loader.loadAsync(`${base}${name}.glb`);
      let top = 0;
      gltf.scene.traverse((o) => {
        if (typeof o.userData.top === "number") top = o.userData.top;
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.metalness = 0;
          if (!materials.has(mat)) materials.set(mat, mat.color.getHex());
        }
      });
      scenes[name] = gltf.scene;
      tops[name] = top;
      onProgress?.(++done, ASSET_NAMES.length);
    }),
  );
  return new Assets(scenes, tops, materials);
}
