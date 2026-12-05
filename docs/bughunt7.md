# Bug hunt 7

After the owner's decisions of 2 Dec (Wild retuned with two siblings instead of three, an eased nest and smolt run, more fat burned on the swim home and the advisor's odds for the later years at sea; males scored against an average male), Running dry (a stand-alone challenge from the title) and the test-only changes of 3 Dec, the built game was played whole with Playwright, with a lineage and the challenge in the same browser session for the first time.

## How it was played

All runs used the built game (`npm run build`, `vite preview` on port 4241) in headless Chromium with SwiftShader, `?quality=low`, with the earlier harnesses:

- **`tests/smoke/bughunt5-play.mjs`** (the balance bot drives Intent in real time; every caption, every line spoken through a stubbed `speechSynthesis`, every screen). New option **`KILLP=<0..1>`**: in quick mode each stage ends in a death with this chance instead of being completed (`KSEED` seeds it, `KCAUSES` lists the causes), so siblings, extinction and strays come up over many generations.
- **`tests/smoke/bughunt5-resume.mjs`** (every mid-stage checkpoint resumed as a sibling, then saved, reloaded and continued; Wild).
- **`tests/smoke/bughunt6-saves.mjs`** (the save edge cases).
- **New: `tests/smoke/bughunt7-mixed.mjs`** (not in the smoke suite): a Wild lineage and Running dry in one session. A Wild life is started, played a little, saved and quit; the challenge is played (a loss, Try again, a win, Title); the lineage is continued. Then the challenge is quit from its pause menu; then played with the offspring choice pending after a reload; then with a Wild line gone extinct, followed by "A stray from this river" from the title. At each step it logs the save, the journal's unlocks, the play log, the params' difficulty, the HUD left behind and every caption and spoken line, and flags with `!!` anything the challenge leaves in the lineage.

Lives played:

- **Wild, ten quick generations with deaths** (`QUICKALL=1 KILLP=0.15`, creek male to start): siblings dying at each stage, one line going extinct after five generations, a stray from this river founding the next, both sexes chosen as offspring.
- **Wild, four lives played on the grounds** (`QUICKTO=5`, read-aloud on): two large males and two females spawning for real, every recap page and offspring card.
- **Field guide first life, desktop, creek female, read-aloud on:** egg to spawn in about 21 minutes, then her daughter's life to the second year at sea (the run hit its time limit there).
- **Every checkpoint** (fry 1 and 2, smolt 1, ocean 2, 3 and 7, return 1, 2 and 3) as a Wild sibling and after a reload.
- **The save edge cases** (both stores blocked, damaged copies, IndexedDB that never answers, failing reads).

## Findings

Tests are in `tests/unit/bughunt7.test.ts` and `tests/smoke/bughunt7.spec.ts` (Chromium).

### 1. The lineage score still measured every spawn against "the average spawner" (fixed)

- **What:** since 2 Dec the recap's headline says "about as many young as an average male" for a son and "… an average female" for a daughter. The score on the Your line page and the Lineages page still said "100 × each spawn's fitness against the average spawner". That reads as one yardstick for both sexes, which is no longer how the game counts.
- **How found:** the Wild lives played on the grounds; reading each recap page.
- **Fix:** "100 × each spawn's young against an average fish of its sex" (`scoreSum` in `src/ui/lineageView.ts`). The numbers are unchanged.
- **Tests:** unit (the words and the sums); smoke (the Your line page).

### 2. The life map said a male "Spawned: 2,100 eggs" (fixed)

- **What:** on a male's recap the route map's note at the nest read "Spawned: 2,100 eggs", as if he had laid them. The stats above it say "Eggs fertilized".
- **How found:** the Wild male's Your life page.
- **Fix:** "Spawned: 2,100 eggs fertilized" for a male; a female's note is unchanged (`layoutLifeMap` in `src/ui/lifeMap.ts`). The longer note fits in the map.
- **Tests:** unit (both sexes); smoke (the note on the recap fits inside the map). Shot: `docs/gallery/bughunt7-recap-male.png`.

### 3. In a warm year, "Cooler water in the deep pool" came at sea (fixed)

