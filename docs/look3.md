# The photographic look, third round: the fish's skin and the hunters' coats (16 Dec)

`docs/look-test.md` and `docs/look2.md` both ended on the same line: after the scanned stone and the photographed plants,
the code-built salmon and animals were the most made-looking part of every picture, smooth toy bodies against real
gravel. This round works on their surfaces only, with no downloaded models and no textures: everything is procedural
shader code. It is **render only**: nothing in `src/sim` changed, nothing saved changed, no determinism hash moved.

It applies only where the photographic look draws (the High preset with Settings, Graphics, Look: Photographic, the
default on High; `?look=real` forces it). **The natural look (Low, Medium, and High with Look: Natural) is unchanged**
(checked below). The code is `src/render/look/skin.ts` and `skinConfig.ts`, fetched inside the look's extras file
(`look/extras.ts`, its own lazily loaded chunk) the first time the photographic look draws; until it arrives (or if it
never does) fish keep the first look test's skin, exactly as before this round.

## What changed, and how a player perceives it

Pictures: the same seed, moment and camera, the build before this round on the left, this build on the right, both
photographic at High: `docs/gallery/look3-<scene>-before.png` / `-after.png` and the sheet `docs/gallery/look3-compare.png`
(10 scenes: the fry close in the weeds, a Dolly Varden passing the fry, the smolt school in the estuary at first light,
an adult at sea at play distance and close, a seal and an orca beside it, the creek grounds close among the crowd, the
river grounds at play distance, the grounds bear lunging into the shallows).

| Change | How a player perceives it | Where it shows |
|---|---|---|
| **Silver that mirrors the water.** Smolts, the adult at sea, the silver return, pinks and herring reflect the water round them and Snell's window overhead, with the mirror's normal laid nearly upright as a fish's reflecting platelets are (Denton's mirror), a faint play of colour at grazing angles. The flank keeps 80% of its own colour under the reflection. | The smolt school reads as a school of silver fish catching the light instead of grey plastic shapes; the adult at sea takes the water's colour along its flank and is less of a blue-and-white toy. | `smolt` (clearest), `seaclose`, `sea`, `seal` |
| **Scales only where they can be seen.** The first look test's scale bump showed from a couple of pixels a scale, which at play distance drew the flank as regular rows of bright dashes, like knitting. Scales now show only from about seven pixels a scale. | Up close the scales are still there; a little further off the flank is smooth wet skin instead of a knitted pattern. | `seaclose` (clearest), `seal`, `grounds` |
| **Spawning dress that isn't one flat red.** Darker, browner patches and a few paler ones across the body, the back darker toward the ridge, the belly's underside in shade, a wetter sheen; no extra saturation. | Close by on the grounds, your fish and the crowd look mottled and wet rather than painted; at play distance it is slight. | `grounds` (clear), `crowd` (slight) |
| **A catch-light in the eye** (every salmon and char with an eye). | A small bright spot on the eye, so the fish looks alive when the camera is close. | `grounds`, `seaclose` |
| **Fins lit through** toward their tips. | Fins read paler and thinner at their edges, like translucent membrane; clearest on the fry's tail and fins. | `fry` |
| **The lateral line and dark speckles on the back** of sea-run fish (seen close). | A fine line along the flank of the adult and the fry; speckles only very close. | `sea`, `seaclose` (faint) |
| **The schools and the crowd wear the same skin** (cheaper: no scales, eye, speckles or lateral line). | Your fish no longer looks different in kind from the school-mates or the spawners round it. | `smolt`, `crowd` |
| **Seals, orcas and salmon sharks** get a wet gloss and no longer carry the salmon's scale pattern (the first look test had put it on every model drawn with the fish material). | The seal's coat is smooth and wet instead of patterned; the orca a little glossier. Small at play distance. | `seal`, `orca` |
| **The bear's wet fur.** Fur in fine streaks; below the water and a little above it the fur is darker and glossier. | The bear's head and forelegs that plunge into the water are dark and wet; the ears catch a pale sheen. At play distance the bear is seen for moments, so this is small. | `bear` |
| **Caustic light on the fish's backs**, the same pattern as on the bed. | Not seen in any of the shots (the back is narrow from the chase camera); kept because it costs nothing measurable and matches the bed when seen from above. | none confirmed |

Left out because nobody would see them: a feather pattern for the merganser, gulls and the eagle was drafted and never
confirmed on screen, so the birds share the coat's shader program with everything switched off.

Where it did not help, honestly: the Dolly Varden (`char`) and the crowd at play distance look almost the same as
before; the bear is darker but no more convincing as a bear; the orca changed little.

## The natural look is unchanged

Checked in the built game against the build before this round (previews of both, the same seeded scenes):

- `LOOK=plain node tests/smoke/look3-shots.mjs`: the ten scenes above in the natural look at High.
- `Q=medium` and `Q=low node tests/smoke/look3-shots.mjs`: the same scenes asking for the photographic look on Medium
  and Low (where it never draws).
- `LOOK=plain node tests/smoke/look2-shots.mjs`: the eighteen place scenes of the second round in the natural look.

Results:

- **Pictures, natural look at High.** The eighteen place scenes (`look2-shots.mjs`): 17 of 18 byte-identical, the egg
  differing as it does between two runs of the same build (drifting flecks; `docs/look2.md`). This round's ten scenes
  (`look3-shots.mjs`): 3 of 10 byte-identical (fry, creek grounds, river grounds); the other seven also differ between
  two runs of the *same* build (checked: the before build against itself, `char`, `smolt`, `sea` and `bear` all
  differ), because marine snow, bubbles, shafts and kelp move in real time (the difference image of the sea scene drawn twice by
  the same build shows only those). The shader programs below settle these. Medium and Low (the photographic look asked for, never drawn there): 3 and 4 of 10
  byte-identical, the rest the same real-time difference. No texture was fetched in the natural look.
