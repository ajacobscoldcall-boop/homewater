# Fixes after the AI Documentary view playtest (doc6)

The playtest (`docs/aiplay/documentary6.md`, play log `docs/aiplay/playlogs/doc6.json`) played a Field guide first
life with **Documentary view on** (Settings, Gameplay). Twelve fish died, seven in the home river. What a player who
chose that view could not do came down to one thing: the lines named marks the view does not draw, and the view had a
cue (the blue edge light toward the magnetic track) only for the track.

The "before" pictures are the playtest's own (`docs/gallery/aiplay-documentary6-*.png`); the "after" pictures are
`docs/gallery/aifix-doc6-*.png`, taken in the built game with Documentary view on at the playtest's `?quality=low`
(`PW_PORT=4391 node tests/smoke/aifix-doc6-shots.mjs`, `CINE=1 ONLY=cine` for the cinematic). Tests:
`tests/unit/aifixDoc6.test.ts` (15) and `tests/smoke/aifixDoc6.spec.ts` (2). Merged with the river and bears round
(49a4121) before the final checks.

## 1. Lines that point at marks this view does not draw

**Cause.** "follow the HOME mark", "turn round (marked)", "Turn back along the shore to its mouth (marked)", "the way
marked", the falls' "run from here" and "leap here" rings, the practice ledge "(marked)", the silt's "big stone
(marked)", "at the food mark", "the deep water mark", "out of its reach (marked)" and "Rings spreading" all assume the
marks; in Documentary view nothing on screen answers them (shots 06, 13).

**Change.** Two parts, so every such line has something to point at and says what it points at.

