# The photographic look, second round: plants and the bed (15 Dec)

`docs/look-test.md` ("What still looks artificial") named two things that most gave the photographic look away after
its roll-out: the plants were flat drawn shapes that looked like paper against the scanned bed, and one scan per surface
per place made the bed repeat. This round answers both with free CC0 assets from Poly Haven. It is **render only**:
nothing in `src/sim` changed, nothing saved changed, no determinism hash moved.

It applies only where the photographic look draws (the High preset with Settings, Graphics, Look: Photographic, the
default on High; `?look=real` forces it). **The natural look (Low, Medium, and High with Look: Natural) is unchanged
and fetches nothing new**: checked in the built game with `LOOK=plain node tests/smoke/look2-shots.mjs` (this build
against the build before, 18 scenes at High: 16 byte-identical; the egg's and Running dry's pictures also differ between
two runs of the same build, by drifting flecks and the water level reached in real time, and differ by no more here),
at Low (4 scenes) and at Medium with `?look=real` asked for (3 scenes), all identical, with no texture fetched; and by
`tests/unit/look2.test.ts` (no extra defines or cutouts, the same scenery and instance places with the extras loaded).

## What changed, and how a player perceives it

| Change | How a player perceives it |
|---|---|
| **Photo plants.** Every blade clump (the fry's lake weed beds, sedge tufts, bank grass on the smolt run, the grounds and the home river, the estuary's eelgrass, the return lake's weeds, the sea's drifting kelp, Running dry's tufts) is drawn from photo cutouts: seven real grass blades, four leafy stems and six small tufts in one alpha-tested atlas. | The lake's weed bed is real-looking grass and leafy stems with outlines, veins and dry tips instead of flat green blobs; bank grass hangs as thin real blades. |
| Same places, same sway, same see-through cone. The cutout clumps take exactly the random draws the drawn ones do, so every plant (and everything placed after it) stands where it did; the vertex-shader sway, the "plants between camera and fish dither out" cone and the lens fade are unchanged. | The weed bed is still where the game says cover is ("hidden in the weeds"), and the camera still sees through it. |
| Each place's tint kept. The plant keeps a share of the art's own colour (lake weeds 70%, grass 65%, kelp 80%) and takes the photo's detail, and a thin leaf is drawn a little lighter (`gain`) than the opaque ribbon it replaces. | The lake stays green, the dry creek's grass straw-coloured, the kelp brown. |
| **A second gravel.** Patches of a second scan (angular, mixed light and dark river pebbles) over the rounded gravel, by noise, on the creek, river and beach grounds, the smolt run's river, the home river past the mouths and Running dry's creek. | The bed no longer repeats one pattern of stones: there are patches of different, larger stones. |
| **Leaf litter** in the shallows by the banks (creek and beach grounds, the smolt run's river above the mouth, the home river's slack water, the fry's lake shelf, the return lake's shelf). | Brown leaves lie gathered in the shallow water by the banks. |
| **Silt** settled in the river grounds' deepest middle (the existing silt scan). | Soft, darker patches in the deep part of the river grounds. |
| **Algae film** on the tops of scanned stones under fresh water (creek, river and beach grounds, the nest, the smolt run, the return): an olive film in patches, its undersides clean (procedural, no download). | Stones look lived-in under water rather than freshly washed. |
| **Loading.** The round's code (1 small file, `look/extras.ts`) is fetched the first time the photographic look draws, behind the stage card; the plant atlas and the patches' atlas are fetched per stage only when the look draws. | Nothing on the title; the first photographic stage may wait a moment longer behind its card (at most about 3 s, then it is built without the round and again once it arrives). Until the plant atlas arrives (or if it never does) plants draw as plain tapering blades, never as rectangles; the bed's patches stay out until theirs arrives. |

Pictures (the same seed, moment and camera; the build before this round on the left, this build on the right, both
photographic): `docs/gallery/look2-<scene>-before.png` / `-after.png` and the sheet `docs/gallery/look2-all-compare.png`
(18 scenes: every place, plus close-ups of the lake's weeds, the smolt run's bank, the home river's bank, the creek
grounds' shallows and the creek's undercut bank). Where to look: `fry` (the weed bed), `shallows` (pebble patches and
leaves), `river` and `smolt` (the second gravel), `beach` and `homeriver` (algae on stones). The estuary's eelgrass is
too sparse to show in any shot tried.
Remake them with `tests/smoke/look2-shots.mjs` (two previews: the build before and this one; see its header).

## Sources and sizes

All CC0 from Poly Haven, credited in `public/textures/CREDITS.md` (the unit test checks every file is credited).

| File | From | Size |
|---|---|---|
| `plants_col.jpg`, `plants_alpha.jpg` | Grass Medium 02 (`grass_medium_02`: seven single blades) and Grass Bermuda 01 (`grass_bermuda_01`: four leafy stems, six tufts): their 2k diffuse, alpha and normal maps, cut out and packed into a 1024² atlas (colour with the normal map's light and shade baked in; the cutout as greyscale), joined into one RGBA texture when loaded | 63,642 + 90,201 bytes |
| `beds_col.jpg` | Dry River Pebbles (`dry_river_pebbles`), Leaf Scattered Gravel (`leaf_scattered_gravel`) and the game's silt scan (Brown Mud 02), each a 1k scan packed as the others (colour × ambient occlusion), in one 2048² atlas | 1,041,729 bytes |

This round adds **1,195,572 bytes (1.1 MB)**: all of the look's textures are now 10,314,908 bytes (9.8 MB, still under
the test's 10 MB cap). A stage fetches only what its scenery uses, only when the look draws (the plant atlas where a
stage has plants, the patches' atlas where a bed has patches; never with the natural look, checked by the shot script's
log of every texture request). Only the models' textures are used, not their meshes. No CC0 scan of pondweed, eelgrass
or kelp was found, so grass stands in for them (the art's colour and the stages' tints do the rest). The plant atlas
was packed with each kind brought to one mean colour (the second model's leaves were shot about three times darker
than the first's) and the space between leaves filled from the leaves, so mipmaps carry no dark fringe. The packing
scripts are not in the repository (they read the downloads); what they did is described here and in `CREDITS.md`.

The round's code is `src/render/look/extras.ts` (fetched as its own file the first time the look draws, 5.8 KB
gzipped) and `extrasConfig.ts`; `kit.ts` asks for it through `lookExtras()` in `look.ts` (null unless the look draws and
the file has arrived) and its shader carries five comment markers the file fills in. The title's JavaScript went from
494.0 to 494.35 KB gzipped (budget 495).

## How it works

- **Plants** (`plantGeometry`): `bladeClumpGeometry` makes its usual random draws per blade and, with the extras, hands
  them to the cutout builder instead of building ribbons: each blade becomes one card with the same root, lean, curl,
  facing, height, colour and sway weight, as wide as its cutout's proportions at that height. The card's edges hug the
  leaf (`PLANT_PROFILES`: where the leaf lies across the cutout at nine heights, measured from the alpha), which halved
  what the plants cost to draw. A lake weed's blades are long leaves with a leafy stem in every three; a tuft clump is
  two crossed cards of a whole tuft. The material (`envMaterial({ plant })`) reads the atlas once per pixel,
  alpha-tests it (alpha raised by the mip level, so far plants keep their leaves) and keeps a share of the art's colour.
- **Bed patches** (`BED_OVERLAYS` in `extrasConfig.ts`): up to two per bed, each one of the atlas's scans read from
  above with its own tile, colour share, noise scale and coverage, a height band (absent at one height, full at
  another), how flat the ground must be, and an x range. Where a patch lies is worked out per vertex (the terrain's grid
  is 0.3-0.5 units, the patches several units across). Where two overlap the stronger shows, so a bed pixel reads the
  atlas once, at a mip level worked out before the branch; patches fade out toward the bed's far edge, where the bed's
  own large look-up already breaks the repeat. They keep the bed's own relief (no normal map).
- **Algae film** (`FILM`): per place, how much, patch size and colour, on scanned `rock` and `wetrock` (the mossy scan
  has its own green), facing up and below the surface; also per vertex.
- **For measuring**: `?looktune={"xPlants":0}` (or `xOver`, `xFilm`) leaves that part out, so `scripts/look-cost.mjs
  --variants=…` can time each.

## What it costs

Measured with `scripts/look-cost.mjs --rounds=3` (every place at High, the natural and photographic look drawn in turn
in one page, fastest of each), first against the build before this round (`--dir=` its `dist`), then this build, on the
same machine one after the other (4 cores, shared with other work; load 1-5). Headless Chromium draws with software GL
(SwiftShader): read the ratios, not the milliseconds. The natural look's code is the same in both builds, so its
differences between the two runs (up to 20%) are this machine's noise; the last column compares the photographic frames
directly.

| Place | before: natural / photographic (ms) | × | now: natural / photographic (ms) | × | photographic now / before |
|---|---|---|---|---|---|
| egg | 74 / 149 | 2.02 | 68 / 143 | 2.09 | 0.96 |
| fry | 119 / 156 | 1.31 | 106 / 180 | 1.70 | 1.15 |
| ice | 111 / 138 | 1.24 | 99 / 140 | 1.41 | 1.01 |
| smolt | 81 / 146 | 1.81 | 66 / 162 | 2.44 | 1.11 |
| estuary | 84 / 150 | 1.79 | 68 / 154 | 2.25 | 1.03 |
| ocean | 37 / 65 | 1.78 | 32 / 60 | 1.88 | 0.92 |
| coast | 82 / 125 | 1.52 | 77 / 125 | 1.62 | 1.00 |
| falls | 97 / 159 | 1.65 | 98 / 178 | 1.81 | 1.12 |
| lake | 80 / 143 | 1.80 | 74 / 147 | 1.98 | 1.03 |
| creek | 136 / 220 | 1.62 | 146 / 235 | 1.61 | 1.07 |
| river | 122 / 201 | 1.65 | 122 / 228 | 1.86 | 1.13 |
| beach | 134 / 212 | 1.58 | 137 / 240 | 1.75 | 1.13 |
| dry | 62 / 132 | 2.12 | 69 / 141 | 2.06 | 1.07 |

**This round adds a median 7% to the photographic frame (0-15%; the most in the fry's lake, 15%, where the weed bed
fills the frame).** Taking the earlier run's natural timings for both (the same code), the photographic look is now a
median **1.84×** the natural High frame here, against **1.65×** before this round. Note that the photographic look
before this round already measured 1.65× on this machine today, not the 1.52× of 12 Dec (`docs/look-test.md`): the
target of about 1.7× was already exceeded in five places before this round, and this round takes the median past it.
What it costs is these, measured one at a time with `--variants` (`?looktune={"xPlants":0}` etc.):

- **Plants** (the fry, `xPlants`): the first version (rectangular cards, a second card per lake weed, colour and alpha
  in two textures) cost +56 ms in the lake (×2.07); hugging the leaf with the card, one card per blade and one texture
  read brought it to about +20 ms. What is left is mostly drawing the cards' pixels (with every pixel discarded the cost
  is the same), not lighting them.
