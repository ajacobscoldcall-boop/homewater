# Scanned textures (photoreal look test)

Used only by the photoreal look test (`?look=real` with the High graphics preset; see `docs/look-test.md`), in every
stage since the roll-out. With the look off, none of these files is fetched; with it on, a stage fetches only the scans
its scenery uses.

All of them come from [Poly Haven](https://polyhaven.com) and are released under the
[CC0 1.0 Universal licence](https://creativecommons.org/publicdomain/zero/1.0/) (public domain; no credit required,
given here anyway). Each was downloaded at 1k and packed for the game: `<name>_col.jpg` is the diffuse colour multiplied
by a softened ambient-occlusion map (sRGB; the six added in the roll-out use 0.35 + 0.65 × AO), and `<name>_nrm.jpg` holds the OpenGL normal map's X and Y in red and green
and the roughness map in blue (4:4:4 JPEG, so the channels stay apart).

| Files | Asset | Page | Licence | Real size of one tile |
|---|---|---|---|---|
| `gravel_col.jpg`, `gravel_nrm.jpg` | Ganges River Pebbles (`ganges_river_pebbles`) | https://polyhaven.com/a/ganges_river_pebbles | CC0 | 2.16 m |
| `bank_col.jpg`, `bank_nrm.jpg` | Brown Mud Rocks 01 (`brown_mud_rocks_01`) | https://polyhaven.com/a/brown_mud_rocks_01 | CC0 | 1.3 m |
| `rock_col.jpg`, `rock_nrm.jpg` | Rock Boulder Dry (`rock_boulder_dry`) | https://polyhaven.com/a/rock_boulder_dry | CC0 | 1.8 m |
| `bark_col.jpg`, `bark_nrm.jpg` | Bark Willow (`bark_willow`) | https://polyhaven.com/a/bark_willow | CC0 | 1.0 m |
| `sand_col.jpg`, `sand_nrm.jpg` | Damp Sand (`damp_sand`) | https://polyhaven.com/a/damp_sand | CC0 | 2.04 m |
| `fine_col.jpg`, `fine_nrm.jpg` | Rocky Gravel (`rocky_gravel`) | https://polyhaven.com/a/rocky_gravel | CC0 | 1.81 m |
| `silt_col.jpg`, `silt_nrm.jpg` | Brown Mud 02 (`brown_mud_02`) | https://polyhaven.com/a/brown_mud_02 | CC0 | 1.3 m |
| `moss_col.jpg`, `moss_nrm.jpg` | Mossy Rock (`mossy_rock`) | https://polyhaven.com/a/mossy_rock | CC0 | 3.0 m |
| `wetrock_col.jpg`, `wetrock_nrm.jpg` | Seaside Rock (`seaside_rock`) | https://polyhaven.com/a/seaside_rock | CC0 | 2.0 m |
| `concrete_col.jpg`, `concrete_nrm.jpg` | Dirty Concrete (`dirty_concrete`) | https://polyhaven.com/a/dirty_concrete | CC0 | 3.0 m |

## Bed patches (the second round, `docs/look2.md`)

`beds_col.jpg` holds three scans in one 2048² atlas, each a 1k scan packed as above (colour × 0.35 + 0.65 AO; no normal
map): top left a second, angular river gravel, top right leaf litter (and the same turned a quarter at bottom right),
bottom left the silt scan already listed above (`silt_col.jpg`, Brown Mud 02). The game lays them over the beds in
patches.

| Files | Asset | Page | Licence | Real size of one tile |
|---|---|---|---|---|
| `beds_col.jpg` | Dry River Pebbles (`dry_river_pebbles`) | https://polyhaven.com/a/dry_river_pebbles | CC0 | 2.0 m |
| `beds_col.jpg` | Leaf Scattered Gravel (`leaf_scattered_gravel`) | https://polyhaven.com/a/leaf_scattered_gravel | CC0 | 1.8 m |
| `beds_col.jpg` | Brown Mud 02 (`brown_mud_02`) | https://polyhaven.com/a/brown_mud_02 | CC0 | 1.3 m |

## Plant cutouts (the second round, `docs/look2.md`)

One atlas of photographed plants, cut out by the alpha maps that come with two Poly Haven grass models, packed for the
game at 1024² from the models' 2k textures: `plants_col.jpg` is the leaves' colour (each kind brought to one mean
colour, the light and shade of the models' OpenGL normal maps baked in, and the empty space between leaves filled from
the leaves so mipmaps keep no dark fringe), `plants_alpha.jpg` the cutout (greyscale). Seven single blades
come from the first model; four leafy stems and six small tufts from the second. Only the textures are used, not the
models' meshes.

| Files | Asset | Page | Licence | What is used |
|---|---|---|---|---|
| `plants_col.jpg`, `plants_alpha.jpg` | Grass Medium 02 (`grass_medium_02`) | https://polyhaven.com/a/grass_medium_02 | CC0 | single grass blades (diffuse, alpha, normal) |
| `plants_col.jpg`, `plants_alpha.jpg` | Grass Bermuda 01 (`grass_bermuda_01`) | https://polyhaven.com/a/grass_bermuda_01 | CC0 | leafy stems and tufts (diffuse, alpha, normal) |

The photographers and processors are named on each asset's page.
