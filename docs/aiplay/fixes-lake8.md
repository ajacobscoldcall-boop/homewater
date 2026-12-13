# The lake's and the smolt run's mergansers, and lake feeding (13 Dec)

From the AI Wild playtest 7 (`docs/aiplay/wildgamer7.md`, problem 5: two of the three deaths before the sea) and the AI
first-timer 7 (`docs/aiplay/firsttimer7.md`, problem 3: growth stalled at 18% and fell). Presentation, UI and words
only: nothing in `src/sim` changed, nothing saved changed, no determinism hash moved.

Checked with screen-only players (`tests/unit/lake8Play.ts`, the literal player of `tests/unit/player.ts` reading only
the chip, the marks and their words, 0.8 s late, with the real play camera, `CameraRig`, for where a mark sits on
screen). The same file was run unchanged in a checkout of the code before the fixes for the before numbers. Tests:
`tests/unit/aifixLake8.test.ts`. Shots: `tests/smoke/aifix-lake8-shots.mjs` (previews of the build before on 4381 and
after on 4382), saved as `docs/gallery/aifix-lake8-before-*.png` and `aifix-lake8-after-*.png`.

## 1. Merganser cues that contradicted each other

### The lake

**Cause.** Three cues each had their own rule for "can the fry get clear here":

- the chip (`vitals.ts fryBirdChip`): the fry's depth against `fry.mergReach`, then the bed within 0.4 u of it;
- the bird's mark (`threats.ts actionFor`): "out to deep water" only while the bird sat on the surface (`warn`); once it
  dived or chased, "dive deep" whatever the water;
- the deep water ring (`fryEscapes`): the bed within 1.5 u of the reach.

The weed shelf slopes from the shore to about 6 u deep at its edge, which is the Wild bird's reach exactly. A fry
pressed on that bed rocks across the reach, so the chip flipped between "deep enough for the bird" and "too shallow
here" with no input (the playtest's death 2), while the bird's mark, once it had dived, said "dive deep". And the ring
sat at the fry's own depth some way off, which the play camera (above and behind the fry) draws above it on screen:
it read "go up".

**Change.**

- One read, `fryBirdRead` (`threats.ts`), by the sim's own rule (fry.ts chases while the fry is shallower than
  `fry.mergReach`): `deep` below the reach, `dive` within it over water deep enough to get below it, `shallow` over water
  that isn't (bed within `FRY_ESCAPE.deepMargin` of the reach). Over that shallow water "deep" needs
  `FRY_ESCAPE.shelfClear` (0.15 u) below the reach, so a fry lying on a bed at the reach reads one way. The chip, the
  bird's mark in every hunting state (`LAKE_BIRD_HUNTS`) and the ring all use it: "out to deep water" / "too shallow
  here", "dive deep" / "the bird can reach you: dive", and a new "stay deep" / "deep enough for the bird".
- The chip on screen waits `VITALS.bird.hold` (0.5 s) before a new reading replaces it (`ChipHold` in `vitals.ts`); it
  comes and goes at once.
- The deep water ring is drawn below the fry (`FRY_ESCAPE.dropBase` + `dropPerU` × its distance, at most `dropMax`,
  never within `bedClear` of the bed there); its words are read from its way out (`at`, `atBelow` under the fry), so
  they never say dive over the shelf (`threatMarkers` reads `at` for this mark).
- No food mark while a merganser or a Dolly Varden is after the fry (`foodMarks.ts`): "deep food · dive" had sat beside
  "out to deep water".
- `fry.merganser` says both ways out, true wherever the bird comes: "A merganser: it reaches the shallows. Over deep
  water, dive (C); over the weeds, swim out to the mark first." (and its `.doc` line; read aloud "swim out to deep water
  first", `spoken.json`). It had said "Out past the weeds to the deep water mark" to fry already over deep water, where
  no ring shows.

