# The return's coast after the AI first-timer (11 Dec)

`docs/aiplay/firsttimer.md` ended at the return's coast: five fish in a row died in its first two minutes, one lost off
the magnetic track (exhausted searching), four in the gillnets, and one gillnet death drew a large white wedge from the
fish's head. This is what changed for its ranked items 1 and 2 and the wedge, how each was reproduced, and whether a
player who sees only the screen now gets past the nets. Owner checklist: 510-526 in `docs/milestones/M1.md`.

Before-and-after shots: `docs/gallery/aifix-return-*.png` (made by `node tests/smoke/aifix-return-shots.mjs`, one
preview of the old build and one of the new; the two builds found different lineages, so the nets are laid out
differently in the before and after columns). Shots from the replay are `aifix-return-replay-*.png`.

## 1. The magnetic track could not be kept by eye

**Reproduced.** In the old build (unit test and screen): glows were lit at random 2-16 u ahead for 1.4 s each, so they
came and went as a loose cloud; at more than 9 u off the track there were none and nothing was said until 14 u off,
once; nothing on screen said which way the track lay (`aifix-return-lost.png`, left).

**Changed** (sim `src/sim/stages/return.ts`, params `return.track*`, `return.lostTrackRepeat`, game devices marked
placeholder):

- The glows have fixed places along the track every `return.trackSpacing` (2.5 u) out to `return.trackReach` (24 u)
  ahead, each lasting `return.trackLife` (2.6 s, a little more or less each so they shimmer out of step); a place
  whose glow has gone is lit again. Swimming along the track there is never a moment without glows ahead (test).
  Drawn with a short fade in and out instead of the old sine over 1.4 s, dimming with distance from the camera
  (`trackGlow.ts`, `trackConfig.ts`), so the run fades away ahead. Still soft, twinkling glows round the fish's own
  depth: a sense, not a road.
- The track is sensed out to `return.trackSense` (10 u, was 9); the lost line comes as soon as the glows are gone and
  again every `return.lostTrackRepeat` (9 s) while the fish stays off (`say` gained a repeat).
- `trackView(w)` (pure) gives the HUD the pull: the track `return.trackPullAhead` (10 u) ahead, or, with a net line in
  between, the track's own gap in it. While the track is lost a soft blue dashed **TRACK** ring sits on it, or an arrow
  at the edge points to it; while it is sensed but out of view, the arrow (`returnMarkers` in `src/ui/vitals.ts`,
  `.threat.pull` in `styles.css`). Documentary view has no arrow, only a soft blue light at the screen edge toward it
  (`#edge-pull`, `trackEdgeCue`).
- Something fixed to turn by: long sand waves on the coastal shelf with their crests along the shore
  (`SAND_WAVES` in `env/coast.ts`, render only). Not done: a sun in Snell's window (the surface shader has none to move).
- The Field guide's first step says the blue at the screen edge shows which way.

## 2. The gillnets killed a player who followed the track

**Reproduced.** Four things, all real:

- The sim catches a fish crossing a net line anywhere but a gap, at any depth; the old panel stopped 7 u down while the
  bed is 7-10 u deep, so open water under the drawn net was mesh in the sim.
- Far off, the mesh texture faded into the haze while the gaps' white end ropes stayed bright: the space between two
  ropes looked open when it was mesh (`aifix-return-approach.png`, left). Edge-on, a flat panel was nothing at all.
- The track ignored the nets: its line met each net line wherever it happened to.
- Turning away from a net at speed (5.7 u/s, about a 4 u turn) still crossed it; any contact outside a gap killed.
  A sim test: a fish turning hard 2-4 u from a line died in every case.

**Changed** (sim, params `return.net*`, game devices marked placeholder; captions tagged device in `claims.json`):

- One gap of every line lies within `return.netTrackOffset` of the track (3 u; Field guide 0.6, so the track runs
  inside it). Same number of draws. On Field guide gaps are wider (`return.netGapRadius` 1.8, Field guide ×1.35).
- "Nets ahead" (`return.netsAhead`, with a short line) as the first line comes within `return.netWarnDistance` (20 u).
  `netAhead(w)` (pure) gives where the fish's way (its velocity, or its heading when nearly still) meets the next line:
  the HUD puts an orange **NET** ring there (red within 5 u), or a green **GAP** ring when that point is at least
  `return.netGapMargin` (0.5 u) inside a gap. The Field guide's nets step says the mesh hangs to the bed and a gap has
  a white buoy at each end. (Changed after the phone playtest: the ring now sits steadily on a gap in the next line,
  with a red NET ring only for mesh right ahead; see `docs/aiplay/fixes-phone.md`.)
- A fish meeting the mesh at a slant (heading less than `return.netGlance` = half across the line, more than 60° off
  head-on) slides along it and glances off on its own side (`return.netGlance` caption, said at most every 8 s); only
  head-on does the size rule apply. On both difficulties: this is "turning away from a net still caught the fish".
- Field guide only: the first head-on touch of each line frees the fish (`return.netGrace.fieldGuide` 1, Wild 0): a
  graze (the net marks), `return.netGraceEnergy` (0.2) of energy, set back `return.netThrowBack` (1.2 u) on its own side
  and turned to run along the net toward the nearest gap (`return.netGrace` caption).
