# Bug hunt 8

After the day of 11 Dec: four rule features (a Wild sibling's shorter nest, the smolt run's channels, the redd-site choice, "let the season pass"), review 8's fixes, the fixes from four AI screen-only playtests (the egg and menus, lake to sea, the return's track and gillnets, a phone held sideways, keyboard focus and read-aloud of guide steps, directions and cards), the photoreal look test (`?look=real`) and, merged during this hunt, the lake and smolt-run predator fixes.

## How it was played

All runs used the built game (merged with the lake and smolt-run predator fixes, and at the end with review 9) (`npm run build`, `vite preview` on port 4430) in headless Chromium with SwiftShader, `?quality=low` unless said, one browser at a time.

- **`tests/smoke/bughunt5-play.mjs`** (the balance bot drives Intent in real time; every caption, every spoken line through a stubbed `speechSynthesis`, every screen):
  - a Field guide first life on desktop from a first visit, read-aloud on, egg to spawn (about 21 minutes), a creek female who let the season pass;
  - a Wild life on a phone held sideways (Pixel 7, touch controls), read-aloud on, saved, reloaded and continued at every stage card (`RELOAD=1`).
- **`tests/smoke/bughunt5-resume.mjs`** (Wild): every mid-stage checkpoint, now with the egg (`0:0`, a Wild sibling's shorter nest), as a sibling and after a reload.
- **`tests/smoke/bughunt6-saves.mjs`** (the save edge cases) and **`tests/smoke/bughunt7-mixed.mjs`** (a lineage and Running dry in one session), the latter read aloud, and again with `?quality=high&look=real`. The mixed harness now judges a caption by the world it showed in, not by when it was drained (see "Looked at and found sound").
- **New: `tests/smoke/bughunt8-stray.mjs`**: a Field guide brood lost in the egg, then "Continue as the stray": the stray's life is still guided until a spawn (`src/app/guidance.ts`).
- **New: `tests/smoke/bughunt8-pass.mjs`**: a female plays the grounds with the balance bot until the season pass is offered; the harness presses the real R key and times every frame round it, plain and under CDP CPU throttling (`THROTTLE=4`, a slow phone), in a typical and a big run (`RUN=2.4`, `FORCE=1` marks her eggs covered once she has spawned: a big run's bot seldom gets to).
- **New: `tests/smoke/bughunt8-markers.mjs`**: plays the lake, the smolt run, the return and the grounds with the bot in a Field guide first life (so the guide box shows) and records every marker each frame: a marker that jumps more than 40 px and comes back within four frames, or flips between ring and arrow or label up and down and back, is a fight; it also reads Chromium's layout count and time per frame. `FORM=phone` for touch.
- **New: `tests/smoke/bughunt8-layoutprobe.mjs`**: wraps the play HUD's marker layout in the built game and prints, for a frame where a marker swaps place and swaps back, the exact inputs (markers, keep-out boxes, window); the recorded frames are the unit test's fixture.

## Findings

Tests are in `tests/unit/bughunt8.test.ts` and `tests/smoke/bughunt8.spec.ts` (Chromium). Each failed on the code before its fix.

### 1. "Let the season pass" froze the grounds for up to 1.5 s with no word (fixed)

- **What:** review 8's open item 9, measured in the built game. Pressing R runs the rest of the season (about 90 s of the grounds, 5,000-6,000 sim steps) inside one frame. That frame took 117-133 ms on this machine's desktop Chromium; under 4× CPU throttling (a slow phone) 367-433 ms in a typical run and 1.3-1.5 s in a big run (130-140 crowd fish). The view froze with the HUD still up and nothing said; the end-of-life sequence's own first frame is 0.45-0.5 s under the same throttling, so a typical run's freeze reads as part of the move to the next screen, but a big run's does not.
- **How found:** `tests/smoke/bughunt8-pass.mjs` (`THROTTLE=1|4`, `RUN=2.4 FORCE=1`).
- **Fix (UI only):** the press first puts up the post-spawn sequence's first card, "The season passes. She guards her redd as she has been, to the end.", over the view, at full opacity and with no fade-in a frozen frame could not run (`src/ui/seasonCover.ts`); App skips the sim step that frame so the card is painted, and the pass runs on the next frame (`App.frame`: `Input.pressedSince('pass')` and `seasonPassReady`). The sequence then starts with the same card and the cover fades out under it over `GORE.end.fadeMs`; if the pass did not happen after all, the cover goes at once. Spreading the run over several frames was not chosen: it would step the world outside the fixed-step loop for a second or so, and the cover makes the wait read as the weeks passing. The sim is unchanged.
- **Test:** smoke: the cover is in the page before the season has passed, says "The season passes", and is gone after the life ends.

### 2. On a touch screen markers swapped between two places every frame (fixed)

- **What:** lead (c). A marker that has to move off a touch control or HUD box (the Field guide box, the rings, the caption) took the nearest clear spot each frame. When two spots were about as good, as its target crept or another marker's label brushed one of them, it went right of the box one frame, above it the next and right again, 150-250 px each way: the "fine gravel · quiet" site at the start of the grounds, the gap ring at the nets, a bird mark in the smolt run. On desktop the same layout ran without boxes then and showed none of it.
- **How found:** `tests/smoke/bughunt8-markers.mjs FORM=phone`: 7 such swaps in each of the smolt run, the return and the grounds in 40 s; `bughunt8-layoutprobe.mjs` printed three frames in a row of one (kept as the test's fixture, `tests/unit/fixtures/bughunt8-marker-flip.json`).
- **Fix:** `layoutMarkers` remembers where each marker was drawn last frame (`placedMemory`, keyed by label) and, when it would jump more than `MARKER_LAYOUT.stickPx` from there, keeps the old spot while it is still clear and no more than `stickBonus` px farther from the target; running into another marker now costs `markerPenalty` (80) rather than a box's 400, since step 2 moves it clear of markers anyway. Review 9, merged during this hunt, gave the desktop layout the guide and caption boxes too (`layoutOffTouch`), so the memory is passed on both paths. After: 0, 0, 0 and 1 swaps in 40 s on the phone (lake, smolt run, return, grounds), 0, 0 and 1 on desktop.
- **Test:** unit: the recorded frames swap there and back without the memory and move once with it.

### 3. A sibling resumed above the falls was hooked or taken before the player could move (fixed)

- **What:** bug hunt 4 started such a sibling at `LIP_END + 13.5`, "with room to drift back", but the current there carries an idle fish about 2 u/s: back into the next pool's lure in 4 s and landed at 6.6 s (Wild seed 6), or down to the lip bear (Field guide seed 5, 7.9 s). In the resume harness the sibling, and the same fish after a reload, died to the angler in its first 6 s.
- **How found:** `tests/smoke/bughunt5-resume.mjs` (Wild, `4:2`), then a probe over seeds in Node. Starting it just below the fork instead was tried and was worse (the drift is fastest there).
- **Fix (sim, a resume only):** a sibling resumed mid-return (markers 1-3) holds its place against the current until the player first swims, steers, rises, dives, bursts or eases off, for at most `return.resumeHold` (6 s, new param, a game device); a fish placed elsewhere by a tool lets go of the hold (`holdResumed` in `return.ts`). Fresh lives never hold.
- **Determinism:** no hash moved (the hashed cases start each stage fresh).
- **Test:** unit, 8 seeds on both difficulties: no hook and no death while it holds, it stays put, and the first stroke moves it on.

### 4. Read aloud, directions read the marker's whole label: "Bird · dive ahead" (fixed)

- **What:** the lake and smolt-run predator fixes put what to do on the marks ("bird · dive", "seal · burst across"); the spoken direction took the whole label, so the voice said "Bird · dive ahead.", "Seal · burst across to your left."
- **How found:** the Wild phone life, read aloud.
- **Fix:** `directionCues` names the hunter only (the part before " · "); the warning line still says what to do.
- **Test:** unit.

### 5. Markers for things behind the camera read as "below" (fixed; the coordinator's lead)

- **What:** a target behind the camera is projected mirrored and pinned to the edge, nearly always the bottom, with its arrow pointing down; a playtester read it as "below". Read aloud already says "behind you" for these (`whereOnScreen`).
- **Fix:** `placeOnScreen` now says whether the point is behind (`behind`), and `behindLabels` adds " · behind" to such a marker's label ("seal · burst across · behind"; a bare arrow says "behind") before the layout measures it.
- **Test:** unit.

### 6. The extinction screen's cause line split its sentence (fixed; the coordinator's lead)

- **What:** "**Taken by a seal**. Seals gather…": the cause in bold, then the science line with the cause cut off its front, so the plain text started with the full stop. Read by a screen reader (and by the AI playtest reading the accessibility tree) it came as "Taken by a seal" / ". Seals gather…".
- **Fix:** `deathLead` (`lineageView.ts`) puts the cause's own punctuation inside the bold: "**Taken by a seal.** Seals gather…".
- **Test:** unit, every cause: the plain part never starts with punctuation, and bold plus plain is the whole line.

### 7. In a warm year the lake's cool water was named before the lake (fixed)

- **What:** "Cool water below the warm top layer. Wait here…" showed before "The river opens into the lake…": both waited behind a bear's warning, and the queue ranks a do-line above a science line.
- **How found:** the Field guide first life, read aloud.
- **Fix:** `LEADS` in `captionConfig.ts`: `return.lake.enter` (and `enterBeach`, `return.lake.warm`) go before `return.lake.coolDeep`.
- **Test:** unit (the queue).

### 8. A caption from the stage before could show in the next (fixed; lead a)

- **What:** "An egg in the gravel…" in a lake shot. In play every stage change goes through a stage card, which clears the captions; the shot scripts move the world on with `World.debugJumpTo` and no card, so the egg's line stayed up in the lake. Covered lines waiting to be read aloud (`GuideVoice.pending`) were not cleared by the card either, so one said in a stage's last 0.4 s could be read in the next.
- **Fix:** `Messages.setStage` clears the captions when the world's stage changes, whatever the way in; `clearCaptions` also drops the covered lines waiting to be read.
- **Test:** smoke: the egg's line is gone once the world is in the lake.

### 9. With the pass key taken by another action the offer read "(—)" (fixed; review 8, open item 11)

- **What:** a player whose own R is bound to something else has no key for the pass; the offer and the guide step read "let the season pass (—)".
- **Fix:** a placeholder for an action with no key says "(no key set: choose one in Settings, Controls)" (`keyHint`, `NO_KEY_HINT` in `bindings.ts`). Read aloud, keys are left out as before.
- **Test:** unit.

## Logged, not changed

- **The pass on a gamepad is the left stick press, with no confirm** (review 8, open item 8): left for the owner, as briefed. The card that now goes up first (finding 1) at least tells the player at once what happened.
- **At sea, a second hunt of the same kind comes with no line.** The warning caption (`ocean.orca`, `ocean.seal`, `ocean.shark`) is said once a fish; a later hunter of that kind brings only its marker, its sound and, read aloud, "Orca to your right", and then "The orca is gone." shows (the gone line once spoken too). The return's bears got `return.bearAgain` for the same reason; an "again" line for the sea's hunters would need captions and claims (a design call).
- **Read aloud, a warning is often heard twice in two seconds:** a direction cue ("Sculpin to your right", "Bird ahead") goes before a warning begun under `leadInMs` ago, and the warning is then read from its start (keyboard-and-voice fixes, by design). In the stub's timing the first reading is cut within a second. Logged for the owner's ear (checklist 560-579 cover it).
- **A big run's bot females seldom cover their eggs** (the pass probe needed `FORCE=1` there): the balance bot, not the game; not looked into.
- **"FIELD GUIDE · STEP 4 OF 6" wraps its last character** onto a second line at 1280 px (the Skip button leaves the progress line a pixel short). Cosmetic.
- **`clearOfBox` and `Guide.box()` are unused** in the game (also review 9, finding 6).
- **Lead (d), measured before review 9 changed it:** off touch the guide's and caption's boxes were read every frame. Chromium's own counters over 40 s of each stage: 0.12-0.52 layouts a frame, 0.01-0.10 ms of layout and 0.02-0.09 ms of style a frame; nothing measurable. Review 9 now measures them four times a second; after the merge: 0.26-0.77 layouts and 0.04-0.25 ms a frame.

Seen in the areas another agent was changing during the hunt (the lake and smolt-run predators, the egg's sculpin and silt lines, the smolt split caption), for the coordinator; nothing broken:

- The direction-cue re-read above happens most in the egg (the flow and the sculpin), the lake (the Dolly Varden) and the smolt run (birds, seals, gulls).
- `smolt.gulls` showed three times in 27 s in the estuary (its 12 s `smolt.sayAgainGap`, by design).
- The egg's silt line on a Wild life said "Still here: 0 of the 12 alevin hatched around you." True when all are lost; it reads bleakly but correctly.

## Looked at and found sound

- **Whole lives:** the Field guide first life (egg to spawn, 21 minutes, read aloud, a quiet-site female who let the season pass, 1.42×) and the Wild phone life (reloaded at every card, a sibling after a seal at sea, spawned 1.43×, the season passed) had no page errors, no console errors, no touch controls or glow where they should not be, no key names on touch and no line spoken over another. Every caption came in its own stage.
- **Resumes:** every checkpoint, now with the egg (`0:0`, a Wild sibling's nest), as a sibling and after a reload: the right card and place line, the title's backdrop at the line's place (lake, sea, creek), no blank frame on Continue, no page errors. Only the falls case had a problem (finding 3). The smolt split and the return's net state are not checkpoints: a sibling resumed at the estuary or on the coast gets a fresh channel and fresh nets, as documented.
- **The stray line and the Field guide:** a Field guide brood lost in the egg, then the stray: generation 2, one unspawned record, still guided (step 1 of 8 on screen), the shorter later-life nest (`firstLife` false).
- **Saves:** all eight edge cases of bug hunt 6 behave as left (both corrupt: the warning, focus on Lineages; both blocked: "This browser is not letting the game keep anything").
- **The mixed session:** a lineage, Running dry (a loss, Try again, a win), offspring pending, an extinct line and a stray, read aloud: no leak either way. Its three "!! a lineage caption in the challenge" flags were the harness's: captions shown while the extinct line's siblings died were drained after the challenge had begun, and their own record says they showed in the lineage's world; the harness now judges by that. With `?quality=high&look=real` the same session drew the finish (Running dry included) with no errors.
- **Desktop markers:** no swaps on desktop before or after the merge (lead c); the three mechanisms named in the brief are now two on desktop (`clearOfGuide`, `clearOfCaptions`, then `layoutOffTouch`'s boxes) and one on touch, and they do not undo each other.

## Determinism and saves

No determinism hash moved: the resume hold (finding 3) applies only to a sibling or a reload resumed mid-return, and the hashed cases start each stage fresh. No save change: nothing saved changed shape (`return.resumeHold` is a new param; the cover, the marker memory and the labels are UI).