- **A soft light wherever a mark would be** (`src/ui/docCues.ts`, wired in `screens/play.ts` `docWays`): the place the
  mark would mark, found through the mark's own function (`markPoint`), so the two never disagree. While the place is
  off screen, a soft light at the screen's edge toward it (the existing `#edge-pull`, now coloured by kind); while it is
  on screen, a soft glow over the place itself (`#way-glow`: a breathing radial light, no ring, no words; still with
  reduced motion). Blue for the way on (home at the fork or across the lake, the coast's home river, upstream, the
  plunge pool's run and leap spots, the practice ledge, the smolt run's way to the sea, the egg's moving water), green
  for the way out of a danger (out of a bear's reach, past it while it rests, the lake's weeds or deep water, the stone
  to hide by from the sculpin), gold for food out of sight (the nearest bite at sea, the lake's nearest swarm). The
  first that applies is shown, the way out of danger first; a place within 1.2 u of the fish shows nothing (it has
  arrived). Tuning in `DOC_CUES`.
- **Documentary words** (`text.ts` `docId`, `useDocWords` set each frame from the setting): a caption with a
  `<id>.doc` line shows and reads that line while the view is on, whole (no **more**). 23 lines: the fork (left, right,
  faint), leaving home, back at the coast, lost among the mouths, the wrong branch, the estuary's ready line, the
  egg's "crawl to the marked stone" chip, the lake's and the smolt run's "deep water mark" chips, the merganser, the
  Dolly Varden's lesson, rings and chase lines ("its shadow is on the bed"), the smolt run's char and seal, the sea's
  seal ("a pale flash at the edge"), the river bears (three lines) and the lake's bear ("the rust-red light", "the soft
  green light"), the lip bear above the lip. The Field guide's steps that name a mark have `docText` (silt, the sea's
  food, the practice ledge, the falls, the fork, the lake's way home, the estuary's ready readout). Each doc line is
  tagged in `claims.json` like its caption; the recording script was regenerated (577 lines).

**Before / after.** Shot 13 (fork, "follow the HOME mark", nothing drawn) against `aifix-doc6-fork.png` (the guide
names the soft blue light, which sits up the home branch). Shot 06 (estuary "the way marked") is the same light toward
the open sea.

**How a player perceives it:** with Documentary view on, a soft blue, green or gold light shows where to go (at the
edge, or over the place), and the lines say "the soft blue light" instead of a mark that isn't there.

## 2. No sense of upstream in the home river

**Cause.** In this view the upstream mark had an edge light only once the fish had faced downstream 1.5 s or been
carried 6 u back (`StuckWatch`), and only while the mark itself was off screen; nothing showed at all while it was on
screen. The stuck chip was hidden in this view.

**Change.** `StuckWatch.docPoint` brings the upstream light as soon as the fish has faced downstream 0.6 s
(`STUCK.docTurned`) or pushed on for 1.5 s while moving up the river slower than 0.4 u/s (`docNoWay`, `docHeadway`),
besides wherever the mark would show (including the merged round's "no headway" in the rapids); it is the same point
as the mark, so the falls and the fork keep their own cues. The stuck chip ("stuck: turn left (A)", and the rapids'
"no headway: short bursts") now shows in Documentary view too.

**Before / after.** The report's Reed and Lupine turned back unseen; `aifix-doc6-upstream.png` shows a fish facing
downstream with the blue light at the bottom edge (upstream is behind it). The smoke test checks the light at the bottom
edge with no marks drawn.

**How a player perceives it:** turned round or getting nowhere in the home river, a soft blue light at the edge shows
which way is upstream within a second.

## 3. Bears: where is the bear, and where is out of reach

**Cause.** The bear's warning in this view was the amber all-round warning flash (also shown for heat and low fat) and,
only while the bear was off screen, a dark shadow at the edge; "drop back out of its reach" had nothing to show where.

**Change.** `docThreatEdge`: a river bear's warning gives a rust-red light at the edge toward the bear, on screen or
off, stronger as it strikes (`#edge-shadow[data-kind=bear]`); the out-of-reach spot (the merged round's held escape
point, `EscapeHold`) and the go spot after a miss get the green light. The bear lines' doc wording names both ("A bear
at the bank (the rust-red light). Wait at the soft green light until it swipes, then swim past.").

**Before / after.** Shot 11 (amber edges) against `aifix-doc6-bear.png` (rust-red at the top right toward the bear,
green at the left edge toward out of reach). The smoke test checks both, and the line.

**How a player perceives it:** a bear's warning lights the edge rust-red on the bear's side, and a green light shows
where to wait.

## 4. The lake: food, weeds, and a strike with no line

**Cause.** Food: nothing pointed to a swarm out of view. Weeds: "dart into the weeds" with no weeds in view. Death 8
(Vetch, a sibling): the sim says the teaching char's line only in a first life (`fry.lessonRings` needs the lesson
grace) and the plain char line once a fish (`emitOnce`), so a sibling's lesson char, and any later char, warned with no
caption at all. This applied in every view.

**Change.** In Documentary view the lake's nearest swarm gets the gold light while none is within 8 u and nothing hunts
(`fryFoodWay`; not at night); a hunting Dolly Varden or merganser brings the green light to the weeds or deep water (the
same openings the marks use, `fryEscapes`). In every view, a char warning that comes with no char line gets one in the
shell (`addedWarningLines`: `fry.lessonRings` in the lesson, else `fry.trout`), so the sim and every determinism hash
are unchanged.

**Before / after.** Shot 03 (the char on the fish, no caption) against `aifix-doc6-fry-char.png` ("A Dolly Varden is
coming: its shadow is on the bed. Dart into the weeds (Shift), toward the soft green light." with the green light at the
right edge toward the weeds); `aifix-doc6-fry-food.png` shows the gold light toward food out of view.

**How a player perceives it:** every char that hunts the fry comes with a line; in Documentary view a gold light leads
to food and a green one to the weeds.

## 5. Hunters at sea: the lunge, and an orca head on

**Cause.** "as it lunges" was timed in the other view by the mark's emptying pie; this view had none. An orca charging
straight down the chase camera's line could not be judged: the camera's threat look swings the boom toward the threat's
bearing, which is nothing when it is dead ahead or behind.

**Change.** A hunter's attack (a seal's or char's lunge, an orca's or shark's charge, a merganser's dive) flashes the
edge pale toward it in Documentary view (`#edge-shadow[data-kind=lunge]`), and the seal and char lines say "when it
lunges (a pale flash at the edge), burst". For a straight-line charger (orca, salmon shark) within 0.45 rad of the
camera's line, ahead or behind, the boom swings at least 0.8 rad aside (`CAMERA.threat.lineCone`, `lineSwing`,
`CameraAim.threatCharge`), in every view, so its path crosses the frame.

