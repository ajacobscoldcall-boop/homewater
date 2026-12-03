# Running dry bug hunt

"Running dry" (the stand-alone challenge, `src/sim/challenges/dryRun.ts`) had been tested by unit tests, a code review, an instruction audit and smoke tests, but nobody had played it whole in the built app. This hunt played it in the built game, in real time, the way bug hunts 5 and 6 played the main game.

## How it was played

All runs used the built game (`npm run build`, `npx vite preview --port 4242 --strictPort`) in headless Chromium with SwiftShader.

The harness is `tests/smoke/dryhunt-play.mjs` (not part of the smoke suite). The challenge's balance bot (`scripts/balance/dryBot.ts`) drives Intent while the app runs in real time; it is bundled for the page from `tests/smoke/dryhunt-bot.ts`. The harness logs:

- every caption shown;
- every line spoken, through a stubbed `speechSynthesis` (with cuts and overlaps);
- every screen;
- console errors;
- the water's phases, strands and the intake;
- the result screen against the world's own numbers, and the bests kept in `homewater.challenges`;
- `renderer.info` at the start of each try;
- what is left over at the title: HUD, touch controls, vignette, flash, edge shadow, captions, guide, photo and paused classes, the pump hum and the ambience bus.

`requestPointerLock` is stubbed. Three careless players stand in for the deaths the bots avoid:

- `charge` swims straight up and never waits.
- `idle` lets go of every key.
- `screen` plays like the skilled bot to the intake pool, then presses on the screen.

Usage: build, start the preview, run `npx esbuild tests/smoke/dryhunt-bot.ts --bundle --format=iife --outfile=<dir>/bot.js`, then `BOT=<dir>/bot.js node tests/smoke/dryhunt-play.mjs <outDir>`. The header lists the environment options.

Tries played (25 finished, plus one cut short by a reload, one quit to the title and one `idle` try stopped by hand):

| Run | Tries | Outcome |
|---|---|---|
| Field guide: novice, average, skilled, with pause, Settings, the journal from the pause menu, and the tab hidden mid-draw | 3 | all won (2:36, 1:55, 1:53) |
| Wild: novice, average, skilled, Try again in a row | 3 | all won (3:25, 2:42, 4:20) |
| Wild: `charge`, Try again ten times in a row | 10 | all stranded |
| Wild: `charge`, then `screen`, read aloud on | 2 | stranded twice |
| Field guide: `screen`, twice | 2 | pinned at the intake |
| Field guide: `screen`, Documentary view, High quality | 1 | pinned at the intake |
| Field guide: skilled, High quality, reduced motion, a lineage save made first, reload mid-try, then a fresh try | 1 | won |
| Field guide: average, with a lineage save, quit to the title mid-try, then New lineage and into the egg stage | 1 | — |
| Phone, Pixel 7 landscape, touch, Field guide average, read aloud on | 1 | won |
| Phone, Pixel 7 landscape, touch, Wild `charge` then average, read aloud on | 2 | stranded; died of heat one length below the gravel |

Screenshots were looked at for each of these:

- the intro card;
- the draws (hold);
- stranded;
- the intake;
- the result screens;
- the title after leaving;
- the pause menu, Settings and the journal;
- the phone layout.

They were taken at Low and High.

## Findings

Unless a finding says otherwise, the tests are in `tests/unit/dryHunt.test.ts` and `tests/smoke/dryhunt.spec.ts`. Each test was checked to fail with the fix taken out.

### 1. The camera went through the intake screen into the bay behind it (fixed)

- **What:** pressed against the intake screen while swimming along it, the chase camera ended up inside the concrete bay behind the screen. It looked out through the bars at its own fish. This happened at the moment of the challenge's most dangerous threat. In the smoke test, facing downstream at the screen, the camera stood at z 5.75 (the screen is at 4.5).
- **Why:** the screen is a see-through grille, so the camera's scenery probe skipped it as "soft" (`sceneryProbe.ts` leaves out transparent meshes). The bay behind it is deep ground, so the chase camera took it for open water to swing into.
- **How found:** the `screen` player's intake screenshot (Field guide, Low).
- **Severity:** medium.
- **Fix:** a mesh can be flagged `userData.cameraSolid`, and the probe then keeps it even if it is see-through. The intake screen has the flag (`env/dryCreek.ts`).

### 2. The fish's head poked through the screen's bars (fixed, render only)

