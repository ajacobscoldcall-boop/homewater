# Wild from the screen, round seven: a female to the gravel

An AI playtester played the built game (`a8131ac`) from the screen only, through `tests/aiplay/session.mjs` (port 4306, `?quality=low`, keyboard only, default settings except Wild and a female). The aim was a Wild female who digs a redd, spawns, covers the eggs, guards and tries "let the season pass". The game was learned from the screen. No `docs/` or `src/` file was opened. One caveat: the session environment loaded the project handbook into the playtester's context at the start, so this is not a fully naive reading. It was not used to steer play, and every claim below comes from the screen.

Small reactive helper scripts in `scratch/wg7/` (untracked) read only what the harness printed: caption, chips, ring percentages, marker labels and screen positions. Some of them steered toward marks and held keys. Where a script, not the game, caused a death, this report says so.

Play log: `docs/aiplay/playlogs/wg7.json`, exported with the game's own button. The harness did not catch the download, so a short Playwright script on the same profile clicked **Export play log**. Screenshots are `docs/gallery/aiplay-wildgamer7-NN-*.png`.

## How far I got

- **First full attempt from the egg (no jumps), the Tundra line.** Three fish (Tundra, Glacier, Heron) died in the egg, the lake and on the smolt run. The game then offered **"A stray from this river"**, a Wild stray adult that starts at the coast. Cobble got through the nets, the home river, two bears, the rapids and the falls (on the first leap) to the fork. She died of exhaustion there. Her sibling Kelp resumed above the falls with 60% fat. Kelp drifted back over the falls, then stuck on a shallow bank with the fish out of view (see problem 3). I abandoned Kelp alive with 12% fat.
- **Debug jumps (allowed after the first attempt died).** I restarted the harness with `debug=1`, founded new Wild female lines and used the panel's **spawn** and **return** buttons:
  - **Cotton line, jumped to the grounds.** All three fish died to bears there. Two of them had laid eggs, and one had covered them.
  - **Loon, jumped to the grounds, spawned.** She dug at "best gravel · busy", spawned, covered the eggs and pressed R to let the season pass. Recap: **"Loon spawned"**, "3,639 eggs laid. Young left in the gravel: about as many young as an average female (0.95×)", "Redd quality 100%, eggs covered 100%, dug into 13 times".
  - **Harrow, Loon's daughter (generation 2), jumped to the return.** She passed the nets and two bears and was taken by a third bear in the home river. Her sibling Alder resumed at the home river's mouth with 76% fat and reached the plunge pool. When I stopped at 8:12 ET, Alder was still alive with 32% fat and had not cleared the falls.
- **Never reached:** the home lake crossing and its wait for the spawning colours.

## Every death

The clock is game time from the harness (`clock`). Fault means who caused the death: me (or my script), the game, or both (shared).

| # | Fish | Stage | Turn / clock | Cause (screen) | Fault | Evidence |
|---|---|---|---|---|---|---|
| 1 | Tundra | Egg | t126, 60.8 s | "Washed out. A surge of water tore the alevin from the gravel." | **Me (script).** The chip said "turn right (D)" from 57.4 s. My loop held C and did not turn. The `hold` ring went 74%, then 40% "(critical)", then 5% in about 2 s. The caption "The current is working you loose…" came only at 40%. A fast drop, but the chip warned in time. | 124–126 |
| 2 | Glacier | Fry, first lake day | t377, 164 s (about 57 s into the fry) | "Taken by a merganser" | **Shared.** I dove as the chip said. It read "deep enough for the bird". Half a second later, with no input, it read "too shallow here: out to the deep water mark, then dive". The "deep water · swim out" mark was drawn **above** the fish on screen (the fish lay on the bed). The merganser mark, labelled "behind · on your right", sat at top centre. I could not tell which way was out. | `…-01-merganser-marks` (t376) |
| 3 | Heron | Smolt run, about 17 s in | t797, 376.7 s | Merganser; "The Tundra line ends" | **Shared.** The char at the outlet, then a bird, then the merganser came within about 5 s. The merganser's mark showed about 1 s before its caption, because the bird's line held the caption box. A "against the bank: turn left (A)" chip came between them. I burst "past it downstream", but as the fish turned, the camera swung and the merganser jumped from one side of the screen to the other (t795 and t796). I never knew which way downstream was. | t795, t796 |
| 4 | Cobble (stray adult) | Return, at the fork | t1197, 522.8 s | "Exhausted. Returning salmon do not eat…" | **Mostly me, partly the game.** Fat went from 100% to 0 in about 140 s of game time. I wasted much of it circling in the rapids: the low chase camera is side-on, so the middle of the screen is not ahead, and my steering misread marks. The game added to it: the camera sat **in front of** the fish in the rapids, so it swam back toward the camera while I thought it went upstream (`…-03`). The "upstream" mark came and went. The bear's "go now" mark led back downstream. | `…-03-rapids-camera-in-front` |
| 5 | Cotton (jump) | Grounds, after spawning and covering | t1618, 67 s | "Taken by a bear"; "A sibling carries on…" | **Game.** "Eggs covered. Guard on, or let the season pass (R)" came while "BEAR · BEHIND · ON YOUR RIGHT" was on screen (`…-06`). I pressed R and the next frame was the bear's death beat (`…-07`). The death screen then sent a sibling as if she had not spawned (`…-08`). | `…-06`, `…-07`, `…-08` |
| 6 | Lupine | Grounds, eggs laid, covering | t1711, 103 s | Bear | **Shared.** The caption box showed the char line ("A char is after the loose eggs. Face it and charge it off…"). A yellow BEAR ring sat on my own fish with no clock and no bear line (`…-09`). Holding E to cover, she was taken. | `…-09-bear-mark-on-fish-no-clock` |
| 7 | Heron (Cotton line) | Grounds, digging at "best gravel · busy" | t1778, 128 s | Bear; "The Cotton line ends" | **Shared, mostly the game.** About 10 s after she reached the busy site, the BEAR ring sat on my fish again (`…-1776`), with no clock and no bear line. The caption box held the rival-female line. I turned and burst at the rival and died within 0.4 s. | t1776 |
| 8 | Harrow (jump to return) | Home river, below the falls | t2226, 276.8 s | Bear | **Shared.** The line read "A bear, and your fat is low: drop back out of its reach until it swipes". My script held S. The controls page calls S "Ease off (hold against the current)", so S held the fish **in** reach. The "out of reach · behind · turn right (D)" mark was at the screen edge, and the bear's paws were in the water just above the fish (`…-05`). | `…-05-bear-drop-back` |

