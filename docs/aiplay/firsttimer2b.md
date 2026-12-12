# A first-time player, played by an AI: round two (12 Dec)

> A second, independent first-timer round-two playtest that ran at the same time as `firsttimer2.md` (port 4450); its shots are renamed `aiplay-firsttimer2b-*`.

The second screen-only playtest of a whole first life, after the fixes that followed the first round
(`docs/aiplay/firsttimer.md`). As before the player sees only the screenshot, the visible text and the keys it presses,
through the turn-based harness in `tests/aiplay/` (README there): the game's clock stands still between turns. No
simulation state was read, and I did not read the game's source or the fix notes before or while playing.

Setup: build of `claude/inspiring-heisenberg-gza4er` at `b051c14`, `?quality=low`, 1280x720, Chromium with software GL,
a fresh browser (content warning shown), **New lineage**, Field guide, quick start, female, small creek, healthy river,
the guide on, all defaults. Keyboard only, no mouse steering. Turns of 0.3-2 s of game time (a few long waits of 30-60 s).
About 4,750 turns.

Turn numbers below are the screenshots of that session (`tests/aiplay/out/ft2/<turn>.png`, local and git-ignored). The
harness session was restarted once (turn 1140, after a tool crash); the save carried over through **Continue** and the
game clock restarts there, so clock times are given per fish. Twelve telling shots are in
`docs/gallery/aiplay-firsttimer2b-*.png`.