- **Shader programs** (`tests/smoke/look3-programs.mjs`, for the scenes no picture can settle): the source of every
  program the renderer compiled in each of the ten scenes, the build before against this one. Natural look at High:
  10 of 10 scenes identical. Medium: 10 of 10. Low: the program sets differed in a few scenes by a group of five or six
  programs that one build had compiled and the other not yet, on either side from run to run (the title backdrop's
  warming and what had appeared when the scene was read); never a program whose text changed (that would show on both
  sides). With the photographic look at High, as a check that the script sees a change: 0 of 3 identical.

And by `tests/unit/look3.test.ts`: every fish, hunter, school and crowd material has exactly the same defines, program
key and shader text with the natural look and on Medium and Low, whether or not the look's file has arrived.

## No new shader programs

Every kind's differences (silver, mottle, gloss, eye, …) are uniform values fixed when a material is built; the defines
depend only on the material type. So the player's fish in any dress, the seal and the salmon shark share one program
(the orca, which bends the other way, has its own as before), the crowd's kinds share theirs, and the bear shares the
animals' program with the birds. A hunter's first appearance compiles nothing it would not have compiled before
(`tests/unit/look3.test.ts` compares the shader text and program key across kinds). Nothing new is downloaded: the
textures are unchanged (still under the 10 MB cap).

## What it costs

Measured with `scripts/look-cost.mjs --warm` (software GL, SwiftShader, on a shared 4-core machine; read the ratios, not
the milliseconds): the same frame drawn natural, then photographic with this round switched off
(`?looktune={"xSkin":0}`: the first look test's skin, no school skin, no coat: the look as it was) and on, twice each
per round, three rounds, fastest of each. `--set=look3` times this round's ten scenes (fish fill much more of the frame
there).

Measuring this round found a fault in the script: the first photographic frame after a natural one is slower whatever
it draws (about 40 ms on the grounds), which had favoured every variant but the first. `--warm` draws one untimed
photographic frame first; without it this round first appeared to cost 12-20% on the grounds.

The ten place scenes of the first two rounds (`scripts/look-cost.mjs --warm --rounds=3`):

| Scene | natural (ms) | photographic before this round (ms) | photographic now (ms) | now / before |
|---|---|---|---|---|
| egg | 75 | 153 | 152 | 0.99 |
| fry | 119 | 190 | 194 | 1.02 |
| ice | 110 | 150 | 152 | 1.01 |
| smolt | 80 | 185 | 187 | 1.01 |
| estuary | 90 | 167 | 164 | 0.98 |
| ocean | 39 | 70 | 72 | 1.03 |
| coast | 98 | 137 | 143 | 1.04 |
| falls | 118 | 173 | 177 | 1.02 |
| lake | 89 | 142 | 141 | 0.99 |
| creek | 116 | 181 | 187 | 1.03 |
| river | 122 | 206 | 208 | 1.01 |
| beach | 113 | 182 | 188 | 1.03 |
| dry | 66 | 144 | 141 | 0.98 |

Median **+1%** (-2% to +4%, all within this machine's noise). This round's fish and hunter scenes
(`--set=look3`):

| Scene | natural (ms) | photographic before this round (ms) | photographic now (ms) | now / before |
|---|---|---|---|---|
| fry | 121 | 189 | 185 | 0.98 |
| char | 117 | 175 | 180 | 1.03 |
| smolt | 90 | 162 | 162 | 1.00 |
| sea | 44 | 70 | 70 | 1.00 |
| seaclose | 45 | 72 | 78 | 1.08 |
| seal | 52 | 78 | 80 | 1.03 |
| orca | 54 | 76 | 79 | 1.04 |
| grounds | 148 | 230 | 236 | 1.03 |
| crowd | 136 | 209 | 225 | 1.08 |
| bear | 90 | 165 | 170 | 1.03 |

Median **+3%**, at most **+8%** (the adult at sea filling the frame close, and the river grounds' crowd at play
distance): within the round's budget of about 10% of a photographic frame. The photographic look stays about 1.5-2.1×
the natural High frame here, as before this round. Nothing was won back elsewhere this round. The timings were taken
with a build that still had a feather pattern for the birds (since taken out; it only removes code). No real graphics
card was available: on one, these per-pixel costs should weigh less.

How it was kept cheap: the effects are skipped by uniform branches where a kind doesn't use them (scales, speckles,
mottle); caustics in two steps (the bed's Medium pattern); one octave of noise for the mottle and the fur; the schools
and the crowd leave out scales, eye, speckles, lateral line and fin light. A first try, timed without `--warm`,
appeared to cost 12-20% on the grounds; most of that was the script's bias.

## What still looks made

- **The shapes.** The fish are lofts of ellipses: a round, smooth head, no gill-cover edge, no flex in the body's
  cross-section. A shader can't change a silhouette, and changing the geometry would change the natural look too.
- **Spawning fish at play distance** still read as red shapes: the mottling and sheen show only close.
- **Fins are opaque.** They are lit through toward the tips but never see-through (alpha blending would need sorting).
- **The bear** is still a code-built bear; the wet fur helps only where it is in the water.
- **Caustics on the fish** are not seen from the chase camera.
- **Birds** (merganser, gulls, eagle) are unchanged.
