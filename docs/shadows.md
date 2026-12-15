# Fish shadows on the bed (15 Dec)

`docs/look-test.md` listed it under "What still looks artificial": in the default look no fish shadowed the bed (the
photographic look's first test drew real sun shadows from a shadow map, and they cost too much), so fish seemed to float
over a painted floor. Fish now lay soft shadows on the bed in both looks, on every preset. Render only: nothing in
`src/sim`, nothing saved, no determinism hash moved.

## What changed

- **One soft shade per fish** (`src/render/fishShadows.ts`, tuning `src/render/shadowConfig.ts`): the player's fish, the
  spawning grounds' rivals, mates, guard males and jacks, the spawning crowd (and its dead), the fellow migrants on the
  return and the smolt school each lay a fish-shaped patch of shade on the drawn bed below them. All of them are one
  instanced draw: a quad laid on the bed (tilted to its slope, sampled from the same drawn bed the fish rest on,
  `bedRest.ts`), shaped in its fragment shader (widest a little ahead of the middle, narrow at the tail, rounder as it
  softens), with a per-fish darkness and softness.
- **Darker and tighter near the bed, wider and fainter higher up.** Heights count in the fish's own length (a world unit is
  a different size in every stage). The soft edge grows 0.4 body lengths per body length of height and part of the
  darkness spreads with it (`spreadKeep`); it fades out from 1.75 and is gone 3.5 body lengths up. A fish lying among the
  stones shades the gaps under it; the patch is never laid above the fish's lowest point, so it never cuts through it.
- **Follows the light.** It falls a little away from the sun (the sun's ray bent toward straight down as it enters the
  water, `underwaterSlant`), is fainter under cloud (an overcast sky still shades the bed under a fish, `overcastShade`)
  and in dim water, and is fogged like the bed. Below a light's share of 0.36 none is drawn: the smolt run's moonlit
  night has none (too dark for a shadow to show); the school's shadows appear at first light in the estuary.
- **Where:** the lake (fry), the smolt run, the return and the grounds, and Running dry's creek (the return's stage). Not
  in the egg (the alevin is in the gravel) or at sea (no bed in sight).
- **Drawn with the scene, under the aids.** The mesh is on layer 0 and drawn before every other see-through thing
  (`renderOrder` -1): in the photographic look it is in the scene before the finish (graded and absorbed like the bed it
  lies on), never on the aid layer; the "this is you" glow and ring, the marks and the redd rings draw after it and are
  never darkened (shot `shadows-aids-female-*-after.png`). In the photographic look it is 1.25× darker (`photographic`),
  since the scanned stones are busier and the finish compresses darks.
- **Kept in Documentary view, photo mode and with Reduced motion:** it is scenery, not an aid. Photo mode lays it from the
  photo camera.
