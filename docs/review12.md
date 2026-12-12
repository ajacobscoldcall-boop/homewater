# Review 12: the depth dome, the first-timer's third round and the third Wild playtest's fixes

A reader who did not write the code went through `git diff 0f40b04..ba3b172 -- src tests scripts`, the three streams
merged after review 11 and about to go to players:

1. **Speed after the third weekend:** the water's background dome drawn last, depth-tested and pushed to the far end of
   the depth range by a polygon offset (`src/render/env/index.ts`; `docs/performance.md`, "After the third weekend").
2. **After the AI first-timer's third playtest** (`docs/aiplay/fixes-firsttimer3.md`): the teaching char waiting for the
   weeds (`fry.lessonNear`), the WEEDS mark, siblings skipping the controls lessons, the smolt's bank slide
   (`src/sim/bankSlide.ts`), the downstream mark (`src/ui/riverWay.ts`), the coast's lines and the home-mouth mark
   (`src/ui/coastWay.ts`), the guide's steps (`src/ui/tutorial.ts`).
3. **Wild from the screen, round three** (`docs/aiplay/fixes-wild3.md`): a male's second female (`spawn.mateRetry.*`)
   and his true end, her mark and pie, the river bear's escape mark and longer warning, the stuck cue, the upstream mark,
   the lake's HOME mark, the flood swing's grace and the hold ring, edge-arrow words, the leap ring's "wait: bear", the
   stray's words, the fat line on a resumed card, the marker layout.

**Outcome:** three faults a player would meet, all where two of the streams' new cues meet the river's layout, fixed with
tests; one documentation-only risk in the dome; the rest judgement calls and small notes. No save change; nothing in
`src/sim` changed (no determinism hash moved).

## What was tried

