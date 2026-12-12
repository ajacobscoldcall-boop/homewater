# After the AI first-timer's second round (12 Dec)

`docs/aiplay/firsttimer2.md` (and the second, independent report `firsttimer2b.md`) played a Field guide first life from
the screen only. Five of six deaths came after the sea; three fish of the second report reached the lake with full
colours and never found home. This is what changed for the items in this session's area, how each was reproduced, and
how a player perceives it. Another session at the same time took the estuary's seals and edge-arrow clocks, the edge
markers' turn words, the net GAP pointer, the sea's first seal, the accidental second lake year, the smolt split at
night, the estuary's contradicting lines and the whole spawning grounds' rules.

Owner's rule for this pass: every change must be likely to be seen or heard in normal play. Each fix below gives one
line on what the player now sees, with a shot. Shots are `docs/gallery/aifix-ft2-<scene>-before.png` and `-after.png`,
made by `node tests/smoke/aifix-ft2-shots.mjs` (one preview of the build before this session, `44b600a`, one of this
one; `?quality=low`, 1280x720, the playtest's setting; the fish is placed in each moment through `window.__hw`).
Owner checklist: 650-669 in `docs/milestones/M1.md`.

## 1. Finding home after the falls and across the lake (ranked 1 in both reports)

**Reproduced.** In the lake, after "Ready: go home", home scent specks did exist near the home plume, but they spawned
up to 27 u ahead down the plume's middle (often 15-25 u from the fish) and anywhere from 0.8 to 5.5 below the surface,
and were drawn river-sized (about 0.6 u): in the lake's green haze, pin-pricks (`aifix-ft2-lake-plume-before.png`).
Off the plume there were none, and nothing on screen said which way home lay (`aifix-ft2-lake-lost-before.png`). Above
the falls the guide said only "On past the fork into the lake", and no line or mark said which branch.

**Changed:**

- **Specks you can see** (sim `returnLake.ts`, param `return.lake.scentDepthBand`, a game device): each home speck
  lies within 1.5 u of the fish's own depth (it was anywhere from 0.8 to 5.5 below the surface); same random draws,
  same places along the plume. Drawn 2.3× larger in the lake (`SCENT_LAKE_SCALE`; the wrong sites' specks too, so their
  comparison holds). Two further tries were dropped: laying them nearer (`return.lake.scentAhead` 0.22 → 0.12) and
  starting them on the fish's own line through the plume. Both made the balance bots read the way home worse (Field
  guide lake deaths up to 44/153, 18/165, 19/194) and the literal player's lake tests fail; the HOME mark (below) does
  the leading back instead.
  *Player sees:* large glowing pale specks round their own depth, leading on (`aifix-ft2-lake-plume-after.png`;
  before, small dots high in the water, `-before.png`).