- **Bed patches** (the river grounds, `xOver`): the first version cost +40 ms; under software GL a texture read inside a
  branch is paid for every pixel whether the branch is taken or not, so the patches' scans went into one atlas (one read
  for both patches, no normal map) and now cost about +15 ms. On a real GPU the branch is skipped outside patches.
- **Algae film** (`xFilm`): within the noise (worked out per vertex).

If the owner finds the photographic look too slow, each part can be switched off in `EXTRAS_ON`
(`src/render/look/extrasConfig.ts`, one word each), or the whole look in Settings. As before, no real GPU was available
here: on one, texture reads cost far less than under software GL, so the ratio should be smaller (checklist 1178).

## What still looks artificial

- **Grass stands in for water plants.** The cutouts are land grasses; pondweed, eelgrass and kelp have broader, flatter,
  more translucent leaves. A CC0 scan of a real aquatic plant (or a photographed pondweed of our own) would be the next
  step.
- **Stretched weeds in deep water.** A lake weed is scaled to the water's depth, so in the deepest beds its leaves are
  drawn two or three times taller than the photo.
- **Cards seen edge-on** are thin lines; there are no 3D plant models (Poly Haven's plant models are 50,000 to several
  million triangles each, far too heavy for hundreds of clumps).
- **Patches follow noise, not the river.** Leaves and silt lie where noise and depth say, not where the current would
  drop them (behind stones, in eddies, at a pool's tail).
- **Stones are still one scan each place**, and the code-built rocks and logs are smooth shapes under a scan; no scanned
  rock or driftwood models were added this round (Poly Haven's are 100,000 to 2,000,000 triangles: too heavy here).
- **The models** (salmon, crowd, bear, char, gulls) remain the weakest part of every picture (`docs/look-test.md`). The third round (`docs/look3.md`) works on their skin.