- **What:** four seconds into the return of a warm year, while the fish was still following the magnetic track at sea, the caption said "Cooler water in the deep pool. Rest near the bottom, then push on." There is no pool at sea. The line is said once a life, so it was then spent: the fish heard nothing when it later reached a real cool pool in the river.
- **How found:** the Field guide first life (a warm year), reading the return's captions.
- **Cause:** `stepWater` (`src/sim/stages/returnWater.ts`) says the refuge line wherever the water is a refuge by temperature. At sea, before the coast, the water is simply the cool sea, which counts.
- **Fix:** the refuge lines (pool, seep, the lake's deep water) only come once the fish is past the coast. Heat stress itself is unchanged.
- **Determinism:** no hash moved (the return's case is an ordinary year, where no refuge line is said).
- **Test:** unit: a warm year at sea says nothing; a seep up the river still says its line, once.

### 4. On the grounds, "You will spawn with the winner" showed after the eggs were laid (fixed)

- **What:** a female's two males began to fight beside her redd ("Two males fight beside your redd. You will spawn with the winner.") while a rival female's warning was on screen. The line waited in the caption queue, the fight ended and she spawned, and only then did it show and get read aloud, telling her she would spawn later.
- **How found:** the Field guide first life, read-aloud on.
- **Cause:** the caption queue drops a waiting line when a newer one makes it untrue (`SUPERSEDES`, added for Running dry), but no rule covered spawning. And on Field guide the line that comes next ("Now cover the eggs") is the guide's own step, so it never reached the queue at all.
- **Fix:** laying the eggs (`spawn.femaleSpawned`, then `spawn.bury`) drops "The redd is dug. Stay over it and wait for a male", "no male is beside it", "A male has joined you" and the fight line; a male who has fertilized her eggs drops "She is ready to spawn. Get beside her, now." A line the Field guide's step already says still drops the lines it makes untrue (`CaptionQueue.supersede`, called from `Messages.caption` for covered lines).
- **Test:** unit: the queue drops the waiting lines and cuts one on screen; the new rules name real captions.

### 5. STAGES.md said Wild gives three siblings (fixed)

- **What:** `docs/STAGES.md` still said Wild gives 3 siblings and that the only mid-stage checkpoint is past the nets. The game has given 2 since 2 Dec, and there are checkpoints in the lake, the estuary, at sea, past the falls and at the lake on the way home. `docs/DESIGN.md` was already right (3 lives on Wild). The setup page reads the number from params.json.
- **How found:** checking every place that names the sibling count.

## Logged, not changed

- **The debug panel's "Kill fish" always kills by exhaustion,** so its death line ("Returning salmon do not eat, and this one ran out of stored energy before reaching home") shows in any stage. Only the playtest panel and test scripts use it; in play, exhaustion happens only on the return and in Running dry.
- **A stray's name can repeat the extinct line's:** "A stray from this river" names the stray with no used names, so the new line's first fish can share a name with a fish of the line it replaces (seen: "Marsh"). The two lines are kept apart everywhere, so it only reads oddly on the Lineages page. **Fixed 5 Dec (coordinator):** the stray's naming screen is given every name the line used (`namesTaken` in `src/sim/lineage.ts`, `tests/unit/strayName.test.ts`).
- **Lines shown twice:** a line cut by a warning comes back if it was barely seen (`requeueUnderMs`): "The flood passes…", "The river mouth…" and the smolt run's imprint line each showed twice. This is the queue's design; read-aloud says each once.
- **Known from earlier hunts, unchanged:** a sibling resumed above the falls drifts back to the lip if left idle (x 171 to 159.6 in 6 s); Running dry's journal entry is filed under "The return". The post-spawn sequence runs in its fast mode under Playwright (`navigator.webdriver`), so its lines were read one over the other in the logs; real players get the full timings.

## Looked at and found sound

- **Wild with two siblings:** the death screen counts down "2 siblings left", "1 sibling left", then the line ends. The extinction screen's pages, "A stray from this river" (in the session and from the title after a reload), and the new line's family tree ("Founded by a stray after the Lichen line died out here") were right. The setup page says "Two siblings".
- **Male and female scores in real play:** large males 0.60× ("fewer young than an average male", 1,251 eggs fertilized = a 0.357 share of 3,500 over the 0.6 yardstick) and 0.98× ("about as many young as an average male"); females 0.62×, 1.11× and 1.36×. The lineage score added up on every recap (100 per spawn plus 100 × the capped fitness). Offspring cards read sensibly for sons and daughters.
- **Running dry between lives:** the save was byte for byte the same after the challenge, the play log untouched, and the only journal entry gained was the challenge's own. The params came back to Wild, nothing of the challenge's HUD showed at the title, and Continue opened the right card (the fry, or the offspring choice after a reload). Quitting from the challenge's pause menu, and playing it with the line extinct and then taking the stray, were the same. No captions crossed over either way.
- **Resumes after the Wild changes:** every checkpoint as a sibling and after a reload: the right card and place line, the title's backdrop at the line's place, no blank frame on Continue, no page errors.
- **Saves:** every edge case of bug hunt 6 behaved as it left them.
- **Read-aloud:** no line spoken over another in any run; no page errors or console errors in any run.
