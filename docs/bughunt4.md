# Bug hunt 4

After seven streams merged at once (egg threats, the ocean journey, the heat toll, the changing river, weather, the sound pass, the science journal, the falls rework), the game was played in the real build with Playwright, and the code around checkpoints, saves, the HUD and the sound was read for seams between the streams.

## How it was played

All runs used the built game (`npm run build`, `vite preview` on port 4220) in headless Chromium: `?quality=low` for speed, `?quality=high` for the review shots. Scripts drove the game through the menus and buttons and used `window.__hw` to step the simulation. A wrapper on `Messages.caption` recorded every caption, and every console error and page error was collected.

- **Field guide first life (guided), creek female:** all six stages and the recap, with the HUD and captions sampled every five seconds.
- **Wild, river, large male:** this run continued through every checkpoint, with a sibling and a save, reload and continue at each one:
  - smolt marker 1 (the estuary);
  - ocean markers 2 (the first winter), 3 and 7 (later springs);
  - return markers 1, 2 and 3.
- **Wild, lake beach, jack, changing river:** four generations, with photo mode in every stage and every Settings tab from the pause menu. The recap pages and offspring cards were checked in each generation. The fourth generation's brood was killed to reach extinction and the stray.
- **Field guide, changing river:** the ocean map during a time skip with the guide showing, the journal (the Sources tab and stage pages), the Lineages page, and the export and import of a lineage file at schema 8 and at schema 7 (an exported file turned back into the old format), each followed by continuing the line.
- **Wild, hot water:** a heavy heat toll carried onto the spawning grounds. Run for a large male and a female.
- **Balance check:** `npm run balance -- --quick` (bots play whole lives on both difficulties) to look for stuck states.

No run logged a console error or page error, apart from GPU-stall warnings from software GL.

## Findings

Each finding gives what happened, how to see it, the cause, the fix and the test. Unless a finding says otherwise, the tests are in `tests/unit/bughunt4.test.ts`. Each test there fails on the code before its fix (checked by stashing the fixes).

### 1. A reload or sibling at a later spring at sea could die at once (fixed)

- **What:** about one time in eight, a fish resumed at an ocean checkpoint for a later spring died "lost at sea" as soon as play began.
- **How to see it:** reach the second spring at sea, save and quit, then Continue. Or die there, so a sibling takes over.
- **Cause:** the checkpoint is set right after the unseen survival roll at the turn of the year. A resumed stage goes through `beginSeason` again, so the same year was rolled a second time.
- **Fix:** the resumed stage marks the roll as already made, for that one season (`OceanState.resumed`, `ocean.ts`).
- **Test:** 40 seeds resumed at index 3 on Wild; none dies of `sea`.

### 2. The ocean stage sent its intro caption twice (fixed)

- **What:** every ocean stage sent `ocean.intro` twice. The caption queue hid the repeat on screen, but the play log and the event stream got both.
- **Cause:** `World.startStage` sends every stage's intro, and the ocean's `init` sent it again.
- **Fix:** the line in `ocean.ts` is gone.
- **Determinism:** only the ocean hash moved, because the hash includes undrained events. It has been re-recorded.
- **Test:** a jump to the ocean sends `ocean.intro` once.

### 3. On Wild, a sibling resumed above the falls was struck by the lip bear before it could move (fixed)

- **What:** a sibling who took over after the falls was taken by the bear about 2 s after Continue (seen in the browser and on 2 of 5 seeds).
- **Cause:** the sibling started at x 160, inside the lip bear's reach (it turns on fish below its x + 4, which is 160.5). The current also carries an idle fish back to the lip.
- **Field guide:** the opposite bug. `lipBearHolds` counted the resumed fish as having passed within its grace, so there the lip bear never struck a resumed sibling at all. The fix leaves this as it is: on Field guide a fish that got over the falls is spared.
- **Fix:** the sibling starts at `LIP_END + 13.5` (x 171): past the bear, above the next pool's angler and below the fork.
- **Test:** 5 seeds on Wild: there is no bear warning in the first 3 s of idling and no bear death in 6 s. Review shots: `docs/gallery/bughunt4-card-return2.png` and `bughunt4-resume-return2.png`.

