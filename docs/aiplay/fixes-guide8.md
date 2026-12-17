# Fixes after the AI first-timer's eighth playtest: the Field guide, captions and small faults (16 Dec)

From `docs/aiplay/firsttimer8.md` problems 5, 6, 7 and 10 (its "Smaller notes"), with the turn log
`docs/aiplay/playlogs/firsttimer8-turns.log`. Other sessions this round have the home river's rules and lines (bears,
rapids, anglers), the camera and the marks' words and arrows; nothing here touches those. Shots:
`docs/gallery/aifix-guide8-*.png` (`-before` from the build at e5f378a, `-after` from this one;
`PW_PORT=<port> PREFIX=<name> node tests/smoke/aifix-guide8-shots.mjs docs/gallery`, `ONLY=setup,egg,night,dusk,split,river,card,end`).
Tests: `tests/unit/aifixGuide8.test.ts` (15). Nothing in `src/sim` changed, nothing saved changed shape, no
determinism hash moved.

## How a player perceives each change

- **The guide's count** goes up one at a time: "step 4 of 9" is followed by "step 5 of 8", never "step 6 of 9".
- **The smolt run's split** gets its Field guide step even when a bird's step is up and the channel is taken at once.
- **Up the home river** the guide box stays: "Swim on up the home river…", for a sibling resumed at the mouth too.
- **A sibling resumed up the return** is told what lies ahead (the river, the falls, the lake), not the coast behind it.
- **Lake days**: the guide's readout says the move for the time of day ("dusk: rise (Space) to the gold swarms and feed
  now"), and the box pulses as dusk, night, dawn and day come.
- **Old lines** cut by a warning come back only within 4 s; "Free. The hook tore loose…" no longer returns after a bear.
- **"Ready for the sea"** waits while gulls are overhead and shows when they have gone.
- **"Swim up"** cuts in the moment the yolk is ready (at 15%), instead of at 1%.
- **The return card** says "The river runs warm for a fish coming home now." when it does but the year line doesn't
  say warm, and the journal entry is called "Warm water", not "Warm, low water".
- **Over the falls** the rapids' "Slack water behind the boulder" line goes.
- **The nest's "this is you" ring** is whole (it was cut along the gravel's surface).
- **The guide's header** stays on one line ("FIELD GUIDE · STEP 1 OF 8").
- **The setup page's pinned row** is solid with an edge, and says "More choices below ▾" while they are.
- **Lake nights** are moonlit and blue: the fish, the bed and a hunting char can be made out.
- **The AI play harness** now sees the post-spawn cards at their real pace (they always were for a player).

## 1. Guide steps skipped (problem 6)

**Seen.** The box went from step 4 to 6 in the fry, 3 to 5 on the smolt run and 2 to 4 on the return, and the
skipped step "had said something I never saw".

**Cause.** Two different things. (a) In the fry and on the return the step between was passed over on purpose because
its moment had gone (the weed-edge lesson's step once the summer begins, review 12; the coast's steps once past it), but
the box counted it, so the number jumped and read as a step missed. (b) On the smolt run the step was really lost: the
bird step's `minShow` (5 s) held it on screen while the split came into view and the fish, bursting from a char,
was in the side channel within the same second (turns 431-439); when the bird step finally let go, the split's step was
already done and was passed in the same frame, unseen. Its caption (`smolt.split`) had been kept off the screen because
that step was still to come, so neither the line nor the step was ever shown (problem 7, "No 'the river splits' line
ever showed").

**Change (`src/ui/tutorial.ts`).** The box counts only steps whose own words were shown (`GuideState.unseen`, `own`;
`guideCount`; `GuidePrompt.count`): a step passed over unseen leaves both numbers, so the count goes up by one and the
total shrinks. A step held by `minShow` gives way at once when the next step's own moment (`when`) has come
(`nextMomentCame`), and a `minShow` step is not passed in the frame it is reached if it can be seen (`minHeld`): the
split's step shows for its 5 s even with the channel already taken. A caption covered by a step still to come is no
longer kept off the screen once that step will be passed over (`guideCovers(…, gone)`, from `Guide.covers`).

**Before → after.** Test 1: fry "4 of 9" → "6 of 9" before, "4 of 9" → "5 of 8" now. Test 2 plays the playtest's
smolt case (bird step 1 s up, split in view, side channel taken 0.1 s later): before, the split's step was never shown;
now it shows, as "4 of 6", for 5 s, then "5 of 6". Shot `aifix-guide8-split-after`.

The two channel marks both saying "turn left", then both "turn right" (turns 432-434), were right: the fish was
turning hard while bursting from the char, and both channel mouths lay off the same edge of the screen. The marks'
words are another session's; nothing changed there.

## 2. No guide box up the home river, and a stale objective (problem 6)

**Seen.** Wren's box went away after the coast step and came back at the practice ledge (turns 1433-1460); Tundra,
resumed at the river mouth, had none until the plunge pool (1497-1589). Tundra's corner objective still said "Follow
the faint magnetic track to the coast. Slip through the nets…".

**Cause.** The practice ledge's step waits for the ledge (`when`) and had no `waiting` words, so from the river mouth
to the ledge the box was hidden. The objective is per stage, whatever checkpoint the fish started from.

**Change.** The ledge step waits with "Swim on up the home river (W). When a bear or an angler's lure is near, its line
and its mark say what to do." (`RIVER_WAIT`; Documentary view: "…its line and the soft lights at the edge…",
`waiting.docText`). The ledge's mark shows only once its own step does (`Guide.pointing` returns nothing while the box
shows waiting words; the playtest's "the practice-ledge mark kept pulling me toward the bank"). The return's objective
follows the checkpoint reached (`objectiveFor` in `src/ui/text.ts`, `RETURN_FROM`): from the river mouth "Swim on up the
home river, past its bears and anglers, and leap the falls…", above the falls the fork and the lake, at the lake the
wait; on the stage card, read aloud and in the corner.