- **What:** pinned at the screen, the drawn fish's head went through the bars.
- **Why:** the sim keeps the fish's centre a few tenths in from the bank line, and the screen was drawn on that line.
- **How found:** the same screenshots, then the fish's drawn bounds against the screen's.
- **Severity:** low.
- **Fix:** the screen stands `DRY_LOOK.screen.setBack` (0.3 u) into the bay. The smoke test checks the fish's nose stays on the creek's side.

### 3. A weak fish's dark edges stayed over the title (fixed)

- **What:** the vignette that darkens the edges as the fish tires is outside `#hud`, so hiding the HUD left it. Once the world was gone, nothing updated it. After an intake death (energy 0), or quitting while tired, the title kept the dark edges.
- **How found:** the harness's leftovers check at the title after the `screen` runs (`vignette: true`).
- **Severity:** medium, since it is a screen over the title.
- **Fix:** `PlayHud.clear()` fades the vignette and the edge shadow whenever no world is drawn (App.frame). This also covers the main game's way back to the title.

### 4. Read aloud: "Press to flop toward deeper water" (fixed)

- **What:** the two stranded lines were "Press {key:burst} to flop…" and "Stranded! {key:burst} to flop…". Read aloud, the key is left out, so the player heard "Stranded on the stones! Press to flop toward deeper water." and "Stranded! to flop toward deep water."
- **Fix:** the lines now say "Burst {key:burst} to flop…", the main game's way of naming an action before its key. The recording script was regenerated.
- **Guard:** a unit test checks every caption: once its key is left out, no `{key:…}`/`{hold:…}` may follow "Press", "Tap" or "Use", or start a sentence. Only these two failed.
- **How found:** the stubbed speech log of the `charge` runs.
- **Severity:** medium, because read-aloud users get a broken instruction at the moment it matters.

### 5. The winning line was read, cut off and read again (fixed)

- **What:** reaching the gravel, the sim's `dry.home` caption was shown and read aloud. The next moment the result screen read the same line again, which cut the first reading.
- **How found:** the phone run's speech log (`SAY … CUT … SAY`).
- **Severity:** low.
- **Fix:** in a challenge that has just ended, App does not show its last captions; the result screen says the line (`App.handleEvents`). The smoke test checks the line is spoken once and not cut.

### 6. "Back in deep enough water" came 7 seconds late, after "Too shallow to pass" (fixed)

- **What:** `dry.freed` was a science-tier line. It waited behind the stranded warnings and then behind "Too shallow to pass". So it showed long after the fish was free, after a line telling it to drop back.
- **How found:** the Field guide novice run's caption log (freed at 82 s, shown at 89 s).
- **Severity:** low to medium; the line contradicted the screen.
- **Fix:**
  - `dry.freed` is a warning-tier line, so it is said at once.
  - A new `SUPERSEDES` table in `captionConfig.ts` lets a line drop the lines it makes untrue while they wait, and cut one on screen. The caption queue applies it (`captionQueue.ts`).
  - It is used only for the challenge's lines:
    - freed drops the stranded lines, and the other way round;
    - "the pumps ease" drops "Too shallow to pass";
    - a new draw drops "swim on now";
    - "Pressed against the intake screen!" cuts "The intake is pulling".

### 7. "Pressed against the intake screen!" waited 2 seconds behind "The intake is pulling" (fixed)

- **What:** two warnings, and a warning does not cut another, so the more urgent line waited.
- **Fix:** the `SUPERSEDES` entry above.
- **How found:** the `screen` runs' caption log.
- **Severity:** low.

### 8. On a phone, an Act button showed in the challenge (fixed)

- **What:** App hides Act in a challenge by passing no stage to the touch controls. But the controls started out remembering "no stage", so the first frame changed nothing and Act stayed. This happened whenever the challenge was the first thing played after loading.
- **How found:** the phone run's play screenshot.
- **Severity:** medium, since a button that does nothing confuses a first-time player.
- **Fix:** `TouchControls.stage` starts undefined, so the first frame always sets Act.

### 9. The pause menu listed "E act" (and touch: "Act on the return and the grounds") in the challenge (fixed)

- **Fix:** `controlsSummary({ act: false })` and `touchSummary({ act: false })` in a challenge. The line has an id, `#pause-controls`.
- **Severity:** low.

### 10. On a phone the journal chip covered the rings and the pumps chip (fixed)

