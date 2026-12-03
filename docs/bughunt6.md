# Bug hunt 6

After the third wave of merges (review 4, the coordinator's fixes to saves, read-aloud, touch laptops, pause on hide and on rotate, menus, the ocean's warm-year line, the stage-start line at checkpoints and the fry's teaching char; pacing: passes and passing schools at sea, seabirds, the lake wait's resting fast-forward, fry nights; performance: the seabirds as one draw, faded overlays hidden), the built game was played whole with Playwright, the save edge cases were tried on purpose, and the seams between those streams were read.

## How it was played

All runs used the built game (`npm run build`, `vite preview` on port 4232) in headless Chromium with SwiftShader, `?quality=low`, with bug hunt 5's harnesses:

- **`tests/smoke/bughunt5-play.mjs`** (the balance bot drives Intent in real time; every caption, every spoken line through a stubbed `speechSynthesis`, every screen, touch controls and glow where they should not be, key names on touch).
- **`tests/smoke/bughunt5-resume.mjs`** (every mid-stage checkpoint resumed as a sibling, then saved, reloaded and continued).
- The play harness gained `QUICKTO=<stage index>` (earlier stages completed at once in every life played, for the roles on the grounds) and resets its log positions after a reload (lines after a reload went unlogged). The resume harness now judges a blank frame per drawn frame: menu navigation's and input's animation-frame callbacks read the canvas before the app draws, which had looked like two blank frames in three.
- **New: `tests/smoke/bughunt6-saves.mjs`** (not in the smoke suite). For each save edge case a line is started and saved, storage is broken in one way, the page is reloaded, and the title, page errors and whether Continue brings the line back are logged. Cases: localStorage blocked (throws), IndexedDB blocked (open throws), IndexedDB that never answers, a damaged IndexedDB copy, a damaged localStorage copy, both damaged, every IndexedDB read failing, both stores blocked.

Lives played:

- **Field guide first life, desktop, creek female, read-aloud on:** egg to spawn.
- **Wild later life, phone (Pixel 7 landscape, touch controls), lake beach, read-aloud on:** the first life skipped through, then a female played whole; her last two siblings resumed above the falls and in the lake.
- **Wild changing river, river habitat:** eight generations, each life skipped through, reading every card, recap page and offspring card.
- **Wild later life, desktop, river large male, read-aloud on, saved, reloaded and continued at every stage card.**
- **Field guide jack, creek.**
- **Every checkpoint** (fry 1 and 2, smolt 1, ocean 2, 3 and 7, return 1, 2 and 3) as a sibling and after a reload.

## Findings

Unless a finding says otherwise, the tests are in `tests/unit/bughunt6.test.ts` and `tests/smoke/bughunt6.spec.ts`.

### 1. A first visit with IndexedDB blocked warned of an unreadable save; a save this version can't open could be replaced without a word (fixed)

- **What:** the title's warning from review 4 ("Your saved lineage could not be read just now…") showed on a **first visit** in a browser where IndexedDB is blocked but localStorage works (some privacy settings and older private windows). There was no save to read. New lineage was then not the highlighted choice.
- **And the other way round:** a save that is there but that no copy of can be migrated (a save from a newer version of the game, say after the public site updates and an older copy is still cached, or damaged text) gave **no** warning. The title offered only New lineage, which would overwrite it.
- **And:** with both stores blocked, nothing is kept between visits, and the title said "could not be read just now. Reload…", which a reload never fixes.
- **How to see it:** `tests/smoke/bughunt6-saves.mjs` (cases `idbBlocked` from a fresh start, `bothCorrupt`, `bothBlocked`).
- **Cause:** `readSave` counted IndexedDB that cannot be opened at all as a failed read. But then every write goes to localStorage only, so that copy (or its absence) is the whole story. And copies that failed to migrate were simply skipped.
- **Fix:** `readSave` now records why it found nothing (`saveProblem()` in `src/save/save.ts`):
  - `unreadable`: IndexedDB opened but the read failed twice, and no localStorage copy loaded (the review 4 case; same warning).
  - `unknown`: a copy is there but none migrates. The title says "A saved lineage is here, but this version of the game cannot open it (it may be from a newer version). A new lineage would replace it."
  - `noStorage`: neither store can be used. The title says the game can't keep anything, so the lineage won't be saved when the page closes, and that allowing site data for the page fixes it (`#save-nostorage`).
  - IndexedDB that cannot be opened, with localStorage working, is no longer a problem.
- **Tests:** a new case in `tests/unit/saveStorage.test.ts`; the smoke spec checks the title for each of the three cases.
- **Shots:** `docs/gallery/bughunt6-title-unknown.png`, `docs/gallery/bughunt6-title-nostorage.png`.
- **Checked and fine in the same probe:** localStorage blocked (the game runs, IndexedDB holds the save, Continue works); IndexedDB that never answers (the 4 s timeout, then localStorage); a damaged IndexedDB copy or a damaged localStorage copy (the other loads); every IndexedDB read failing (the localStorage copy loads). No page errors in any case.

