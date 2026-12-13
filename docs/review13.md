# Review 13: the AI playtests' fourth round, first-timer and phone fixes

A reader who did not write the code went through `git diff 3376676..744f286` (gallery images left out): the two fix sets
merged after the fourth round of screen-only AI playtests.

1. **First-timer round 4** (`docs/aiplay/fixes-firsttimer4.md`): the home-river bear's rest after a miss
   (`goWindow`, `return.bearRestMax`, `bearGoSpeed`, `bearGoPast`) with its "go now" ring and line, the bank chips
   that name a key (`bankTurnSide`), the estuary's "to the open sea" mark, the skip key swallowed until let go
   (`SKIP_SWALLOW_MS`), the deep char's mark and chip, "Over the falls!" superseding the miss lines, the sea's food
   ring and "eaten this season" chip, and the hazard words left out of the name suggestions.
2. **Phone round 4** (`docs/aiplay/fixes-phone4.md`): the picture shifted to keep the fish clear of the HUD on short
   touch screens (`src/ui/fishFrame.ts`, `Renderer.setFrameTarget`), `cameraNoRest` in the rapids, the lens cone round
   the fish, the falls mark (`fallsWay.ts`), mark side hysteresis and the edge arrow's pie in the layout, the egg's
   stick turn, the egg's pocket and sculpin chips and marks (`eggWay.ts`), Details and stage cards on short screens.

**Outcome:** one fault a player would meet where the two sets meet (the bank chip and the way-on mark beside it named
opposite keys), one claim in a write-up that did not hold (offspring could still be named "Silt"), one line that said
"the way marked" with nothing marked in Documentary view, a per-frame cost on phones and a read-aloud slip on shifted
phone pictures: all fixed with tests. The rest are logged. The sim's only change is the name list's suggestions (no
world rule, no random draw count changed): no save change, no determinism hash moved.

## What was tried

- Every hunk read against the code it calls: the bear's states and the lip bear, migrants, a resumed sibling, the lake's
  bears (they skip `stepBear`), the fork, Running dry (stage id `return`); the frame shift against photo mode,
  cinematics, the death beat, first person, the title backdrop (its own camera), the photographic finish and every use
  of the play camera's projection; the skip swallow against held keys, Space (which presses a button on key-up), the
  window's listener order and Input's own listeners.
- The literal player (`tests/unit/player.ts`) nosed into either bank of the smolt river at headings from 0.4 to 2.7 rad,
  reading the bank chip and the way-on mark; the sculpin chip followed literally from the open at the top of the gravel
  (the alevin settles to the bottom on its own: "keep still" there was never taken, 18 of 18); `fishFrameShift` timed in
  Node.
- The built game in Chromium at 863x360 by touch (`tests/smoke/review13.spec.ts`): a shifted picture's projections.
- `npx vitest run` for the determinism, purity, round 4 and lineage tests before and after.

## Findings

