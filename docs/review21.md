# Review 21: round 9 where its fix sets meet

A reading of the four round-9 fix sets (`docs/aiplay/fixes-bears9.md`, `fixes-nav9.md`, `fixes-sea9.md`,
`fixes-polish9.md`), the coordinator's three merges (7ff6a7a, b9f38b6, 4b47e4b) and the journal split (231cb46), by a
reader who wrote none of them. The question was where two sets' cues meet on screen at the same moment, whether the
merged caption chain can swallow a case, whether any words were left untrue by the new rules, whether the journal split
loses text, determinism, and per-frame costs.

Tests: `tests/unit/review21.test.ts` (each case but the journal check fails on 231cb46). Screen check:
`PW_PORT=<port> node tests/smoke/review21-shots.mjs docs/gallery` against a preview of the build (`PREFIX` names the
files; it exits 1 if a fix is not on screen). Shots: `docs/gallery/review21-*.png`, the before shots
`review21-before-*.png` from a build of 231cb46.

Nothing in the sim's rules changed: no save change, no determinism hash moved (`hotWaitView` gained a cache of its own
answer; it is a pure read the HUD uses).

## Fixed

### 1. "Upstream" back at the bear while dropping back from it (nav9's bank cue × the bear marks)

**Cause.** nav9 made the upstream mark show after 0.8 s against a bank, sliding along it or not (`StuckWatch.bank`).
`StuckWatch.point` gave the mark whenever the fish was stuck or against a bank, with no regard for a bear: only the
"swimming back down" and "no headway" readings waited out a bear (`fleeing`). A fish doing what the bear's line and
marks say (dropping back out of its reach, or down to cooler water in a warm year) usually slides along a bank on the
way, and 0.8 s later a blue "upstream · behind · turn left (A)" arrow pointed back up at the bear, beside "out of its
reach here: hold your place (S)" (24 of 24 bank presses in a probe over 12 seeds and both banks). The bank chip, where a
bear's hold chip did not take its place, named the turn toward that mark too.

**Fix.** While a bear warns, strikes or rests with its go time open (`StuckWatch.bearNow`), there is no upstream mark or
Documentary upstream light (`upstreamAt` returns null); the stuck and bank chips turn toward the bear's own way out (out
of its reach, the cooler water, the go mark: `bearMarkPoint` in `wayCues.ts`), and on screen toward those marks' turn
words first (`STUCK_TURN_LABELS` in `screens/play.ts`). Once the bear is done, the upstream mark comes back as before.

**Perceived.** Dropping back from a bear along a bank, the only marks on screen are the bear's and its way out; nothing
points back up at the bear. (Shots `review21-before-bank.png`, `review21-bank.png`.)

### 2. The sea's Field guide step still said "chase the bites" (sea9 × the guide)

**Cause.** sea9 moved the sea's food mark to where a bite will pass and made it say "stop and wait (S): it comes to you",
because chasing the circling bites swung the fish past them. The Field guide's first sea step still said "Feed: chase
the bites of food circling in the swarm, at the food mark" (and its Documentary words "chase … a soft gold light shows
the nearest bite"): the step and the mark gave opposite orders on the same screen.

**Fix.** "Feed: the bites circle the swarm too fast to chase. Go to the food mark and wait there (hold S): a bite comes to
you." Documentary view: "… Go to the soft gold light and wait there …". Read aloud: "Go where the food will pass, and
wait there" (`spoken.json`).

**Perceived.** The guide's feeding step and the food mark now say the same thing. (Shot `review21-sea.png`.)

### 3. Cooler water had no Documentary light (bears9 × Documentary view)

**Cause.** In a warm year, out of a bear's reach in water near the killing temperature, bears9's chip and line say to drop
back to cooler water. In Documentary view the words were "drop back to deeper, cooler water", but nothing showed where it
was: the cool mark is a marks-view mark and `docWays` had no entry for it.

**Fix.** The cooler water is a soft green "safe" light in Documentary view (`docWays`, after the go mark), and
`return.cue.holdHot.doc` and `return.bearHot.doc` name "the soft green light" as the lake's Documentary chips do.
Recording script regenerated.

**Perceived.** In Documentary view, a fish told the water is too warm to wait in sees a soft green light toward the
cooler water. (Shots `review21-before-heatdoc.png`, `review21-heatdoc.png`.)

### 4. The warm-water search ran four times a frame (bears9, a hot path)

