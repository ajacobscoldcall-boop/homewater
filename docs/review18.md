# Review 18: the camera, the owner's decisions of 13 Dec and the lake's merganser cues

Read by someone who did not write them: the four rounds merged on the afternoon of 13 Dec (`git diff 4dca852..6cdc970`,
docs left out):

1. the river camera (`docs/aiplay/fixes-camera8.md`: `CAMERA.dodge.maxOff`, `rayHitHard`, `tests/unit/cameraScenes.ts`);
2. the stray's sex, setup memory and the Wild grounds bear's warning (`docs/owner13.md`);
3. the phone's Reduced-motion cut, the falls' side-channel mark and two test fixes (`docs/owner13b.md`);
4. the lake's merganser cues and food marks (`docs/aiplay/fixes-lake8.md`).

Tests: `tests/unit/review18.test.ts`. Nothing in `src/sim` changed, no save change, no determinism hash moved.

## Fixed

1. **Read aloud, the lake's "deep water" mark was said to be below the fry.** Round 4 draws the deep water ring below
   the fry (`FRY_ESCAPE.drop*`) so it never shows above it on screen, and reads the mark's rise and dive words from its
   way out (`at`, 0.3 u below the fry), so the words never say dive over the weed shelf. The spoken direction for the
   same mark (`directionCues`, `SPOKEN_OPENINGS.deep`) still took its place from the lowered ring, so with the camera
   looking down a listener heard "Deep water below" over the shelf, where diving drives the fry into the slope and the
   line says swim out. It now takes the same point as the words (`wordsPoint` in `src/ui/vitals.ts`, used by both).
   *A player perceives:* with Read captions aloud, the voice says the deep water is ahead or to one side, where the mark
   sends the fry, not below it.

## Checked, no change

- **The merganser's mark and the Dolly Varden's.** `actionFor` now reads the bird's "out to deep water" in its dive and
  chase too, ahead of the two-hunter words ("next" while a char strikes first). That could have put "out to deep water"
  beside "into the weeds", but the read is "shallow" only over the weed shelf, which is the weed bed itself
  (`fry.ts inWeeds` is `x < WEED_EDGE`, and the bed drops to 11 u at the edge), where the fry is hidden and the char has
  no way out to give (`fryCharWay` null). A test samples the shelf on both difficulties and keeps that true; if the
  shelf ever reaches past the weeds, the order in `actionFor` needs the two-hunter check first.
- **The stray's sex.** `foundFromStray` draws the sex as before and only replaces it, so traits, year, run and rng state
  are the same whichever is chosen (test). The choice is kept per browser on each click, so a reload on the naming
  screen and the title's stray button start on it (owner13.spec covers this in the real build); siblings are the same
  fish. Keys: the naming screen still focuses Accept first (`menuNav` prefers `.primary`).
- **Setup memory.** `parseSetup` takes defaults for anything missing, unknown, of another shape or not JSON (test:
  `null`, `''`, `[]`, a bare string or number, unknown values, an old `lake` habitat); a blocked store gives the
  defaults. Running dry keeps its own difficulty choice and neither reads nor writes `homewater.setup`; a stray founding
  writes only `straySex`.
- **The Wild grounds bear.** Only "spawn wild" moved; with `spawn.bearWarning` 1.6 on Wild every case hashes as before
  (the determinism test's new case and the older switched-off cases). The warning's pie, the bear's wind-up and
  `spawn.bearAtYou` read the parameter with the Wild multiplier.
- **The side channel's mark.** It shows from the pool's foot up to the lip (`inSideLane`), the same reach as
  `inPlungePool`, so the "upstream" mark never shows beside it; it is in `WAY_ON_LABELS`, so the stuck chip turns toward
  it; Documentary view's soft light and the spoken mark ("The side channel, to swim up") follow `FallsWay.shown()`.
- **Reduced motion and the phone's shift.** The framing search measures the fish without the applied shift and keeps
  the shift it has, so the target settles and the cut comes once; a cinematic or death beat drops it at once.
- **The food mark in a hunt.** Hidden while a char warns or chases or a merganser warns, dives or chases, and back after:
  the "hungry" clock keeps running through the hunt, and the kept bite is forgotten so the nearest is marked afresh.

## Left (for the owner or a later round)

- **The title's download is 494.0 KB of its 495 KB budget** (gzipped, the game and three.js). The next change that
  adds weight to the title's file should move something else to `src/app/lazyScreens.ts` first.
- **The camera's cap includes the threat swing.** `dodge.maxOff` (1.7 rad off the tail) counts the view's own angle,
  the threat swing and the lens push, so the estuary seal's full look (`CAMERA.clockSwing` 1.6 plus the chase view's
  0.5) and side-on framing with a threat beside it are held to 1.7. That is the round's intent (never ahead of the
  fish); whether the seal still reads well side-on is a feel call (checklist 1120-1122).
- **The lake's chips in Documentary view and read aloud.** The bird chip, the cover chip and the new warm-water chip
  are off in Documentary view (as the bird chip always was) and no chip is read aloud; the warm water's cost is said
  only by `fry.warm`.
- **Food read aloud more often.** The food mark now shows in every life after 8 s without a bite (`FOOD_MARKS.fryHungry`),
  so with Read captions aloud "Food …" is said through much of each lake day.
- **The stuck chip at the falls** turns by `fallsWayPoint(w)` without the run kept by `FallsWay`, so for a moment after
  a fish that set off at "leap here" stops pushing it can name the side channel's turn while the leap mark still shows.
- **Setup memory keeps "Custom"** but not the sliders: they start at average again.

Owner checklist 1150-1152.