| # | Finding | Where | Severity | Outcome |
|---|---|---|---|---|
| 1 | **The bank chip and the way-on mark named opposite keys.** `bankTurnSide` named the side with more open water. A smolt nosed into a bank past square, facing a little back up the river (from 1.8 rad off downstream, either bank, every seed tried), was told "against the bank: turn right (D)" (back up the river) while the green "downstream · to the sea" mark shown beside it, for the same reason, said "turn left (A)". The same on the return's stuck chip against the home river's upstream mark. Following the chip freed the fish facing the wrong way, where the mark then turned it round. | `src/ui/riverWay.ts`, `src/ui/wayCues.ts` | Medium (a wrong-way turn named on screen, both stages) | **Fixed:** where a way-on mark shows (the smolt run always; the home river below the fork or up the home branch, as `StuckWatch.point`), the chip names the turn toward it while the river goes on that way; elsewhere (a wrong river, the wrong branch, a dead end) the open-water rule as before. Literal player, five headings into either bank on two seeds: chip and mark agree 20 of 20 (8 of 20 before), and turning as the chip says until heading downstream takes the smolt on 7-13 u in 2 s every time. |
| 2 | **Offspring were still named "Silt".** The write-up says the suggested name is never a hazard word, but `HAZARD_NAMES` filtered only the naming screen's own pool; the young offered at the end of a life are named by `suggestName` in `sim/lineage.ts` from the whole list, and the naming screen keeps a chosen offspring's name as its suggestion. | `src/sim/lineage.ts`, `src/app/screens/naming.ts` | Low | **Fixed:** `HAZARD_NAMES` lives in `lineage.ts` and `suggestName` leaves them out (one draw as before, so the lineage's random stream is unchanged; the names it lands on differ); the naming screen re-exports it. They stay in `NAMES`, so a player may still type one. |
| 3 | **"The way marked" with nothing marked in Documentary view.** `estuary.ready` (and its short line) says "swim on out to the open sea (W), the way marked"; Documentary view draws no marks and its edge light did not lead there. (Review 12's finding 4, for the home river's mouth, again.) | `src/app/screens/play.ts` | Low | **Fixed:** in Documentary view the smolt run's way-on point (down the river, or to the open sea) is an edge light while off screen (`wayOnEdgeCue`). |
| 4 | **The framing search every frame on a phone.** `fishFrameShift` tries about 2,000 shifts against every HUD box: 0.74 ms a call in Node on a desktop CPU, so several ms a frame on the phones it is for (Auto Low there). It ran every frame while playing on a short touch screen, though the picture eases toward its answer over 0.45 s. | `src/app/screens/play.ts` | Low (frame time on phones) | **Fixed:** it runs again only when the HUD's boxes were measured afresh (four times a second), the window changed, or the fish has moved half a search step on screen and `FISH_FRAME.every` (100 ms) has passed. |
| 5 | **Read aloud on a shifted phone picture.** The spoken directions ("Bear to your right") read where a thing is drawn against the middle of the screen; with the picture shifted up to a fifth of the width, a thing straight ahead of the fish could be read as to one side. | `src/app/screens/play.ts` | Low | **Fixed:** the directions take the shift back off (`fromFish`). `tests/smoke/review13.spec.ts` checks the identity this and the framing search rely on, in the built game with a shifted picture. |
| 6 | **The photographic finish ignores the shift.** `look/finish.ts` rebuilds each pixel's view ray from the camera's field of view only (`uTan`), not the view window, so with the phone shift on the water's absorption by distance is reckoned for the wrong ray (worst at the corners). Only on High with the Photographic look on a short touch screen. | `src/render/look/finish.ts` | Low (rare and subtle) | Left: pass the shift to the final pass if phones ever run the photographic look. |
| 7 | **Ease, not none.** The write-up says no shift "during a cinematic, a death beat"; the Renderer eases back over `FRAME_SHIFT.ease` (about a second to settle) rather than dropping it, so the first moments of a death beat's or a cinematic's framing are off centre by what remains. Photo mode drops it at once. | `src/render/Renderer.ts` | Low | Logged. |
| 8 | **The picture slides with reduced motion on.** The phone shift eases a 2D slide of up to a fifth of the screen whatever the Readability setting; the camera's shake and swings are off or cut with reduced motion. | `src/render/Renderer.ts` | Low | **For the owner:** cut instead of ease with reduced motion? |
| 9 | **The estuary's "to the open sea" mark before the fish is ready.** Against a bank in the estuary the way-on mark now shows (as everywhere on the smolt run), labelled "to the open sea", while the guide and the salt ring say to hold in the brackish water until ready. | `src/ui/riverWay.ts` | Low (design) | **For the owner:** keep it (it frees the fish from the bank), or show it in the estuary only once ready? |
| 10 | **The flow chip hidden under an invisible guide box.** On a short touch screen with Details open, the guide box is hidden by CSS (`visibility`), but `Guide.says` still reads it as shown, so the egg's flow chip stays hidden while the step that covers it can't be seen. | `src/ui/tutorial.ts`, `src/ui/touch.css` | Low | Logged. |
| 11 | **The go mark below the fork points into the home branch.** For the bear up the home branch, the "go now" ring first sits just inside that branch (`bearGoView`), where review 12 kept the upstream mark at the fork so as not to say which branch is home. The bear itself stands on the home branch's bank, so the scent's secret was already out. | `src/sim/stages/return.ts` | Note | Logged. |

## Checked and found sound

- **The bear's rest.** `goWindow` runs only for river bears (`stepBear` skips the lake's), never the lip bear (its own
  "Leap now" line), never after a death, and only for a fish below the bear in its stretch (up to 22 u back); past the
  fork only for a fish in the bear's branch or below the fork; all bears past the fork stand on the home branch. A swipe
  that took a migrant still says "It has swiped", which is true. The rest is bounded (`return.bearRestMax`; 0 restores
  the old rest) and draws nothing from the rng. The return's determinism case never waits below a bear: no hash moved,
  as claimed (the determinism test passes unchanged).
