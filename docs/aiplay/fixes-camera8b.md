# The play camera after the AI playtests of 15 Dec (camera round 8b)

From the screen-only AI playtests of 15 Dec: `docs/aiplay/wildgamer8.md` problems 3 ("the camera ends up inside banks
and boulders") and 8 ("the view key cycles into first person"), and `docs/aiplay/firsttimer8.md` problems 1 ("ahead is
not the middle of the screen") and 4 ("the camera hid my fish or pressed it into the scenery"). Turn logs:
`docs/aiplay/playlogs/wildgamer8-turns.log`, `firsttimer8-turns.log`; the playtests' shots are
`docs/gallery/aiplay8-*.png`.

Render, input and HUD words only: nothing in `src/sim` changed, no save change, no determinism hash moved.

## How it was measured

`tests/unit/cameraScenes.ts` (camera round 8's tool: the real rig and the real scenery probe, built without a GPU,
behind a real World stepped by a pilot) gained scenes set where the two playtests put the fish. The round-8 turn logs
hold no positions, so each scene is placed from the logs' words and the shots and played as the player did:

- **Coast bank** (wild T640-644): nosed into the coastline between two river mouths with W held for 6 s, then turning
  along it; four places, three angles.
- **Fork bank** (first-timer turns 1691-1716): swimming on into the home branch's outer bank, the divider's end and the
  wrong branch, with small turns.
- **Lake entrance** (first-timer turns 1746-1761): resting still and deep in the inlet trough at four distances and three
  lanes, a look round now and then, the fellow migrants milling about her.
- **Estuary seal** (wild T321): side-on and still to a seal, a burst on its lunge, nosing into the bank between seals.
- **Fry climb** (first-timer turns 182, 201, 384): climbing to the surface and diving to the bed in the fry's lake.
- **Rapids**, and camera round 8's pool, falls and playtest-path scenes, to check nothing there got worse.

Both views, Field guide and Wild where it matters: 102,696 frames. Each frame is judged as a player would see it
(round 8's flags, and three new ones): **front** (camera ahead of the fish), **inside** (in ground, wall or rock),
**down** (looking down past the view's design), **out** (the fish off the picture), **edge** (the fish's middle in the
outer part of the picture: half of it off the top), **hidden** (behind a bank or rock), **close** (on top of the fish),
**veiled** (a fellow migrant or a see-through boulder across the line of sight), **walled** (all nine rays across the
middle of the picture meet bank or rock just past the fish: "the whole screen is brown bank"). Also **ahead**: where a
point 12 u straight ahead of a fish swimming on is drawn, as a share of the half-width from the middle.

The count script is local (`scratch/cam8b/count.ts`; the rig before the change in `scratch/cam8b/old/` for the before
column, with every migrant drawn as the build before drew them).

## Causes

1. **Nosed into a bank.** The chase camera hangs behind the fish and looks ahead along its heading. With the fish's nose
   in a bank, all it looks at is the bank: at the coast between two mouths and at the fork the whole middle of the
   picture was bank (7,423 frames). The fish was in view; where to go was not.
2. **The middle of the screen is not ahead of the fish.** The chase view sits 0.5 rad off the fish's tail (the side-on
   look) and looked at a point only about 0.6 u ahead of the fish, so the fish sat in the middle and what lay straight
   ahead of it was drawn about 0.29 of the half-width off to one side (more while turning). Steering a mark to the middle
   of the screen took the fish off to the side of it.
3. **Climbing and diving.** The gaze is smoothed and its pitch limited (so diving doesn't tip the view onto the mud),
   but nothing held the fish itself inside the picture: a fry bursting up off the bed rose toward the top edge while the
   view still looked down at the bed (fish's middle up to 0.68 of the half-height from the middle, and off the picture
   in the fry's scenes). A time skip in the fry's lake moved the fish across the lake and the camera swept after it.
4. **Fellow migrants across the lens.** The camera keeps clear of migrants that come near where it would be, but not of
   one that swims between it and the fish: at the lake's entrance, where they mill round a resting fish, a migrant's
   flank filled much of the screen (veiled 3,705 frames, most of them at the lake and in the river). That is the "dark
   slab" of first-timer turns 1746-1761 and wild T1044.
5. **The view key.** V cycled chase, high, first person: from the high view, the tap meant to go back to chase went to
   first person, where the player's fish isn't drawn. Held, the key's auto-repeat cycled the views on and on.

The estuary seal's sloping bank (wild T321) was not reproduced by its scene (no frame walled or out); the bank the
first-timer held W into there is the nosed-in case above.

## Changes

- **Nosed in, the view runs along the bank** (`cameraRig.ts` `noseIn`, `openView`; `CAMERA.nose`): a fish pushing into
  ground, a wall or rock straight ahead at its own depth and making little headway swings the boom round to the one of
  nine swings (within round 8's `dodge.maxOff`, so never ahead of the fish) whose line of sight runs furthest on past the
  fish into open water, with room for the boom; looked at again every half second and changed only for a clearly
  better one; both views. The look-ahead comes in toward the fish while nosed. It eases back when the fish turns away.
- **The chase view looks ahead** (`CAMERA.aimAhead` 1.5 × the boom's length): the gaze sits further ahead along the
  heading, so what lies straight ahead of the fish is near the middle of the picture and the fish a little to one side
  of it, still seen side-on from the same place (over the shoulder). The boom does not move: the side-on look the owner
  chose is kept. The high view is unchanged (it already looks along the heading). Less in side-on framing, none while
  nosed in. Lining the camera up behind the fish while a mark is followed was considered and not done: it needs to know
  which mark is followed (the HUD's), and the look-ahead does the same for every mark and for food without it.
- **The fish stays in the picture** (`keepInFrame`, `CAMERA.keep`: 0.42 rad across, 0.36 rad up or down): after every
  other rule, the gaze turns just far enough to hold the fish's middle within that of the middle of the picture.
- **A time skip snaps** (`CAMERA.jump`): the fish moving further than 3 × the boom in a frame starts the camera afresh.
- **Migrants out of the way** (`src/render/lensVeil.ts`, `LENS.migrants`; Renderer `migrantVeil`): a fellow migrant at
  the lens or across the line of sight to the player's fish is not drawn (it shrinks away, as the smolt school-mates at
  the lens already do), and comes back as it moves off the line.
- **The view key** (`src/input/viewKey.ts`, `Renderer.toggleView` / `firstPerson`, `Input.isHeld`): a tap (acted on when
  the key comes up) switches chase and high, and from first person goes back to the view it came from; holding V (or the
  pad's Y) for 0.45 s goes to first person. Key repeat no longer cycles. The view's name (`hud.view.*`) says "High view
  (V); hold it for first person", "Chase view (V); hold it for first person", "See it again (V)"; How to play says "tap to
  switch the low chase and high views, hold for first-person". `Renderer.cycleView` stays for the review scripts.

## Before and after (102,696 frames each)

| Frame judged | Before | After |
|---|---|---|
| The middle of the picture all bank (walled) | 7,423 | 3,374 |
| A migrant or see-through boulder across the line of sight (veiled) | 3,705 | 67 |
| Fish off the picture (out) | 149 | 0 |
| Fish's middle in the outer part of the picture (edge) | 137 | 11 |
| Camera ahead of the fish (front) | 68 | 0 |
| Looking straight down past the design (down) | 298 | 0 |
| Camera inside ground, wall or rock | 49 | 42 |
| Fish behind a bank or rock (hidden) | 40 | 43 |
| Camera on top of the fish (close) | 87 | 86 |

By scene, walled before → after: coast 1,887 → 504, fork 4,047 → 1,939 (chase 1,732 → 423; the high view, which looks
down at the bed and the bank by design, 2,315 → 1,516), the lake's entrance 56 → 60, the fry 280 → 108, the rapids 826
→ 586, round 8's scenes 327 → 177. Veiled: the migrants' share went (lake 1,293 → 1, fork 735 → 0, river paths and
rapids 1,677 → 66); the see-through boulders' share is about as before (about 70 frames). Out, front, down and edge were
all in the fry's lake (its time skip and its steep climbs) and the rapids.

Where a point 12 u straight ahead of the swimming fish is drawn (mean share of the half-width from the middle): open
water in the chase view 0.29 → 0.09 (the fish itself 0.08 → 0.27, still well inside); by scene, both views together,
coast 0.18 → 0.10, fork 0.16 → 0.10, estuary 0.34 → 0.21, fry 0.27 → 0.19, rapids 0.30 → 0.20, round 8's scenes 0.32 →
0.24, the lake's entrance (turning on the spot while resting) 0.39 → 0.33.

From the screen (built game, `?quality=medium`, and `high` for the coast and the lake; seeded): before and after shots of
the coast bank, the fork bank, the lake's entrance with two migrants placed across the line of sight, a fry climbing
from deep water, swimming on along the track, and the view key (after only).

Left: the "inside" frames are camera round 8's (stones at the falls' face, a fish leaping at the practice ledge); the
see-through boulders veiling the fish in the rapids (about 70 frames) are as before; in the high view, nosed into the
narrow home branch, the bed and bank still fill much of the picture.

## Speed

`scripts/perf-rounds.mjs --builds=before:<build before>,after:dist --rounds=3 --seeds=1,2,3 --cases=base,lake` (Low and
Medium, every stage's start and the home lake), on a machine shared with other sessions (load about 11 on 4 cores), so
single cells swing by a third either way. GPU ms (fps), median of three:

| Preset | Build | egg | fry | smolt | ocean | return | spawn | home lake |
|---|---|---|---|---|---|---|---|---|
| Low | before | 33 (14.2) | 53 (10.5) | 39 (12.6) | 28 (21.1) | 48 (9.6) | 38 (13.9) | 22 (19.3) |
| Low | after | 21 (11.1) | 36 (15.9) | 37 (14.7) | 29 (13.1) | 35 (15.9) | 32 (11.8) | 22 (22.6) |
| Medium | before | 84 (6.9) | 153 (5.3) | 137 (5.0) | 65 (8.7) | 94 (6.3) | 157 (5.0) | 113 (6.5) |
| Medium | after | 121 (7.3) | 166 (4.2) | 89 (7.4) | 63 (8.1) | 99 (7.9) | 121 (6.2) | 108 (7.2) |

Level within the noise: no stage is slower on both presets, draw calls are the same (±1, the picture now frames a little
more of what lies ahead), and the egg, whose camera this round does not touch, swings as much as any. The new work per
frame is small: the nose test is four ground look-ups and one ray; the view search (nine marches) runs only while the
fish is nosed in, twice a second; each migrant within sight costs a few distance sums.

## Tests

`tests/unit/aifixCam8b.test.ts`: nosed into a long bank the camera swings beside the fish and looks along it (both views,
never past `dodge.maxOff`) and comes back behind once the fish turns away; `noseIn` tells pushing from swimming on;
`keepInFrame`; a fry bursting up off the bed stays inside the top of the picture (the rig before reached 0.68); a time
skip snaps; a point straight ahead is near the middle (the rig before: 0.29); `migrantVeil`; the view key's tap and hold;
the view words; and the coast, fork, fry, lake-entrance and estuary scenes with limits on walled, out, front and veiled.
Four of the rig tests (nosed in, the fry's climb, the time skip, the point ahead) fail against the rig before (checked).

## Checks

`npx tsc --noEmit` clean; `npm test` 1,629 passed (one sim timing test, `crowd.test.ts`'s cost, over its limit on a
machine at load 11 and passing alone; nothing in `src/sim` changed). Chromium smoke under heavy shared load: 77 of 87
passed in one run; the ten that ran out of time there (cinematics, the steer keys, the falls, the track glows, the rebound
key, Running dry, the journey, a whole life, the menus' labels, the ocean map) all passed run again one at a time, and the
build before this round failed the same ones the same way under the same load.

## Shots

`PW_PORT=<port> PREFIX=aifix-cam8b node tests/smoke/aifix-cam8b-shots.mjs docs/gallery` (and the build before with
`PREFIX=aifix-cam8b-before`; `Q=high` for the High preset): `docs/gallery/aifix-cam8b-*.png` and
`aifix-cam8b-before-*.png` (coast-bank, fork-bank, lake-entrance, fry-climb, ahead, high-coast-bank,
high-lake-entrance; after only: view-tap, view-tap2, view-hold). What they show: nosed into the coastline, before the whole screen
is bank, after the view runs along it with open water to the left; at the fork, after the view looks up the branch along
the bank; at the lake's entrance, before a migrant's flank fills the right third of the picture, after it is gone; the
fry climbing, before at the top third of the picture, after in the middle; swimming on, the fish a little right of the
middle with the track's glows ahead of it near the middle; V tapped (high view, named), tapped again (chase), held (first
person, named with the key to see the fish again).

## How a player perceives it

- Nosed into a bank, the camera swings round beside the fish so you look along the bank with open water on one side,
  instead of a screen of brown bank.
- In the chase view, whatever is straight ahead of your fish is near the middle of the screen, and your fish a little to
  one side: steering a mark to the middle takes you to it.
- Climbing or diving hard, your fish stays well inside the picture, never half off the top.
- After the fry's time skips the camera starts behind your fish at once instead of sweeping across the lake.
- A fellow sockeye swimming right in front of the camera melts away instead of filling the screen.
- V taps between the chase and high views (both show your fish); holding V gives first person, and a tap brings you back.