Kelp's run ended with no death: I abandoned her stuck at a bank. The play log records it as "unfinished".

Which lives started by a jump: Cotton, Lupine and Heron of the Cotton line, and Loon, started at the spawning grounds. Harrow started at the return. Alder resumed from Harrow's checkpoint. Tundra, Glacier, Heron (Tundra line), Cobble and Kelp were played without any jump. Cobble and Kelp were the game's own stray-adult offer.

## Top five problems, ranked by cost to a player

### 1. A female who laid and covered her eggs and then died "never spawned"

Cotton dug, spawned ("The male joins you over the redd. The eggs are laid and fertilized.") and covered ("The eggs are covered. Guard the redd…"). She was then taken by a bear the moment the season pass played out. The death screen said "A sibling carries on from the last checkpoint. After this one, one sibling left." (`…-08`). Lupine also laid eggs before a bear took her.

When the third fish died, the extinction screen read **"The whole brood died before any of them could spawn. Nothing of this line returns to the gravel."** (`…-10`). The play log marks this life `broodLost`.

For the player this erases the goal they achieved, and their siblings, in one line of text, and ends the line. On Wild, where bears on the grounds are the main danger, this is the costliest thing I met. On top of it, the pass was offered while a bear was marked stalking her (`…-06`). Pressing R killed her at once (`…-07`), with no "The season passes" card first.

### 2. The spawning grounds' bear: a mark on my own fish with no clock and no line

On the grounds a yellow **BEAR** ring repeatedly sat right on my own fish: t1645 at the quiet site, t1710 and t1776 at the busy site (`…-09`). It came with no countdown pie, unlike the river and lip bears, which have "bear: wait for its swipe NN%". The caption box was busy with "Another female wants this spot" or the char line, so no bear line came either.

I could not tell whether to stay on the redd (rivals, char) or leave (bear). Three of the four grounds deaths were bears within 10–15 s of such a mark. "A bear wades into the shallows. Bears take the biggest males first." was the only bear line, and it reassures a female. Choosing the busy site, which I read as the crowd sharing the bear, did not help Heron.

### 3. The camera in the river: in front of the fish, behind banks, straight down

In the home river the camera often put me in the wrong place:
- **In front of the fish in the rapids.** The fish faced the camera while "upstream" lay away from it. I turned and swam back downstream (`…-03`).
- **Behind a bank in the shallows.** Only an arc of the "you" ring showed at the top of the screen, and for 25 s of W against the bank no "stuck" chip or "upstream" mark appeared (`…-04`, t1464).
- **Straight down at the plunge-pool bed,** with the fish at the right edge (t2204).
- **On top of the fish,** cut off at a corner while holding C (t2475).
- **Lost when climbing:** the fish leaves the top of the frame in the lake (t490).

In the default low chase view the camera is side-on, so a mark in the middle of the screen is not ahead. That is how Kelp drifted back over the falls and how Cobble burned her fat. Pressing V for the high view helped on the grounds but rotated with every turn at the falls.

### 4. The river bear's words don't match the keys, and "(marked)" without a mark

"Drop back into the pool below, out of its reach" and "A bear, and your fat is low: drop back…" were the lines. The only backward key is S, labelled "Ease off (hold against the current)", and holding it keeps you in place. That is how Harrow died (`…-05`). I learned later that letting go of every key is how you drop back.