**Before / after.** Shot 07 (orca coming down the screen) against `aifix-doc6-orca.png` (seen from the side of the
fish's line); `aifix-doc6-lunge.png` shows the pale flash at the right edge toward a lunging seal.

**How a player perceives it:** the moment a seal lunges the screen's edge flashes pale on its side; an orca charging
head on is seen from the side.

## 6. Every view

- **Play log:** `PlayLogSettings.documentaryView` (optional; older logs read as "not recorded", `version` stays 1); App
  records it; `npm run playlog` lists it in the settings mix. *A player perceives:* nothing directly; the owner can now
  split exported play logs by this setting.
- **The cinematic inside a fish (shot 14):** a cinematic shot's camera is pushed straight away from any other fish
  within 1.5 × the player's size (`clearOfFish`, `CINEMATICS.fishClear`, `fishClearKinds`), then kept in the water.
  `aifix-doc6-cinematic.png`: the "This is the river" shot with a migrant placed where its camera would sit. *A player
  perceives:* the home river's shot shows the river, never the inside of a fellow migrant.
- **Siblings resumed into bears:** a sibling that takes over mid-return is not warned at by any river bear for
  `return.resumeBearGrace` (8 s, placeholder; 0 switches it off). The determinism cases never resume, so no hash moved;
  the unit test checks a bear just above a resumed sibling stays quiet for 6 s, and warns with the grace at 0. *A player
  perceives:* a sibling starting at the river mouth or above the falls has a few seconds to find its fish before any
  bear warns.
- **Gap buoys on Low:** the gap buoys glow a little of their own colour on every preset and are drawn 1.7× larger with
  more glow on Low (`NET_ENDS.lowBuoy`, `glow`, `lowGlow`; render only). `aifix-doc6-nets.png` against shot 09. *A
  player perceives:* the white buoys at each gap stand out on Low.

- **The title's download:** this round's code and words took the JavaScript the title waits for to 496.0 KB gzipped
  (the river and bears round had left it at 493.9; `tests/smoke/load.spec.ts` allows 495). As that test asks, code only
  a menu needs now loads when first wanted: the Settings screen (with its Audio, Graphics and Play log panels) is
  fetched from `lazyScreens.ts` (`settingsScreen`, prefetched with the others 3 s after the title), and the content
  warning and gore choice the setup page shares with it moved to `screens/content.ts`. Now 493.6 KB. *A player
  perceives:* nothing (Settings opens as before; on a slow line the title comes a little sooner).

## Merged with the river and bears round (49a4121)

Kept both sides: `addedWarningLines(events, stage, lip, fryLesson)`; the stuck chip's held side and the rapids chip,
both now shown in Documentary view; `StuckWatch.point` and `docPoint` both count the merged "no headway"; the new
lines with marks (`return.lipBearAbove`, `return.forkFaint`) got doc lines; the Field guide's reworded ledge and fork
steps got `docText`; the Documentary cues use the merged `EscapeHold` for out of reach.

## Merged with the phone marks round (20feb39)

Kept both sides: Settings loads when first opened and its Play log tab separately, Running dry's screens too
(`lazyScreens.ts`; title's download 494.3 KB); the paused screen hides `#way-glow` and the phone round's
`#flow-arrow-label`; the reworded seal lines' Documentary words follow them ("turn till it is beside you … burst
straight ahead"); the new guide steps that name a mark (the smolt run's split, the river mouth's seal, the sea's seal)
have `docText`.

## Left open

- Read aloud in Documentary view still says no directions (`directionCues` is off in this view; speech code was out of
  scope). The doc lines are read aloud in their doc words.
- The colours of the lights are an owner's feel call (checklist 1064).
- The egg's sculpin stone and silt gap get the same lights, checked in unit tests but not photographed (a passive
  alevin is lost to the flood before the sculpin comes in a later-life nest).
