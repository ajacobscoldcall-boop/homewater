# Review 14: the Wild round-four fixes and their merge

A reader who did not write the code went through `git diff 5386f45..e698131` (gallery images left out): the Wild
round-four fixes (`docs/aiplay/fixes-wild4.md`) and the merge that put them together with the phone and first-timer
round-four fixes (its "Merged with the phone and first-timer fixes" section), checked against `fixes-phone4.md`,
`fixes-firsttimer4.md`, `docs/review13.md` and their tests.

**Outcome:** five faults a player would meet, each confirmed by running it and fixed with a test that fails before the
fix: the plunge pool's two marks took turns for a fish that swam rather than burst at "leap here"; "upstream" and
"run from here" showed together just below the pool after a miss; "back out (marked)" was said deep up the wrong
branch with no mark there; read aloud, the back-out mark was announced as the smell of home; Documentary view had
nothing for "home is upstream (marked)"; and the sculpin chip said "against the stone: keep still" to an alevin high in
the gravel, where the sim's rule still finds it. Nothing in the sim's rules changed (`forkWay` is a pure read used
only by the HUD): no save change, no determinism hash moved.

## What was tried

- Every hunk read against what it calls: the fork's geometry (`walls()`: the divider from the fork to the river's end,
  the wrong branch's dead end at x 205), `say()`'s edge trigger, the caption queue's dedupe, the sculpin's exposure,
  cover and probing rules, `crawl()`'s limits, the falls' view, the bears' riffles, the return's checkpoints and
  resumes, the HUD's chip precedence and Documentary view's edge lights.
- The literal player (`tests/unit/player.ts`) in scratch scripts: swimming at "leap here" with W only (6 runs); charging
  the falls and drifting out of the pool after a miss (40 runs) with a `StuckWatch` beside it; swimming up to a river
  bear and following its out-of-reach mark (60 runs) to look for a stray "leaving the home river" line; following the
  sculpin chips from high and low in the gravel (30 nests per difficulty); 28,070 alevin positions over 200 nests to see
  whether the "stone · hide" spot can always be crawled to.
- The built game in Chromium (preview on 4380, Medium, fake clock): the falls with W held from the foot, the deep wrong
  branch, Documentary view swimming back down to the mouth. Shots kept out of the repository.

## Findings

