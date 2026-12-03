import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ASSET_NAMES, type AssetName } from "./asset-names.ts";

/**
 * Season colour swaps, by material name (design doc: seasons swap material colours).
 * Winter only for now.
 */
const WINTER_COLORS: Record<string, number> = {
  birch_leaf: 0xcfdde6, // frost-laden branches
};

export class Assets {
  constructor(
    private scenes: Record<AssetName, THREE.Object3D>,
    private tops: Record<AssetName, number>,
  ) {}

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
          const override = WINTER_COLORS[mat.name];
          if (override !== undefined) mat.color.setHex(override);
        }
      });
      scenes[name] = gltf.scene;
      tops[name] = top;
      onProgress?.(++done, ASSET_NAMES.length);
    }),
  );
  return new Assets(scenes, tops);
}
