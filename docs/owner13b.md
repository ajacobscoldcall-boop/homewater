# Owner decisions of 13 Dec: the phone picture, the falls' side channel, two slow-runner tests

Four small changes the owner approved on 13 Dec. Nothing saved changes and nothing in `src/sim` changed, so no
determinism hash moved. Tests: `tests/unit/owner13b.test.ts`. Shots: `PW_PORT=4391 node tests/smoke/owner13b-shots.mjs
docs/gallery` (`ONLY=side,doc,phone`), saved as `docs/gallery/owner13b-*.png` with what each showed in
`docs/gallery/owner13b-log.txt`.

## 1. The phone picture with Reduced motion (checklist item 904), and dropped at once (review 13)

**Cause.** On a touch screen up to 520 px tall the picture is shifted (the camera's view window) so the fish sits clear
of the Field guide box and the controls (`ui/fishFrame.ts`, AI phone playtest 4). It always eased toward the shift over
`FRAME_SHIFT.ease` (0.45 s), Reduced motion or not, and when it was dropped for a cinematic shot or a death beat it eased
out over the shot's first half second, so the shot began off-centre (review 13, left open).

**Change** (`src/render/frameShift.ts`, pure; `Renderer.applyFrameShift`, `FRAME_SHIFT.settle` in `cameraConfig.ts`):
- With Reduced motion on, the picture moves at once to the shift asked for, once that shift has held for
  `FRAME_SHIFT.settle` (0.3 s). Without the wait, the framing search's target moved four times in the first half second
  of a stage while the camera swung in, and the picture cut four times.
- For a cinematic shot, a death beat, first person and photo mode the shift is dropped on the same frame, with or
  without Reduced motion. Back in play it eases in again (or cuts, with Reduced motion).

**Checked from the screen** (863 x 360 touch, the smolt run with the fish held under the HUD's boxes as the stage
starts; `owner13b-log.txt`, two runs): Reduced motion off, 22-27 different shifts drawn over about 2.1-2.3 s as the
picture eases; Reduced motion on, 2 shifts drawn (one jump, then one more as the camera finished swinging in), settled
by 0.9-1.1 s. At a death beat the shift went from (−0.014, 0.083) to (0, 0) on the first frame after (before: an ease
over about a second). `owner13b-phone-rm-on.png` shows the fish clear of the objective box with Reduced motion on;
`owner13b-phone-death.png` the death beat framed centred.

**How a player perceives it:** on a phone with Reduced motion on, the picture no longer slides aside by itself: it jumps
once into place; with it off, cinematic shots and death beats start centred instead of sliding back.

## 2. The side channel's mark (checklist item 926)

**Cause.** After `return.fallsSideAfter` misses (2 on Field guide, 3 on Wild) the side channel along the other bank
opens, and "A lower side channel is open now" said so; but the plunge pool's marks (`ui/fallsWay.ts`) still pointed only
at the leap ("run from here", "leap here"), so the easier way past had nothing on screen.

**Rule** (the owner's preference): once open, the pool's one mark is **"side channel · swim up"** (green, like the other
way-on marks): at the channel's way in (`FALLS_WAY.sideIn` below its first step, in the middle of its lane), then, once
the fish is in its lane (`inSideLane`) or within `sideReach` of the way in, up the channel to `sideTop` above the lip.
The leap marks stay only while the fish is on a run at the falls in the pool itself (moving upstream faster than
`FALLS_WAY.running`, or still heading at "leap here" from the foot), so a player who chooses another leap still sees
where to leap; a fish swimming fast back up the rapids is not yet on its run. A run begun while the side channel's mark
shows gets "leap here" at once (no `hold` wait). Still one mark at a time; none while a bear warns.

Everything that reads the pool's mark follows it: the stuck chip's turn and the "upstream" mark giving way
(`fallsWayPoint` in `wayCues.ts`), the spoken direction ("The side channel, to swim up", `SPOKEN_MARKS.falls`),
`WAY_ON_LABELS` (turn words on its edge arrow), and the Documentary view's soft blue light (`docWays`). Words:
`return.sideChannel` and its short line now say "(marked)"; new `return.sideChannel.doc` ("a soft blue light shows its
way in"), tagged device in `claims.json`; the Field guide's falls step adds "or: up the side channel (marked "side
channel")" once it is open. Recording script regenerated.

**Literal player** (`tests/unit/player.ts`, 0.8 s late, following only the mark, and the "upstream" mark if carried out
of the pool; 12 starts spread over the pool per difficulty, side channel open): up the side channel and past the falls
12/12 on Wild (16.0% fat on average, the channel's cost included) and 12/12 on Field guide (13.8%); the only falls mark it
saw was the side channel's.

**Checked from the screen:** `owner13b-side-way-in.png` (the mark at the way in, from the pool), `owner13b-side-up.png`
(in the lane, the mark up the channel), `owner13b-side-doc.png` (Documentary view: no mark, the soft light).

**How a player perceives it:** after the misses open the side channel, a green "side channel · swim up" mark shows its
way in and then leads up it; bursting at the falls instead still brings "leap here" at once.

Item 904's second question (the estuary's "to the open sea" mark before the salt ring fills) and item 926's second
question (the "stone · hide" ring while the sculpin probes) were not part of this decision and stay open.

## 3. Two browser tests that needed their retry on GitHub's slow runners

- `tests/smoke/review13.spec.ts` (Firefox): it held the fish with a 4 ms `setInterval` in the smolt run and waited up to
  6 s (60 × 100 ms) for the picture to shift. On a runner drawing a few frames a second the fish could be taken by a
  hunter (the shift then drops) or the wait run out. Now the fish is held before and after every sim step with the
  smolt run's hunters removed, and the test waits on the condition (`expect.poll`, up to 60 s) for one read with the
  picture shifted, which it checks whole (and that the fish is still playing).
- `tests/smoke/aifixDoc6.spec.ts`, the Documentary river bear (WebKit): the bear's warning ran out and it swiped before
  the test had read the edge light, the green light and the line. Now the fish is held before and after every sim step
  and the bear's warning timer is held there too (`timer ≥ 2` while it warns), so every check waits on a warning that
  stays up, however few frames the browser draws.

Run here in Chromium with CDP `Emulation.setCPUThrottlingRate` 6 (temporary copies with a throttling hook, each test
twice): 6 of 6 passed first time (the bear test 28-35 s, the shift test 29 s). Firefox and WebKit can't be run here.

**How a player perceives it:** not at all (tests only); the public site's checks pass first time more often.

## 4. Housekeeping

`CLAUDE.md`'s decision log had the "Documentary view after the AI playtest" entry twice; the shorter one (without the
phone marks round's merge) is gone.