### 4. A sibling resumed at the lake drifted back down into the river (fixed)

- **What:**
  - The fish started 8 units into the inlet trough, and the outflow carried an idle fish back into the river within 5 s.
  - That fired "right river" and "fellow migrants" again and put the migrants in the river behind it.
  - "Past the nets" also fired on every resume past the nets (markers 1-3).
- **Fix:**
  - The fish starts 28 units out along the trough's centre line (`LAKE_RESUME_U`), where the outflow has nearly faded.
  - A fish resumed at marker 1 or later has the nets behind it (`ReturnState.netsBehind`), so "past the nets" doesn't fire.
- **Test:** 6 s idle: the fish stays in the lake, with no `return.pastNets` and no `return.rightRiver`, and `return.lake.wait` shows. Shots: `bughunt4-card-return3.png` and `bughunt4-resume-return3.png`.

### 5. Migrants met above the falls appeared below it (fixed)

- **What:** some of the school met by a sibling at marker 2 appeared below the step, then leapt again behind the player.
- **Fix:** while the falls are passed, `spawnMigrants` keeps them above `LIP_END + 1.5`.
- **Test:** every migrant is above the lip.

### 6. A sibling resumed up the river in a hot year lost the heat toll (fixed)

- **What:** a sibling at return marker 2 or 3 started with no toll.
  - If it built none, the spawning grounds gave it the year's typical toll (0.15 in a hot year).
  - If it built even one second of mild strain, it arrived with about 0.002.
  - So a little strain lowered the toll a hundredfold.
- **Fix:** `seedResumeToll` (`heatToll.ts`) starts a resumed fish with the year's typical toll for the share of the river below its checkpoint. What it builds from there adds to that. It is 0 in an ordinary year and draws no random numbers.
- **Test:** in a hot year a marker-3 sibling carries a toll between 0 and `heat.yearToll`; in an ordinary year it carries none.

### 7. A fry sibling could learn the lake's imprint share twice (fixed)

- **What:** the checkpoint's imprint already holds what the first summer taught. A sibling resumed at the winter or in the second summer could add the whole lake share again (up to +0.25).
- **Fix:** a fry stage resumed at marker 1 or 2 counts the lake share as used (`imprintGain = imprint.fryMax`). This is the conservative choice: a fish that learned little in its first summer cannot make it up after a sibling handover.
- **Test:** `imprintGain` equals `imprint.fryMax` after a marker-2 restore.

### 8. A silt year on a changing river was named on the egg card but did not happen in the egg stage (fixed)

- **What:** the egg card said "Silt from logging in the gravel this year". In a later life the egg stage drew silt only one time in three.
- **Fix:** `planThreats` plans the flood and the silt in a silt year. It uses no new random numbers, and healthy rivers are unchanged.
- **Test:** 12 seeds with `silt: true` in a later life all plan silt.

### 9. The ocean map sat under the Field guide box (fixed)

- **What:** in a guided first life, the map (top left, 64 px) was hidden under the guide box, which is in the same place. The ocean's last guide step even points to the map.
- **Fix:** while the guide shows, the map moves to the top right (`oceanMap.css`, one `:has()` rule). The top right is free in a guided life, which shows no objective.
- **Also fixed:** the map's fade-out never ran, because the global `[hidden] { display: none !important }` beat the map's own rule. The map's rule is now `!important` too.
- **Test:** checked in the browser: the map is at x 964-1264 and the guide at x 14-394. There is no smoke spec for this.

### 10. Rain was never heard (fixed)

- **What:** the sound pass added `AudioEngine.setRain()` for the weather work to call. The weather work left `weatherSound()` empty for the sound work to fill. Neither side did.
- **Fix:** `weatherSound` passes the surface's rain on to the engine, with none under ice (`rainHeard`).
- **Test:** `rainHeard`.