### 2. In photo mode, seabirds jumped about as the camera turned (fixed)

- **What:** at sea, open photo mode and orbit the camera. Seabirds that fell behind the photo camera were moved ahead of it, so birds popped in and out while the scene was meant to hold still.
- **Cause:** `OceanLife.update` (`src/render/oceanLife.ts`) moves a bird that falls behind the camera back ahead of it. It ran with the photo camera and the scene's dt of 0.
- **Fix:** birds are only moved while the scene runs (`dt > 0`).
- **Test:** unit: with dt 0, turning the camera never changes the birds' instance matrices.

### 3. A sibling resumed above the falls or at the lake was told "The smell of home. This is the river." (fixed)

- **What:** on the phone life, a sibling that took over above the falls heard "This is the river" a few seconds in, far up the river. The line also starts the home-river cinematic, which played there. A sibling resumed in the lake would hear it too if it swam back into the river's channel.
- **Cause:** the line is said once per fish, the first time it is in the home river (`return.ts`). A sibling's one-time lines are fresh.
- **Fix:** a sibling resumed at marker 2 or 3 is marked `upRiver` and is not told. At marker 1 (the river mouth) it still is. Only resumed starts change, so no determinism hash moved.
- **Test:** unit: siblings at markers 1, 2 and 3 idle, then swim; only marker 1 hears it (marker 2 did before the fix).

### 4. A hidden tab paused play but kept talking and playing sound (fixed)

- **What:** the coordinator's pause on hide works, but read-aloud carried on in the background, and so did the music, ambience, swim rush and heartbeat, at their in-play levels, until the player came back.
- **Cause:** a hidden tab gets no animation frames. Caption speech is stopped, and the sound follows the pause, only in per-frame code (`Messages.frame`, `AudioEngine.update`), which doesn't run there.
- **Fix:** on `visibilitychange` to hidden, App stops speech at once (`Messages.stopSpeech`), and `AudioEngine.setHidden` suspends the audio context. Shown again, the context is resumed only if the game suspended it; play waits on the pause menu.
- **Test:** smoke spec: animation frames are stopped and the page made hidden. The game is paused, the line speaking is cancelled and the context is suspended. Shown again, it runs.

### 5. With read-aloud on, a stage's opening lines were never read (fixed)

- **What:** in the Field guide life, the smolt run's "Spring. The young fish turns silver…" and the ocean's "Feed where the food gathers" showed but were never spoken. The fry's "The lake…" came 11 s late.
- **Cause:** the stage card reads the last stage's closing line and its own place line, often 10-16 s of speech, and that line carried on after Play. Captions wait for the line speaking. Only the newest waits, and it is dropped once it leaves the screen. So the stage's first one or two lines left the screen unspoken.
- **Fix:** pressing Play (or Continue) on a card stops the card's speech (`App.play` → `Messages.stopSpeech`), so the stage's lines are read from the start. A player who wants the card read waits on it.
- **Test:** smoke spec: on the fry card, with a long card line still speaking, Continue → "The lake…" is read within 4 s. It failed before the fix.
- **Owner checklist:** item 102.

### 6. A stage card read again a line that had just been read to the end (fixed)

- **What:** "Sockeye are thought to find their way home at sea by the Earth's magnetic field." was read at the end of the ocean, then read again 11 s later on the return's card.
- **Cause:** bug hunt 5 made the card read the carried line, because a closing line that comes as the stage ends is cut off by the card. A line that comes earlier and is read to its end was read twice.
- **Fix:** the speaker remembers lines read to their end this life (`Speaker.heard`). The card reads the carried line only if it wasn't (`App.onStageComplete`). A line cut off by the card is still read, as bug hunt 5's spec checks.
- **Tests:** unit (`Speaker.heard`: finished, cut off, new life); smoke spec: the egg's opening line, read to its end, is shown on the fry card but not read again.

### 7. "Sweep gravel over them (hold E) over the redd" (fixed)

- **What:** the Field guide's cover-the-eggs step, and the `spawn.bury` caption, put the key between two "over"s.
- **Fix:** "Cover the eggs: stay over the redd and sweep gravel over them (hold E)." and "Now cover the eggs: stay over the redd and sweep gravel over them with your tail (hold E)." The ID is kept (nothing is recorded yet). The recording script was regenerated.

### 8. In the egg stage, the renderer's memory grows about 100-170 MB a minute while the vignette shows (handed to the overlay-memory session)

- **What:** the jack's tab reached 2.4 GB in about 5 minutes. A run of the male life was killed for lack of memory, with the jack and the smoke tests alongside.
- **Measured** with `scripts/memwatch.mjs --stages=egg --seconds=150-180`, Low, SwiftShader:

  | Setup | Renderer growth |
  |---|---|
  | As shipped | +166 MB/min |
  | `#hud` hidden | +97 MB/min |
  | `#vignette, #flash` hidden | +2 MB/min |
  | `#vignette, #flash, #hud` hidden | +8 MB/min |
  | Canvas hidden | −13 MB/min |

  The fry, where the vignette shows less, grows +50 MB/min. The JS heap and three.js counts stay flat.