**Before → after.** Shots `aifix-guide8-river-guide-before/after` (a sibling resumed at the river mouth: no box /
"FIELD GUIDE · STEP 2 OF 6 Swim on up the home river…") and `river-card` (the card's objective). Test 3.

## 3. Captions that came back, and two lines at once (problem 6)

**Seen.** "Free. The hook tore loose…" came back after a bear's warning and its "go now" (turn 1484, 7.4 s later);
"Other sockeye from this river are coming home too" came back (1525, 7.8 s later); "Slack water behind the boulder"
stayed up through the leap (1627-1634); "Ready for the sea: swim on out to the open sea (W)" showed under gulls while
the guide said dive (529-532).

**Cause.** A line a warning cuts within 2 s of showing is put back once (`requeued`, AI first-timer round 2) and may
wait as long as any line of its tier (8-10 s), so it came back after the warnings it gave way to, and after the moment.
The ready line: the sim says it only while no gull is over the fish (`estuary.readyWaitBirds`), but it waited in the
queue behind the seal's line, and gulls had come by the time it showed.

**Change.** A line put back after a cut may wait only `CAPTION_QUEUE.requeueKeepMs` (4 s; `CaptionItem.cutAt`), then
goes to the journal's This life page. `CaptionQueue.hold` keeps lines off the screen while something they contradict is
under way: they keep their place without ageing, one on screen is cut and put back, and they show once released
(`heldNow` in `captionConfig.ts`: `estuary.ready` while a bird shadow is up; called every frame from `screens/play.ts`).
`return.falls` and `return.firstLeap` supersede `return.eddy` and `return.rapids`.

**Before → after.** Test: the hook line cut 0.6 s in by a bear and its go-now no longer comes back; one cut by a short
warning still does. The ready line waits 14 s under gulls without going to the journal and shows when they go.

## 4. "Warm, low water" in a high-water year (problem 6)

**Cause.** The return's water warms with the year's temperature as this fish meets it (`yearEffects`: a late-run fish
in a year a shade warmer than usual), while the card's year line names the year's own flow and run only ("High water.
A small run."). Then the river's cool refuges said "Cooler water in the deep pool" and unlocked the journal entry
titled "Warm, low water".

**Change.** The return card adds `card.warmRiver`, "The river runs warm for a fish coming home now.", when the river runs
warm for this fish (`riverWarmth` at the refuge threshold) and the year line doesn't say warm (`stageCard.ts`; tagged
`device` in `claims.json`; not recorded, as card lines). The journal entry is titled "Warm water" (its text already
covers warm and low-water years). Shot `aifix-guide8-return-card-before/after`.

## 5. Dusk unannounced (problem 6)

**Cause.** In a guided life the lake-days step covers `fry.dusk`, `fry.dawn` and the other times of day, so their lines
never show; the box said only "dusk," in its small readout, and the merganser's warning held the caption box.

**Change.** The readout says the move for the time of day (`TOD_DO`, `dayLine`): "day: stay deep (C) in the cold, dark
water", "dusk: rise (Space) to the gold swarms and feed now", "night: too dark to see much food; dawn comes next",
"dawn: feed at the gold swarms (Space) before full day". The box pulses (its step animation) when the time of day
changes (`GuideStep.attention`). Shot `aifix-guide8-lake-dusk-before/after`.

## 6. The flood and swim-up (problem 5)

**Checked.** A person reading the screen 0.8 s late, steering by where the flecks and the upstream arrow showed upstream
that long ago and seeing the alevin's own heading as it turns, holding dive: later-life nests (the flood and one
other), 40 seeds, Field guide 0 of 40 floods lost, Wild 2 of 40 (test "the flood", 24 seeds). A reader of the chip's
words alone (no picture), 0.8 s late, overshoots every turn (the alevin turns about 1.9 rad/s, the flood's tolerance
is 0.5 rad) and is lost 28 of 40 (Field guide) and 35 of 40 (Wild); tapping the key 0.15 s at a time, 4 and 13. The
playtest's Ember was holding C alone for 3 s while the chip said "turn right (D)" (turns 32-34), as its report says.
So the flood's rule is fair to a person watching the alevin, and nothing in the flood changed; `alevin.siblingShortNest.fieldGuide`
is untouched (the owner's call).

**Swim-up.** "The yolk is nearly gone. Swim up…" (`egg.ready`) was a do-line; in generation 2's nest it waited behind
"The flow flushes the silt out of the gravel…" (a science line about 9 s long), showing at 1% yolk while the ring had
read critical for 4 s. It is now a warning: it cuts in at once (at 15%). In a guided nest the step on screen when the
yolk runs low covers it, and "Now swim straight up" shows the frame after, as before. Test "the swim-up line".

## 7. Small faults (problem 10)

- **The nest's ring** (shot 01): the "this is you" sprites were depth-tested, so the gravel's surface through the
  alevin cut the ring along a straight line. In the egg stage they are drawn over the gravel (`youGlow.ts`,
  `depthTest` off there only). Shot `aifix-guide8-egg-ring-before/after`.
- **"STEP 1 OF 8" wrapping**: the label is `white-space: nowrap` (`styles.css`). Same shots.
- **The setup page's pinned row** covered the cards below it, and they showed faintly through: the row is solid with
  an edge, and says "More choices below ▾" while the page scrolls on (`setupMore` in `screens/setup.ts`,
  `.panel.setup`). Shot `aifix-guide8-setup-before/after`.
- **Lake nights near black** (shot 07): render only, the sim's light (0.14 of day) and every hunter's sight are
  unchanged. At full night `PACING.fryNight.moonLight` (0.3) of daylight is added to the light the scene is drawn with
  and the water's colour is drawn 0.55 of the way to a dim moonlit blue (`lakeNightLift` in `fryNight.ts`, used by
  `Renderer.updateAlevin`). Mean brightness of the lower half of the frame 20 → 30 (of 255). Shot
  `aifix-guide8-lake-night-before/after`.