- **The skip swallow.** The swallowing listeners are registered after `held`'s, so `held` still sees the key-up; the
  skipping key-down never reached Input (the skip stops it at the window's capture), so swallowing its key-up leaves no
  key stuck down. Space, which presses a focused button on key-up, is covered; blur clears it; any other key works at
  once. A second press of the same key within 250 ms of letting go is dropped by design.
- **The frame shift and the markers.** Markers, the flow arrow, the edge lights and the falls mark project through the
  shifted camera, so they sit on their targets; the shift's sign convention in `frameFish` is right (smoke test). The
  title backdrop has its own camera; photo mode clears the view window before its pass and capture; first person and
  desktop windows get no shift; a resize re-sets the window.
- **The lens cone and `cameraNoRest`.** The cone's uniforms are shared and its code sits in the existing injection (no
  new program); off in first person, photo mode and death beats. `restInside` pairs entries along the boom with exits
  found from its end; a boom starting inside a boulder (an exit with no entry) is clamped, not counted.
- **Chips and marks by stage.** The pocket, sculpin, silt and flow chips share one slot by precedence; the sculpin's
  "against a stone: keep still" agrees with the sim's cover rule (the alevin settles low by itself); the fed chip is
  integers (`seasonBites` counts bites, not scaled ones); the bite mark plays no sound (`markKeys` counts only the
  patch marks); `fryCharWay` matches the old weeds condition and adds the open-water case.
- **Purity.** `src/sim` still imports nothing from the browser or three.js (the foundation test passes).

## Fixed (this branch)

- `src/ui/riverWay.ts`: `bankTurnSide(w, wayOn)` names the turn toward the way-on mark where one shows (finding 1);
  `SmoltWayWatch` passes `true`.
- `src/ui/wayCues.ts`: `StuckWatch` passes `upstreamMarked(w)` (finding 1); `wayOnEdgeCue` (finding 3).
- `src/sim/lineage.ts`, `src/app/screens/naming.ts`: `HAZARD_NAMES` in the sim, `suggestName` leaves them out
  (finding 2).
- `src/app/screens/play.ts`: the edge light (finding 3), the framing search's memo (finding 4, `FISH_FRAME.every` in
  `hudConfig.ts`), the directions without the shift (finding 5).
- Tests: `tests/unit/review13.test.ts` (7; the smolt case fails before finding 1's fix), `tests/smoke/review13.spec.ts`
  (finding 5's identity on a shifted picture).

## Verification

`npx tsc --noEmit` clean; `npx vitest run` 118 files, 1,344 tests, all passed (1 skipped, as before); `npm run build` passes; Chromium smoke specs `review13`,
`aifixFt4`, `touch` and `speech` passed.