| # | Finding | Where | Severity | Outcome |
|---|---|---|---|---|
| 1 | **"leap here" and "run from here" took turns.** From the foot of the pool the mark is "leap here", but it counted as a run only above 4 u/s up the river. A fish that swam at the ring (W, no burst, about 3.5 u/s) was more than 1.8 u from the foot after 0.8 s, so the mark went back to "run from here" behind it; it turned back, reached the foot, got "leap here" again: every one of six runs cycled like that for as long as it was played. | `src/ui/fallsWay.ts` | Medium (a mark that sends the player back and forth, both difficulties) | **Fixed:** `FallsWay` remembers that "leap here" was given at the foot and keeps it while the fish heads up the river toward it at any speed (`FALLS_WAY.keepCos`, `keepBack`); turned away or carried back, it is "run from here" again. A fish up the pool that never came from the foot is still sent to the foot (the round-four rule). In the built game with W held from the foot: "leap here" all the way to the face. |
| 2 | **"upstream" beside "run from here".** The falls' marks show from 4 u below the pool's foot; the upstream mark gave way only from 1 u below it. After a miss the current carried a fish out of the pool, and `StuckWatch`'s new "carried back 6 u" rule showed "upstream" beside "run from here" for about a second (3 runs in 40, 221 frames). | `src/ui/wayCues.ts` | Low | **Fixed:** `inPlungePool` starts where the falls' marks do (`FALLS_WAY.below`). 0 frames in 24 runs. |
| 3 | **"back out (marked)" with no mark.** `return.wrongBranch` now says "(marked)" and is said from 6 u up the wrong branch to its dead end, 30 u up; `forkWay` gave its back-out point only within `return.forkMarkPast` (10 u) of the fork, so for most of the branch nothing was marked (nor an edge light in Documentary view). | `src/sim/stages/return.ts` | Medium (the line names a mark that isn't there; Wild with a faint scent goes up there) | **Fixed:** the back-out point shows anywhere up the wrong branch. Following it, then HOME, from 12, 20 and 28 u up: 24 of 24 home. In the built game at x 198: "back out" on screen with the line. |
| 4 | **Read aloud, "back out" was "the smell of home".** The spoken directions took the fork's point as the home water's and said "The smell of home is behind you" for the back-out mark, which leads to the divider's foot on the wrong side. | `src/app/screens/play.ts` | Low | **Fixed:** the back-out point is said "Back out behind you" (`hud.cue.threat`, key `backOut`); HOME as before. |
| 5 | **"home is upstream (marked)" in Documentary view.** `return.leavingHome` says "(marked)", but Documentary view draws no marks and had no edge light for the upstream mark (review 12 finding 4 and review 13 finding 3, again). | `src/app/screens/play.ts`, `src/ui/wayCues.ts` | Low | **Fixed:** `upstreamEdgeCue` lights the edge toward the upstream point while it is off screen. In the built game: the line, and `#edge-pull` shown. |
| 6 | **"against the stone: keep still" up high.** The chip counted the alevin hidden at the stone's cover alone (`cover >= 0.6`), but the sim's exposure also counts height in the gravel (`alevin.sculpinHeightWeight` above `sculpinSafeHeight`), and nothing lowers a still alevin. Up at the top of the gravel against a stone, keeping still as told: 15 of 30 taken on Wild, 3 of 30 on Field guide. (Review 13's note that "the alevin settles low by itself" does not hold: height changes only with rise and dive.) | `src/ui/sculpinWay.ts` | Medium (a calm green chip over a likely death) | **Fixed:** hidden means against the stone and low (`alevin.sculpinSafeHeight`); against it but high the chip says "at the stone: get right down {key:dive}, then keep still" (`egg.cue.down`, device, covered by the guide's sculpin step) and the low "stone · hide" ring stays. Following the chips from up high: 0 of 32 taken. |
| 7 | **The lake's low-fat line twice in one step.** Entering under `return.lake.lowFatSay`, `emitOnce` and the `say()` rule beside it both send `return.lake.restLowFat` on the same step; the caption queue drops the second, the play log counts both. The write-up's "again while it waits low on fat without resting" is edge-triggered: it comes again only after the fish has rested and then moves (or leaves deep water), not while it keeps swimming about. | `src/sim/stages/returnLake.ts`, `fixes-wild4.md` | Note | Logged. |
| 8 | **The stuck chip and the falls' kept run.** `stuckTurnSide` reads the falls' point without finding 1's memory: a fish that swam on past the launch spot and pressed into the face is told to turn toward the foot while the ring is on the launch spot. Both lie behind it, so the side can differ only for a fish turned well across. | `src/ui/wayCues.ts` | Low | Logged. |
| 9 | **"Turn round" while drifting back.** `return.leavingHome` comes for a fish near the mouth with `vel.x < -1` even if it faces upstream, and does not leave out a warning bear (the first riffle bear is at x 116, the line's zone ends at 108; in 60 runs following the out-of-reach mark it never fired). | `src/ui/wayCues.ts` | Note | Logged. |
| 10 | **Cost.** In the egg, the sculpin's chip and mark call `alevinView` five times a frame while a sculpin is about (each builds the view: flow, cover, exposure over six stones). Small. | `src/ui/sculpinWay.ts` | Note | Logged. |
| 11 | **For the owner.** Once the falls' side channel has opened (after 3 misses on Wild), the pool's marks still lead to the leap, not to the side channel. And with the sculpin probing right beside an alevin in the open, the chip says keep still while the green "stone · hide" ring stays up (the line says crawl once it moves on). | | Design | Owner checklist 926. |

Also corrected: the `returnMarkers` doc comment had been left above `trackForMarks` (`src/ui/vitals.ts`).

## Checked and found sound

- **The fork.** `forkWay`'s three cases never put the straight line across the divider; the 192-run fork test passes;
  `BranchMemory` is per fish, so a sibling starts with nothing tried; a faint scent (a stray adult) gets no marks until
  the wrong branch has been tried; "wrong branch · tried" hides while the fish is up that branch; nothing marks the home
  branch "back out" (it needs the wrong side).
- **Resumes.** A sibling above the falls has `falls.passed`, so no pool marks; at the lake the fork's marks, the stuck
  watch and the leaving line are all out of range; a resumed fish's furthest point starts where it resumes.
- **The merge.** The phone's pocket chip and "moving water" ring, its falls mark as "falls · leap" off screen or under a
  control, its stick-turn and framing; the first-timer's "go now", bank chips and food ring; review 13's bank-turn rule,
  edge light and directions without the shift: all present. Captions and claims are the union, with the phone's two
  sculpin chips removed everywhere (`stoneSafe`, `stoneOpen`).
- **The sculpin's spot.** Always reachable: over 200 nests and 28,070 alevin positions in the open, the near side of the
  nearest stone lies inside the crawl radius every time.
- **Nets.** `trackForMarks` replaces the pull only while a gap ring shows, so the TRACK mark, its edge light and its
  spoken direction all name the gap; "next gap" hides under NET and near GAP.
- **Documentary view and touch.** Every new chip and mark is off in Documentary view; the chips name keys through
  `{key:…}`, so touch reads the controls.

## Fixed (this branch)

- `src/ui/fallsWay.ts`: `fallsWayPoint(w, onRun)`, `FallsWay` keeps the run (finding 1).
- `src/ui/wayCues.ts`: `inPlungePool` from `FALLS_WAY.below` (finding 2); `upstreamEdgeCue` (finding 5).
- `src/sim/stages/return.ts`: `forkWay`'s back-out point over the whole wrong branch (finding 3).
- `src/app/screens/play.ts`: the back-out direction (finding 4) and the upstream edge light (finding 5).
- `src/ui/sculpinWay.ts`, `src/data/captions.json` (`egg.cue.down`), `claims.json`, `src/ui/tutorial.ts` (finding 6);
  recording script regenerated (the new line is a HUD word, not recorded).
- Tests: `tests/unit/review14.test.ts` (9; seven fail before the fixes).

## Verification

`npx tsc --noEmit` clean; `npx vitest run` 121 files, 1,377 tests passed (1 skipped, as before), with two "Timeout calling
onTaskUpdate" worker errors while the machine was short of memory (the kernel killed a process during the run; every
test passed, as the publishing note in CLAUDE.md describes); `npm run build` passes; Chromium smoke specs `review12`,
`review13`, `aifixFt4` and `instructions` passed (the instructions spec's steer-key test timed out twice under load and
passed alone, as it does on the build before this branch).
