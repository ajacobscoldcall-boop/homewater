# The lake, the smolt run and the sea after the AI first-timer (11 Dec)

What changed for the problems `docs/aiplay/firsttimer.md` found in the fry's lake, the smolt run and the ocean
(its items 4, 5, 6, 7 in the lake, 10 and part of 11), how each was reproduced, and what the screen shows now. The egg,
the return and the spawning grounds were other people's work and are not touched here.

Nothing saved changes, the simulation is unchanged (only `oceanView` gained a read-only `rich` flag on its patches) and
no determinism hash moved. Before-and-after shots are `docs/gallery/aifix-lake-*.png` and `aifix-sea-*.png` (`-before`
is the build before this work, `-after` this one; both from `tests/smoke/aifix-lake-sea-shots.mjs` at `?quality=low`,
the playtest's setting). `aifix-*-harness-*.png` are from the replay below.

## How it was checked

- **Reproduced first** with `tests/smoke/aifix-lake-sea-shots.mjs` against the old build: the feeding step with the
  plankton barely there (`aifix-lake-feed-before`, `-feed-near-before`), the rise camera staring into Snell's window
  (`aifix-lake-rise-camera-before`), the merganser with no word on where deep is (`aifix-lake-bird-*-before`), the spring
  current drawn as the plume's round glows (`aifix-lake-spring-before`), the estuary shot pulled in against a fish lying
  low (`aifix-sea-estuary-shot-before`), and at sea no patch or passing hunter on screen (`aifix-sea-*-before`).
- **Replayed from the screen** with the harness (`node tests/aiplay/session.mjs start --port 4344 --url-params
  "debug=1"`, a new Field guide lineage, the debug panel's stage buttons to reach the lake and the sea, turns of 0.35-1 s,
  steering only by what the screenshot showed). In the lake the gold swarms were in view from the first turn of the
  feeding step, with the "food" mark on the nearest (`aifix-lake-harness-swarms`); in one of the two replays the first
  bite came 3.3 s of game time (six turns) after the step appeared (`aifix-lake-harness-first-bite`; the playtest had 0
  in a whole lake day), in the other the fish passed over the swarms twice while rising and had none after 8 s. The plume beside
  the weeds read as a different thing (`aifix-lake-harness-plume-and-swarms`). Aiming at a swarm in 3D still takes a
  few corrections: two passes went over a swarm while rising. At sea the season opened with "thick food" and "thin
  food" marks, the seal's pass was marked, and the arrows kept clear of the guide's box (`aifix-sea-harness-*`).
- **Rules and words** in `tests/unit/aifixLake.test.ts` (21 tests): the marks, the bird chip, the camera's pitch limits,
  the marker box, and each reworded line done literally over seeds on both difficulties.

## 1. Feeding in the lake was invisible

Cause: each bite was drawn as a life-size swarm of specks (`midwater.ts`, about 3 mm), under a pixel beyond a couple of
lengths; the home-water plume (`scent`, state `plume`) was a pale mint additive glow, and spring's current specks were
the same glow, bigger.

- **Plankton's own look** (`midwater.ts`, tuning `src/render/foodLookConfig.ts` `PLANKTON_LOOK`): the specks keep their
  life size but never draw under 2.2 px, and each bite gets a soft warm-gold glow (one extra Points draw, additive,
  carrying a little farther through the fog than the scenery, breathing slowly). Rich swarms are larger and brighter.
  The specks are gold too, never the plume's mint.
- **Spring's current** (`Renderer`, `DRIFT_LOOK`): short pale streaks lying along the drift to the outlet
  (`driftStreak`), not round glows (`aifix-lake-spring-*`).
- **The Field guide points at food** (`src/render/foodMarks.ts`, `GuideStep.point`, `Guide.pointing()`): while the
  feeding step or the lake-days step is up, a dashed gold "food" ring sits on the nearest swarm, or an edge arrow when it
  is off screen. By day it picks the nearest swarm down in the cold water if there is one (`FOOD_MARKS.fryDayDepth`), so
  it never sends the fry up into a bird's reach; never at night. Only on a guided first life.
- **"Go down after it" by day:** checked in the sim (`fryDay`, `planktonDepth`): the rich swarms sink to 7 u and thin out
  through the day, so early in each day there is food deep (test: more than 3 bites below the warm layer 5 s into the
  first day, four seeds). With the new glow it can now be seen there (`aifix-lake-day-deep-after`); late in the day
  little is left, as the line already says.
- Words: the feeding step and `fry.controls` say the swarms "glow gold"; `fry.day.short` says "go down after its glow,
  out over the deep water".

## 2. The lake camera fought the player

Cause (`cameraRig.ts`): the boom followed 30% of the fish's tilt and the gaze looked ahead along its full tilt, so a dive
looked down at the bed and a climb up into the sky; and a fish still tilted down after it had reached the bed kept the
camera above it, looking straight down (seen again in the replay before the second fix).

- The gaze's look-ahead follows only `viewPitch.lookPitchShare` (0.35) of the tilt, and the view never pitches more than
  0.6 rad down or 0.38 up in the chase view (1.05 down in the high view), unless that is needed to keep the fish itself
  in frame (`clampViewPitch`).
- The camera follows the fish's tilt only as far as the fish is travelling that way (`travelPitch`): nosed into the bed,
  it is seen level. Climbing, the boom follows only `riseShare` (0.4) of its share, so the camera doesn't drop below a
  rising fish.
- Not reproduced: "the camera inside the bank" (t896). The shots and the replay along the weed shelf did not show it;
  left for the owner's checklist with the rest of the camera (item 494).

## 3. "Deep water" could not be found under a merganser; the bird at the lens

- **The bird chip** (`fryBirdChip` in `src/ui/vitals.ts`, the `#hud-water` chip, `fry.cue.*` captions): while a
  merganser is on the surface or diving it says "the bird can reach you: dive", "deep enough for the bird" (calm style)
  once the fry is below `fry.mergReach` as the sim reads it (Field guide's shallower reach included), or "too shallow
  here: out past the weeds, then dive" where the bed itself is within reach (the weed shelf). Off in Documentary view.
  Test: a fry that dives until the chip says deep enough and stays there is never taken (both difficulties).
- `fry.merganser` now says "Go out past the weeds, over deep water, and dive: over the shallows it can reach you."
- **The merganser at the lens** (`LENS.lakeBird` in `cameraConfig.ts`): over a fry the bird is many lengths long, and a
  male's white body seen from below filled the screen. Its materials are drawn at 0.4 brightness in the lake (a dark
  shape against the bright surface, as the warning describes) and its lens fade reaches twice as far
  (`lensFadeOn(obj, scale)`; the switch's value scales the fade distances, 1 as before; no new shader program).
  `aifix-lake-bird-lens-after`: a dark, thinning shape at the edge instead of a pale band.
- **"Deep by day" led to a char:** `fry.charDeep` (with a new `.short`) and the lake-days step now say what saves you
  there: swim on away from it into the dark, where it soon loses you (test: by day at 7 u, swimming away escapes every
  time on both difficulties; doing nothing does not).

## 4. Holding burst was a trap

Checked before choosing words (`tests/unit/aifixLake.test.ts`, smolt run, 30-40 seeds): "tap burst" is not true here.
On Wild, a merganser's chase is escaped only by about two seconds of burst from the warning; taps (0.25 s on, 0.35 s
off) escaped 15% of the time against 97% for a held burst. What the lines lacked was how long, and when to stop:

- Merganser (`smolt.merganser` and `.short`): "burst on downstream past it right away, a second or two, then stop" (a
  2 s burst gets clear 90%+ on both difficulties and leaves 0.3 more energy than holding on).
- Char at the outlet (`smolt.char` and `.short`, the guide's outlet step): "as the char closes in, burst on downstream,
  and let go once it is past" (bursting only once it is within 2.5 u got clear every time, with more energy left than
  bursting through the whole lunge: Wild 0.74 against 0.27).
- The burst lesson in the lake: "a quick dash. Keep it short: held down, it drains your energy fast." How to play and
  the smolt objective say to keep bursts short. The controls picture keeps "burst" (the falls step says "hold burst",
  which is right there).
- No rule was changed. If the owner wants a held burst to be one dash, that is a rule change for a later session.

## 5. The ocean was long and empty

- **Both patches on screen:** each season's two patches get a soft rose glow at their centre (`krill.ts`,
  `SEA_PATCH_LOOK`), sized by the patch's live food and brighter for the richer one; and "thick food" and "thin food"
  marks (`foodMarks.ts`) for the first 9 s of every season, and again whenever the fish is more than 16 u from both.
  "Thick" is the sim's own richer patch, where the season's hunter comes (`oceanView().patches[].rich`, read-only).