- **Counts per preset** (the player's first, then the nearest to the camera, within the fog): Low 8, Medium 28, High 40.
- **For measuring and shots:** `?fishshadows=off|on` for a load, `window.__hw.fishShadows(false | true | null)` live
  (`src/render/shadowSwitch.ts`).
- **Loaded with the first stage, not the title:** the layer is its own file (`import('./fishShadows')` from the
  Renderer's first stage build, compiled then with the scene's fog), so the title's download stays within its 495 KB
  budget (`tests/smoke/load.spec.ts`): 493.98 KB before, 494.38 KB after (it was 497.0 with the layer in the title's file).
  Until the file has arrived (behind the first stage card) and if it cannot be fetched, no shadows are drawn.

## Cost

Measured under software GL (SwiftShader, headless Chromium, 1280×720) on a machine shared with two other agents, so
read the differences against the frame and the noise, not as a GPU's milliseconds.

**`node scripts/shadow-cost.mjs`** (in the shot scenes below; the picture held still): laying the shadows each frame
(reading the fish, four bed look-ups each, writing the instances) costs **0.003-0.06 ms of CPU** (timed over 100 calls at
a time). The drawing is timed with the shadow mesh shown and hidden in alternate frames (15 of each, medians and fastest),
so other work on the machine falls on both alike:

| Look | Preset | Place | shadows | laying (ms, CPU) | frame without (ms, median) | with (ms) | + ms (median) | + ms (fastest) |
|---|---|---|---|---|---|---|---|---|
| natural | low | grounds (big run) | 8 | 0.017 | 26.5 | 26.6 | 0.10 | -0.10 |
| natural | low | female over gravel | 8 | 0.013 | 24.1 | 23.9 | -0.20 | 0.30 |
| natural | low | home river | 1 | 0.004 | 18.5 | 18.4 | -0.10 | -0.10 |
| natural | low | migrants | 8 | 0.009 | 19.9 | 20.0 | 0.10 | 0.00 |
| natural | low | estuary school | 8 | 0.011 | 15.8 | 16.2 | 0.40 | 0.20 |
| natural | low | fry | 1 | 0.003 | 23.0 | 22.7 | -0.30 | -0.30 |
| natural | medium | grounds (big run) | 28 | 0.052 | 105.2 | 105.2 | 0.00 | 0.80 |
| natural | medium | female over gravel | 25 | 0.033 | 96.2 | 96.4 | 0.20 | 0.70 |
| natural | medium | home river | 1 | 0.004 | 74.4 | 75.3 | 0.90 | 1.20 |
| natural | medium | migrants | 11 | 0.020 | 89.5 | 89.4 | -0.10 | 1.50 |
| natural | medium | estuary school | 27 | 0.022 | 59.8 | 63.3 | 3.50 | 1.90 |
| natural | medium | fry | 1 | 0.004 | 105.1 | 108.0 | 2.90 | 0.60 |
| natural | high | grounds (big run) | 40 | 0.053 | 150.1 | 150.7 | 0.60 | -0.20 |
| natural | high | female over gravel | 40 | 0.044 | 148.9 | 155.4 | 6.50 | -4.50 |
| natural | high | home river | 1 | 0.014 | 88.3 | 88.6 | 0.30 | -0.30 |
| natural | high | migrants | 15 | 0.018 | 102.8 | 103.6 | 0.80 | -0.60 |
| natural | high | estuary school | 35 | 0.033 | 69.0 | 75.3 | 6.30 | 3.90 |
| natural | high | fry | 1 | 0.005 | 131.9 | 134.4 | 2.50 | -1.20 |
| photographic | high | grounds (big run) | 40 | 0.059 | 266.1 | 265.6 | -0.50 | -0.80 |
| photographic | high | female over gravel | 40 | 0.053 | 250.4 | 249.9 | -0.50 | 3.60 |
| photographic | high | home river | 1 | 0.004 | 152.6 | 153.3 | 0.70 | 2.90 |
| photographic | high | migrants | 15 | 0.023 | 184.6 | 183.4 | -1.20 | 2.70 |
| photographic | high | estuary school | 35 | 0.030 | 143.4 | 145.5 | 2.10 | 2.80 |
| photographic | high | fry | 1 | 0.004 | 178.4 | 177.7 | -0.70 | -4.20 |

Read: rows with one shadow (the river, the fry) show the noise, about ±0.3 ms on Low and ±3 ms on Medium and High.
**Low: no change we can tell from that noise** (every row within ±0.4 ms of 16-27 ms frames, with 8 shadows), so Low is
on. **Medium and High:** within the noise everywhere but the estuary, where the camera looks steeply down on a school of
27-35 smolts, each shadow overlapping the next: about +2-6 ms on 60-75 ms frames (3-9%), the most it costs anywhere. The
photographic look's frames are about twice as long and the shadows are lost in their noise.

Two earlier versions cost more and were cut back before these numbers: the fog and the fish outline were worked out per
pixel with `exp` and `pow` (now fog per corner and a polynomial outline, with quad corners outside the outline
discarded), and shadows were drawn for fish up to 4.5 body lengths up and down to 1.5% darkness (now 3.5 and 4%), which
drew large faint patches nobody could see; the smolt run's night drew 38 invisible ones.

**`scripts/perf-rounds.mjs`** (`scripts/perf.mjs` whole stages from their start, before = `a06b3ca`, after = this build,
3 rounds with seeds 1, 2, 3, medians of GPU ms): fry Low 23.0 → 23.0, Medium 98 → 104, High 183 → 167; smolt Low 17 → 18,
Medium 72 → 70, High 158 → 170; return Low 19 → 17, Medium 71 → 67, High 134 → 133; spawn (big run, `--run=2.4`) Low
28 → 28, Medium 93 → 92, High 205 → 196. All within the run-to-run noise (up and down alike); at their starts the fry is
high in the lake, the smolt run is at night and the return is at sea, so few shadows are drawn there; the big run's
grounds draw the full count.

Not measured: a real GPU, and the title screen (its backdrop has no fish shadows: see "Left").

## Pictures

`node tests/smoke/shadow-shots.mjs [outDir]` against a preview on 4601 (scenes in `tests/smoke/shadowScenes.mjs`: a
seeded lineage, the picture held still as photo mode holds it, the camera held at an offset from the fish), each scene
drawn with the shadows off and on in the same page, so before and after differ only by them; `SHEET=1` writes the sheet,
`AIDS=1` keeps the aids on, `VARIANTS=high,photo,medium`. In `docs/gallery/`:

- `shadows-compare.png`: every scene in the natural look on High, the photographic look and Medium, before | after.
- `shadows-<scene>-high-before/after.png` (natural look, High) and `-photo-` (photographic) for the grounds in a big run,
  the female over her gravel, the home river, the migrants, plus the estuary (High) and the fry; `shadows-smolt-high-after.png`
  (the moonlit night: none, as intended); `shadows-aids-female-high/photo-after.png` (the "this is you" ring and the site
  marks drawn over the shadows, not darkened).

Looked at: every pair. The shadows read clearly in the natural look (the river and the migrants most, the crowd on the
open bed beside the gravel); on the coarse gravel of the grounds and in the photographic look's busy scanned stones they
are softer, a darkening of the stones under each fish; the fry's is a small contact shade.

## How a player perceives each change

- Their fish has a soft shadow on the bed under it that darkens and tightens as it sinks to the bed and fades as it rises,
  so they can see how high it swims and that it is in the water.
- On the spawning grounds the crowd, their rivals and their mates each shade the gravel and bed under them.
- In the home river the fellow migrants' shadows move over the bed with them.
- At first light in the estuary the smolt school shades the sand faintly; at night on the smolt run there is none.
- Under cloud and at dusk the shadows are softer and fainter; on a clear day they lie a little to one side, away from the sun.
- In the photographic look the shadows are on the scanned stones; the "this is you" ring and the marks are unchanged.
- On Low, only their own fish and the seven nearest cast one.
- Frame rate: no change they could notice on Low; on Medium and High at most a few per cent while looking down on a school.

## Left

- The title backdrop's spawners have no shadows (its own scene, `src/render/title/`); the layer could be reused there.
- Hunters (char, seals, orcas, mergansers) cast none: Documentary view draws its own predator shadows, which would double.
- Shadows lie on the drawn bed's top (`drawnBedTop`): on coarse cobble the tallest stones stand through them and the
  gaps between are shaded as a sheet, not stone by stone.
- No shadow falls on another fish or on plants.