- **What:** on a touch screen the "New journal entry" chip sat in the middle of the rings row. The challenge's row (energy, fat, water and stranded rings, plus "pumps drawing · water 20°C") is the widest in the game, and the chip covered it. The challenge unlocks its journal entry in the first seconds.
- **How found:** the phone smoke screenshot.
- **Severity:** low.
- **Fix:** with touch on, the chip sits under the Details and Pause buttons, top right (`touch.css`, including the short-screen rule).

### 11. A stranded fish stood upright on the stones, as if swimming in the air (fixed, render only)

- **What:** when the camera rises above the falling water to keep a stranded fish in view, the fish was drawn upright, level, mid-swim.
- **Severity:** low, but it read oddly.
- **Fix:** the drawn fish lies over onto its side while stranded (`DRY_LOOK.strandRoll` 1.25 rad, eased in 0.35 s, back in 0.25 s; `strandLean` in `dryConfig.ts`, applied in `Renderer.syncPlayer`). Photo mode holds still.

### 12. A heat death one length below the gravel read "How far up: 100%", with the main game's river line (fixed)

- **What:** on Wild, the average bot reached the last step up onto the gravel during the deepest draw, when the step was closed. It pressed there in shallow, warm water and died of heat stress 19 s later. Its progress was 99.9%, so the result said "How far up 100%" beside "Heat stress". The line said "Killed by heat stress in the hottest water of the river", but this is a creek.
- **Fix:**
  - `howFarUp` caps a try that did not win at 99%.
  - The challenge reads `death.<cause>.dry` where one exists (`dryDeathLineId`). The new `death.heat.dry` caption is tagged `simplified` in `claims.json`, with the same reference as `death.heat`.
- **How found:** the phone Wild run.
- **Severity:** low.
- **Left:** the death itself is fair. "Too shallow to pass" said to drop back into the pool, and "Shallow, still water warms fast" said to rest deep. The bot did neither: `nextRiffle` in `scripts/balance/dryBot.ts` does not count the step onto the gravel as a crossing, so the bot never waits for it. This is a balance-tool issue; fixing it would move the probe's numbers, so it was left for the coordinator. **Done after the merge:** the bot now counts the step onto the gravel as a crossing (`nextRiffle`, `crossEnd`). Probe, 200 per cell: Wild average 96 -> 100%, every other cell unchanged (Field guide 100/100/100%, Wild novice 66%, skilled 100%).

## Looked at and found sound

- **Results and bests:** in all 25 finished tries the result screen's time, close calls, strands, fat and energy matched the world, and the stored best per difficulty matched the expected best each time. This held for a win after losses, a loss after a win, and wins slower than the best ("Best: up the creek in 2:42").
- **Memory:** at each try's start over ten Try agains in a row the renderer held 27 geometries and 3 textures, 115-120 DOM nodes, and 16 draw calls. The title after leaving was steady at 61-62 geometries.
- **Pause and menus:** pause, Settings and the Field journal opened from the pause menu, and Esc went back each time. The stage clock barely moved (25.1 → 25.2 s) and Resume played on.
- **Tab hidden mid-draw:** play paused, the audio context was suspended and speech stopped. The sim clock stayed put over 3 s. On return the pause menu showed and the audio ran again.
- **Reload mid-try:** the title came back with Continue, and the lineage save was byte-for-byte the same.
- **Quit, then New lineage:** the save was unchanged and the play log untouched. The only journal entry gained was the challenge's own. The lineage played at its own difficulty with its own water level. The egg stage showed no leftovers.
- **Sound after leaving:** the ambience bus fades to 0 at the title (a 0.6 s glide). The pump hum's own gain stays set, but nothing reaches the speakers.
- **Documentary view:** no markers, and the intake is still readable.
- **Reduced motion:** played whole with no issue.
- **Touch:** the controls show in play only. Captions name the touch controls ("Burst (Burst)", the main game's pattern). There were no key names on screens.

## Noted, not changed

- **The intro repeated:** the intro card reads its place and goal aloud. Begin cuts that reading, and the first caption, `dry.intro`, then says nearly the same place line. The repetition helps a player who skipped the card. **Changed after the merge:** `dry.intro` now says what to do instead ("The pumps are quiet for now and the creek is full. Swim up while the water is high."); the card keeps the scene.
- **Where the journal entry sits:** the challenge's journal entry is filed under "The return" (the challenge plays as stage `return`).
- **No exhaustion deaths:** neither the bots nor the careless players died of exhaustion. Resting burns too little fat for `idle` to run out within a try. The unit and instruction tests cover exhaustion.
- **The skilled bot on Wild:** it was the slowest (4:20). It plans to wait out every draw. That is the bot's behaviour, not the game's.