- Every hunk read against the code it calls (the stage scratch on a sibling, a reload and a playtest jump; Running dry's
  World, whose stage id is `return` with no layout; Field guide against Wild; the caption queue's `LEADS`,
  `SUPERSEDES` and the guide's `covers`).
- Small Vitest probes of the new cues placed where the streams did not look: the coast after the home river, the wrong
  branch above the fork and its dead end, the rapids (a cruising fish there is not called stuck: it makes headway on
  both difficulties), a first-life fry far out while its lesson runs, the bank slide pressed straight into the side
  channel's outer bank.
- The built game in Chromium (`tests/smoke/review12.spec.ts`), with the build before the fixes for comparison.
- The dome against three.js 0.180's draw order and every material in `src/render`; a raw WebGL 2 probe of
  `polygonOffset(0, 1e7)` into the default framebuffer and DEPTH_COMPONENT16/24/32F renderbuffers under ANGLE on
  SwiftShader (drawn in every case).
- `npx tsc --noEmit`, `npx vitest run` (all files), `npm run build`, and the Chromium smoke specs listed at the end.

## Findings

| # | Finding | Where | Severity | Outcome |
|---|---|---|---|---|
| 1 | **Two "home river" marks at the coast.** Both streams added a mark on the home river's mouth for a fish that has been up it and swum back out: the first-timer stream's green **home river** (`coastWay.ts` `homeMouthMark`) and the Wild stream's blue one (`StuckWatch.point` in `wayCues.ts`, within 40 u of the mouth). In the built game they stood a unit apart: a blue "HOME RIVER" ring with a nameless green ring beside it (the second ring drops its label as a same-named neighbour). | `src/ui/wayCues.ts` | Medium (on screen every time a fish leaves its river) | **Fixed:** the stuck watch no longer marks the mouth; coastWay's mark (which also covers a wrong river and the whole coast) is the one. `tests/smoke/review12.spec.ts` fails before (two rings) and passes after (one green "home river"). |
| 2 | **"upstream" pointed up the wrong branch.** Past the fork the upstream mark followed the branch the fish was in. A fish that tried the wrong branch and **backed out as `return.wrongBranch` says** ("back out and try the other") was, after 3 s heading down, shown a blue **upstream** arrow 9 u back up the wrong branch; pressed against that branch's dead end (x 205) the stuck chip came with an **upstream** mark 9 u inside the wall; and just below the fork, still on the wrong branch's side, the mark led into the wrong branch again. | `StuckWatch.point` | Medium (every fish that tries the wrong branch) | **Fixed:** no upstream mark past the fork in the wrong branch (its line, the "tried · not home" mark and the stuck chip say what to do); below the fork the mark goes no further than the fork itself, so it never says which branch is home (that is the scent's to say); up the home branch it leads on up it as before. Tests in `review12.test.ts`. |
| 3 | **The Field guide stuck on "Keep cover close" all summer.** With `fry.lessonNear` the first life's teaching char comes only while the fry is within 12 u of the weed edge. A newcomer far out in the lake while the lesson runs (the case the change was for) never meets it, and the lesson ends at 45 s. The step "Keep cover close. If rings spread…" is done only by hiding in the weeds from a char (`fry.safeWeeds`) and passed over only in winter, so it stayed up through the whole summer and **"Live the lake days"** (deep by day, up at dusk, the growth readout) never showed. Probe: summer 48-153 s on "Keep cover close". | `src/ui/tutorial.ts` | Medium (a first life, the player the change was for) | **Fixed:** the step is passed over once the lesson is over (summer or later). Test in `review12.test.ts` (fails before). |
| 4 | **"(marked)" with no mark in Documentary view or read aloud.** `return.leftHome` says "Turn back along the shore to its mouth (marked)", but Documentary view draws no marks and the edge light did not lead there, and read aloud no direction was said for it. | `src/app/screens/play.ts`, `src/ui/coastWay.ts` | Low | **Fixed:** in Documentary view the edge light leads to the mouth once it is off screen (`homeMouthEdgeCue`), and read aloud the home cue ("The smell of home is …") names its direction. Test in `review12.test.ts`. |
| 5 | **The dome relies on depth being clamped to [0, 1] after the polygon offset.** At `polygonOffsetUnits` 1e7 the offset is about 0.6 of the depth range for 24-bit and 32-bit float buffers (r = 2^-24 near the far end) and far more for 16-bit, so the dome's fragments land past 1.0 and pass `LessEqual` against the cleared 1.0 only because the GLES spec clamps fragment depth after the offset ("Fragment depth values are clamped even when the depth buffer uses a floating-point representation"). Every depth buffer the game uses is fixed-point (the default framebuffer; `DepthTexture` with `UnsignedIntType`, i.e. DEPTH_COMPONENT24, in `photoPass.ts` and `look/finish.ts`), where the clamp also follows from the conversion. Under ANGLE on SwiftShader (Vulkan) it draws into 16, 24 and 32F buffers. Not checked: ANGLE's Metal back end on Apple silicon, which stores DEPTH_COMPONENT24 as 32-bit float, and native mobile GLES drivers. If a driver does not clamp, the dome is not drawn and the clear colour shows where open water should be (a flat fog-coloured background: the same colour at the horizon, missing only the dome's brighter top and darker bottom). The rest checks out: no logarithmic or reversed depth; every opaque material in `src/render` writes depth (the env test checks the scenery; a search finds every `depthWrite: false` material is `transparent`); the transparent list (surface, shafts, nets, glows, particles) is drawn after the opaque list whatever its `renderOrder`; a Group with `renderOrder` (the player's fish, `migrants.ts`) only draws later, over the dome, which is right; the dome writes no depth, as before, so the photo mode focus blur and the photographic finish read the same depth as before; the title backdrop builds the same dome. | `src/render/env/index.ts` | Low (a risk on untested hardware, harmless if it happens) | **Left:** look at a Mac (Safari and Chrome) and an Android phone before publishing: open water should be brighter toward the surface and darker below, not one flat colour. If it ever fails, putting the old `depthTest: false`, `renderOrder: -100` back restores the old cost and look. |
| 6 | **The lip bear "missed" when it took another fish.** `return.lipBearSwiped` ("The bear on the lip has reached in and missed. Leap now…") is said whenever the lip bear's swipe ends with the player alive in the plunge pool, also when the swipe took a fellow migrant (`bearStrike`, with `return.migrantTaken` said once a stage). The advice still holds (the bear rests either way); only "missed" reads oddly after a fish was taken. | `src/sim/stages/return.ts` | Low (wording) | Left: a sim change to word a line; the owner may prefer "has reached in" without "and missed". |
| 7 | **A reload on a male's death screen loses its reason.** `World.deathLine` ("The female spawned with another male while this fish was away") is not saved, so a reload on that death screen reopens it with the cause's own line ("The season ended before this fish could spawn"). Noted by its author. | `App.startLife` | Low | Left: keeping it would need a saved field (a schema change). |
| 8 | **The fry's Feed step can also hold the summer.** As in finding 3, the lesson's "Feed: the plankton swarms glow gold, just beyond the weeds" is done only by 5 bites; a fry that fed little in the lesson keeps it into the summer's first day, where by day the lake-days step would send it deep. It clears at the first dusk's swarms. | `src/ui/tutorial.ts` | Low | Left: it is true and completes by itself; passing it over at the summer would hide the feeding goal from a fry that has not fed. |
| 9 | **The bank slide always tries the heading's left turn first.** Its comment says it keeps "to the side the fish already leans toward", but where both turns are equally open (a fish pressing straight into the side channel's outer bank) it always tries `yaw + angle` first, which there is upstream. Measured: straight in, the smolt drifts 1-3 u upstream in 6 s; angled the way it swims, it slides that way. The chip says to turn away, and the downstream mark comes if it goes on. | `src/sim/bankSlide.ts` | Low | Left: a sim change for a small effect; a fix (prefer the current's direction on a tie) would move the smolt hash. |
| 10 | **The resumed card's fat line on a reload of the same fish.** "It starts with 60% fat: what the brood had left by here." also shows when a player reloads their own fish at a return checkpoint, and at the falls and the lake the fat is raised to `return.resumeFat` first, so it can be more than any fish had there. | `src/app/screens/stageCard.ts` | Low (wording) | Left for the owner (wording). |

Smaller notes, not changed:

- `smoltEscapes` and the mate mark both use the marker id -11 (in different stages, so they never meet).
- `bearEscapeView` now searches all five rings of 16 spots every frame while a bear warns (it stopped at the first ring
  with a spot before): about 80 floor look-ups a frame, only then.
- `card.resumeFat` is not read aloud with the card (the card's other lines are); a read-aloud player on a resumed return
  hears nothing about the fat.

## Checked and found sound

- **Purity and randomness.** `bankSlide.ts`, the escape timing, the mate retry and the flood's swing grace draw no
  random numbers and touch no browser API; `mateLost`'s new female is placed on the best free gravel without the rng.
- **Determinism.** Only the cases the authors named moved (egg, smolt, spawn male, spawn Wild), each with its switch-off
  test returning the old hashes.
- **Saves.** Nothing saved changed shape: the new fields are stage scratch (`AlevinState.sinceSwing`,
  `SpawnState.retries`/`mateFrom`), `World.deathLine` (not saved), per-World guide memory (`FRY_LEARNER`, a WeakMap) and
  UI state. `src/save` and `src/app/saving.ts` are untouched.
- **Siblings and reloads.** A sibling or reload at any return checkpoint starts with `upstream` set by its first step (or
  at marker 3), so the track and the "leftHome" line behave; the stuck and smolt watches reset per fish and stage; the
  egg's `sinceSwing` starts undefined (no grace until the first swing, as before).
- **Running dry.** Its World (stage id `return`) reaches none of the new paths: `returnLayout`, `trackView`,
  `bearEscapeView`, `lakeHomeView`, `homeMouthPoint` and `maleMateView` return null, `StuckWatch` returns at once, and
  its intro is not a stage card.
- **Field guide and Wild.** The mate retry and the flood grace apply on both; the longer bear warning only ever lengthens
  the warning (`Math.max`).
- **Words.** The new captions are tagged in `claims.json`; the stray's lines are swapped only where the shell shows a
  sim line, and `LEADS`/`REDUNDANT` carry the `.stray` ids.

## Fixed (commits on this branch)

- `src/ui/wayCues.ts`: `StuckWatch.point` no longer marks the home mouth (finding 1), and gives no upstream mark up the
  wrong branch, nor past the fork from below it (finding 2).
- `src/ui/tutorial.ts`: "Keep cover close" is passed over once the lesson is over (finding 3).
- `src/ui/coastWay.ts` (`homeMouthEdgeCue`) and `src/app/screens/play.ts`: the mouth in Documentary view and read aloud
  (finding 4).
- Tests: `tests/unit/review12.test.ts` (6; findings 1-4, each failing before its fix), `tests/smoke/review12.spec.ts`
  (finding 1 in the built game, failing on `ba3b172`); `tests/unit/aifixWild3.test.ts`'s coast case now expects the
  coast's one mark from `coastWay.ts`.

## Verification

`npx tsc --noEmit` clean; `npx vitest run` 115 files, 1,303 tests, all passed (1 skipped, as before); `npm run build` passes; Chromium smoke specs
`review12`, `life`, `instructions`, `bughunt8`, `review8`, `lineage` and `dryrun` passed. Screenshot looked at:
`tests/smoke/screenshots/review12-home-river.png` (one green "home river" ring on the mouth).