- **A home mark when lost** (`lakeHomeView` in `returnLake.ts`, pure; `src/ui/wayCues.ts`): once the colours are on and
  the fish has been off the home plume `return.lake.pullAfter` (4 s; Field guide and Wild alike), longer for an unclear
  scent (× 1 + blur × `return.lake.pullBlurDelay` 2.5, up to about 14 s for the faintest), a soft blue **HOME** ring sits
  on the nearest point of the plume, or an arrow at the edge points to it; Documentary view gets a blue light at the edge
  (as the track has); read aloud "The smell of home is …" (`return.cue.home`). The mark leads back to the plume, not to
  the home stream: the specks do the rest, so a poorly imprinted fish still has the harder search (wider, scattered
  specks; the other sites' smells reach further), never a blind one.
  *Player sees:* "HOME" (or "HOME · BEHIND") within seconds of losing the scent (`aifix-ft2-lake-lost-after.png`).
- **The fork** (`returnScent.ts`, param `return.forkSayFrom`; `forkHome` in `return.ts`): coming up to the fork above the
  falls, a clear scent (clarity at or above `imprint.confusedBelow`) says which branch: "The smell of home comes down the
  left-hand branch" (or right; facing upstream, steering right turns toward +z), and a **HOME** ring sits up that
  branch until 10 u past the fork (`return.forkMarkPast`); an unclear scent says "the smell of home is faint. Follow the
  specks up one branch; back out if they fade" and gets no ring. Once the fish has been up the wrong branch, a pale
  **tried · not home** mark sits at that branch's mouth while it is near the fork (round 2b: the same wrong branch twice).
  *Player sees:* the HOME ring on the branch to take (`aifix-ft2-fork-after.png`), and the fork's line.
- **The Field guide** (return now 8 steps): "Upstream to the fork, then up the branch the pale specks of home scent
  come down (or the home mark)…", "The lake. Wait out in open water until the colours ring is full…", "Ready: go home.
  Follow the pale specks… Lost them? Turn toward the blue home mark, or the light at the edge…". `return.lake.lostScent`
  now says to turn back and look for the pale specks.
- **The camera at the lake's shores** (round 2b): the shore's boulders and cobbles (and the river's and the falls')
  dither out where they stand between the camera and the fish (`seeThrough`), so a fish among the shore rocks stays in
  view (`aifix-ft2-shore-after.png`).

Literal player (`tests/unit/aifixFt2.test.ts`): off the plume, steering at the HOME mark at an easy swim gets back to the
home water on three seeds; then over 85% of the specks lie within 2.5 u of its depth, over a third within 16 u, and
over 70% ahead toward home. The mark shows after 4 s for a clear scent and later (under 30 s) for an unclear one. The
existing literal lake tests (`tests/unit/instructions/return.test.ts`) pass unchanged.

## 2. The home river (ranked 2)

**Hooked.** *Reproduced:* the hook's line was said once a fish (`emitOnce`), so a later sibling hooked got none; the
first fish's line waited behind "Give it a wide berth" (a warning held 2.5 s), while Field guide's hook lands a fish in
3.25 s; the HOOKED ring said nothing to do. *Changed:* every hook says "Hooked! Burst (Shift) again and again: 3 hard
pulls tear the hook free before the line lands you" (the count from `return.hookPulls`); it supersedes "Give it a wide
berth", and "Free" supersedes it; the marker reads **HOOKED · BURST**; a red chip by the rings counts down ("hooked:
burst 3 more", `hookView` in `return.ts`). *Player sees:* the red chip and the line the moment it is hooked, counting
down with each burst (`aifix-ft2-hooked-after.png`, `aifix-ft2-hooked-pull-after.png`). Literal player: doing as the
line says tears free on three seeds; a second hook says it again.

**The camera in the rapids.** *Reproduced* (`tests/smoke/aifix-ft2-camera.mjs`: the real rig with the real scenery
probe, a fish moving and turning along the rapids by both banks, 824 runs of 6 s): the camera came within 0.9 u of the
fish's middle (inside the fish) in 99 runs, 1.6% of frames, as close as 0.0004 u. Two causes: the rapids' boulders
blocked the boom from behind, and by a bank the boom's sideways swing eased at 3/s while the fish kept turning, so it
never reached open water; and when it swung, the boom kept the length measured for the old swing. *Changed*
(`cameraRig.ts`, `cameraConfig.ts`, render only): pulled in below 42% of its length, the boom also tries the sides and
the front (`dodge.wide`), cuts to a clearly better swing at once and is measured again for it; the rapids' boulders let
the camera pass (`cameraPass`) and dither out between camera and fish. *After:* 9 runs, 0.29% of frames, never nearer
than 0.78 u; about one cut in three runs of a fish hugging a bank. *Player sees:* their fish whole in the rapids, with
boulders thinned where they would hide it (`aifix-ft2-rapids-bank-in-after.png`).

**Fellow migrants at the lens** (round 2b: a migrant's face filled the screen): migrants within 8 u are capsules the
play camera keeps clear of, as it does of hunters (`MIGRANT_LENS`, `Renderer.cameraAim`). *Player sees:* migrants pass
beside the view, not through it (`aifix-ft2-migrant-after.png`; the before build did not show it in the same scripted
place, so there is no before shot).

**Waiting out a bear.** *Reproduced:* "Wait in deeper water" sent a fish against the bank slope (shallow, inside the
swipe). *Changed:* while a river bear warns and its swipe would reach the fish, a green **OUT OF REACH** ring marks the
nearest spot it would not: outside the swipe's radius (plus `return.escapeMargin`) or deep below its reach, in water at
least `return.escapeWater` deep, preferring the pool below (`bearEscape` in `return.ts`, the strike's own reach rule).
`return.bearAgain` says "Drop back into the pool below, out of its reach, until it swipes, or dash past fast".
Below half fat, the bear lines say only the wait ("…and your fat is low: drop back into the pool below, out of its
reach, until it swipes", `return.bearLowFat`; round 2b: the dash, offered about ten times, spent the fat a fish then
died without). *Player sees:* the green ring the moment the bear warns (`aifix-ft2-bear-escape-after.png`). Literal
player: over 24 seeds, every fish that waited at the mark was safe.

Not done here: a which-way-is-upstream arrow in the rapids (the camera fix keeps the fish and the river in view; the
falls' white water ahead shows the way).

## 3. Silt in the egg (ranked 4)

**Reproduced** (`aifix-ft2-silt-before.png`): the gap streams were white points like the falling silt specks, 16 per
stone on Low; in a still screenshot they cannot be told apart. *Changed:* the streams are aqua, denser (30-40 per
stone), larger and quicker (`REDD_FX.silt.gap`); the nearest stone's gap gets a green **MOVING WATER** ring while the
alevin lies in still water; a chip by the yolk ring says "still water: go higher (Space)", "still water: go lower (C)",
"still water here" or "in moving water" (`siltChipId`, `wayCues.ts`); the silt lines and step say "the aqua stream …
(marked)". *Player sees:* aqua bands beside the stones, the ring on the nearest, and the chip saying which way
(`aifix-ft2-silt-after.png`). Literal player: following the chip and the mark reaches moving water on four seeds.

Round 2b (e): at the end of the egg, the flow chip no longer says "turn right" beside the guide's "Now swim straight
up": once the yolk is spent the chip and its arrow are off.

## 4. Lines at the wrong time (ranked 5)

- **Smolt outlet:** "You've left the school" is kept off the screen (to the journal) for 9 s after a hunter's line
  (`QUIET_AFTER`); the outlet step says "burst on downstream; let go once it is past, and let the school catch up"
  (literal player: after a 1 s burst the school is round the fish again within 6 s). *Player sees:* no contradiction.
- **Guide steps racing past:** the smolt run's bird step and the split's step stay up at least 5 s once shown
  (`GuideStep.minShow`). *Player sees:* time to read them.
- **A sibling at the estuary:** no "Leaving is when the memory of home…" line (imprint.ts: not past the estuary's
  start) and no "Birds next" step (passed over in the estuary).
- **The practice ledge's step** shows only within 14 u below the ledge, with a **LEDGE · HOP** ring on it
  (`aifix-ft2-ledge-after.png`), and goes once past it: no longer up for minutes and four fish.
- **A line cut by a warning** comes back once, not again and again (`CaptionItem.requeued`): "Other sockeye… coming home
  too" had shown three times in 30 s.
- **Spawning (caption tables only):** covering the eggs (`spawn.buried`, `spawn.eggsSafe`) ends the char's and gull's
  lines; "A male has joined you" goes before "The bear took the guarding male" (`LEADS`).
- **The lure line while hooked:** superseded (above).

## 5. Bugs

- **The naming screen dropped the chosen offspring's name.** Cause: `chooseOffspring` (screens/endOfLife.ts) opened
  `showNaming` with a fresh random suggestion and never passed the card's name. Now the card's name is the first
  suggestion (Accept keeps it; Another name offers others). Smoke test `tests/smoke/aifixFt2.spec.ts`. *Player sees:*
  "Riffle" on the naming screen after choosing Riffle.
- **"thick food" over the ocean map:** off a touch screen the markers now keep off the map's box as they do the guide's
  (`screens/play.ts`; on touch the map was already a keep-out box). *Player sees:* the map's words uncovered
  (`aifix-ft2-sea-map-marks-after.png`).

## Round 2b's other items

- **(c) A guided stray's first fry** was taken 11 s into the lake: the fry lesson's first-life timing (the teaching
  Dolly Varden waits for the feeding goal, never before `fry.lessonMinFirst`) now applies to any life the Field guide
  still guides (`LifeSetup.lessonGrace`, set by App; not saved; defaults to `firstLife`, so no hash moved).
- **(d) A frame of plain dark teal after rising out of the weed bed:** not reproduced (150 frames rising out of the
  weed bed from six places, none flat). The shot's caption is the lesson's last line, so it was probably the moment the
  lesson's time skip began; left as found.

## Probe (return, 200 lives per cell, `scripts/balance/probe.ts`, before → after)

Return deaths per fish (novice/average/skilled), and lake deaths of those that reached the lake. Same seeds; `44b600a`
against this session's head.

| | Field guide dead | lake deaths | Wild dead | lake deaths |
|---|---|---|---|---|
| before | 36.5 / 20.5 / 6.5% | 27/153, 7/165, 7/194 | 76.5 / 44.5 / 25.0% | 22/69, 22/133, 11/160 |
| after | 36.0 / 22.0 / 6.5% | 26/153, 10/165, 7/194 | 77.0 / 45.5 / 25.5% | 23/69, 24/133, 12/160 |

Within the probe's noise (a few lives either way out of 200). Time in the lake 30-38 s before, 29-39 s after. The two
dropped tries at nearer specks (above) cost the bots: Field guide lake deaths 44/153, 18/165, 19/194 (bots choose a
stream from the direction to the specks they see, and near specks on a bending plume point less well at the far
shore). The bots don't read the HUD's home mark, the fork's line or the out-of-reach mark, so the probe shows none of
what they give a player; the bots' bear dodging and hook pulls are their own, so the hook and bear lines don't show
either.

## Determinism

No hash moved: the determinism cases never reach the lake, a hook, a bear warning in reach or the fork with these
seeds, and the lake specks keep their number of random draws. No save change.
