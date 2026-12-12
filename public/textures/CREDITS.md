# Scanned textures (photoreal look test)

Used only by the photoreal look test (`?look=real` with the High graphics preset; see `docs/look-test.md`), in every
stage since the roll-out. With the look off, none of these files is fetched; with it on, a stage fetches only the scans
its scenery uses.

All ten come from [Poly Haven](https://polyhaven.com) and are released under the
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

The photographers and processors are named on each asset's page.
