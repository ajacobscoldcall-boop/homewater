# Performance and graphics quality

Homewater should run on slower laptops with integrated graphics. This page
explains how the graphics settings work, how we measure them, and what we found.

## Settings

The **Graphics** tab of **Settings** (from the title screen and the pause menu, Esc) offers
**Auto** (the default), **Low**, **Medium** and **High**. The choice is saved
with the other settings in this browser's localStorage, not in the lineage save.
The `?debug=1` panel shows the level in use, e.g. `graphics Auto: Medium`.
`?quality=low|medium|high|auto` in the address overrides the saved choice for that
load, which is useful for review screenshots (headless Chromium uses software GL,
so Auto would pick Low there).

| | High | Medium | Low |
|---|---|---|---|
| Pixel ratio (HiDPI screens) | up to 1.5 | 1 | 1, drawn at 80% and scaled up |
| Antialiasing | on | on | off |
| Bottom shading | physically based | Lambert | Lambert |
| Caustics on the bottom | full (3 steps) | lighter (2 steps) | off |
| Light shafts | 10 | 5 | 0 |
| Marine snow particles | 700 | 400 | 200 |
| School fish drawn (herring, smolts, pinks) | all | 3 in 4 | 1 in 2 |
| Detail of other fish (rivals, mates, char, pinks) | high | high | low |
| Fog | as designed | as designed, far clip | 12% thicker, far clip |
| `quality.envDetail` for environment art | 2 | 1 | 0 |

- **High** looks as it did before the settings existed.
- **Low** keeps every threat readable: predators and rivals are still drawn in
  full, the threat markers are on-screen overlays, and only scenery is thinned.
- **The simulation never changes.** Low draws half of each school, but the world
  still has every fish, and the shielding school protects you just the same.
- **Antialiasing** is fixed when the WebGL context is made. Changing it takes
  effect the next time the game loads, and the menu says so.
- **No shadows** are used at any level.

### Auto

Auto (`src/render/autoQuality.ts`, unit tested) times frames only while a stage is
being played:

1. It skips a 2-second warm-up after each start, stage change, pause or step down,
   to let shaders compile.
2. It measures for 2.5 seconds.
3. If the median frame rate is under 48 fps, it steps down one notch: High to
   Medium, then Medium to Low, then lower resolution at Low (×0.85 a step, down to
   70% of Low's own scale).

Auto starts at **High**, or at **Low** when the browser draws WebGL in software
(SwiftShader or llvmpipe, as when a graphics driver is blocklisted). Auto never
steps back up during a session, so it cannot flip back and forth. A
few slow frames (a shader compile) do not count, because it uses the median.
Where it ended up is remembered in localStorage (`homewater.quality.auto`), so the
next load starts there with the right antialiasing.

### For render code

`src/render/quality.ts` exports the live `quality` object. Read it when building
a scene. When a field that shapes the scene changes, Renderer rebuilds the stage,
so anything built in `buildStage` picks up the new values. Environment art
(banks, boulders, logs, weed beds) should scale with `quality.envDetail`:
0 sparse, 1 some, 2 full.

## How we measure

```
npm run build
PW_PORT=4182 npm run perf -- low medium high auto [--seconds=3] [--stages=fry,ocean] [--shots=dir]
PW_PORT=4182 node scripts/quality-shots.mjs docs/gallery    # Low vs High screenshots
```

`scripts/perf.mjs` plays a life in headless Chromium at 1280×720 with
**SwiftShader**, which draws on the CPU. That makes it a harsh stand-in for a weak
GPU. For each stage, it does the following:

1. Starts the stage and runs 90 simulation steps.
2. Waits 3 seconds and 4 more frames, so shader compiles are over.
3. Counts frames for 3 seconds (**fps**).
4. Times one frame drawn and waited for: render, then a one-pixel read, fastest of 5 (**GPU ms**).
5. Records draw calls (**dc**) and triangles per frame.

**Caveat:** this sandbox has 4 cores shared with other jobs, with a load average of
9 to 19 during these runs. Repeated runs of the same build varied by 2× or more.
Compare presets within a run, not the absolute numbers. On a real integrated GPU,
every number should be far higher.

## Results (SwiftShader, 1280×720)

Each cell: **fps** · **GPU ms** per frame · **draw calls** · triangles. "Stuck"
means the page stopped responding at that preset (clicks timed out, or the tab
crashed), so the later stages could not be reached.

| Preset | Egg | Fry (lake) | Smolt run | Ocean | Return | Spawning |
|---|---|---|---|---|---|---|
| **Low** | 15.6 · 29 · 7 · 10k | 8.8 · 12 · 7 · 12k | 16.4 · 13 · 14 · 34k | 14.9 · 16 · 5 · 64k | 15.7 · 14 · 21 · 40k | 6.9 · 14 · 17 · 21k |
| **Medium** | 10.5 · 79 · 7 · 10k | 1.1 · 63 · 12 · 16k | 6.6 · 64 · 19 · 56k | 1.1 · 59 · 10 · 82k | 6.9 · 61 · 29 · 40k | 4.4 · 77 · 22 · 23k |
| **High** | 4.6–4.8 · 84–88 · 7 · 11k | 0.3–0.4 · 112–135 · 17 · 16k | 0.0 · 190 · 41 · 66k | 0.3 · 344 · 15 · 101k | stuck | stuck |
| Before this work | 5.3 · 157 · 7 · 11k | 0.0 · 1210 · 17 · 16k | stuck | stuck | stuck | stuck |
| Before this work (short first run) | 6.8 fps · 6 dc | 0.7 · 17 dc | 0.3 · 42 dc | 0.4 · 15 dc | 1.6 · **152 dc** | 0.7 · 27 dc |

High was measured in three runs (one crashed after the smolt run, one got stuck after
the ocean), which is why some cells are ranges. The last row came from an earlier,
quicker version of the script (2-second windows, no wait for shaders), so it only
shows fps and draw calls.

**Auto** on this machine (a later run, at a lower load average of about 7):

- It noticed software GL and started at Low.
- It stepped to 68% resolution during the egg stage, and to its floor of 56% by
  the lake.
- Frame rates: egg 18.9 fps, fry 5.5, smolt run 13.8, ocean 33.7, return 32.5,
  spawning 46.3 fps (8 to 21 ms per frame, 5 to 18 draw calls).

Before software GL was detected, Auto started at High. It stepped down to Low and
then 56% within the egg stage, but the context it was made with kept antialiasing,
so later stages stayed below 1 fps. That is why Auto now remembers its level, and
starts at Low under software GL.

**Antialiasing alone** (Low with antialiasing forced on, the same run without it):
fry 2.0 vs 7.5 fps, ocean 0.1 vs 1.5 fps. Under software GL, antialiasing is
the second biggest cost, after caustics.

Screenshots of the ocean (an orca charging) and the spawning grounds (a bear at the
bank) at both ends: `docs/gallery/quality-low-ocean.png`,
`quality-high-ocean.png`, `quality-low-spawn.png` and `quality-high-spawn.png`.
On Low, the orca, the herring, the bear and every threat marker still read
clearly; the bottom is flat and there are no light shafts.

## What we found and fixed

1. **Caustics on the bottom were the biggest cost.** The caustic pattern costs nine
   sines and cosines per pixel, and the bottom covers most of the screen,
   especially in the lake.
   - In the fry stage at High, hiding the bottom took the frame rate from about 2 to
     11–19 fps. Keeping the bottom without caustics gave 7–12 fps.
   - Timing frames one at a time understated this badly. The cost only shows when
     frames are actually put on screen.
   - **Fixes:**
     - On every level, the shader now skips the pattern wherever depth, darkness
       and fog leave it under 1/255 of brightness, so High looks the same.
     - Medium uses a two-step pattern on Lambert shading.
     - Low has none.
2. **Antialiasing and pixel count come next.** Low turns antialiasing off and
   draws 64% of the pixels (80% in each direction). High caps HiDPI screens at
   1.5×, as before; Medium caps them at 1×.
3. **Draw calls.** Each gillnet float was its own mesh with its own material:
   the return stage made 152 draw calls. The floats on each net span are now one
   instanced mesh, with the same look. Medium's return now makes 29 draw calls and
   Low's 21. High's return could not be measured here; it should be about 34
   (Medium plus five more light shafts). All other stages stay under 45.
4. **Per-frame allocations.** `Renderer.project` (called for every threat marker
   every frame) allocated three vectors per call; it now reuses them. Script time
   per frame was small to begin with (under 5 ms), so this matters for garbage
   collection pauses rather than frame rate.
5. **Shader compiles** take seconds each in software GL. Auto ignores the first
   2 seconds after each change and judges by the median, so a compile does not
   make it step down. The perf script waits for them too.

## Still weak

- **High under software GL is unplayable**, and High in the lake and ocean
  can stall the page. A browser without hardware graphics now starts Auto at
  Low, so most such players will never see this.
- **Medium's caustics** are still the main cost of Medium. On a real integrated
  GPU, nine sines a pixel should be cheap; on SwiftShader they are not. If the
  owner reports a slow Medium, drop Medium's caustics to 0.
- **The spawning grounds at Low** were the slowest Low stage (6.9 fps). The
  CPU profiling below found the cause, shader recompiles; it is fixed.
- **The first time an animal appears** in a stage (the first bear on the grounds,
  say), its shaders still compile then: on software GL a frame or two of 100 to
  300 ms. Warming them up while the stage card shows would remove this.
- **The ocean draws about 500,000 triangles** at every level (the krill swarm,
  14 krill around each of up to 160 food patches) and is the slowest Low stage
  now (13 fps, 47 ms of GPU time). Low could draw fewer krill per patch, the way
  it thins schools; that changes the look of Low, so it is left for the owner.
- **Numbers from this sandbox are noisy** (see the caveat above). Real numbers
  should come from the owner's laptop: item 21 of the M1 checklist.

## CPU profiling (November 2026)

Tools:

```
npx vite-node scripts/simbench.ts                       # World.step cost per stage, in Node
npx vite build --minify false --outDir /tmp/hw-prof      # readable function names
PW_PORT=4183 node scripts/profile.mjs --dir=/tmp/hw-prof [--stages=spawn] [--trace] [--swim] [--out=dir]
PW_PORT=4182 npm run perf -- low medium --dir=<build>    # fps; --dir compares an older build
```

`scripts/profile.mjs` drives a quick-start life through the stages with
`window.__hw`, and records a V8 CPU profile of 10 seconds of each stage over the
Chrome DevTools Protocol. It prints the top functions by self and total time;
`--trace` adds the main thread's timeline and the busiest other threads (compositor,
GPU); `--out` saves `.cpuprofile` files for Chrome DevTools.