**Cause.** `hotWaitView` looks at about 150-200 places down the river for cooler water (0.38 ms a call measured in Node on
a desktop CPU) and was asked four times a frame while a bear warned in a warm year: the hold chip, the cool mark, its
spoken direction and the bear's line check (`bearWayAgain`). About 1.5 ms a frame on a desktop, several on a phone, at the
moment a bear warns.

**Fix.** Its answer is kept per world until the sim time, the fish's place, its heat stress, the year or the bear changes
(`HOT_WAIT_MEMO` in `return.ts`): one search a frame at most. Same answers (the existing hot-wait tests pass unchanged).

**Perceived.** No frame-rate dip when a bear warns in a hot year on a slower device (not measured on one; the cost is
removed, not tuned).

## Checked, no change

- **The chip chain** (`vitals.ts`): hooked, then the bear's hold (bears9's "too warm to wait here" inside it), then the
  rapids, the current (nav9's `current`/`currentHot`), stuck, bank, the lake's and other way chips, water. A fish out of a
  bear's reach gets the hold chip over nav9's current and bank chips, and the hot-wait chip only arises while a bear warns,
  when the stuck watch's "swimming back down" and "no headway" readings are already off (`fleeing`). Precedence holds.
- **The cool mark against the go and upstream marks:** the cool mark needs a warning bear (`riverWaitView`), the go mark a
  resting one; they do not show together. Upstream: fixed above. At the cool spot the water is below the stress
  temperature, so the chip turns to "hold your place" rather than sending the fish further down (16 seeds, two stresses:
  never a second hop).
- **The caption chain in App.ts:** `goLine(lakeWaitLine(strayLine(bearLine(placeLine(fatAwareLine(lureLine(…)))))))`.
  `lakeWaitLine` acts only on `return.lowFat`/`return.lowFat.rapids`, `goLine` only on `return.bearGo`, `strayLine` only
  on its three lines, so none swallows another's case. `lakeBearLine` applies to the shell's added warnings only; the
  sim's own lake bear line is `return.lake.bear` already. `bearWayLine` maps the hot way for every river bear line.
- **The merged withdraw block** (`play.ts`): the egg thieves' lines and the go lines are withdrawn by their base ids, which
  is how they are queued.
- **Arrows drawn as said (sea9) and the marker layout:** `agreeDrawn` runs after the layout and only turns an arrow on an
  edge; a ring the layout moved off a box keeps pointing at its target.
- **Words against the new rules:** captions, `.short` and `.doc` lines, guide steps, objectives and How to play read
  against bears9's hold-and-turn, the 25 s rest, the hot wait, nav9's chips, sea9's "stop and wait" and second-hunter
  lines, and polish9's lake rest chip: only the sea's feeding step was untrue (fixed). New captions are tagged in
  `claims.json` (the claims test passes).
- **The journal split:** the main file's journal keeps ids, stages, titles and unlock keys (enough for unlocking, the
  "New journal entry" chip and the counts); the page, How true is this?, Sources and the facts read `journal.json?raw`,
  which is the whole file under the dev server and Vitest as in the build (a test checks it parses to the same journal and
  the page opens on a fresh entry's stage). The This life page comes from the caption log, not the journal.
- **Determinism:** the full suite passes; only the smolt hash moved in round 9 (polish9), with every switched-off case
  hashing as before.
- **The title's download:** 484.1 KB gzipped of its 495 KB budget after these fixes (`load.spec` passes).

## Left, and why

- **Spoken directions at sea use the river's rise and dive rule.** sea9's marks allow for 2 s of the fish's climb and a
  3 u difference at sea (`RISE_WORDS.sea`); the spoken direction (`FishWhere`) still uses the plain thresholds with no
  lead, and says "Food above" or "Food ahead" for a mark whose words say "stop and wait". Read aloud only, and food is
  said at most once per 30 s (`FoodVoice`); a small change to `FishWhere`, left for the voice round.
- **The sea's meeting search** costs about 0.4 ms in a frame where no meeting is kept (after a bite or a miss); once kept,
  next to nothing. Left.
- **The pass-held chip beside "Burst now"** on the grounds: while a bear swipes at her, polish9's red "a bear is hunting:
  the season pass waits until it has struck" sits by the rings as the caption says burst. Both are true; the chip is
  quieter than the caption. A feel call (checklist).
- **The cool spot is chosen afresh each frame** (no hold like the out-of-reach mark's `EscapeHold`); in the probes it stayed
  put as the fish swam to it, but it was not checked under a reader's late taps.