**Evidence** (screen-only player, 20 seeds × 4 spots × 2 difficulties; spots: on the shelf's bed, mid-water over the
shelf, on the bed at the shelf's edge, open water):

| | before | after |
|---|---|---|
| frames the bird's mark and the chip disagreed | 1,010 (FG 763, Wild 247) | 0 |
| frames the ring showed above the fish, camera near level | 8,186 of 8,186 | 38 of 8,186 |
| fry alive | 160 of 160 | 160 of 160 |

(With the camera looking steeply down over the slope, up the screen is only farther off, so those frames are not
counted.) The chip's flip with no input was not reproduced by a fry lying still on the shelf's bed (5 spots, both
difficulties, 3 s each: no change before or after); it needs the fry's depth to cross the reach by a hair, which the
playtest's dive onto the bed did. Now that takes 0.15 u of movement over the shelf, and the chip on screen holds 0.5 s.

### The smolt run

**Cause.** A bird and then a merganser come at least `smolt.warnGap` (3 s) apart, by which time the bird has struck, but
the bird's line still held the caption box, so the merganser's mark came about a second before its line. "Burst past it
downstream" then could not be followed once the fish had turned and the camera had swung sides.

**Change.** Each hunter's line replaces the last one's at once (`SUPERSEDES`: `smolt.merganser` over `smolt.bird` and
`smolt.gulls`, and the other way). While a merganser comes at this fish in the river, the "downstream · to the sea"
mark shows too (`SmoltWayWatch`), however the fish faces. The camera rig was not touched (another session works on it).

## 2. Lake feeding

**Cause.**

- "deep food" meant only "3.5 u or more below the surface", so by day it pointed up at swarms over a fry on the bottom
  (the playtest's screenshot 06: "deep food · rise"); it could also be a swarm over the weed shelf, which is warm water
  however deep (fry.ts `warmWater`).
- The mark was the nearest bite each frame, so it hopped between swarms as the fry turned and climbed.
- On Wild (no guide) nothing ever marked food: the Wild player saw no gold swarm by dawn, and growth read 0 by winter.
- Nothing said why growth fell: warm water (near the surface, or anywhere over the weeds) burns `fry.warmCost` every
  second, and a fry chasing marks there without eating loses growth.
- A Dolly Varden patrolling right beside the fry had no mark: by the sim's rules it is no danger until its rings come
  (it warns the moment it sees the fry; the lesson's char waits for its time; a fry in the weeds is hidden), but nothing
  said so.

**Change.**

- By day the food mark keeps to food down in the cold (deep and past the weeds), and says "deep food" only for food
  below the fry (`FOOD_MARKS.fryBelow`); above it, "food", and its place says rise.
- The marked bite is kept while it lives and is no more than `FOOD_MARKS.fryKeep` (1.6) × as far as the nearest.
- In every life, Wild included, after `FOOD_MARKS.fryHungry` (8 s) of a lived lake day without a bite (not at night),
  the nearest food is marked too (`screens/play.ts`, a bite seen as the fry's growth going up).
- A chip says why growth falls, after `FRY_WARM_CHIP.quietFor` (6 s) without a bite in warm water: over the weeds
  "warm over the weeds: it burns your growth. Out past them and deep (C)", near the surface "warm water up here burns
  your growth: deeper is colder (C)", at dusk and dawn (when the swarms are up in the warm water) "nothing eaten, and
  warm water burns growth: eat, or go deeper (C)" (`riverWay.ts fryWarmChip`; captions `fry.cue.warm`, `warmWeeds`,
  `warmFeed`, HUD words, tagged device).
- A Dolly Varden patrolling within `FOOD_MARKS.charNear` (7 u) that has not seen the fry gets a pale "dolly varden · not
  hunting yet" mark (`charSightings`, kind `sighting`, silent); once it warns, its own red mark takes over.

**Evidence** (the first summer, hunters cleared, 8 seeds per cell; growth over the summer, 1 = a good summer):

| player | FG before | FG after | Wild before | Wild after |
|---|---|---|---|---|
| follows the food mark | 0.85 | 1.06 | 0.94 | 1.33 |
| wanders the lake | 0.10 | 0.10 | 0.11 | 0.11 |
| follows only the lake-days line (no marks: Wild before) | 0.16 | 0.16 | 0.10 | 0.10 |
| marks only after 8 s without a bite (Wild now) | | 0.47 | | 0.51 |
| frames "deep food" pointed at food above the fry | 5,139 of 29,168 | 0 | 4,746 of 29,168 | 0 |

## How a player perceives each change

- In the lake, the merganser's mark, the chip by the rings and the green ring always say the same thing, and the chip
  no longer changes its words while the fry lies still.
- The "deep water · swim out" ring is drawn level with or below the fry, not above it.
- While a hunter is after the fry, the gold food mark is gone, so only the way out is marked.
- The merganser's line, when it lands, is true wherever the fry is: dive over deep water, swim out first over the weeds.
- On the smolt run a merganser's line replaces the bird's at once, and "downstream · to the sea" shows beside the
  merganser's mark whichever way the smolt faces.
- By day "deep food" only ever points down; a swarm above the fry reads "food" and its mark says rise.
- The food mark stays on one swarm instead of hopping between them.
- On Wild, a fry that has not eaten for a while sees the nearest food marked.
- Over the weeds or near the surface, a chip says the warm water is burning its growth and where to go.
- A Dolly Varden swimming close by carries a pale "not hunting yet" mark until its rings come.

## Left

- With the camera looking steeply down over the shelf's slope, a ring farther off is still higher on the screen; that is
  the camera's angle (the river camera's session owns `cameraRig.ts`).
- The guide's "Feed: the plankton swarms glow gold, just beyond the weeds" step can stay up into the summer day, when
  the food mark points down into the deep (the AI first-timer's screenshot 06); its words were not changed.
- The fry still keeps its tilt after rise or dive is let go (AI first-timer 7 problem 1), so a food mark can swing from
  the bottom edge to the top: swim physics, not changed here.
