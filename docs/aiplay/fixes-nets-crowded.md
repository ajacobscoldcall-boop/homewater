# Crowded nets on the return (12 Dec)

The screen-only playtest of the Wild stray adult (`docs/aiplay/wild-stray-adult.md`) lost **four of six fish to the
return's gillnets**, all in "more nets" years (a big run, or a changing river's set nets on top). It named four causes:
the lines stand close together, the GAP ring jumps to the next line's gap before the fish is through the first, the
default low chase camera (0.5 rad to the side) puts a ring in the middle of the screen off the fish's real heading, and
turning against the mesh is a catch. Switching to the high camera (V) made it workable. This is what was found behind
each, what changed, and the proof from the screen. Owner checklist: 730-739 in `docs/milestones/M1.md`.

Shots: `docs/gallery/aifix-nets2-ba-*.png` (before left, after right; `node tests/smoke/aifix-nets2-shots.mjs` against a
preview of each build, the same seeded lineage in a changing river's big run: the two builds lay the lines out
differently by design) and `aifix-nets2-replay-*.png` (frames from the screen-only replay below).

## How it was measured

- **A literal player who sees only the screen** (`tests/unit/netsScreen.ts`, used by `tests/unit/aifixNets2.test.ts`):
  the sim, the real play camera (`CameraRig`, default chase view, driven as the Renderer drives it) and the real gap
  pointer (`NetGapPointer`, routed as `play.ts` routes it) run side by side. It holds swim and turns with the keys
  (the steering ramp of `src/input/input.ts`) until the GAP ring (with no line in range, the track's pull) sits in the
  middle of the screen, measured from the camera's own position and gaze. A ring that jumps somewhere new is noticed
  only after **0.8 s** (meanwhile it swims straight on), unless the faint "next gap" ring was already there. It reads no
  gap from the sim.
- **The same player with the old rules, camera rule and pointer** (`OLD_RULES`, `OLD_TUNE`, the old `lineUp`).
- The probe (`scripts/balance/probe.ts -- return 200`) and three screen replays with the harness (`tests/aiplay/`).

## 1. The GAP ring jumped ahead, and sent the fish back into the mesh

**Found.** The ring kept a line until the fish was 0.6 u past it, which is through as the sim counts it; the jump the
playtest saw was something else. With lines 5.5-7.3 u apart (four or five lines spread over 52-74 u), the ring for the
*next* line was often a "to gap" spot (the AI Wild playtest 2 detour) placed up to 8 u back from that line, which is
behind the line the fish had just passed: the ring jumped back through the mesh, and a player following it turned
into the line behind. Coming in, the detour also switched on just short of the line, so the ring jumped from the gap
to a spot behind the fish, and a player taking that in for 0.8 s swam straight on into the mesh.

**Changed** (`src/ui/markerLayout.ts` `NetGapPointer`, `routeToGap`; tuning `NET_GAP` in `src/ui/hudConfig.ts`):
- The ring keeps to the line the fish is crossing until the fish's middle (where the sim counts the crossing) is past
  it, and goes back to a line only once the fish has drifted `behind` (0.4 u) back across it (hysteresis).
- While the next line stands within `nextWithin` (14 u), its gap shows as a faint, dashed **next gap** ring (class
  `.threat.next`), chosen where the fish's way through this gap meets that line, the same rule the GAP ring uses once
  it moves on; when the fish is through, the GAP ring moves to exactly that gap. It is left out while it sits right
  behind the GAP ring on screen (`nextApart`) or off screen.
- The detour by way of open water is off (`routeWithin` 0): with the glancing below, steering straight at the gap from
  beside the mesh gets through more often than the detour did (literal player from AI Wild playtest 2's start, 86
  cases: detour 7 caught, straight at the gap 2). When it is switched on it never points back past the line just
  crossed (`prevClear`).

## 2. The chase camera let go of the line-up just when it was needed

**Found.** The camera came round behind the fish while `netAhead` found a line ahead *along the fish's way*; turning
across the approach between two close lines (to reach the next gap off to one side) the way met no line within
range, so the camera swung back to its side-on place, and a ring centred on screen was off the heading again.

**Changed:** `netLineUp(w, past)` in `return.ts` (pure): 1 from the moment a line is within `return.netWarnDistance`
ahead until the fish is `CAMERA.netLineUpPast` (3 u) past the last, whichever way the fish faces; the Renderer passes
it as `CameraAim.lineUp`. The side offset goes to 0 within about a second (test: within 0.08 rad after 1.5 s).

## 3. Turning against the mesh was a catch

**Found.** A fish was caught when more than half of its heading pointed across the line (within 60° of head-on),
either way: a fish turning away from the mesh as it touched it at 25-50° was caught, and so was a fish stopped between
two lines to turn and carried back into the line behind, tail first, by the coast's outflow. On screen both look like
a fish sliding along a net.

**Changed** (`glancesOff` in `return.ts`, params `return.netGlanceTurning` 0.95 and `return.netHeadFirst` 1, game
devices, placeholders): only a fish swimming **head first** into the mesh is caught; one carried into it tail first
glances off; one turning away from it as it touches (its heading turning off head-on this step) glances off unless
within about 18° of head-on. A fish driving straight in at 20-50° is still caught on Wild.

Probe (`aifixNets2.test.ts`, Wild, 40 approaches at 20-50° off head-on, turning away 0.8 s after the NET ring shows):
caught **40/40 → 3/40**; driving straight on, 40/40 both.

## 4. The lines stood too close to line up for the next gap

**Found.** Four to five lines were spread evenly over 52-74 u: 7.3 u apart for four, 5.5 for five. A fish swims about
5.5 u/s and turns about 2.4 rad/s, so passing one gap and lining up for the next one 10 u to the side takes about
2 r ≈ 5-7 u of water plus the reaction time (0.8 s, 4.4 u): no player who reads the screen can do that in 5.5 u.

**Changed** (`netLineXs` in `return.ts`, param `return.netLineSpacing` 11, a game device): the lines are spread as
before unless that leaves them closer than 11 u; then they keep 11 u apart with the last one still at 74 u, so extra
lines reach further out to sea (five lines: 30, 41, 52, 63, 74). Two and three lines stand where they always did.
Ablation with the screen player while the pointer was being reworked (Wild, 30 seeds, five lines): with every other
change in but the old spacing, 25 of 30 caught; with every other change in but the old pointer, also 25 of 30; with
all of it, 2 of 30 (0 of 30 in the final build). The
camera and the glancing changed little in that test, which mostly steers clear of the mesh; their own tests are under
items 2 and 3.

## The proof

**The screen-only literal player** (`aifixNets2.test.ts`, 20 seeds per cell, sex alternating; deaths in the nets):

| | typical (2 lines) | big run (3) | changing river (5) |
|---|---|---|---|
| Wild, before | 1 / 20 | 9 / 20 | 20 / 20 |
| Wild, after | **0 / 20** | **0 / 20** | **0 / 20** |
| Field guide, before | 0 / 20 | 10 / 20 | 19 / 20 |
| Field guide, after | **0 / 20** | **0 / 20** | **0 / 20** |

(A 30-seed run gave the same: Wild before 2/15/30 of 30, after 0/0/0; Field guide before 0/13/28, after 0/0/0.)

**Replay from the screen** (the harness, port 4540-4544, Low, 1280x720, `?debug=1` only to set the year and jump to
the return, panel hidden after; Wild, no Field guide, default chase camera, keys only, steering by the screenshot and
the marks' places):

| Try | Year | Result |
|---|---|---|
| 1 | Wild, big run, +2 set nets (5 lines), male | **through all five** in about 13 s from "Nets ahead". Found here: the faint ring sat on top of the GAP ring when the gaps lined up (`replay-1`), and once the GAP ring moved to a different gap than the faint one showed; both fixed before try 2 (`nextApart`; the faint gap picked by the fish's way). `replay-2`: lined up behind the fish, the gap ahead and the next one beyond; `replay-3`: through the first line, the ring now on the gap the faint ring showed. |
| 2 | Wild, cool year, big run, +2 set nets (5 lines), female | **through all five**, about 12 s, one near brush with a gap's edge rope steered off by eye (`replay-4`: five lines in a row, lined up). |
| 3 | Wild, big run (3 lines), male | **through all three** (`replay-5`: past the nets, the set nets as scenery by the shore). |

So a person reading the screen with the default camera now gets through a crowded year's nets on Wild; in the
playtest four of six did not.

## Balance (`scripts/balance/probe.ts -- return 200`, deaths per fish on the return, before → after)

PROBE_FISHERY=1 (new) fishes the year's run as the population model would, so PROBE_RUN=1.6 brings three lines;
PROBE_SETNETS=2 (new) adds a changing river's two set-net lines (five in all). The bots see gap entities directly.

| Typical year (2 lines) | novice | average | skilled |
|---|---|---|---|
| Field guide | 36.0% → 36.0% (gillnet 2% → 1%) | 22.0% → 22.0% | 6.5% → 6.0% |
| Wild | 77.0% → 76.5% (gillnet 13% → 11%) | 45.5% → 45.5% (gillnet 2% → 2%) | 25.5% → 25.5% |

| Big run, PROBE_RUN=1.6 PROBE_FISHERY=1 (3 lines) | novice | average | skilled |
|---|---|---|---|
| Field guide | 40.0% → 39.5% (gillnet 3% → 2%) | 24.5% → 24.0% (1% → 1%) | 7.0% → 7.0% |
| Wild | 80.0% → 79.5% (gillnet 20% → 15%) | 54.5% → 51.5% (gillnet 12% → 6%) | 25.5% → 24.5% (gillnet 1% → 0%) |

| Changing river's big run, + PROBE_SETNETS=2 (5 lines) | novice | average | skilled |
|---|---|---|---|
| Field guide | 54.0% → 37.0% (gillnet 24% → 3%) | 19.0% → 21.0% (1% → 1%) | 4.5% → 6.5% |
| Wild | 95.5% → 79.5% (gillnet 83% → 21%) | 57.0% → 52.0% (gillnet 17% → 9%) | 24.5% → 32.5% (gillnet 1% → 1%; exhaustion 19% → 25%) |

A typical year plays as before (its two lines stand where they did; the rule changes only touch a fish that meets the
mesh). In crowded years the nets kill far fewer novice and average bots. One cost: skilled Wild bots in the five-line
year now die of exhaustion a little more often (19% → 25%, 200 lives a cell, so about two standard errors): the lines
start further out to sea (x 30 instead of 52) and the bot lines up square to each gap in turn, so it swims further
across the approach; fish that reached the lake there had about the same fat (0.31 → 0.33). It is the hardest year a
changing river makes, and left as it is; the owner may want it on the checklist (737).

## Determinism and saves

No determinism hash moved: the determinism cases play an ordinary year (two lines, whose places are unchanged) and
never touch a net. Typical years keep their lines exactly; the new rules only decide what happens at a crossing. No
save change: nothing new is saved (the pointer and camera are presentation; the rules are params).

## What a player perceives

- **Spacing:** in a big run the nets stand further apart and start further out to sea, with room to line up after each gap.
- **GAP ring:** the ring stays on the gap you are swimming through until you are through it, then moves on.
- **Next gap:** a faint dashed "next gap" ring shows where to go after the gap ahead, and the GAP ring moves to exactly that place.
- **No "to gap" detour:** beside the mesh the ring stays on the gap instead of sending you back to a spot behind you.
- **Camera:** the camera stays straight behind the fish from "Nets ahead" until past the last line, even while turning between lines, so steering at the ring takes you through the gap.
- **Turning away:** a fish that turns away as it touches the mesh, or drifts back into it tail first, slides off ("glanced off") instead of dying.
- **Debug panel:** **big** under Run brings more nets, **+2** under Set nets adds set nets (for testing).