### What it found

1. **The simulation is not the cost.** `World.step` takes 1 to 15 µs a step in Node
   (egg 1.2, fry 2.3, smolt 15, ocean 12, return 4.3, spawning grounds 2.0 µs).
   That is under 0.1% of a frame.
2. **Script is small everywhere.** All JavaScript, three.js included, took 20 to
   55 ms per second of play (2 to 4 ms a frame). The main thread spent most of the
   rest waiting on the software GPU process (the trace's `Commit`, and a
   `ReadPixels` of the canvas, which software compositing does every frame).
3. **Shader programs were compiled again and again.** three.js deletes a shader
   program when the last material using it is disposed, and compiles it afresh for
   the next one. Under software GL a compile stalls the page for 100 to 400 ms.
   - **Egg stage:** the alevin's mesh is rebuilt each time its yolk sac shrinks a
     step, so its material, and with it the fish shader, was rebuilt about every
     0.6 seconds. That was 82 compiles in 25 seconds.
   - **Spawning grounds:** each bear that came and went took its three programs
     with it, and the next bear compiled them again. A bear's body, head and arm
     share one material, which was disposed three times over.
   - In the profiles this showed as `getProgramInfoLog`, `includeReplacer` and
     `shaderSource`, and as frames of 200 to 485 ms.
4. **The HUD rebuilt its DOM every frame:** the name line (`innerHTML`, then new
   nodes), the meter bars, and every threat marker. That cost script time, style and
   layout work, and garbage collection. `updateHud` was the top app function in
   the fry, return and spawning profiles (1 to 3 ms/s of self time).
5. **Smaller per-frame allocations:** `syncEntities` made a new Map and Set every
   frame, the camera made six vectors, and weed and the magnetic track made a new
   Euler for every instance.

### What changed

- **`src/render/programKeeper.ts`:** when a material is released, the
  last one holding its compiled program is kept, never drawn, so the program stays
  compiled. At most one material is kept per program. The Renderer releases
  materials through it (entities leaving, the player's mesh changing, stage
  rebuilds).
- **`src/ui/hudView.ts`:** HUD elements are looked up once. Text, the vignette's
  opacity and the bars are written only when they change, and threat markers are
  kept in a pool and updated in place, with the same markup.
  - **Side effect:** a marker's ring now pulses as `styles.css` intends. Before,
    the element was made new every frame, so the pulse never got past its first
    keyframe.
- **Renderer:** the per-frame Map, Set, vectors and Eulers are now reused scratch
  objects.
- **The simulation is untouched.** `tests/unit/determinism.test.ts` runs each
  stage (and the spawning grounds as female, large male, jack and on Wild) for
  2,400 scripted steps with fixed seeds. It hashes the whole world state four
  times per run and compares the hashes with values recorded before this work.

### Results

Run on this sandbox: 4 shared cores, load average 1.5 to 3.4. Before and after
were alternated, two rounds each, with `npm run perf` and `--dir`. Each cell
gives both rounds: **fps** at 1280×720, SwiftShader.

| | Egg | Fry (lake) | Smolt run | Ocean | Return | Spawning |
|---|---|---|---|---|---|---|
| **Low, before** | 15.9 / 18.8 | 23.1 / 31.1 | 28.6 / 39.2 | 13.1 / 14.4 | 18.2 / 24.7 | 21.0 / 31.1 |
| **Low, after** | 34.6 / 32.2 | 33.0 / 38.0 | 24.7 / 32.4 | 8.6 / 13.0 | 30.5 / 35.0 | 31.2 / 34.3 |
| **Medium, before** | 8.8 / 10.0 | 11.5 / 11.9 | 10.4 / 12.6 | 7.9 / 7.9 | 11.7 / 11.1 | 11.5 / 11.2 |
| **Medium, after** | 13.0 / 13.1 | 10.9 / 11.8 | 11.1 / 7.5 | 7.9 / 8.3 | 12.7 / 11.3 | 12.2 / 13.4 |

GPU time per frame and draw calls did not change.

Medium is GPU-bound (45 to 85 ms of GPU time a frame), so cheaper script barely
shows there. The egg stage is the exception, because a recompile costs the GPU
process too.

The differences at the smolt run and the ocean are within run-to-run noise; the
same build varied by up to 40% between rounds.

**Stalls** matter more than average fps for how the game feels. These runs kept
the fish alive for 25 seconds at Low, counting shader compiles and frames over
100 ms:

| | fps | frames over 100 ms | worst frame | shader compiles |
|---|---|---|---|---|
| Egg, before | 20.9 | 41 | 304 ms | 82 |
| Egg, after | 33.0 | 0 | 59 ms | 0 |
| Spawning, before | 25.1 | 30 | 375 ms | 12 |
| Spawning, after | 30.0 | 19 | 276 ms | 6 (the first bear's, once) |

**Top app functions by self time, after** (ms per second of play):

- `updateHud` dropped out of every stage's top ten.
- The egg stage's shader-compile entries are gone.
- What remains is three.js's draw loop (`bufferSubData`, `setProgram`), garbage
  collection (3 to 9 ms/s), and in the ocean the krill swarm's update (about
  4 ms/s with its hash).

The 6.9 fps measured earlier for the spawning grounds came from a heavily loaded
run (load average 9 to 19) plus these recompile stalls. On a quieter machine the
before build reaches 21 to 31 fps there.

## Scale and fish looks (2026-11-20)

Life-size krill use a lean play model (about 160 vertices, no antennae or legs) and
the rest of the swarm is one points draw, so the ocean's triangle count fell from
472k to 121k on Low. Fry plankton is one points draw instead of instanced spheres.
Measured with `node scripts/perf.mjs low --seconds=4` (SwiftShader), before (the
starting commit, built with `--dir`) and after:

| Low | egg | fry | smolt | ocean | return | spawn |
|---|---|---|---|---|---|---|
| before | 45.1 fps · 10 dc | 24.0 fps · 22 dc | 23.2 fps · 28 dc | 17.7 fps · 10 dc · 472k tri | 21.2 fps · 41 dc | 26.2 fps · 35 dc |
| after | 46.7 fps · 11 dc | 24.4 fps · 21 dc | 28.2 fps · 27 dc | 36.5 fps · 11 dc · 121k tri | 23.4 fps · 25 dc | 29.7 fps · 39 dc |

High on the stages touched (egg, fry, smolt, ocean) was within run-to-run noise,
except the ocean, which went from 13.9 to 16.3 fps.

## The lake at the end of the return (2026-11-21)

The return now ends with a crossing of the nursery lake (`src/render/env/lakeHome.ts`).
`npm run perf -- low medium high --stages=return --lake` measures the return in the
lake instead of at sea. Headless software GL on a busy machine; frame rates moved a lot
between runs, so the GPU time per frame and draw calls are the steadier numbers.

| Preset | Return at sea (start) | Return in the lake |
|---|---|---|
| Low | 10.0-13.5 fps · 29 ms · 28-48 dc · 24-32k tri | 7.6-21.9 fps · 19-24 ms · 21-22 dc · 32k tri |
| Medium | 6.8 fps · 81 ms · 39 dc · 42k tri | 4.3-6.5 fps · 83 ms · 27 dc · 64k tri |
| High | 6.5 fps · 102 ms · 86 dc · 148k tri | 3.9 fps · 106 ms · 46 dc · 151k tri |

The lake is no heavier on Low than the start of the return: fewer draw calls and less
GPU time per frame. Its terrain is cut into 34-unit chunks along x and its scatter is one
instanced draw per kind (the open lake gains nothing from finer culling cells).
## Crowded spawning grounds (2026-11-21)

The grounds now hold a crowd of other spawners (Track 2.2): 36 fish in a typical
year, up to 110 in a big run, plus their redds and the dead. Each crowd kind is one
instanced draw (`src/render/crowd.ts`), so draw calls rose by 6 to 8. To keep the
triangle count down the crowd uses the simple fish model (about 1,100 triangles
against 5,000) except on High, draws a share of the fish per preset
(`CROWD_FX.drawn`: Low 35%, Medium 60%, High all; chosen by id so the same fish
stay drawn) and is shaded with Lambert on Low. The sim's step with the biggest
crowd stays well under a millisecond (`tests/unit/crowd.test.ts`).

Measured with `node scripts/perf.mjs low medium --seconds=5 --stages=spawn --run=1`
(and `--run=2.4` for a big run) under SwiftShader, before (the starting commit,
built with `--dir`) and after, three runs each; medians, with the GPU time per
frame and the triangle count. Software GL frame rates swing a lot from run to run
here (the same build gave 3 to 16 fps on Low), so read the medians loosely.

| Spawning grounds | Low typical | Low big run | Medium typical | Medium big run |
|---|---|---|---|---|
| before | 13.1 fps · 28 ms · 42 dc · 43k tri | 12.3 fps · 27 ms · 42 dc · 41k tri | 6.2 fps · 98 ms · 47 dc · 121k tri | 4.5 fps · 102 ms · 47 dc · 126k tri |
| after | 14.6 fps · 31 ms · 47 dc · 62k tri | 14.0 fps · 34 ms · 54 dc · 87k tri | 5.6 fps · 108 ms · 53 dc · 158k tri | 5.8 fps · 122 ms · 55 dc · 200k tri |

On Low the frame rate is level with before in both years; GPU time is up about
10-25%. On Medium a typical year is about 10% slower by GPU time and frame rate,
a big run about 20% by GPU time. Earlier tries (Lambert on Medium too, Medium at
45%) made no difference beyond the noise, so Medium keeps the standard material and
60%. Real graphics hardware should not notice 200k triangles; the owner's own
frame rate on Low and Medium is checklist item "Frame rate" under Crowded spawning
grounds.

## Weather and the world above (2026-11-24)

Weather (cloud, rain, wind), lake ice and the gillnet skiffs (Track 3.3-3.4) are mostly
work in the surface shader, plus one draw per skiff and one per skiff shadow on the return.
`npm run perf -- --weather=rain|clear` fixes the weather: rain (full cloud, rain rings, wind)
is the costliest look. Measured under SwiftShader at 1280×720 with
`node scripts/perf.mjs low medium --seconds=4 --stages=fry,return,spawn`, before (the starting
commit, built with `--dir`) and after, two runs each; GPU time per frame (the steadier number
here; frame rates swung 8-17 fps between identical runs).

| GPU ms per frame | Fry | Return (at sea) | Spawning grounds |
|---|---|---|---|
| Low, before | 27 / 27 | 43 / 32 | 30 / 33 |
| Low, clear | 32 / 26 | 33 / 34 | 29 / 31 |
| Low, rain | 37 / 26 | 35 / 34 | 31 / 44 |
| Medium, before | 125 / 116 | 100 / 84 | 118 / 109 |
| Medium, clear | 120 / 116 | 99 / 128 | 107 / 111 |
| Medium, rain | 123 / 124 | 105 / 96 | 112 / 115 |

A first full run of every stage and preset (one run each) showed the same: clear weather is
within the noise of before; rain adds up to about 10 ms a frame on Low where the surface fills
the view. Two fixes came out of it:
- the surface's loops over the bodies above the water (two bears, two skiffs with their crews:
  14 capsule slots) stop at the slots in use (`uBodyCount`), so a frame with no bear or boat
  near pays nothing for them;
- rain rings are worked out only within `WEATHER_LOOK.rainFar` (30 units) of the camera, where
  they can be seen at all, and on Low only inside Snell's window.

Draw calls: +2 per fished net line on the return (skiff and shadow), none elsewhere. The ice is
one draw, as before.
## Ocean journey (2026-11-24)

The ocean's seasons (Track 2.6) change the water colour, fog, shafts and how many far
schools show (one uniform: winter discards most of their points), and each season has
two smaller food patches instead of one large bait ball, so fewer krill are drawn at
once. No new meshes or draw calls. The ocean map is DOM (inline SVG) shown only in time
skips.

Measured with `node scripts/perf.mjs low --stages=ocean --seconds=5` under SwiftShader,
before (the starting commit, built with `--dir`) and after, three runs each:

| Ocean, Low | fps (3 runs) | GPU ms/frame | draw calls | triangles |
|---|---|---|---|---|
| before | 21.3, 19.3, 11.9 | 20-21 | 11 | 121k |
| after | 18.1, 23.9, 18.8 | 12 | 11 | 79k |

Low is no slower: same draw calls, about a third fewer triangles and lower GPU time;
frame rates are within the usual software-GL noise.

## After the Track 2-4 round (2026-11-28)

The round merged weather and the world above, the falls rework, warm-year realism, egg threats,
the ocean journey, the changing river, science integrity and the sound pass. Measured with
`scripts/perf.mjs` under SwiftShader at 1280×720, the build from before the round (`d602f3d`,
built with `--dir`) against this one, run alternately: four runs of every stage on Low and
Medium, plus four of each special case. `perf.mjs` gained two options for this:
`--egg=silt` (the egg stage with the silt settled round the nest) and `--ocean=<marker>`
(the ocean at a later season: 2 the first winter far out, 4 a later summer). Each run founds
a new random lineage, so the home river, the year and the weather differ between runs; the
**GPU ms** per frame (median of the runs) is the steadier number, frame rates swing 2× here.

| Low, GPU ms (fps) | Egg | Fry | Smolt | Ocean | Return | Spawning |
|---|---|---|---|---|---|---|
| before the round | 16 (53) | 19 (21) | 16 (19) | 15 (20) | 17.5 (22) | 21 (20) |
| after the round | 15.5 (48) | 19 (20) | 16 (25) | 9 (32) | **24 (18)** | 21 (18) |
| after the fix below | | | | | 18 (26) | |

| Medium, GPU ms (fps) | Egg | Fry | Smolt | Ocean | Return | Spawning |
|---|---|---|---|---|---|---|
| before the round | 50 (18) | 90 (6.7) | 59 (8.2) | 31 (14) | 61 (8.4) | 84 (4.7) |
| after the round | 48.5 (17) | 85 (7.1) | 59.5 (8.8) | 24 (20) | 66 (7.8) | 80.5 (6.5) |
| after the fix below | | | | | 54 (9.0) | |