- **The post-spawn sequence in about a second**: under test automation (`navigator.webdriver`) the game shortens it
  for the smoke tests, and the AI harness is test automation. A player always saw about 3 s a card. The harness now
  sets `window.__hwRealTime`, and the game takes no shortcut then (`endOfLife.ts`, `tests/aiplay/server.mjs`); measured
  in the built game with it set: the second card came 3.3 s after the first, the recap after the last.
- **A river bear's legs hanging over the bank** (turns 1456, 1483): not reproduced. Two tries in the built game with a
  bear warning by its bank at a low camera showed the bear and its splash as before; the per-turn shots of the playtest
  were not kept. The camera by the bank is another session's.

## Left

- The death screens' first words repeat their title ("Washed out" / "Washed out. A surge…") (not in this round's list).
- The bear's legs above (not reproduced).

## Checks

- `npx tsc --noEmit` passes; `npx vitest run`: 143 files, 1,633 tests passed (1 skipped), but the run exits 1 on two or
  three "Timeout calling onTaskUpdate" worker errors: the shared machine's load average was 10-30 on 4 cores (other
  sessions' builds and browsers), and the long synchronous files (spawnChoices 195 s, dryRun 104 s) starved the worker's
  messages. No test failed.
- Chromium smoke (`PW_PORT=4692 npm run smoke`): 80 passed, 7 failed, every one a timeout in a test that plays in real
  time (dryrun 20, instructions 73, 137 and 202, life 15, review10 35, sound 10: a keypress, `page.evaluate` or a
  screenshot waiting on a starved browser). Re-run alone with one worker they timed out again; dryrun 20 and
  instructions 73 fail the same way on the build before this round (e5f378a) under the same load. To re-run on a quiet
  machine.
- The title's initial JavaScript: 490.96 KB gzipped (489.93 before; budget 495).
- The smoke screenshots were looked at (`menus-first-run.png` shows the setup page's new pinned row on a first visit,
  `01-egg.png` the guide's one-line header).