- **Hunters passing:** a pale "seal passing" / "orca passing" / "shark passing" mark during a hunter's pass
  (`oceanLife.ts` state `pass`), and the camera's soft threat look turns toward it (`CAMERA.passLook` 0.7), so the shape
  the caption names comes into frame (`aifix-sea-pass-after`). Danger music, threat markers and bots still ignore passes.
- **The ocean map** was shown (`aifix-sea-map-*`), but for 1.5 s after a 3.5 s skip that fades to dark; it now stays 4 s.
  Its season line said "thin food" for a lean season, which would read like the patch mark: now "less food than usual".
- The objective (which names the choice) now shows by itself at the start of the stage (below).

## 6. Smaller

- **The objective only behind H:** it now shows by itself for 14 s (`VITALS.objective.show`) at the start of every stage
  and of each of the fry's moments (summer, winter, spring), in every life; hidden while the ocean map is up, and left
  out on a short touch screen (a phone held sideways), where the top is taken by the rings, the buttons and the journal
  chip (`touch.css`).
- **The estuary's letterbox shot** (`cinematics.ts`, `CINEMATICS.raiseSteps`): a shot planned below a fish lying near
  the bed was pulled in along the line to the fish and came in against it (or past it). It now tries the same spot raised
  (fish height and a little above) before pulling in, so the fish is framed down the channel
  (`aifix-sea-estuary-shot-*`).
- **Char at the smolt outlet:** now say what to do (item 4).
- **Markers over the Field guide** (from the playtest's list): a marker or arrow that would sit on the guide's box moves
  just below it or to its right (`clearOfBox` in `vitals.ts`).

## Speed

`node scripts/perf.mjs low --stages=fry,smolt,ocean --seconds=4`, before and after, two rounds each on the shared
machine: fry 42.0/30.5 → 30.7/32.9 fps, GPU 20-22 → 20-21 ms, 24 → 25 draw calls; smolt 39.5/33.3 → 32.4/35.0 fps,
19-21 → 19 ms; ocean 55.8/59.1 → 54.2/59.8 fps, 10 → 8 ms, 13 → 13-15 draw calls. Level within the noise (the
machine's load moved between 2 and 10 during the runs); the plankton glow and the patch glow are one draw each.

## Left for others or for the owner

- Feeding still takes aiming in three dimensions (two passes over a swarm while rising in the replay). The eat distance
  (0.9) is a sim rule; not changed.
- A held burst as a single dash (a rule change), if the owner wants it.
- The camera inside the bank (not reproduced).
- The egg, the return's track and nets, and the spawning grounds (the playtest's items 1-3, 7 in the egg, 8, 9):
  other sessions.
