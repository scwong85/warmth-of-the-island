/** Every GLB the game loads from public/assets, made by the scripts in art/. */
export const ASSET_NAMES = [
  "tile_water",
  "tile_ice_thin",
  "tile_ice_thick",
  "tile_land",
  "tile_slide",
  "tile_rock",
  "tile_land_spring",
  "tile_snowbank",
  "tile_slush",
  "tile_rotten",
  "tile_mud_frozen",
  "tile_mud_soft",
  "tile_river",
  "stove",
  "crate",
  "log",
  "river_arrow",
  "seal",
  "seal_mother",
  "sluice",
  "boulder",
  "plate",
  "plate_on",
  "gate",
  "hearth",
  "hearth_on",
  "thaw_stone",
  "thaw_stone_on",
  "seed",
  "shrub",
  "sled",
  "warmstone",
  "keeper",
  "cottage",
  "pine",
  "birch",
] as const;

export type AssetName = (typeof ASSET_NAMES)[number];

/** Scenery that levels may place (see `scenery` in the level format). */
export const SCENERY_ASSETS = ["cottage", "pine", "birch", "seal_mother"] as const;
export type SceneryAsset = (typeof SCENERY_ASSETS)[number];