Special cases (GPU ms on Low / Medium):

| Case | Before the round | After the round | After the fix |
|---|---|---|---|
| Egg, silt settled (`--egg=silt`) | (no silt) 16 / 50 | 18.5 / 57.5 | same |
| Ocean, first winter far out (`--ocean=2`) | (no seasons) 15 / 31 | 10 / 20 | same |
| Ocean, a later summer (`--ocean=4`) | (no seasons) 15 / 31 | 11.5 / 23 | same |
| Return in the lake (`--lake`) | 18.5 / 63.5 | **22 / 70.5** | 19 / 61 |
| Grounds in a big run (`--run=2.4`) | 23 / 83 | 24 / 84 | same |
| Rain (`--weather=rain`): fry, return, grounds | (no weather) 19, 17.5, 21 | 18.5, **22**, 21 | return 18 |

**What got slower, and the fix.** Only the return, by about a third on Low, at sea and in the lake.
An A/B script that hides one part of the scene at a time in the same frame (same lineage, seeded)
found it in the water surface: 2.4 ms a frame before the round, 8.4 after, whatever the weather.
The surface tested every one of its 14 "bodies above the water" slots (two bears, two gillnet
skiffs with two crew each) for the shadow they cast on the surface, at every pixel, in a loop
that stops at the number in use. Software GL can't unroll such a loop, so each pass indexed the
uniform array at run time, and at the start of the return all 14 slots are in use (the skiffs are
there, and the two nearest bears are tracked however far off). The shadow now comes only from the
four bodies big enough to cast one you can see (each bear's torso, each skiff's hull), at fixed
slots (`SHADOW_CAPSULES` in `above.ts`), so the shader indexes constants: the surface is back to
2.2 ms. Silhouettes seen through Snell's window still test every slot (only the window's pixels
pay for that). The look on High is unchanged: `docs/gallery/browsers-shadow-before-after.png`
(left the weather round's own shot, right now; the water's tint differs only by the year).

**Left as it is.** The egg stage while silt is settled is about 16% slower on Low than the egg
stage before the round (18.5 against 16 ms; the egg without silt is level). The cost is the
translucent silt layer over the bed (about 4 ms when it fills the view) and the thicker fog,
which are the visible point of the event; it lasts about half a minute and the stage stays above
40 fps on Low here. The ocean is faster than before in every season (fewer krill drawn at once).
Draw calls changed by at most a few anywhere.

## After the second wave (2026-11-28)

The goal: Low and Medium at least as fast as before the round's merges. Since the numbers above
merged the fresh look (the you-glow round the player's fish, plants that dither out near the camera,
the crowd's look), then pacing (seabirds overhead, passing sockeye schools and nearer bait balls at
sea, the lake wait's faster water clock, the fry's moonlit nights), bug hunt 5 (the idle flash
hidden) and the refilmed media. Three builds were measured in turn with `scripts/perf-rounds.mjs`
(which runs `perf.mjs` over each build, round after round, and prints medians), SwiftShader at
1280×720, three rounds of every stage and case:

- **last measured**: `8669f3b`, where the numbers above were taken (title backdrop and touch already in);
- **before the round**: `edf9928`, the commit the brief names (the fresh look in, pacing not);
- **after**: this round's head, before the fixes below (`fe2023e`).

Each `perf.mjs` run founds a new random lineage, so the river, year and weather differ between runs;
frame rates swing 2× here (the same build gave 16 to 45 fps on Low in the ocean), so the **GPU ms**
per frame is the number to read. New measuring options: `perf.mjs --fry=night` (the lake at night, the
moonlit fry and rising plankton), `perf-rounds.mjs` (`stage:<name>` for more runs of one stage).

| Low, GPU ms (fps) | Egg | Fry | Smolt | Ocean | Return | Spawning |
|---|---|---|---|---|---|---|
| last measured | 16 (38) | 24 (20) | 19 (20) | 10 (19) | 22 (11.5) | 21 (17) |
| before the round | 16 (38) | 23 (10) | 17 (14) | 9 (29) | 24 (13) | 24 (13) |
| after the round | 20 (35.5) | 25 (12) | 18 (16) | 9 (21) | 22 (18) | 25 (16) |
| five more runs, before / after | 18 / 19 | | | 9 / 8 | | 28 / 28 |

| Medium, GPU ms (fps) | Egg | Fry | Smolt | Ocean | Return | Spawning |
|---|---|---|---|---|---|---|
| last measured | 63 (14) | 94 (5.6) | 76 (5.7) | 26 (12) · 16 dc | 75 (6.0) | 84 (5.3) |
| before the round | 56 (13) | 95 (5.6) | 81 (6.1) | 32 (13) · 16 dc | 90 (5.2) | 82 (6.0) |
| after the round | 52 (14) | 98 (4.4) | 73 (7.0) | 27 (13) · **28 dc** | 79 (7.3) | 89 (6.7) |
| five more runs, before / after / after the fix | 61 / 65 | | | 24 / **32** / 26 · 16 / 21 / 19 dc | | 92 / 81 |

Special cases, GPU ms on Low / Medium (last measured, before the round, after):

| Case | Last measured | Before the round | After the round |
|---|---|---|---|
| Egg, silt settled (`--egg=silt`) | 24 / 68 | 23 / 71 | 20 / 74 |
| Ocean, first winter far out (`--ocean=2`) | 10 / 21 | 10 / 26 | 13 / 23 |
| Ocean, a later summer (`--ocean=4`) | 15 / 31 | 14 / 31 | 13 / 27 (after the fix: 14 / 24) |
| Return in the lake (`--lake`) | 21 / 69 | 24 / 77 | 21 / 77 |
| Grounds in a big run (`--run=2.4`) | 30 / 109 | 29 / 88 | 30 / 91 |
| Rain: fry, return, grounds, Low | 25, 23, 26 | 23, 21, 22 | 24, 21, 30 |
| Rain: fry, return, grounds, Medium | 109, 70, 83 | 120, 64, 99 | 104, 83, 92 |
| Fry at night (`--fry=night`) | 23 / 88 | 24 / 100 | 20.5 / 91 |

The title backdrop (`tests/smoke/title-perf.mjs`, creek, river, beach, lake, sea), last measured
against now: Low 51, 47, 44, 48, 58 fps against 51, 46, 50, 47, 60 (10 to 21 ms GPU both); Medium
16, 15, 16, 15, 25 against 15, 15, 13, 15, 23 (30 to 64 ms GPU both). Level; still faster than any stage.

**What got slower, and the fix.** Only the ocean on Medium, by draw calls (16 to 28-36) and about a
quarter in GPU time in five paired runs (24 to 32 ms). Everything else is level within the noise: the
egg's and the grounds' first-round gaps on Low closed in five more runs each (18 / 19 and 28 / 28 ms),
and the ocean on Low pooled over ten runs per build is 28.2 fps before and 28.6 after. Hiding parts of
the ocean's scene one at a time in the same frame (`scripts/perf-layers.mjs`, now with `--repeat` for
medians) showed the seabirds overhead: each gull is the full five-draw model (body and four wing
pieces), four on Medium and six on High, while their pixels cost little (the whole flock about 0.2 ms
on Medium). A resting bird's pose never changes, so `oceanLife.ts` now bakes the gull once in its float
pose into one geometry (`floatingGull`, mirrored parts' winding reversed so the double-sided shading
matches) and draws every bird as one instance of one mesh: one draw call for the flock. The look is the
same on every preset (`docs/gallery/perf2-seabirds-before-after.png`, left before, right after; a
different lineage, so the birds sit elsewhere); `tests/unit/oceanBirds.test.ts` checks the baked bird
has every triangle, the same bounds and the same facing as the posed model. After it the ocean on
Medium is 26 ms and 19 draw calls (the rest are the passing sockeye school's one instanced draw and the
nearer bait balls, which cost nothing measurable).

**Memory over minutes of play.** `scripts/memwatch.mjs` has the balance bot play one stage for minutes
in real time (a dead fish carries on as a sibling, a finished stage starts again) and samples the
renderer and GPU processes' resident memory from `/proc`, the JS heap, three.js's geometry, texture and
program counts, the DOM's size and the frames since the last sample. Three minutes of each stage on Low
and on Medium, this round's build:

- **Nothing in the game grows.** The JS heap stays at 15 to 29 MB, geometries, textures and shader
  programs stay level (a few geometries come and go with animals), the DOM holds 80 to 130 nodes. The
  GPU process stays at 140 to 215 MB.
- **The renderer process grows, then mostly levels off.** On Low it rose 200 to 600 MB in the first one to
  two minutes of each stage and then held (egg about 700 MB, fry 420, ocean 500, return 540, spawning
  900-1,100), on Medium likewise. Watched for 15 minutes the ocean kept creeping up, about 15 to 20 MB a
  minute and slowing, to about 800 MB. Bug hunt 5's flash grew it about 85 MB a minute, without end.
- **What drives it:** see "Overlay memory" below: it was the edge flash's animated blur (fixed), with a
  headless-only pointer-lock flood on top (the tools no longer take pointer lock). The paragraph that was here
  put it down to the overlays being repainted in general; hiding parts one at a time could not separate them
  because the flash's box-shadow and the flood were both in every run.
- **Frame spikes:** under SwiftShader with the bot playing, 5 to 25% of frames took over 100 ms (worst
  0.8 to 3 s, mostly the first time an animal appears and its shaders compile, as noted under Still weak).
  No new kind of spike.

### Overlay memory (wave four)

**Result.** The renderer's memory now holds level. Every stage after 2.5 minutes of bot play on Low: egg 232 MB,
fry 240, smolt 263, ocean 233, return 256, spawning 254, rising 0 to 13 MB a minute (before: egg about 700,
ocean 500, return 540, spawning 900-1,100 MB after the same time). Fifteen minutes of the ocean: 233 to 258 MB,
2 MB a minute, peak 268, and 198 MB after a forced garbage collection (before: about 800 MB, rising 16 to 22 MB a
minute). Under software rendering only; nothing the player sees changed.

**There were two causes, and neither was the overlays in general.**

1. **The edge flash's animated blur (the creep; fixed).** `#flash` faded in and out by transitioning its
   `box-shadow`: a full-screen inset shadow blurred over 110 to 140 px, whose blur, spread and colour changed
   every frame of the quarter-second fade. With software raster (SwiftShader, and any browser without GPU
   raster), each new full-screen blur mask was kept in the renderer's Skia resource cache, which grew in steps
   of about 80 MB (a few warnings or near misses each) and in five minutes reached 280 to 460 MB. A memory-infra dump split the
   growth by allocator: `skia/sk_resource_cache` went 58 to 265 MB in five minutes while everything else stayed
   level. Switched off one at a time for five minutes each: all shadows and filters off held flat at 231 MB;
   only text shadows off, or only the rings' drop-shadow off, still grew like the baseline (586 and 605 MB);
   text shadows and the ring filter both off, box-shadows left on, grew fastest (624 MB, cache to 389 MB).
   **Fix:** each kind of flash (warning, opening, hit) now has one fixed shadow (`data-kind`), and class `lit`
   fades only its opacity, which the compositor does without repainting: the blur is painted once per kind.
   Same colours, sizes and timings; the only difference is that the blur no longer grows from 120 to 140 px
   during the fade-in, which is not visible (`docs/gallery/memory-flash-before-after.png`, each kind and
   reduced motion at full strength, left before, right after). Reduced motion keeps its softer shadows.
2. **A pointer-lock flood in headless Chromium (a test artefact; the tools now avoid it).** The game takes
   pointer lock when Play is pressed. In headless Chromium a locked pointer makes the browser send the page
   synthetic mouse moves without end: in 18 seconds of the ocean the page saw 1,617 pointermove events
   carrying 8.6 million coalesced events (about 5,000 each), the browser's main thread ran about 140,000 tasks
   a second and the renderer's compositor about 100,000 input events a second. Each event is an object on
   Blink's garbage-collected heap, so that heap (`blink_gc`) rose by up to 384 MB between collections (20 MB
   after a forced one). It also took the CPU: the bot's ocean ran at about 20 fps locked and 47 to 50 fps
   unlocked on the same build. Headed Chromium under a virtual display, with the pointer really locked, saw 6
   mouse moves in the same time, so a player's browser does not do this. `memwatch.mjs`, `memprobe.mjs` and
   `frametrace.mjs` now make `requestPointerLock` do nothing unless given `--lock`. With `--lock` the fixed
   build still grows under the flood (five minutes, two runs side by side: ocean 494 to 713 MB, spawning 408
   to 691, at 2 to 4 fps), because the garbage comes faster than Blink collects it; it is garbage, not a leak
   (a forced collection took that heap from 384 to 20 MB and the renderer from 741 to 472 MB). Since no
   player's browser floods like this, it was left there.

