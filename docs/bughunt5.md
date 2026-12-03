# Bug hunt 5

After the second wave of merges (touch and tablets, read captions aloud and the screen-reader pass, the instruction audit, the living title, Firefox and Safari fixes, the fresh-eyes pass, and the coordinator's fixes to the return's start, the smolt run's outlet char and the spawning score), the built game was played whole with Playwright, and the seams between those streams were read.

## How it was played

All runs used the built game (`npm run build`, `vite preview` on port 4227) in headless Chromium with SwiftShader, `?quality=low`.

- **The play harness** is `tests/smoke/bughunt5-play.mjs` (not in the smoke suite). The balance bot (`tests/smoke/freshlook-bot.ts`, bundled with esbuild) drives the fish through Intent while the app runs in real time. The harness logs:
  - every caption that shows, with its ID;
  - every line spoken, through a stubbed `speechSynthesis` that notes any line started over another;
  - every screen's text, the Field guide's steps and console and page errors;
  - HUD state that should not be there: touch controls off play or over a screen, the player's glow in photo mode or Documentary view, and key names in captions, guide steps or screens on a touch device.
  - Options: `RELOAD=1` saves, reloads and continues at every stage card; `QUICKALL=1` plays many generations quickly.
- **The resume harness** is `tests/smoke/bughunt5-resume.mjs`. For each checkpoint (fry markers 1 and 2, smolt 1, ocean 2, 3 and 7, return 1, 2 and 3) a sibling resumes there. It then dies again, and the game is saved, reloaded and continued there. It logs the cards, the title backdrop's place after the reload, the first 6 s of idle play, and the canvas frames around Continue.
- **Lives played:**
  - **Field guide first life, desktop, creek female, read-aloud on.** The first two tries crashed the tab in the fry stage (finding 1). After the fix, it was replayed.
  - **Field guide first life, phone (Pixel 7 landscape, touch controls), read-aloud on.** Played whole, from the egg to the recap.
  - **Wild later life, phone, lake beach.** The first life was skipped through, then a female was played whole.
  - **Wild later life, desktop, creek male, Documentary view.** Saved, reloaded and continued at every stage card.
  - **Wild changing river, river habitat.** Eight generations, each life skipped through, reading every card, recap page and offspring card.
- **Other probes:**
  - Title backdrop memory: 18 trips from play to the title and back, across all six stages, so the backdrop changed place.
  - Blank frames on Continue: every canvas resize and draw was logged per animation frame.
  - The fry winter's memory and frame rate, run alone.
  - Renderer memory per feature: features were switched off one at a time to find finding 1.

Software GL is slow, so the bot loses more fish than a person would, and lives are long in real time.

## Findings

Unless a finding says otherwise, the tests are in `tests/unit/bughunt5.test.ts` and `tests/smoke/bughunt5.spec.ts`.

### 1. On a desktop, the renderer's memory grew in play until the tab crashed (fixed)

- **What:** the desktop Field guide life crashed twice in the fry stage ("Target crashed"). The desktop Wild life's renderer reached 3.6 GB in the same stage. The touch runs did not grow.
- **How to see it:** desktop, `?quality=low`, play a stage with predators that come and go (the bot in the fry stage), and watch the renderer process's memory. It climbed about 1.4 MB a second (faster with more on the HUD). The JS heap and three.js's geometry and texture counts stayed flat.
- **Cause:** bisected by hiding one layer at a time.
  - No predators: flat. Muted, reduced motion or threat markers hidden: still grows. `#flash` hidden: flat.
  - `#flash` is a full-screen layer with a 120 px blurred inset `box-shadow`. When idle it is fully transparent but still painted.
  - Every warning marker, ring and caption that moved over it repainted that blur. In a software-rasterised browser the renderer's memory kept growing.
- **Fix:** the idle flash is `visibility: hidden` after its fade (`transition: box-shadow 0.25s, visibility 0s 0.25s`). Each kind (`on`, `opening`, `hit`) shows it at once, and the reduced-motion timings match (`styles.css`). The look of the flash is unchanged.
- **After:** the same 150 s bot run levels off at about 400 MB, where before it was still climbing past 580 MB. The two desktop lives were then replayed.
- **Test:** the smoke spec checks that the idle flash is hidden and that a warning shows it.
- **Note:** a GPU-rasterised browser may never have shown this. Players with software rendering (blocklisted GPUs, some laptops) would have.

### 2. The stage card cut off the last line of the stage before, read aloud (fixed)

- **What:** with Read captions aloud on, a stage's closing line ("The fry wriggles up… Only about 10 to 20 percent of eggs get this far") started to speak and was cut within the same second.
  - The cause was the next stage card's place line, which interrupts.
  - The line is carried onto the card in text, but it was never heard.
- **Fix:** the card reads the carried line first, then the place line (`showStageCard(…, noteSaid)`; App keeps the line's narration words alongside its text).
- **Test:** smoke spec: the fry card's last spoken line is the carried note followed by the place line.

### 3. A resumed sibling's card showed one place line and read another (fixed)

- **What:** after a reload at, for example, the estuary checkpoint, the card showed "First light. The estuary…" but read aloud "Spring. Out of the lake by night…". Bug hunt 4's card lines by marker never reached the speech.
- **Fix:** the card reads the same line it shows (with the marker), under a key per marker.
- **Test:** smoke spec: a smolt sibling at marker 1, saved, reloaded and continued, reads the estuary line it shows.

### 4. "Any key to skip" on a touch screen (fixed)

- **What:** the death beat and the post-spawn sequence said "Any key to skip" on a phone. A tap does skip them, because a tap is a click.
- **Fix:** `skipHint()` in `endSequence.ts` says "Tap to skip" while touch controls are in use.
- **Tests:** unit (`skipHint`), and the smoke spec on a Pixel 7 after spawning.

### 5. On a phone, Accept was half off the screen under a death notice (fixed)

- **What:** at 844 × 390, the death notice above the naming screen pushed Accept and Another name to the bottom edge, half cut off. The fresh-eyes pass made the stage card's and setup's buttons sticky, but not these.
- **Fix:** the name field moved above the buttons. The buttons are the panel's last row, with `sticky-actions` (`naming.ts`). Keyboard focus still starts on Accept, the primary button.
- **Test:** smoke spec: on a Pixel 7, Accept lies inside the viewport after a death.
- **Shot:** `docs/gallery/bughunt5-naming-phone.png`.

### 6. In a first life, the fry's teaching Dolly Varden came during the controls lesson (fixed)

- **What:** in a guided first life the fry was caught at 7 s while the Field guide still said "Change depth…" and "Now a burst…". It happened to the first fish and its sibling.
- **Cause:** the instruction audit made the teaching char wait until the fry has fed (`fry.lessonBites`, 5 bites), then `fry.lessonDelay` (3 s). A fry that swims through the plankton while trying to steer takes those bites in its first seconds, long before the guide's feeding step.
- **Fix:** a new placeholder, `fry.lessonMinFirst` (15 s): in a first life the teaching char never comes before it. It still comes by `fry.lessonDelayFirst` (30 s).
- **Determinism:** no hash moved, because the hashes do not use a first life.
- **Test:** 6 seeds: a first-life fry that took its bites in the first second is not warned before 15 s, and is warned within 6 s after.
- **Owner checklist:** item 101.

### 7. A male's "eggs fertilized" fell to 30% of a clutch (fixed)

- **What:** after the coordinator's change of `spawn.meanEggShare` (0.75 to 0.3, the yardstick for an average spawner's young), a large male who fertilized a whole clutch read "1,050 eggs fertilized" beside a female's 3,500 laid. Jacks and partial shares fell the same way. Lineage records ("most eggs") mixed the two scales.
- **Cause:** a male's egg count was `meanEggs × share`. That number counts young after the gravel, not the clutch.
- **Fix:** a male's eggs fertilized are `spawn.eggCountBase × share`. His young and score are unchanged (`meanEggs × share × silt`, so relative fitness is still his share).
- **Test:** a large male with a full share fertilized `eggCountBase` eggs and scores 1.

### 8. "1 were torn out", "1 are still here" (fixed)

- **What:** the egg stage's counted lines read "Of the 12 alevin hatched around you, 1 are still here", which happens often after silt. The flood's and the smolt run's count lines had the same problem.
- **Fix:** reworded so any number reads right. The IDs are kept, because nothing is recorded yet:
  - "It tore {lost} of the {total} alevin hatched around you out of the gravel."
  - "Still here: {left} of the {total} alevin hatched around you."
  - "Hunters took {lost} of the {total} smolts…"
  - The recording script was regenerated.
- **Test:** each counted line with 1 reads "1 of the 12" and never "1 were" or "1 are".

### 9. On a touch screen, the fry's controls line said "Click the water to steer with the mouse" (fixed)

- **What:** `fry.controls` (the full line behind "more", and in the journal's This life page) named a mouse click on a phone.
- **Fix:** it now begins "Steer {key:steer}, swim forward…". That reads "(A/D or the mouse)" on a desktop and "(the stick)" on touch. The desktop hint bar still says "Click to steer with the mouse".

## Found, not fixed

- **"A warm year at sea" every season** (fixed afterwards by the coordinator: said once per sea year, `OceanState.warmthSaidYear`, test `tests/unit/oceanWarmSaid.test.ts`). In a warm ocean year `ocean.warmYear` is sent at each season's skip, so it shows four times in about 70 s. The repeats are cosmetic. The pacing session is reworking the ocean's seasons and skips in `ocean.ts`, so this is left for them or the coordinator: say it once per sea year, at the first season.
- **A sibling resumed above the falls drifts back to the lip if left idle.** It reaches x 157.7, on the surface, within 6 s of Begin. Bug hunt 4 noted this and kept it: the bear warns first, and a player who swims is fine.
- **Read-aloud says each line once a life, siblings included.** A sibling's repeated warnings ("A Dolly Varden has seen you…") are silent, and each warning's own sound cue still plays. This is as designed ("once per life unless more"). The owner may want warnings to be spoken every time for players who rely on speech. (The coordinator is changing this in `speech.ts` this round.)
- **The home river's mouth and the lake home are rolled at each start of the return.** So a sibling or a reload at the lake can start on a different side of the lake (z 11.7 against −16 in the resume harness). Each start is consistent in itself, and nobody can see the difference.
- **"Too far to reach" is said for a burst that fails to reach a rival in any direction,** for example one away from a bear. This matches the game's rule: any burst near a rival is a charge, and reach is distance only. The instruction tests rely on it, so it was left.
- **`readSave` returns null if the newer copy fails to migrate** (fixed afterwards by the coordinator: copies are tried newest first and the first that migrates loads; test in `saveStorage.test.ts`), even when the older copy is fine. No case of it was seen. The coordinator is reworking `readSave` this round, so it is left to them.

## Checked and fine

- **Errors:** no console or page error in any run, apart from GPU-stall warnings from software GL.
- **Touch:**
  - The controls never showed on a card, menu, death beat, end sequence or recap, or over a screen.
  - Guide steps, cards and captions on touch name the stick and buttons ("Crawl (push the stick up)", "(hold Act)"), never keys.
  - "Skip guidance" drops its (G).
- **Glow:** the player's glow was never visible in Documentary view or photo mode.
- **Speech:**
  - No line started over another one.
  - Stage cards, death cards and end cards speak once, in narration words with no key names.
  - Pause and leaving play stop caption speech.
  - A caption that a warning cuts off early is shown again on screen (`requeueUnderMs`) but not spoken again.
- **Title backdrop:**
  - It shows the line's place after every reload: the lake from the egg to the smolt run, the sea in the ocean, the home grounds on the return and the grounds.
  - Over 18 trips across every stage, the counts at the title were the same each round for the same place (for example, the sea 35 geometries, the return 66-69), and the program count settled at 48-49.
- **Continue:** no blank frame. The canvas resize on Continue is always followed by a draw in the same frame, at every checkpoint tried.
- **Resumes:** every checkpoint resumed alive and idle for 6 s, as a sibling and after a reload. The cards named where the fish was. The checkpoint was kept.
- **The fry winter:** steady memory (about 16 MB JS heap, 28 geometries), at 12-18 fps on Low under SwiftShader.
- **The coordinator's fixes:**
  - The return faces the track only at marker 0.
  - The outlet char's grace applies to every smolt stage. A sibling at the estuary is far from the outlet.
  - The dug-over cap and the new average read sensibly: "about as many young as an average spawner (0.91×-0.93×)" for whole bot lives.
- **Changing river:** over eight generations the cards and "This year" named silt, warming, hatchery strays and the fishery as rolled.
