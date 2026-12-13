# The home river's camera (camera round 8, 13 Dec)

From the screen-only AI playtests of 13 Dec: `docs/aiplay/wildgamer7.md` problem 3 ("the camera in the river: in front
of the fish, behind banks, straight down") and `docs/aiplay/firsttimer7.md` problem 5 ("the camera loses the fish": in
the high view at the falls pool it ended inside a boulder), and owner checklist item 1022 (the rapids' boulders), which
earlier harnesses (`tests/smoke/aifix-ft2-camera.mjs`, `aifix-ft5-camera.mjs`) never reproduced.

Render only: nothing in `src/sim` changed, no save change, no determinism hash moved.

## How it was measured

`tests/unit/cameraScenes.ts` runs the real play camera rig (`cameraRig.ts`) with the real scenery probe (the return's
scenery built without a GPU, its ground, rocks and the rapids' boulders with their keep-out zones, as the Renderer
builds them) behind a real World stepped by a pilot, with the Renderer's own aim (side-on in the plunge pool and the
leap, the nearest threat, the nets' line-up, fellow migrants as capsules the camera keeps clear of). The scenes:

- **The playtests' own paths:** every return in the two play logs (`docs/aiplay/playlogs/wg7.json`, `ft7.json`, eight
  lives, one position a second), mapped onto the world's home river (the logged home mouth and side found from the
  trace), the fish steered at where the logged fish was 1.5 s later, as fast as it went. Bears, lures and migrants
  about.
- **Climbing the falls:** the test pilot's run-up and leaps, three lanes.
- **Turning in the plunge pool:** circling at three lanes and both ways, rising and diving, then at the face.
- **Hugging the rapids:** up the rapids along both banks and among the boulders, weaving and bursting, as a lost
  player does.
- **Climbing in the lake:** from deep water to the surface and back.

Both views (chase and high), Field guide and Wild, two worlds: 224 runs, 176,578 frames at 30 fps. Each frame is judged
as a player would see it: **front** (the camera ahead of the fish, within 70 degrees of where it is heading, outside
framed moments), **inside** (under the ground, in a wall, in solid rock or inside a boulder), **down** (looking more
steeply down than the view's design: 0.95 rad chase, 1.25 rad high), **out** (the fish outside the picture or behind
the camera), **hidden** (behind a bank or rock), **close** (the camera within 0.9 u of the fish). The count script is
local (`scratch/cam8/count.ts`, with the build before the change for the before column).

## Cause

When the boom behind the fish was cramped (a bank or a boulder's keep-out zone right behind it), the rig searched round
for open water with swings of up to 2.6 rad off the fish's tail on top of the chase view's own 0.5 rad (AI first-timer
round 2's "wide" swings). In the rapids, where the boulders' keep-out zones (each boulder's drawn reach plus 1 u, round
the camera's whole height) fill much of the river's width, that open water was usually ahead: the camera swung round
in front of the fish, so the fish swam at the camera while upstream lay behind it, and looking back past the fish it
tipped down at the bed or lost the fish off the edge. Turning circles in the pool, the boom's lag on the turn added to
the swing the same way. Counted by what the rig was doing: 5,954 of the 6,510 "front" frames in the first count, 181
of 186 "down" and 2,510 of 2,714 "out" were the wide swings.

## Change

- **The swing aside stops beside the fish** (`cameraRig.ts`, `CAMERA.dodge.maxOff` 1.7 rad in `cameraConfig.ts`): the
  dodge is held so the boom is never more than 1.7 rad (about 97 degrees) off the fish's tail, the view's own angle,
  the threat swing, the lens press and the boom's lag on a turn included. The wide search offsets are clamped into that
  range, and the two extremes (just beside the fish on either side) are tried too.
- **Soft zones give way before the camera goes on the fish** (`CameraProbe.rayHitHard`, `SceneryProbe.rayHitHard`,
  wired in `Renderer.cameraProbe`): when every way round to the side is cramped, the boom is marched past the boulders'
  keep-out zones to solid scenery only, so the camera may stand close by a boulder (which dithers out where it is
  between the camera and the fish) rather than sit on the fish or swing ahead of it. It still never stops inside a
  boulder (`restInside`).

## Before and after (176,578 frames each)

| Frame judged | Before | After |
|---|---|---|
| Camera ahead of the fish | 6,101 (in 129 of 224 runs) | 0 |
| Looking straight down past the design | 106 | 0 |
| Fish out of the picture | 2,034 | 238 |
| Camera on top of the fish (under 0.9 u) | 3,083 | 2,278 |
| Camera inside ground, rock or a boulder | 92 | 84 |
| Fish behind a bank or rock | 416 | 467 |

By scene, "ahead of the fish" before → after: the playtests' paths 2,685 → 0, climbing the falls 158 → 0, the plunge
pool 1,886 → 0, the rapids 1,372 → 0. In the lake nothing was wrong before or after (the fish never left the picture
climbing; 72 frames hidden behind the lake's shelf while deep, both builds).

Left: the "inside" frames (84, about as many as before) are the camera hard against the stones at the foot and crest
of the falls while the fish presses at the face (judged "rock" when most short rays round the camera meet stone), a
fish leaping above the surface at the practice ledge with the camera held under the surface, and a few in the
shallows; "hidden" rose by 51 frames because the camera now stays behind the fish by a bank where it used to swing out ahead of it. The firsttimer7 high-view frame inside a boulder was
not reproduced exactly (the harness's high-view pool runs had no "inside" frames before or after).

Unit tests: `tests/unit/aifixCam8.test.ts` (a fish boxed in with open water only ahead: the old rig put the camera
straight ahead, the new one stays beside it; turning circles; the rapids, the pool and the falls in both views and one
playtest path: no frame ahead of the fish or looking straight down).

## Shots

Not taken this round. The before-and-after shots were to replay a recorded fish path in both builds with the sim held
(`scratch/cam8/traj.ts` finds a frame where the old rig is wrong in a world laid out like the browser's and records the
path; `scratch/cam8/shot.mjs` plays it), but the browser's new lineage did not come up with the same home river from
one run to the next, so the recorded path landed at the coast, and under the session's load the High-preset replays
timed out. The counts above are from the real rig and the real scenery probe; the owner's check is checklist 1120-1122.

## How a player perceives it

In the rapids and the plunge pool the camera stays behind or beside the fish, so the fish swims away from the camera
toward where it is going, instead of the camera swinging round in front of it.