- Drawing (`src/render/gillnet.ts`, tuning `NET_LOOK` in `netConfig.ts`; render only): the mesh hangs from the floats
  to the bed, exactly the sim's spans between gaps (test). The twine is procedural, antialiased strands near by that
  become a faint, darker curtain where the cells are smaller than a few pixels, fading with the fog; the panel hangs in
  soft folds, so edge-on it shows as a band; a pale head rope along the floats and a dark lead line on the bed; mesh
  right by the lens or between the camera and the fish is faded. One draw for a line's mesh, one for its ropes.
- The chase camera comes round behind the fish while a net line is ahead (`CameraAim.lineUp`, `cameraRig.ts`), so the
  way it is heading is the middle of the screen. Before, the side-on chase view put the fish's heading left or right of
  the fish, and aiming at a gap from the picture missed it.

## 3. The white wedge

**Found:** the old mesh was a canvas texture of thin strands on a flat plane. With the camera nearly in the net's plane
(the high view right behind a fish swimming along a net, or the death beat's camera), the strands running along the
view collapse into a solid white sheet that widens toward the lens: the wedge from the fish's head. Reproduced by
putting the camera by hand a few hundredths of a unit off the plane (`aifix-return-wedge.png`, left).

**Fixed:** the procedural twine eases each strand off at grazing angles (`NET_LOOK.graze`), never draws a strand finer
than a pixel at full strength, and fades everything within 1.4 u of the lens; the folds mean there is no single plane
to lie in. With the same camera the net is a soft grey band (`aifix-return-wedge.png`, right).

## Replay from the screen (the harness, `tests/aiplay/`)

Played with `node tests/aiplay/session.mjs` on port 4354 at Low, 1280x720, `?debug=1` to jump to the return (so the
debug panel covered the right fifth of the screen), Field guide steps skipped with G, turns of 0.1-1.5 s, steering only
by what the screenshot and the screen's text showed. Each change after the first round came from a failure in it:

| Try | Build | Year | Result |
|---|---|---|---|
| 1 | first fixes | Field guide, fewer nets | free touch, then caught at a gap's edge under a green GAP ring read off the heading while the fish still slid sideways → the ring now follows the fish's way through the water, with a margin |
| 2 | + velocity ring | Field guide | two free touches, then caught turning alongside a net → glancing off |
| 3 | + glancing | Field guide, fewer nets | free touch, then the TRACK arrow drew it straight back across the mesh → the pull leads to the track's gap |
| 4, 5 | + pull through gaps | Field guide, more nets / big run | free touches; aiming at a gap from the oblique chase view kept missing → wider Field guide gaps, freed fish turned along the net, camera lines up |
| 6 | all of it | Field guide, big run (4 lines) | **through all four lines on the track's gaps, no touch** (`aifix-return-replay-1`, `-2`) |
| 7 | all of it | **Wild**, ordinary year | **through**, one glance off a panel's edge on the way (`aifix-return-replay-3`) |

So yes: a screen-only player now gets past the nets, on Field guide cleanly once the camera lines up and the track
leads through the gaps, and on Wild with a glance. What is still hard: steering precisely at a gap with short key taps
(the steering keeps turning for a moment after release, so the AI overshot), and the camera behind a net when the fish
turns near one. Those are on the checklist as feel calls (525, 521).

## Balance (`scripts/balance/probe.ts -- return 200`, before → after, deaths per fish on the return)

| | novice | average | skilled |
|---|---|---|---|
| Field guide | 59.0% → 36.5% (gillnet 27% → 2%) | 24.5% → 20.5% (gillnet 7% → 0%) | 8.0% → 6.5% (gillnet 1% → 0%) |
| Wild | 81.5% → 76.5% (gillnet 28% → 13%) | 55.5% → 44.5% (gillnet 7% → 2%) | 40.0% → 25.0% (gillnet 0%) |

Bands (`scripts/balance/targets.ts`): Field guide novice ≤ 40% (was too hard, now in band), average ≤ 25%, skilled
≤ 12%; Wild novice ≤ 65% (still too hard, now mostly exhaustion and bears in the home river), average ≤ 45% (was too
hard, now in band), skilled ≤ 25% (was too hard, now at its edge). The probe's bots see gap entities directly, so these
numbers mostly measure the track's gap and the glancing; the replay above is the screen's side.

## Performance

`PW_PORT=4356 node scripts/perf-rounds.mjs --builds=before:<old dist>,after:dist --rounds=3 --presets=low
--cases=stage:return,nets,coast` (headless Chromium, SwiftShader, a shared machine: single runs swing by 5 ms; medians of
three). `nets` is new (`perf.mjs --nets`): 8 units before the first gillnet line, facing it.

| Low, median GPU ms (fps) · draw calls | before | after |
|---|---|---|
| return at its start (the track) | 20.0 (40.2) · 44 | 19.0 (41.6) · 25 |
| in front of the first net line | 30.0 (23.9) · 64 | 30.0 (25.9) · 42 |
| by the set nets at the coast | 28.0 (25.8) · 82 | 23.0 (32.9) · 46 |

No stage slower. Each net line is now one draw for its mesh and one for its ropes (it was one panel per span between
gaps), so draw calls fell; the procedural twine costs about what the texture did.

## Determinism and saves

The sim changed, so only the return's determinism hash moved (reasons in `tests/unit/determinism.test.ts`). No save
change: the new state (glows' places, free touches used, when the glance was said) lives in the stage scratch.