### 11. The egg threats were silent to the sound engine (fixed)

- **What:** the sculpin was not one of the sound's predators, so its probing and strike never raised the danger music. Its warning, and the silt's, played the generic sting. In Documentary view (no markers) the sculpin had no sound tell.
- **Fix:**
  - `sculpin` is now one of the sound's predators, and a probe counts as a warning.
  - The sculpin's warning uses the char's figure.
  - Silt uses the surge figure.
  - No new sounds were made.
- **Test:** `cueForWarning` and `dangerLevel`.

### 12. Stage cards described the stage's start to a sibling resumed mid-stage (fixed)

- **What:** a sibling who resumed at the estuary read "Out of the lake by night". At the first winter at sea it read "Summer. … out along the coast", and at the lake "Summer, and the pull of home".
- **Fix:** `stageCardLine` takes the checkpoint marker and has a line for each place a sibling can resume: the fry winter and second summer, the estuary, the winter and later springs at sea, and the river mouth, above the falls and the lake.
- **Test:** card lines by marker.

### 13. A stale caption id after the falls rework (fixed in part)

- **What:** the falls rework replaced `return.leapFail` with the `return.leapMiss.*` reasons. The journal's "Falls and rapids" entry still listed the old id as an unlock, and so did the guide's falls step (as covered).
- **Fix:** the journal unlocks on any `leapMiss` reason, and the guide no longer lists the old id.
  - The guide does not cover the miss reasons: they are warnings that say why a leap fell short.
- **Left:** the caption itself, its `.short`, its claims tag and its tier entries are left in place (harmless). Removing them would touch `captions.json`, `claims.json` and the narration script that other sessions also edit. The coordinator can remove them at merge.

## Found, not fixed

- **Reloading at the spawning card swaps the carried heat toll for the year's typical toll.** The decision log documents this ("cleared for … a restored save"). It can be used either way: quit and continue to trade a heavy toll for the typical one. Keeping it needs a saved field and a schema bump (Rule 4) while other sessions are open. Left for the owner to decide (see the report).
- **A smolt sibling resumed at the estuary gets a fixed share of the smolt run's imprint** (`smoltMax × 250/400`), not what its brood-mate actually learned. The error is up to about ±0.19 of imprint. Fixing it needs the stage's gain kept at the checkpoint, which means a saved field.
- **The intro caption of a resumed stage is the stage's opening line** (fixed later by the coordinator: no opening line at a mid-stage checkpoint; `tests/unit/resumeIntro.test.ts`). For example, "Coming home from the open sea. Nearing the coast…" shows for a sibling who starts in the lake. This is minor and left as it is.
- **Life map:** a smolt killed by a gull is drawn at the river-mouth stop, whose label is "Estuary". That matches the decision log, so it is not a bug.
- **Continue into a saved offspring choice plays the life's-end cue** (`endOfLife.ts` sets `ending`). Minor, and left.

## Checked and fine

- **Save files:** a schema 7 file imports, migrates to 8 and continues with `riverMode: 'healthy'`. A schema 8 file keeps `riverMode: 'changing'`. Export then import keeps the whole file.
- **HUD:** the oxygen, strength, salt-ready, colours, leap and heat rings rebuild each frame and none outlives its stage. The ocean map shows only in play, and never on cards, after a death, in photo mode or paused.
- **Sound:** the danger layer, heartbeat, swim sound and leap cue stop off play. `AudioEngine.update` with no world is safe.
- **Captions:** every caption key the sim emits exists in `captions.json`.
- **Other screens:** photo mode opens and closes at every stage. Every Settings tab opens from the pause menu, and Back returns to the pause menu. The journal's Sources tab lists the sources. Extinction offers the stray, and the stray founds a new line in the same river.
- **Resume consistency:** a smolt sibling resumes at the estuary's edge with `estuary.checkpointReady`. Ocean siblings resume with the decided route, at the size for that season. The lake's ripeness starts at 0 and fills in about 50 s.