Method, as in round one: for long stretches I scripted my own reactions from what the screen said (for example "while
the guide or the flow chip says *turn left (A)*, hold A with C"; "steer toward the marker labelled *food*, *gap* or
*track*"; "when a seal's mark turns red, burst"; "look for pale specks and swim at them"), and looked at the screenshots
whenever something changed. Some deaths below are my scripts' fault, and I say so where they are.

## How far I got

I did not finish a life. Two broods went: the first lineage's brood ended in the estuary (the whole brood gone, "a stray
has found its way into yours"), and the stray's brood reached the nursery lake on the way home, with the spawning colours
on, three times, and never found the home stream; the last of them died exhausted in the lake, the whole brood was gone
again, and a second stray started generation 3 at the egg (with the guide still on). I never reached the spawning
grounds, the recap or the choice of offspring.

| Stage | Fish | Game time (about) | Outcome |
|---|---|---|---|
| Egg and alevin, first lineage | Tern, Thistle, Juniper, Birch | 106 s, 50 s, 53 s, 106 s | Tern and Juniper washed out (both partly my fault), Thistle taken by the sculpin, Birch emerged |
| Fry in the lake | Birch | 212 s | 5/5 eaten, through two lake days, a Dolly Varden and a merganser, winter, left after one year |
| Smolt run | Birch, Sable, Brook | 108 s, 14 s, 55 s | all three reached the estuary; seal, gull, seal: **whole brood gone** |
| Egg and alevin, the stray (generation 2, still guided) | Alder | 41 s | emerged |
| Fry in the lake | Alder, Loon, Marsh | 11 s, 68 s, 227 s | two taken by Dolly Varden early on; Marsh fed, wintered, left after one year |
| Smolt run | Marsh | 83 s | reached the sea ("Hunters took 26 of the 40 smolts") |
| Ocean years | Marsh | 154 s | 2 years at sea, no attack landed, 2/5 eaten |
| The return: coast, nets, river, falls | Marsh | 221 s | track and nets passed first try, falls cleared on the first leap; exhausted after two detours up the wrong branch |
| The return: above the falls and the lake | Glacier, Tamarack, Cobble | 125 s, 490 s, 505 s | colours came on each time; nobody found home in the lake (a bear, then exhausted twice): **whole brood gone**, a second stray starts generation 3 |

Game time: about 10 minutes for the first brood (egg to its end in the estuary), and about 13 minutes for the stray's
brood from Begin to the first fish ready in the lake (with three deaths on the way), then about 17 more minutes of
searching the lake with three fish.

## Running log

### Title and setup
- **t1-4.** Setup now puts Difficulty first and repeats every choice beside Next ("Field guide · quick start · female ·
  small creek · healthy river"). I could see what I was getting without scrolling. Good.
- **t4 (stage card).** The objective is on the card and above the map ("Face into the current (A/D or the mouse) …
  When the yolk is nearly used, swim up (Space)"), with "The Field guide box will take you through it one step at a
  time". The map still ends "sea year 2?" with a question mark.

### Egg and alevin
- **t7-31.** The guide's facing line now says *which* key: "not facing upstream yet: turn left (A)". A 0.4-0.8 s tap was
  always enough. The flow chip by the yolk ring says the same. This was the single biggest problem of round one and it
  is gone: I lived through every flood swing from then on by doing exactly what the line said (t32-60, t479-511,
  t1652-1696).
- **t11-14.** "Where the flecks have stopped … Crawl (W) out to where they move." Crawling W for 3 s brought oxygen back.
- **t20-25.** The sculpin is marked ("sculpin" ring over it) as soon as the step appears; holding C kept Tern safe. With
  Thistle (t212-247) my script held C without going to a stone and she was taken: the step says "close against a big
  stone", and from the low camera I could not tell which shapes were "big stones" or whether I was close against one.
- **t29-31.** "The current is working you loose" now appears together with the flood step and the facing line; no more
  crawl-versus-sink contradiction.
- **t82-115 (silt).** The silt step came after "The flood passes" this time. "Head (W) for a big stone with a bright
  stream of flecks beside it, and get into the stream at its height" was the hardest egg instruction: oxygen fell to
  19% while I crawled about, and I only recovered by luck (t110-115). I never saw a "bright stream" I could aim at.
- **t116-118.** Step 8 "Now swim straight up (hold Space)" appeared while the flow chip beside it said "turn right (D)"
  (`aiplay-firsttimer2b-01-egg-swim-up-vs-turn.png`). I paused for 2 s to read both and Tern was washed out. My fault for
  idling, but two instructions disagreed at the very moment the stage ends.
- **Juniper (t340-353).** Through the sculpin and into the start of the flood my scripted 1.5 s turns held C only, while
  the chip said "turn right (D)"; washed out. My fault.
- **Birch (t359-603).** Same reactions as Tern, but answering the chip at once: through pocket, sculpin, flood and silt,
  emerged at about 106 s. "The flood passes. It took 8 of the 12 alevin hatched around you." Steps 7 and 8 showed.

### Fry in the lake (Birch)
- **t605-611.** The onboarding (swim and turn, dive and rise, burst) took 6 s of game time. "Now a burst (Shift): a quick
  dash. Keep it short …" is a good line.
- **t612-700. Feeding.** A **food** marker points at the nearest plankton swarm and the swarms glow gold
  (`t636`, `t663`). That is a great change: I could find food. It still took me about 90 s and many turns to get the
  first bite, because the marker sits mostly at the screen's edge (off screen), and the camera tips to the bed or the
  sky when the fry dives or rises, so the swarm leaves the picture whenever I change depth (t628, t640, t650, t656).
  The high view (V) did not help: it looks straight down at the bed. The guide reached 5/5 eaten at t976.
- **t678-703. Dolly Varden.** Marked, with a **weeds** ring; a burst toward the weeds and "Hidden in the weeds. The Dolly
  Varden loses interest." Then "Well read. Food in the open is worth having …". Clear.
- **t754-768. Merganser.** A chip by the rings now says "too shallow here: out to the deep water mark, then dive", and a
  **deep water** ring shows where (`aiplay-firsttimer2b-02-fry-merganser-chip.png`). I followed it and the chip changed to
  "the bird can reach you: dive", then the merganser gave up. This is fixed.
- **t979-1054.** The lake-days step shows "dusk, grown 39% of a good summer". Then winter: "Stop swimming and rest";
  energy 55 → 100% while still. Spring: the choice to leave or stay is clear; I swam on and left after one year.

### Smolt run (Birch, then two siblings)
- **t1088-1137.** "Keep a few other smolts close"; "If a char closes in, burst on downstream (Shift); let go once it is
  past" (a short burst worked); the river split step; a bird ("bird · dive": held C, worked); a merganser ("merganser ·
  burst past": a 0.5 s burst, "Close. Back into the thick of the school"). Every mark carried what to do. Big improvement.
- **t1139-1415. Estuary.** Holding S in brackish water fills the salt ring as the guide says (42 → 100% in about 45 s),
  but the seals keep coming the whole time. "A seal in the deep. It lunges straight as the ring on its mark runs out:
  burst across its path (Shift)". Twice the seal's mark sat at the left edge of the screen as an arrow, turning red, and
  I could not tell where "across its path" was relative to an off-screen arrow
  (`aiplay-firsttimer2b-05-estuary-seal-offscreen.png`). Birch was taken by a seal at t1416 with the salt ring full,
  Sable by a gull 14 s into her try (my script held burst for 4 s past a seal, energy 86 → 8%, and she lost the school:
my fault), Brook by a seal after two
  bursts across on red (t1594). **Whole brood gone** in the estuary.
- Three smolts reached the estuary and none got out of it.

### The stray's line
- **t1596-1600.** "Continue as the stray" → generation 2, and **the Field guide stayed on** (it was dropped in round one).
  The stray's nest was the short one (flood plus one other): 41 s, emerged first try.
- **t1703-1731 (Alder).** On the guided lake start, after the three onboarding lessons and while the feeding step pointed
  me at food, a Dolly Varden came at once (marked about 4 s into the feeding step) and took Alder 11 s after the stage
  began (`aiplay-firsttimer2b-03-fry-dolly-varden-early.png`). A first life seemed to get a grace period for this; the
  stray, although guided, did not.
- **t1734-1952 (Loon).** Fed once, escaped a Dolly Varden into the weeds and a merganser into the deep, then taken by a
  Dolly Varden 68 s in while swimming toward the weeds ring.
- **t1995.** One frame of solid dark teal with nothing drawn, after rising out of the weed bed toward a swarm
  (`aiplay-firsttimer2b-04-fry-blank-frame.png`); the next frames were normal. Probably the camera passing the surface.
- **Marsh (t1956-2279).** Got 4/5 by following the food marker, grew to "95% of a good summer" by the end of the lake
  days, rested through winter, left.
- **Smolt run (t2281-2487).** Char, bird, merganser, the river mouth, then the estuary: I held in brackish water to a
  full ring, burst across a seal when its mark turned red (twice), reached the open sea: "Hunters took 26 of the 40
  smolts that left the lake beside you."

### Ocean years (Marsh, t2489-2996)
- The **thick food** and **thin food** marks, a glow on each patch and "seal passing", "orca passing", "shark passing"
  marks with a caption for each (`aiplay-firsttimer2b-06-sea-patches-marked.png`). The decision is now visible.
- Reaching a patch was still hard: the marks jump to the screen edges when the patch is behind or below, my turns
  overshot, and I ate only 2 of 5 in two years. The guide stayed on step 1 of 4 ("Feed: swim through the swarm of
  food. 0/5 eaten") the whole time at sea, so its later steps never showed.
- No hunter attacked; the seasons and their captions came about every 20 s. It was not empty, as in round one.

### The return (Marsh, t2997-3434)
- **t2999-3029. Track and nets.** The track is a run of blue glows ahead of the fish; I could follow it at a steady swim.
  When I lost it a **track** arrow showed at the edge. At the nets: a caption ("Nets ahead, down to the bed. Find a gap
  between two white buoys and swim straight through"), a guide step, and a green **gap** ring on the gap
  (`aiplay-firsttimer2b-07-return-net-gap.png`). Through first try. Round one's two worst problems are fixed.
- **t3046-3123.** The right river mouth ("Fresh water ahead. The smell of home comes through clearly"), a bear at the
  bank (held deep until it had gone), an angler's lure ("Give it a wide berth"), the rapids.
- **t3123-3218. Rapids.** About 100 turns stuck among boulders: the camera sat behind a boulder with the fish out of
  sight (`aiplay-firsttimer2b-08-rapids-camera-behind-boulder.png`), and the practice-ledge step ("hop the low ledge by
  the bank") never told me where the ledge was. It passed when I burst at the pool.
- **t3220-3228. Falls.** "From the foot of the pool, swim at them just under the surface and hold burst (Shift)": the
  **leap** ring read 100% (ready) and the first leap cleared ("Over the falls!") (`aiplay-firsttimer2b-09-falls-leap.png`).
  Fixed and satisfying.
- **t3238-3434. The fork and fat.** "The scent is fading. This branch is not home: back out and try the other." I went up
  the wrong branch, turned, and was sent wrong again at t3365: the two branches look alike from inside and nothing marks
  which I had tried. Meanwhile "A bear at the bank again" came about ten times; the line says "or dash past fast
  (Shift)", and dashing is what drained the fat (100 → 0 in 220 s). Marsh died exhausted.
- **t3337, t3396.** Twice the camera was inside a fellow migrant: a huge pink fish face filled the screen
  (`aiplay-firsttimer2b-10-camera-inside-migrant.png`).

### The lake (Glacier, Tamarack, Cobble)
- The sibling card says where she starts ("Above the falls, on up the home river"; later "Out of the river and into the
  lake, close to home"). Good.
- **Waiting for the colours** works and reads well: rest deep and still and the **colours** ring fills in about 15 s,
  then "The spawning colours have come on. Ready: go home."
- **Then nothing points home.** The guide still says "Then follow the scent home"; there is no mark, no ring, no arrow,
  no line about which shore (`aiplay-firsttimer2b-11-lake-ready-no-way-home.png`). The scent shows as a few pale specks,
  scattered and far apart; with three fish over about 17 minutes of game time I never saw them form a line I could follow.
  I swam to the far shore twice, along shores, in circles; no line ever said "wrong stream" or "not this way" in the
  lake (only in the river).
- Near the shores the camera ends up in the bed, in rocks or above the water (`aiplay-firsttimer2b-12-lake-camera-in-rocks.png`),
  and twice a turn on the spot took me back down the inlet trough into the river without my noticing (a lure and a
  bear told me where I was).
- Glacier was taken by a bear at the lake's inlet after my reflex scripts burst past it again and again; Tamarack ran
  out of fat after 8 minutes of searching; Cobble the same after another 8, and the whole brood was gone again.

## Ranked problems (worst first)

1. **After the colours come on, nothing leads home across the lake.**
   Expected: once "Ready: go home", something I can follow: a trail of scent that thickens toward home, a mark on the
   right stream, or a line when I am heading the wrong way.
   What happened: a few scattered pale specks, no mark, no direction; three fish with full colours wandered the lake
   until bears or exhaustion took them. This is now the wall that ends a first life.
   Suggestion: on Field guide show a soft **home** ring or edge arrow (like the track and the gap) once ready; make the
   plume a visible band of specks that grows denser toward home; say "the scent is stronger this way" / "not this
   shore" as in the river; have the guide's lake step point at the plume.

2. **The estuary is a long wait under seals.**
   Expected: holding in brackish water to be safe enough while the ring fills.
   What happened: 45 s of holding with a seal mark coming back every few seconds; three of the four smolts that reached
   the estuary died there (two seals and a gull, the gull partly my fault). With the seal's mark at the screen edge as an arrow, "burst across its path"
   could not be read.
   Suggestion: fewer seals while the fish holds in the brackish band on Field guide, or a place to hold that they avoid;
   for an off-screen seal, say which way to burst ("burst to your right") or draw its path.

3. **The camera inside things.** Behind boulders in the rapids for 100 turns, inside fellow migrants (a fish face fills
   the screen), in the bed and rocks along the lake's shores, a blank frame in the fry's weed bed. In the lake this
   alone loses you.
   Suggestion: give migrants and boulders the same see-through or push-away the plants and hunters have; keep the camera
   in open water along shores.

4. **Bursting is what the bear lines ask for, and it spends the fat you need.** "Dash past fast (Shift)" comes about ten
   times on the way up the home river; Marsh used most of her fat on bears and detours and died exhausted short of the
   lake. Suggestion: say "wait in deeper water" first and only offer the dash when waiting won't do, and show how much a
   dash costs (the fat ring could flash on each burst).

5. **The fork and the branches.** "This branch is not home: back out and try the other" came twice for the same branch.
   Nothing marks which branch I had tried, and from the low camera they look the same. Suggestion: a mark at the fork
   ("tried") or a scent line on the home branch.

6. **The stray's guided fry gets no grace.** With the Field guide kept on for the stray, Alder was taken by a Dolly
   Varden 11 s into the lake while the guide was sending her to food. Suggestion: give a guided life the first life's
   lesson timing.

7. **Feeding is findable but fiddly.** The food marker and the gold glow are a big help, but the marker sits at the
   screen's edge most of the time and the camera still tips to bed or sky on every dive or rise, so a swarm leaves the
   picture. At sea I ate 2 of 5 in two years and the guide's sea steps 2-4 never showed. Suggestion: let the guide's
   feeding step move on after a while; keep the camera level while changing depth.

8. **Instructions that pull apart at the end of the egg stage.** "Now swim straight up (hold Space)" with the flow chip
   still saying "turn right (D)"; the silt step's "bright stream of flecks" I could not see.

9. **Smaller things.**
   - The sculpin's "close against a big stone" is hard to judge from the low camera.
   - The rapids' practice ledge is never shown.
   - The stage map still says "sea year 2?".
   - "You've left the school" comes when I only held W.

## What worked well

- The egg's turn direction ("turn left (A)") on the guide and the chip: no flood death once I answered it.
- The fry's food marker and gold glow, the merganser chip and **deep water** ring, the **weeds** ring for a Dolly Varden.
- Every smolt-run mark says what to do ("bird · dive", "merganser · burst past", "char · burst on").
- Thick and thin food marked at sea, hunters seen passing.
- The return's track glows, the **gap** ring and the nets caption; the falls' leap ring and a first-try leap.
- Resting deep for the colours, with the ring.
- The guide kept on for the stray; sibling cards that say where the sibling starts; setup that shows every choice.

## Compared with round one

Round one's ranked problems:

| Round one | Now |
|---|---|
| 1. The magnetic track cannot be kept by eye | **Gone.** A run of glows ahead, an edge arrow when lost. |
| 2. Gillnets kill a player who follows the track | **Gone.** Caption, guide step and a gap ring; through first try. |
| 3. The egg flood is a coin toss | **Gone.** "Turn left (A)" / "turn right (D)" on the guide and the chip. |
| 4. The fry's feeding is invisible; the camera fights | **Mostly gone.** Food is marked and glows; the camera still tips with depth. |
| 5. Mergansers kill without saying where "deep" is | **Gone.** Chip and deep-water ring. |
| 6. Holding burst is a trap | **Better.** Lines say how long; the bear lines now push bursts on the way up river (problem 4). |
| 7. The camera hides the fish | **Remains, moved.** Not at the egg's stones now; in the rapids, migrants and the lake's shores. |
| 8. Losing the Field guide too early | **Gone.** The stray kept the guide (but not the first life's fry grace, problem 6). |
| 9. Instructions that contradict or come at the wrong time | **Mostly gone.** One clash left at the egg's last step. |
| 10. The ocean is long and empty | **Gone.** Patches, passing hunters and captions; feeding still fiddly. |
| 11. Smaller things | Objective on the card, setup readable, markers off the guide box; "sea year 2?" remains. |

New in round two: the lake has become the wall (no way home once ready), the estuary holds the player under seals for
45 s, and the home river's bear lines and the fork use up the fat. The first round never got this far; this one reached
the lake four times with three fish ready to go home.

## Harness notes

- The session ended once mid-run; restarting with the same output folder and **Continue** resumed the life at the
  stage's start (the smolt run), as a player reloading would.
- Long single turns are slow under software GL (a 60 s turn takes about four minutes of wall time).
- No game code was changed.