- **Why hiding the HUD didn't stop it:** `#vignette` (and `#flash`) are siblings of `#hud` in `index.html`, not inside it, so `#hud{display:none}` left the vignette showing.
- **Likely cause:** `#vignette` is a full-screen radial gradient over the canvas. In the egg stage HudView changes its opacity every frame (the sculpin's notice, oxygen, low strength), so it is shown for most of the stage. The flash is already hidden when idle (bug hunt 5), which points at the vignette. It is the same kind of problem as bug hunt 5's finding 1.
- **Not fixed here:** the vignette's CSS (`src/ui/styles.css`) and HudView belong to this round's overlay-memory session (the coordinator agreed: a cause in the HUD's CSS is written up here and left to them). These numbers and the method are for them.

## Found, not fixed

- **The vignette's memory growth** (finding 8): handed to the overlay-memory session.
- **"The orca is gone" without "an orca".** Each hunter's arrival line (`ocean.orca`, `ocean.shark`, `ocean.seal`) is said once per fish, but its "gone" line every time. From the second orca on, a player with read-aloud hears "The orca is gone." with no arrival line. The warning's own sound and markers still come each time. This predates this round. Either say "gone" once too, or say the arrival each time after the first with a short line: a wording choice for the owner.
- **A resumed lake sibling may never meet the home plume, and the balance bot then sweeps the far shore forever.** In the phone life, the last two siblings (lake-beach home, Wild) wandered the lake until exhausted. In the sim, a pilot that knows where home is gets there in 20-28 s from the lake checkpoint every time. The bot found home 12 of 12 times arriving up the river, and 11 of 12 resumed at the lake. In the failing case the bot searched only at the far end, x about 340, while home was at x 297. This is the bot's search, not a game rule. A person would look around, and `return.lake.lostScent` tells them where to go back to. Left for the balance work.
- **"Over the falls!" showed three times in 9 s.** The line is emitted once. A warning (the angler, the wrong branch) cut it short, and the queue re-shows a cut line (`requeueUnderMs`), as designed. It reads oddly only when two warnings cut it in a row.
- **A pass's caption pushes out the ocean's opening line.** `ocean.sightAt` (1.5 s) brings the hunter's pass, and its science-tier caption, 4 s into every season that has a hunter. The first season's "Feed where the food gathers" shows for those 4 s. With finding 5 fixed, it is now read aloud. A later `sightAt` (5-6 s) would give it longer on screen: a pacing tuning choice, left alone.
- **A flaky smoke test (fixed in the test):** bug hunt 5's desktop spec sometimes failed clicking the sticky Accept on the naming screen ("<div class=panel> intercepts pointer events"), 1 run in 10 on the commit this round started from. It now clicks through the DOM, as the other specs do there. Players click it fine; it is how Playwright scrolls a sticky button into view.
- **Known from bug hunt 5, unchanged:** the home river's mouth and the lake home are rolled at each start of the return (a sibling or a reload can start at a different mouth). A sibling resumed above the falls drifts back to the lip if left idle.

## Checked and fine

- **Errors:** no console or page error in any run, apart from software GL's GPU-stall warnings.
- **Speech:** no line started over another (the stub notes any overlap). Pause, a card, the journal and photo mode stop caption speech. Muting cuts the line speaking. Warnings come again after 20 s. A sibling's death screen and card are read (review 4).
- **Pause on hide and on rotate:** a hidden tab pauses, and now also goes quiet (finding 4). On a phone (Pixel 7), turning upright pauses and hides the touch controls behind the overlay; turning back leaves the pause menu up; Resume brings the controls back. Upright during a death screen there is no pause, the screen simply waits.
- **Touch:** the controls never showed on a card, menu, death beat, end sequence or recap, or over a screen. Captions, guide steps and cards on the phone name the stick and buttons, never keys.
- **The ocean's new life at its seams:**
  - A time skip clears the scene, so a pass or a school never carries into the skip or the next season.
  - The pass is ignored by threat markers, the camera's threat look, cinematics' "threat hot" check, near-miss wounds, the startle, Documentary-view shadows and the danger music, all of which key off hunting states.
  - Passing schools never start while a hunter warns or attacks, nor in a pinks season.
  - After a death the sim stops, so schools hold still like everything else. A sibling resumed at an ocean checkpoint starts its season fresh.
- **The lake wait:** resting deep and still brings the colours on faster (about 27 s from the lake checkpoint in the phone life), and the Field guide's lake step says so.
- **Resumes:** every checkpoint resumed alive and idle for 6 s, as a sibling and after a reload. The cards named where the fish was, and the title backdrop showed the line's place. With blank frames now judged per drawn frame, there was no blank frame on Continue at any checkpoint.
- **Saves:** see finding 1 for the eight cases.
- **Changing river:** over eight generations the cards and "This year" named warming, silt, hatchery strays and set nets as rolled, and the recap's "Changing river" line showed.
