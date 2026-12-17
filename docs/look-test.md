# The photographic look

The owner asked how to make the game look much more like real footage. A test on the creek spawning grounds came first
(11 Dec, "The first test" below); the owner liked it (`docs/gallery/look-creek-compare.png`), and on 12 Dec it was
rolled out to every stage and arena, made cheap enough to be **on by default on the High graphics preset**, and given a
setting.

**How to choose it:** Settings, Graphics, **Look: Photographic / Natural**. Photographic is the default; it draws only
on High. Medium and Low always draw the natural look, which is exactly the game as it was. A change shows at once (the
stage rebuilds). For one load, `?look=real` or `?look=plain` overrides the setting (review shots and scripts use it); the
`?debug=1` panel's Look buttons reload with one or the other.

Pictures, the same seed, moment and camera before (natural) and after (photographic), at `?quality=high`:
`docs/gallery/look-all-compare.png` (every pair on one sheet) and `docs/gallery/look-<place>-before.png` / `-after.png`.
Remake them with `PW_PORT=<port> SHEET=1 node tests/smoke/look-shots.mjs docs/gallery` against a preview of a build
(`AIDS=1` draws the HUD, markers and glows too, for the readability check).

## What a player notices, place by place

| Place | Pictures | What a player would notice |
|---|---|---|
| Egg (the nest) | `look-egg-*` | Real grit and fine gravel between the stones instead of a smooth beige floor; the stones are wet, pitted stone with soft dark contact patches. |
| Fry (the lake) | `look-fry-*` | The shelf is small gravel and the deep is silt; the water is a clearer, greener lake blue. Weeds are unchanged (still drawn shapes). |
| Fry in winter | `look-ice-*` | The light under the ice is brighter and the lake bed below it shows texture; the ice itself is unchanged. |
| Smolt run (night) | `look-smolt-*` | Still a night: moonlit river cobble you can read under dark water, where the natural look shows a near-black floor. |
| Estuary (first light) | `look-estuary-*` | The bed turns from river gravel to sand toward the sea; the halocline's shimmer reads a little brighter. |
| Ocean | `look-ocean-*` | No bed to texture (sockeye stay in the top 20-40 m): the water is a deeper, cleaner blue-green with fine grain and darker corners. The food patches' glows are drawn as before. |
| Coast on the way home | `look-coast-*` | A sand shelf with ripple-like texture instead of a smeared floor; the magnetic track's glows and the nets read as before. |
| The falls | `look-falls-*` | The biggest change: the boulders are wet granite, the pool's bed river cobble, the side bank real mud. |
| The lake on the way home | `look-lake-*` | Silt and gravel at the stream mouths; the difference is small in the lake's dim, deep water. |
| Creek grounds | `look-creek-*` | Rounded creek pebbles, wet stones and a muddy bank (the first test's place, now cheaper; see "What changed"). |
| River grounds | `look-river-*` | Bigger river cobble across the whole bed. |
| Lake-beach grounds | `look-beach-*` | Beach gravel with sand rising above it. |
| Running dry | `look-dry-*` | The creek's cobble, the intake's concrete and headwalls look like the real materials; the falling waterline's wet band still shows. |

**Nothing a player relies on reads worse.** The markers, rings, chips and HUD are HTML drawn over the picture and are
untouched. The aids drawn in the scene (the player's glow and ring, the magnetic track's glows, scent, the lake's gold
plankton, the sea's rosy food glows, the redd-site rings) are drawn after the finish, straight to the screen, exactly as
the natural look draws them, hidden only by scenery in front of them (`markAid`/`markAidLayer` in `look/look.ts`, the
final pass writes the scene's depth). Without this, the first roll-out dimmed the track's glows (blended in linear light
they add less) and swelled the sea's food glows (soft edges blend brighter there); with it they match the natural look
(compare `look-coast-*` and `look-ocean-*`). The nets, being scenery, take the finish like everything else and read the
same. The night smolt run, which the first test made darker, is lifted by the finish's exposure following the water's
light (a camera's auto exposure) and stays a night.

## What changed in the roll-out

- **Six more scans** (CC0, Poly Haven; credits in `public/textures/CREDITS.md`): damp sand, rocky gravel (the fine
  gravel), brown mud (silt), mossy rock, seaside rock (wet rock) and dirty concrete, packed as before (colour × ambient
  occlusion; normal X and Y with roughness), plus the first test's four.
- **Beds per place** (`BEDS` in `lookConfig.ts`): each terrain names a bed; a bed turns from its channel surface to its
  bank by height and steepness, and may turn to a third surface along the stage (river gravel to estuary sand; coastal
  sand to river gravel past the mouths). Tile sizes are chosen per place by eye, as a world unit is 2.2 cm in the egg and
  75 cm for adults (`PLACE_SURFACES`). Stones, logs and roots take rock, mossy rock, wet rock or bark per place; the
  scan's own colour variation can be turned down (`sat`), so a scan with leaves in it doesn't read as confetti.
- **A finish per place** (`FINISH_BY_PLACE`): exposure, water absorption, white balance, grain; exposure follows the
  water's light (`adapt`, `key`, `adaptRange`), which keeps the night, the lake's dusk and the ice readable. The
  absorbed light is replaced by the water's own colour (`scatter`), so distant land fades into the water instead of
  standing out as a dark silhouette.
- **Matte scenery keeps its light**: where a place turns the hemisphere light down for the environment light (the first
  test's setting, `hemiKeep`), the plants and grass, which take neither a scan nor that light, get their share back.
- **The setting** (`Settings.look`, `LOOK_DEFAULT`), a stage rebuild when it changes, and `window.__hw.look()` /
  `lookTune()` for scripts.

## What it costs, and how it was made cheaper

**Download:** 9,119,336 bytes (8.7 MB) for all ten scans; the roll-out added 5,810,210 bytes (5.5 MB). A stage fetches
only what its scenery uses (the nest 1.8 MB, the creek grounds 3.3 MB, the return the most, 7.8 MB), only when the
look draws: with Natural, or on Low and Medium, nothing is fetched (the shot script logs every texture request).

**Frame time.** `PW_PORT=<port> node scripts/look-cost.mjs` draws the same frame of each place with the natural and the
photographic look in turn, in one page, round after round (switching through `window.__hw.look`), and keeps the fastest
timing of each, because the machine was shared with other work (load average 12-22 on 4 cores) and a busy machine only
ever slows a frame. Headless Chromium draws with software GL (SwiftShader, on the CPU): read the ratios, not the
milliseconds, and expect a real GPU to show a smaller ratio (it filters textures in hardware).

The first test's settings cost **3.3-4.1×** the natural High frame here (egg 4.05×, creek 4.10×, coast 3.30×). Measured
one change at a time (`--variants`), the cost was mostly per-pixel texture work, not the finish's passes: anisotropic
filtering of the scans (8×, very costly when the CPU filters), the physically based material with its environment light,
the sun's shadow map and its taps, and bloom. Drawing without the finish at all (`post: false`) saved little. So the
default is now:

| | First test | Now (default) |
|---|---|---|
| Scanned surfaces | physically based, environment light | matte (Lambert) with the scan's colour and normal (`SURFACE_SHADING`) |
| Texture filtering | 8× anisotropic | trilinear (`SURFACE_ANISOTROPY` 1) |
| Look-ups | three projections nearly everywhere | sharper blend (mostly one or two); one past `far`; the bed's large look-up only, far off |
| Sun shadows | 2048² soft shadow map, fish and stones | none (`shadow` 0); baked contact patches under stones stay |
| Bloom | yes | none (`bloom` 0) |
| Edges | 4× multisampled scene target | FXAA in the final pass |

Each of these can be turned back on per place in `lookConfig.ts`.

Cost now, every place at High, natural against photographic (`scripts/look-cost.mjs --rounds=3`, fastest of each):

| Place | natural (ms) | photographic (ms) | × |
|---|---|---|---|
| egg | 123 | 176 | 1.43 |
| fry | 188 | 246 | 1.31 |
| ice | 184 | 250 | 1.36 |
| smolt | 174 | 304 | 1.75 |
| estuary | 155 | 261 | 1.68 |
| ocean | 50 | 102 | 2.04 |
| coast | 144 | 225 | 1.57 |
| falls | 183 | 268 | 1.46 |
| lake | 158 | 225 | 1.43 |
| creek | 189 | 292 | 1.54 |
| river | 218 | 302 | 1.39 |
| beach | 205 | 331 | 1.62 |
| dry | 119 | 181 | 1.52 |

The median is **1.52×**. (The second round, `docs/look2.md`, measured this build again on 15 Dec: median 1.65× that
day, and its own additions bring the median to about 1.84×.) A second run of three places came out lower (smolt 1.22×, ocean 1.43×, beach 1.51×): on this
machine a ratio moves by ±0.2 between runs. The ocean's ratio is the highest because its natural frame is the cheapest
(no bed); what it adds there (about 50 ms here) is the finish's fixed cost: the full-screen half-float target and the
final pass (absorption, film curve, FXAA). Turning FXAA off, or drawing the scene target at 85% size (softer), saved up to a quarter in some places and nothing
measurable in others (`aa`, `resolution`); both are kept at full quality.

**Natural is unchanged.** With the look at Natural, the same shots on Low, Medium and High from this build and the build
before the roll-out are pixel-identical (egg, coast and creek, nine pairs); no new texture is fetched; the plain look's
code path is the same (the aids' layer is seen by the camera either way).

**Auto on a real desktop GPU.** Auto starts at High on a hardware GPU and steps down only when play runs under 48 fps
(`autoQuality.ts`). The photographic look costs about 1.5× the High frame under software GL, and less on a GPU, so a
machine that ran the natural High at about 70 fps or more should stay on High with the look; one that was near 50 fps
may now step down to Medium, where the natural look draws. This could not be measured here (no GPU in this
environment): checklist item 687 asks the owner.

## What still looks artificial

- **The models are now the weakest part of every picture.** The code-built salmon, crowd fish, bear, char and gulls read
  as smooth toys against scanned stone and sand. This needs sculpted or scanned models with real textures (a modelling
  job or a purchase), not a shader change. (The third round, `docs/look3.md`, did what a shader can: silver, sheen, mottle, the eye.)
- **Plants (second round, `docs/look2.md`):** weeds, grass, sedge, eelgrass and drifting kelp are now photo cutouts of
  real grass blades, leafy stems and tufts; what is left is that they are grass standing in for water plants (no CC0
  scans of pondweed, eelgrass or kelp were found), that a lake weed is stretched when its bed is deep, and that the
  cards are flat seen edge-on.
- **The player's redd and the patch pits** on the grounds are a plain ring and a smooth dug hollow.
- **The water surface and the world above** (Snell's window, the bank, sky and trees) are unchanged.
- **No shadow map** in the default (the first test's sun shadows cost too much here). The contact patches under stones
  remain, and since 15 Dec fish lay soft shadows on the bed in both looks (`docs/shadows.md`), but nothing shadows a fish
  or a plant.
- **Sameness (second round, `docs/look2.md`):** beds now take a second, angular gravel in patches, leaf litter in the
  shallows and silt in the river grounds' pools, and scanned stones an algae film on their tops. Still one scan for the
  stones themselves, and the patches follow noise, not the current (leaves don't yet gather behind stones or in eddies).
- **Photo mode** draws the scanned surfaces through its own grade, not the film curve.

## Recommendation

It is **on by default on High** now, because the measured cost came down to about the 1.5× limit set for that (median
1.52×, ±0.2 between runs) and every place reads more real, not just darker, with the aids unchanged. If the owner finds
it too slow on their computer, or Auto steps down to Medium on it, set `LOOK_DEFAULT` to `'natural'` in
`src/render/look/lookConfig.ts` (one word): the look stays one click away in Settings. The next real improvement is not in
the look's code but in the models (above).

## The first test (11 Dec, creek grounds only)

Kept for the record; its pictures are `docs/gallery/look-creek-{wide,close,bank,bear}-{before,after}.png` and
`look-creek-compare.png` (`ONLY=wide,close,bank,bear node tests/smoke/look-shots.mjs`). It used the physically based
material with an environment light made from the water's colour, a 2048² soft sun shadow map over 18 units round the
player, a 4× multisampled half-float scene target, bloom, ACES, white balance, saturation, vignette and grain, and a
procedural scale bump on the salmon (still in use: `fishMesh.ts`, `HW_REAL_SKIN`). Under software GL a frame took about
4.3× as long: the multisampled target about 185 ms, the physically based scanned materials about 170 ms, shadows about
55 ms, the environment light about 40 ms, bloom about 10 ms (one frozen frame of the creek, timed with parts switched off).