"A bear on the lip, just behind you. Swim on up and out of its reach (marked)." showed with no mark on screen (t1239). The same line stayed up for about 15 s after Kelp had drifted far below the falls.

The "go now · burst past the bear" mark sometimes said "behind · turn left" and led back downstream. With Cobble, following it took me over the falls the wrong way (t1227–1239).

### 5. Lake and smolt-run merganser cues contradict each other (two of the three deaths before the sea)

In the lake:
- The water chip flipped from "deep enough for the bird" to "too shallow here: out to the deep water mark, then dive" in half a second with no input.
- The "deep water · swim out" ring was drawn above the fish on screen.
- The merganser was labelled "behind · on your right" while it sat at the top centre (`…-01`).

On the smolt run, the bird and the merganser came about 3 s apart and the merganser's line arrived after its mark. "Burst past it downstream" cannot be followed when the camera swings sides as the fish turns (t795 and t796).

## Smaller points

- **Edge arrows point against their words.** Examples:
  - "LURE · ON YOUR LEFT" with a right-pointing triangle at top centre (t1124).
  - "BEAR · ON YOUR LEFT" with a right-pointing triangle at the bottom (t1532).
  - "TRACK · TURN RIGHT (D)" with an arrow pointing up-left (`…-12`).
- **The track mark's words flip every 1–2 s.** Over 25 s it said "turn right (D)" at x 37% and "turn left (A)" at x 28% in turn, so following it made a slalom.
- **Egg: conflicting chips.** While I lay against the stone for the sculpin ("keep still"), the chip said "turn left (A)" for about 4 s (t106–112). Then it changed to "against the stone: keep still".
- **Egg: an early "critical".** The yolk ring read "critical" from 14%, though nothing could be done until "The yolk is nearly gone. Swim up (hold Space)" at 9%.
- **Fry: bars that did not move.**
  - The "growth" bar stayed empty while I swam through gold swarms on the first day.
  - "home scent" did not move while I lingered 20 s among the plume specks ("Linger in it to remember home").
  - On Wild no food is marked. By dawn I saw no gold swarm anywhere, and by winter growth read 0.
- **Fry: a mistimed warm-water line.** "Warm water burns through what you have eaten. The cold deep costs less." came while the depth bar was full.
- **Grounds: a late site line.** "Two sites: the best gravel among other redds, or finer gravel alone…" came about 8 s **after** I had started digging at one of them.
- **Grounds: no dig progress.** The only sign of progress was "The redd is ready, but no male is beside it yet."
- **Grounds: medium or fine gravel?** The objective says "dig on medium gravel", but the quiet site is labelled "fine gravel". Digging there worked: Cotton spawned there.
- **Grounds: being over the redd is hard to read.** "A male is beside your redd, but you are not over it" showed while the "your redd" mark had gone and the fish sat between the ring's arcs (t1573).
- **Grounds: charges never landed.** Charging rivals as told missed every time: "Too far to reach. Let it come close, then burst". Then "Driven off." appeared with no visible cause.
- **Grounds: no "The season passes" card.** When Loon pressed R, the first card visible 0.3 s later was "Spent, she guards the redd…". The harness step may have hidden it.
- **The setup page resets difficulty.** Every **New lineage** set it back to Field guide, so a Wild player must choose Wild each time.
- **Smolt run: the char at the lens.** At the outlet, the char's body filled the whole frame between the camera and the fish (`…-02`).
- **The leap: no reason given.** Holding burst into the rock face at about 30% depth gave no leap and no reason (t2407). The leap line does say "near the surface".

## What felt fair and clear

- **Egg pocket and sculpin.** "Crawl (W) to where the flecks move", and for the sculpin the "stone · hide" ring plus "against the stone: keep still". Both worked the first time, and the sculpin left ("The sculpin moves off over the stones.").
- **Dolly Varden in the lake.** "weeds · behind · turn right (D)" plus a burst got me "Hidden in the weeds. The Dolly Varden loses interest." twice.
- **Nets.** Following the GAP ring got through the nets every time (Cobble and Harrow): "Past the nets."
- **The first falls leap.** "run from here", then "leap here", then the "leap now: bear resting" ring filling to "100% (ready)", then "Over the falls!" Cobble cleared it on the first try.
- **River bears with a clock.** "go now · burst past the bear" with its pie, and the lip bear's "bear: wait for its swipe NN%" ring, were clear when they showed.
- **The fork.** "Home is up the left-hand branch as you face upstream: follow the HOME mark." was clear, even for a stray.
- **The extinction screen's offer.** The stray adult ("On Wild the stray is an adult, in from the sea…") was clear and a good way to keep playing.
- **The spawning recap.** "Loon spawned", eggs laid, 0.95×, "dug into 13 times" and the life map read well.
- **The season pass, when no bear was marked.** It worked as promised: one key, a calm end card and the recap.