**The egg stage and the vignette.** Bug hunt 6 (docs/bughunt6.md, finding 8) measured the egg growing about
160 MB a minute, still 97 with `#hud` hidden and 2 with `#vignette` and `#flash` hidden (both are siblings of
`#hud`), and suspected the vignette, whose opacity HudView changes most frames in the egg (oxygen, strength,
the sculpin's notice). Measured here, three minutes of the egg on Low, builds side by side:

| Egg, renderer MB, 1 → 3 min | pointer locked | not locked |
|---|---|---|
| before both fixes | 637 → 699 | 583 → 685 |
| flash fix only | 237 → 236 | 240 → 235 |
| flash fix and vignette layer | 233 → 229 | 236 → 228 |

So the egg's growth was the flash too (its warnings come often there: the pocket, the sculpin, silt).
The vignette made no measurable difference, but it was still repainted, full screen, at every opacity
change, so it now has a compositor layer of its own (`will-change: opacity`: an opacity change is then a
compositing step, not a repaint) and HudView writes its opacity only in hundredths (`screens/play.ts`; each
write also restarted its 0.4 s fade). Same look. `overlayPaint.test.ts` checks the layer.

**Not the cause:** threat markers and their pulse, the caption box, the rings' SVG, the ocean map, the guide
box, transforms on markers, `will-change` (none in the HUD), `backdrop-filter` (none). In the ocean the HUD
writes almost nothing per frame (counted by wrapping every DOM and style setter: two class toggles, one
`hidden` write and one `getElementById` a frame, all unchanged values), and a 4-second trace of a quiet stretch
had no style recalculation or paint at all. The rings' drop-shadow and the text shadows are repainted when
their content changes, but those blurs are small and repeat, so the cache holds them.

**Method and noise.** All runs headless Chromium with SwiftShader, Low, 1280 × 720, the skilled balance bot
playing through Intent in real time (`scripts/memwatch.mjs`). Pairs to be compared ran at the same time on
two ports (same CPU load). Two builds side by side, five minutes of the ocean, twice:

| 5 min of the ocean, no pointer lock | renderer MB, 1 min → 5 min (per min) | Skia cache, 1 → 5 min |
|---|---|---|
| before, run 1 | 343 → 609 (+65) | 113 → 345 MB |
| after, run 1 | 229 → 271 (+10) | 1.4 → 1.4 MB |
| before, run 2 | 315 → 728 (+101) | 86 → 463 MB |
| after, run 2 | 228 → 233 (+1) | 1.4 → 1.4 MB |

Noise: the same build and settings differed by 100 to 150 MB at five minutes between runs (580 and 728 before
the fix), because the cache grows in steps at warnings, and when those come depends on the bot's route. A
rate measured over less than three minutes says little. Growth per minute from `memwatch.mjs` is from the
second sample to the last, so the first minute's start-up (shaders, textures) is left out.

**Tools.** `scripts/memdump.mjs` takes a Chromium memory-infra dump through CDP and splits each process's
memory by allocator (malloc, partition_alloc, blink_gc, v8, cc tiles, skia, discardable, …);
`memwatch.mjs --dumps` takes one with every sample and prints the change per allocator, `--gc-end` forces a
full collection at the end and dumps again (garbage not yet collected against memory still held).
`scripts/memprobe.mjs` measures Blink-heap growth per frame with parts of the frame switched off in one page,
A/B/A/B (`--variants=none,noRender,noHud,noAudio,noFrame+mute+noPads`, `--lock`); between collections it is very
noisy (a factor of 3 between windows), so it is only good for finding a flood like the one above.
`scripts/frametrace.mjs` records a short DevTools trace and prints the tasks per thread, the timeline events
per frame, style and paint invalidations, and the mouse and pointer events the page saw (`--lock`, `--headed`
under `xvfb-run`). `tests/smoke/flash-shots.mjs` takes the before and after shots of the flash.

**Guards.** `tests/unit/overlayPaint.test.ts` fails if any CSS transition names a shadow, a filter or `all`, if
a keyframe animates a blurred shadow or filter, or if the lit flash sets a shadow of its own;
`tests/smoke/memory.spec.ts` checks in the browser that the flash shows for each kind with its own shadow,
keeps that shadow while it fades out, and is hidden when idle.

**Left open.** Every number on this page measured with `scripts/perf.mjs`, `perf-layers.mjs` and
`profile.mjs` was taken with the pointer locked, so with the flood eating CPU in the background: headless
frame rates there are pessimistic, by up to half in the ocean with the bot playing (perf.mjs moves no mouse,
and how much the idle flood costs there was not measured). Those scripts are outside this stream; adding the
same one-line `requestPointerLock` stub would make later numbers truer but not comparable with the tables
above, so it is the coordinator's call.

## Headless fps without the pointer-lock flood (Sat 28 Nov)

`perf.mjs`, `perf-layers.mjs` and `profile.mjs` now stub `requestPointerLock` as `memwatch.mjs` does (pass `--lock` for the old behaviour). Headless Chromium floods a page holding pointer lock with synthetic mouse moves ("Overlay memory" above), so every headless fps figure in the tables above this section was measured under that flood and is low. Same build, Low, three stages, stubbed against `--lock`:

| Stage | Stubbed | `--lock` (as before) |
|---|---|---|
| fry | 31.6 fps, 24 ms GPU | 13.7 fps, 25 ms GPU |
| ocean | 57.2 fps, 13 ms GPU | 38.0 fps, 9 ms GPU |
| return | 31.1 fps, 27 ms GPU | 16.2 fps, 34 ms GPU |

Frame rates are 1.5-2.3x higher; GPU time per frame is in the same range (draw calls and triangles differ between runs as the scene moves). Compare older tables by GPU ms, or rerun them with `--lock`. One run each; not repeated.

## Running dry: the main game's speed before and after (Sat 28 Nov)

The challenge changed shared render code (the water surface shader's above-water boxes and plume, `uSurf` for caustics, a wet-band option in the scenery material), so every stage was measured before (`d1e9bd8^1`) and after with `scripts/perf-rounds.mjs` (pointer lock stubbed). Two rounds of every stage on Low and Medium were level within the noise except the return's GPU time, about 10% higher in three of four readings; four further rounds of the return and the lake settled it:

| Case | Low before | Low after | Medium before | Medium after |
|---|---|---|---|---|
| return | 25.0 ms (32.4 fps) | 23.0 ms (34.1 fps) | 88.5 ms (10.2 fps) | 87.0 ms (10.6 fps) |
| lake | 24.0 ms (29.7 fps) | 25.5 ms (31.3 fps) | 86.0 ms (10.3 fps) | 87.0 ms (9.8 fps) |

GPU ms per frame, medians of four runs. No slowdown. The challenge itself was not measured on its own.

## Set nets as scenery (Sat 5 Dec)

Design audit item C adds a few set nets along the shore by the home mouth on the return (`src/render/env/setNets.ts`): three draw calls whatever the count (twine and ropes as one set of lines, floats and buoys as one instanced draw, stakes and anchor stones as one merged mesh), two nets on Low and up to four on High. A first version drew the mesh as a textured, double-sided transparent panel like the gillnets; with the fish beside the nets it cost about 1-2 ms on Low and 2-6 ms on Medium (a panel filled every pixel behind it, twice), so the twine is drawn as lines, which cost only the pixels they cover.

`perf.mjs --coast` (new) places the fish past the gillnet lines by the home mouth, looking along the shore at the nets; `perf-rounds.mjs` has it as case `coast`. Four rounds, before (`4a18a3a`) and after, pointer lock stubbed, on a machine shared with another session's browser tests, so single runs swing by 5 ms or more:

| Case | Low before | Low after | Medium before | Medium after |
|---|---|---|---|---|
| return (at sea, the default start) | 21.5 ms (34.0 fps) | 23.5 ms (30.6 fps) | 77.0 ms (11.4 fps) | 75.5 ms (11.5 fps) |
| lake | 20.5 ms (33.8 fps) | 21.0 ms (36.7 fps) | 78.0 ms (10.5 fps) | 101.0 ms (10.3 fps) |
| coast (by the nets) | 29.0 ms (25.1 fps) | 28.0 ms (27.6 fps) | 89.5 ms (9.6 fps) | 89.0 ms (9.3 fps) |

GPU ms per frame, medians of four runs; every run founds a new random lineage, so the scene differs between runs (the lake's Medium 101 ms is one such swing: the nets are far behind the fish there and fog-culled). Because the medians are this noisy, the nets were also timed directly: the same frozen frame rendered with the set nets shown and hidden, alternated 24 times (median of the fastest of five renders each), two lives per preset:

| Where | Low, shown − hidden | Medium, shown − hidden |
|---|---|---|
| At sea (the start, nets 75+ units ahead) | +0.0 ms | −0.2 to +1.3 ms (noise) |
| By the nets (fish at x 80 beside the home mouth) | +0.6 ms (lines 0.6, floats and stakes 0) | +0.9 to +3.5 ms (lines) |

The nets cost nothing measurable at sea or in the lake; beside them, about 0.6 ms on Low (2%) and a few ms on Medium, within the swing of a single perf run. They add up to three draw calls when in view.

## After the second autonomous weekend (5 Dec)

Measured with `scripts/perf-rounds.mjs` under SwiftShader, before (`45d5767`, the start of the weekend) against after (`6ba3aee`: the ring round your fish, hunters at the lens with their fade, the flow cue, set nets, the outboard layer, the ancestor's journey). GPU ms (fps), medians.

- **Every stage, the coast by the set nets and a sea season, 3 rounds, Low and Medium:** level within the noise except three cells that looked slower: smolt Low (20 → 26 ms), fry Medium (111 → 126 ms), ocean Medium (28 → 35 ms).
- **Those three again, 6 rounds:** ocean Medium 32 → 29.5 ms (22.6 → 25.2 fps), smolt Medium 78 → 75.5 ms, fry Medium 108.5 → 111 ms, fry Low 20.5 → 22.5 ms, smolt Low 18.5 → 21 ms.
- **Smolt and fry on Low, 6 rounds, with a third build that leaves the lens fade out of every fish material** (the fade's `discard` sits in all fish shaders behind a uniform, so it was the first suspect): smolt 21.5 / 20.0 / 20.5 ms (before / after / no fade), fry 21.5 / 21.0 / 21.5 ms.

Conclusion: no measurable slowdown from the weekend's work; the first round's differences were run-to-run noise (each `perf.mjs` run founds a new random lineage). The lens fade stays in the fish materials. No checklist item: nothing visible changed.

## The smolt run's channels (11 Dec)

Measured with `scripts/perf-rounds.mjs` under SwiftShader on Low, 3 rounds, before (`36a1f2d`, the straight river) against after (the split round the island, `src/render/env/river.ts`, `smoltChannelConfig.ts`). New `perf.mjs --smolt=main|side` holds the fish halfway through the split in the main channel or in the side channel's water (on the old build, the same spots in the straight river); `perf-rounds.mjs` cases `smoltmain`, `smoltside`. GPU ms (fps) · draw calls, medians:

| Case | Before | After |
|---|---|---|
| The smolt run's start (`stage:smolt`) | 20.0 (33.4) · 29 | 20.0 (36.5) · 28 |
| Halfway, main channel (`smoltmain`) | 20.0 (32.3) · 39 | 19.0 (38.8) · 40 |
| Halfway, side channel (`smoltside`) | 19.0 (35.1) · 38 | 18.0 (39.2) · 37 |

No measurable cost: the island, the side channel's roots, lips, fallen trees and cobble go into the existing tube mesh and instanced rocks (one more instanced cell set at most), and the terrain's finer rows out to the side channel are within the fog-culled chunks.

## The return's gillnets and track after the AI first-timer (11 Dec)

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

Details in `docs/aiplay/fixes-return.md`.

## Photoreal look test (11 Dec)

The look test (`?look=real`, High only, off by default; `docs/look-test.md`) on the creek grounds, measured with
`node scripts/perf.mjs high --stages=spawn --habitat=creek` (new flags `--look=real` and `--habitat=`; with the look on
the drawing time covers the whole finish through `Renderer.redraw`). Under SwiftShader a frame took 106-132 ms with the
look off (this build and the one before, within noise, as were Low at 25-26 ms and Medium at 88-91 ms) and 544-565 ms
with it on: about 4.3×. A frozen frame with parts switched off: 4× MSAA on the half-float target about 185 ms, the
scanned physically based materials about 170 ms, sun shadows about 55 ms, the environment light about 40 ms, bloom
about 10 ms. Software GL makes per-pixel work and multisampling far dearer than a GPU does, so this is an upper bound;
it needs measuring on a real mid-range GPU before any rollout.

## Load: from opening the page to play (12 Dec)

What every player meets first: the time from opening the page to a title that can be used, and from pressing
Accept (a new life) or Continue to the stage being drawn. Measured with `scripts/load-measure.mjs`: the build served
as GitHub Pages serves it (gzip, `Cache-Control: max-age=600`, ETags), Chromium headless with SwiftShader, CPU
throttled 4x, network throttled by DevTools to **10 Mbit** (10 down, 5 up, 40 ms) and **Fast 3G** (1.6 Mbit down,
750 kbit up, 562.5 ms), Google Fonts fetched from Google. Cold cache: a fresh browser profile; warm: a reload within
ten minutes. Presses are timed from the input event's own time stamp, so a busy page's delay in answering counts.
The two builds were run in turn (before, after, before, …) on a machine shared with other sessions (load average
about 20 on 4 cores), 3 runs each, medians; the numbers are for comparing the two builds, not absolute.

    node scripts/load-measure.mjs --dir=<old build>,dist --labels=before,after --runs=3 --net=10mbit,fast3g --port=4516
    node scripts/bundle-sizes.mjs    # what is in each file of the build, by source folder

| Measure (s unless KB) | 10 Mbit before | 10 Mbit after | Fast 3G before | Fast 3G after |
|---|---:|---:|---:|---:|
| KB downloaded before the title (cold) | 625 | 605 | 625 | 605 |
| First contentful paint (cold) | 5.86 | **0.43** | 9.61 | **1.56** |
| Title menu painted (cold) | 5.83 | **1.71** | 9.64 | **5.11** |
| Title backdrop first frame (cold) | 5.86 | 6.57 | 9.65 | 10.01 |
| Title backdrop moves (cold) | 5.97 | 6.75 | 9.85 | 10.15 |
| Longest frame until it moves (cold) | 4.18 | **1.25** | 4.70 | **1.23** |
| Title menu painted (warm cache) | 4.54 | **1.49** | 4.61 | **1.64** |
| Title backdrop moves (warm cache) | 4.77 | 5.97 | 4.80 | 5.39 |
| Accept name to stage card painted | 2.27 | **0.39** | 1.94 | **0.29** |
| Accept name to the egg ready behind the card | 2.27 | 3.31 | 1.94 | 3.33 |
| Begin (pressed then) to the egg drawn | 0.23 | 0.09 | 0.30 | 0.15 |
| Continue to stage card painted | 2.42 | **0.36** | 1.81 | **0.42** |
| Continue, card button at once, to the stage drawn | 3.35 | 2.06 | 2.63 | 2.79 |

### What the time went on (before)

- **Nothing was painted until the title's backdrop had drawn its first frame.** The title menu was put up, then the
  same frame built the backdrop's scene and drew it, compiling every shader on the way: one frame of 4-5 s (under
  SwiftShader at 4x; on a laptop, Windows' shader compiler is the same kind of cost), and the menu only painted
  after it. First contentful paint was the title itself.
- **The Google Fonts stylesheet blocked the first paint** (a stylesheet in the head): on Fast 3G its connection and
  round trips alone are about 2 s.
- **The stage card waited for the stage.** Accept or Continue put the card up, then the next frame built the egg's
  scene and drew it (compiling its shaders) before the card could paint: about 2 s with the old title frozen.
- The JavaScript: 1.64 MB in one file (497 KB gzipped), of which three.js 511 KB (129 KB gzipped). Evaluating the
  module took about 0.15 s at 4x and making the App about 0.45-0.7 s (its Renderer 0.3 s, mostly small textures and
  the krill swarm, `FoodSwarm`, 0.11 s); too little to notice, so left alone. `params.json` was the largest single
  piece of the game's own code (196 KB), two thirds of it source citations and notes the game never reads.
- In software GL the costly part of a shader is its first draw (SwiftShader compiles there), not its link (0.3 s of
  `getProgramParameter` in all); with a GPU driver the link is the costly part. The warm-up below covers both.

### What changed, and what a player notices

- **The page shows the game's name from its first paint** (`index.html`: a loading panel in `#screen`, replaced by
  the title; the fonts' stylesheet loads without blocking, the page shows in fallback fonts until they arrive): the
  first thing on screen comes 5.4 s sooner on a 10 Mbit line and 8 s sooner on Fast 3G (5.9 → 0.4 s, 9.6 → 1.6 s).
- **The title menu paints before its backdrop is built** (`TitleBackdrop`: the build waits one frame) and **the
  backdrop's shaders are warmed a few a frame** (`src/render/shaderWarm.ts`): the menu can be read and clicked
  4.1 s sooner on 10 Mbit and 4.5 s sooner on Fast 3G (5.8 → 1.7 s, 9.6 → 5.1 s; 3 s sooner on a reload), and no
  frame is frozen for longer than about 1.2 s while the backdrop gets ready (was 4.2-4.7 s). The price: the
  backdrop starts moving 0.3-0.8 s later than before (0.6-1.2 s on a reload): the same compile work, spread over frames.
- **The stage card shows at once and the stage is made behind it** (`src/app/stagePrep.ts`, `Renderer.prepare`):
  after Accept or Continue the card is up 1.4-2.1 s sooner (2.3 → 0.4 s after Accept on 10 Mbit), over the title's backdrop, which
  goes on moving until the stage is ready. The egg is ready behind the card about 3.3 s after Accept (was 2.3 s, all
  of it a frozen screen); a player who reads the card first presses Begin into a stage that draws at once
  (0.1-0.15 s). Pressing Begin before it is ready draws at once and finishes the compiling then, as before.
- **three.js in its own file** (`vite.config.ts`, `manualChunks`): a returning player's browser keeps it across
  game updates, so after an update the next visit downloads 129 KB (gzipped) less, about 0.7 s on Fast 3G.
- **The shipped `params.json` without its notes** (`vite.config.ts`, `slimParams`; build only, the file itself is
  unchanged): 24 KB less to download, 0.1 s on Fast 3G; not noticeable alone.
- **Rarely used screens in their own files** (`src/app/lazyScreens.ts`: the Lineages page, About and How to play, the
  end-of-life recap and offspring choice, the `?debug=1` panel), fetched in the background 3 s after the title shows,
  so they still open at once: 9 KB gzipped out of the first download, not noticeable alone. Running dry's screen,
  photo mode and the photoreal look test are wired into App and the Renderer and were left where they are.

Taken together: 471 KB of JavaScript (gzipped) before the title instead of 497. Guarded by `tests/smoke/load.spec.ts`
(the initial JavaScript under 495 KB gzipped, split-off screens not fetched before the title and still opening, the
name on the first paint, a new life's card and stage, the recap). Unit tests: `tests/unit/loadWarm.test.ts`. Shots at
the moments that matter, CPU 4x: `node tests/smoke/load-shots.mjs` (preview on `PW_PORT`, default 4517), saved as
`docs/gallery/load-*.png`: the name before any script has run, the menu painted before its backdrop, the backdrop
moving, the card just after Accept over the moving backdrop, and the egg drawn behind the card.

Notes for render code: a scene can be warmed before it is shown with `warmScene(renderer, scene, camera, { draw })`
and one `step()` a frame; the first-draw pass (`draw: true`) clears the canvas, so use it only where another
picture is drawn over the canvas in the same frame or nothing is on it yet. Review scripts that wait for the
title backdrop should wait for `backdrop.draws > 0`, not `backdrop.active` (it is built before its first draw).

**13 Dec (Documentary view fixes):** the title's JavaScript had grown to 496.0 KB gzipped, past the 495 KB the smoke test allows (493.9 before that round). Settings (with its Audio, Graphics and Play log panels) now loads when first opened, through `src/app/lazyScreens.ts` (`settingsScreen`, prefetched with the other screens 3 s after the title): 493.6 KB.

## After the third weekend (12 Dec)

A speed comparison between last weekend's build (`36a1f2d`, "before") and today's head ("after"), 3 rounds on Low
under SwiftShader, had found the return slower (GPU 18 → 21 ms, 45.9 → 38.6 fps), the return in front of the first
gillnet line slower (24 → 29 ms, 34.1 → 26.6 fps), the spawning grounds at a lower frame rate (36.1 → 30.9 fps, draw
calls 49 → 55) and the fry on Medium slower (109 → 141 ms). Each `perf.mjs` run founds a new random lineage, so a run
can meet a big run's five net lines or a closed fishery's none; three runs per cell could not tell those apart.

**New for measuring: the same lineage on every build.** `perf.mjs --seed=N`, `perf-layers.mjs --seed=N` and
`profile.mjs --seed=N` seed `Math.random` in the same task as each click that draws a seed (the lineage's, then the
life's), so no frame's particles draw from it in between; `perf-rounds.mjs --seeds=11,22,33` gives round r the seed
`seeds[r % n]` on every build. `perf-layers.mjs --via=complete` reaches the stage as `perf.mjs` does (Play, then
`completeStage`), so its frozen frame matches a `perf.mjs` run with the same seed; `--deep` also times each part of the
scenery group. `tests/smoke/perf3-shots.mjs` draws one frozen frame the old and the new way in one page (see below).

### What was real

| Low, median GPU ms (fps) · draw calls | before | after |
|---|---|---|
| return at its start, 5 rounds, unseeded | 18.0 (46.6) · 30 | 18.0 (44.2) · 24 |
| return at its start, 6 rounds, seeded | 19.5 (40.0) · 37 | 19.0 (40.0) · 30 |
| spawning grounds, 5 rounds, unseeded | 23.0 (35.2) · 49 | 23.0 (35.8) · 53 |
| spawning grounds, 6 rounds, seeded | 23.5 (34.0) · 50 | 24.0 (34.5) · 54 |
| in front of the first net line, 5 rounds, unseeded | 31.0 (26.3) · 74 | 31.0 (28.1) · 62 |
| in front of the first net line, 6 rounds, seeded | 29.0 (26.8) · 56 | 33.0 (24.9) · 56 |
| fry on **Medium**, 5 rounds, seeded | 98.0 (9.2) · 28 | 99.0 (9.3) · 31 |

- **The return, the spawning grounds and the fry on Medium: not real.** Level within the noise. The grounds' four more
  draw calls are the redd-site rings and her redd's ring (three small transparent rings, invisible while not shown);
  the main thread's script per frame (CPU profiles, `profile.mjs --seed=22`, 15 s) grew by about 0.3 ms a frame on the
  grounds (the marker layout, the HUD's new marks) and less on the return, while over 90% of the main thread's time is
  outside script (in the browser's own work and GL calls): not what sets the frame rate.
- **In front of the net lines: real, 1-4 ms.** Frozen frames 8 units before the first line (`perf-layers.mjs
  --via=complete --seed=N`, fastest of five draws, two runs per build, the builds in turn), before → after: 32.1 →
  35.9 ms (seed 11, three lines in view), 28.6 → 32.1 (22), 30.2 → 33.2 (33), 24.9 → 25.3 (44). The cause is the new
  net drawing (`src/render/gillnet.ts`): the mesh now hangs from the floats to the bed (the old panel stopped 7 units
  down) and a crowded year's lines stand 11 units apart out to sea, so two or three see-through panels cover most of
  the screen where one did. Each costs 2.5-5 ms there; a version of its shader with nothing but a flat colour costs
  1.4-1.7 ms of that (the pixels themselves), and three rewrites of the twine's maths (fewer square roots, the
  camera-to-fish distance worked out per vertex, the far curtain's strands skipped, the fading moved to the vertices)
  saved nothing measurable. The cost is the nets the AI first-timer fixes made visible, so they stay as they are.

### What changed: the depth dome drawn last

`perf-layers.mjs --deep` at the nets showed the scenery's **depth dome** (the water's colour round the camera: brighter
up, darker down, `src/render/env/index.ts`) costing 4.4 ms of a 37 ms frame. It was drawn first, with the depth test
off, so every pixel of it was shaded and then mostly drawn over by the scenery. It is now drawn last among the solid
things, with the depth test on and pushed to the far end of the depth range by a polygon offset (`DOME_ORDER`,
`DOME_OFFSET`; depth values are clamped to [0, 1] after the offset), so it is shaded only where nothing solid was
drawn. Its vertices are where they were, so on Low and Medium, which pull the far plane in to where the fog is opaque
(often inside the dome's 60-unit sphere), it is still clipped exactly as before and the clear colour shows there. (A
first version moved the dome onto the far plane in the vertex shader: it lost that clipping, so the picture changed
where the dome had been clipped and those frames got 1-2 ms slower; keeping the clipping with a `discard` cost about
the same.)

The picture is the same. `tests/smoke/perf3-shots.mjs` draws each frozen frame twice in one page, with the old dome (its
material cloned with the depth test off and no offset, drawn first) and the new one, and counts the pixels that differ:
at most 4 of 589,824 on Low, by 1/255, and none or 2 of 921,600 on Medium and High, over seven spots (the lake at dusk,
the smolt run at night, the sea, the coast, in front of the nets, the home lake, the grounds) and three lineages. GPU
ms on Low, old dome → new, medians of the three lineages:

| Low | fry | smolt | ocean | return | nets | lake | spawn |
|---|---|---|---|---|---|---|---|
| old dome | 19.7 | 18.9 | 11.4 | 24.9 | 33.3 | 18.3 | 23.6 |
| new dome | 18.7 | 18.4 | 11.5 | 21.7 | 31.5 | 16.9 | 23.4 |

Most is saved where the scenery covers most of the screen (the coast, the nets, the home lake); nothing where open
water fills it (the sea) or where the far plane already clipped most of the dome (the grounds on Low). Medium and High:
level within the noise (frames of 33-180 ms). The egg has no dome.

In front of the net lines, frozen frames, before → after → after with the dome drawn last (means of two runs): 32.1 →
35.9 → 32.2 ms (seed 11), 28.6 → 32.1 → 27.9 (22), 30.2 → 33.2 → 29.7 (33), 24.9 → 25.3 → 23.1 (44): no slower than
last weekend. The live rounds of `perf-rounds.mjs` (4 rounds, seeded, every stage, before / after / fix) were taken on
a machine shared with other sessions (load average about 3; the egg, which has no dome, swung by 9 ms between runs) and
could not resolve 1-3 ms; the frozen frames, timed in turn in one page or one build at a time, could.

Shots: `PW_PORT=4274 node tests/smoke/perf3-shots.mjs [outDir] --dir=<build>` (`Q`, `SEED`, `ONLY`, `VIA=complete`);
side by side (old dome left, new right) in `docs/gallery/perf3-*-low-before-after.png`. Unit test: the dome is last,
depth-tested, offset and unmoved, and every solid scenery material writes depth and comes before it
(`tests/unit/env.test.ts`). Render only, nothing saved, sim unchanged (no determinism hash moved).

What a player perceives: on a weak machine (Low) the coast, the nets and the home lake draw a frame 5-13% faster than
before this change, so the approach to the nets is no slower than last weekend; nothing looks different.

## Fish shadows on the bed (15 Dec)

One instanced draw of soft shadow patches under the fish (`src/render/fishShadows.ts`; Low 8, Medium 28, High 40).
Laying them costs 0.003-0.06 ms of CPU a frame. Drawn with the mesh shown and hidden in alternate frames
(`node scripts/shadow-cost.mjs`): no change we can tell from the noise on Low (±0.4 ms of 16-27 ms), within the noise on
Medium and High except looking steeply down on the estuary's school of 27-35 (about +2-6 ms on 60-75 ms frames). Whole
stages from their start (`perf-rounds.mjs`, seeds 1-3) level with the build before. Tables and method in `docs/shadows.md`.
