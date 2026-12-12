# A skilled player on Wild, second round (12 Dec)

The second Wild playtest with the turn-based harness in `tests/aiplay/` (README there), a day after `wildgamer.md`. Same
person: an experienced action-game player who skips tutorials, picks **Wild**, turns the Field guide off and plays to
win. I saw only the screenshot and the visible text, the game clock stood still between turns, and I read no simulation
state, no game source and none of the `fixes-*.md` notes before playing. (One exception, outside play: I looked up the
`data-opt` attribute of the Settings toggle so the harness could click the right "Off" button.)

Setup: build of `claude/inspiring-heisenberg-gza4er` at `b051c14`, `?quality=low`, 1280x720, Chromium with software
GL, a fresh browser on port 4464. **New lineage**: Unflinching, **Wild**, quick start, **female** (so the redd site and
the season pass would be mine to choose), **river** home, healthy river. In the first pause I turned **Field guide
steps** off (Settings, Gameplay). Turns of 0.2-3 s of game time; about 1,240 turns and about 17 minutes of game time
in about 85 minutes of work. Another agent was running the same task on port 4460 at the same time, so both sessions
ran on a shared, busy machine.

Turn numbers refer to the screenshots of that session (`tests/aiplay/out/w2/<turn>.png`, local and git-ignored). The
twelve most telling are copied to `docs/gallery/aiplay-wildgamer2-*.png`.

Method, as in round one: near predators one turn per decision (0.3-0.5 s); in quiet stretches I scripted reactions read
off the screen ("while the flow chip says *turn left (A)*, hold A with C"; "on a *bird · dive* marker, hold C"; "on a
*merganser · burst past* marker, burst for about a second, then stop") and looked at the screenshots whenever something
changed.

## How far I got

Further than round one, but no fish of mine reached the sea in real play. The first fish got through the egg, two lake
summers and the whole river run of the smolt stage, and died in the estuary; both siblings resumed at the estuary and
died there too, all three to seals. The line ended about 10 minutes of game time after Begin.

To judge the stages round one never reached, I then used the `?debug=1` stage jumps on two fresh Wild lines (a
skilled player can't be asked to replay the estuary until it works): the sea, the return's track and nets, and the
spawning grounds. Those fish had typical traits and the year's typical state, so the judgement below is of the stage,
not of a life that got there. The falls, the lake crossing, the season pass and the offspring choice I still could not
reach: every fish died before them.

| Line | Fish | Stage reached | How it died | Fish's time in play (about) |
|---|---|---|---|---|
| 1 Tarn (low water) | Tarn | Smolt run, estuary | Seal, after holding in brackish water to "salt ready 99%" as told | 9:00 |
| | Rowan | Smolt run, estuary (resumed there) | Seal, two warnings later; the marker sat as an edge arrow at the screen's edge | 1:05 |
| | Hazel | Smolt run, estuary (resumed there) | Seal: dodged one by its pie; the next stayed an edge arrow and took her after a guessed burst | 0:45 |
| 2 Fen (jump) | Fen | Ocean, first coastal summer | Seal from behind, 12 s into the stage, while swimming for the thick food | 0:12 |
| | Tern | Ocean (sibling), then return by jump | Gillnet, swimming toward the GAP arrow with the mesh between | 1:20 |
| | Rill | Return (sibling at the stage start) | Gillnet, the same way, after "You brush along the mesh and slide off it" | 0:20 |
| 3 Moss (jump) | Moss | Spawning | No spawn: lost the redd after charging a rival, the male never spawned, strength ran out | 2:10 |
| | Vetch | Spawning (sibling) | Stopped playing: could not get the fish to dig on the quiet site ("No gravel here", "Too fast") | 0:30 |

## Running log

### Setup (t1-t14)
- **t2-t7.** Setup reads well. "Wild: Harsher, closer to real odds. Two siblings." I picked female (for the site and
  the pass) and river.
- **t7.** The egg card's objective now includes the sculpin rule ("crawl to a big stone and keep still low against
  it"). Exactly what a skipper reads.
- **t9-t14.** Turning off the Field guide: the Gameplay tab has two Off/On rows in a column with no other cue than the
  label to their left; fine for a mouse, but for the harness both buttons are just "Off".

### Line 1: Tarn, Rowan, Hazel
- **t15-t33 (egg).** Hatch, then scent caption. Quiet and slow: the first 15 s have nothing to do.
- **t34-t43.** First flow shift: chip "turn right (D)", two turns of D, "into the flow". Clean.
- **t44-t53.** Pocket: "The water here has stopped. Crawl (W) to where the flecks move." W for 3 s, oxygen back. Clean.
- **t75-t90.** Sculpin. The caption now says "Crawl (W) to a big stone, get down (C) against it, keep still." I
  crawled forward-left to the nearest stone and held C. The marker hovered for 15 s, then "The sculpin moves off over
  the stones." The instruction works when followed. Fixed since round one.
- **t97-t124.** The flood. Chip left, right, left, "into the flow"; "The current is working you loose" twice while I
  was already turning. Lost 8 of 12 brood-mates, not me.
- **t128-t168.** Silt. "Get into the bright stream of flecks beside a big stone, at its height, and stay." I could see
  bright flecks near a stone (`aiplay-wildgamer2-01-egg-silt.png`), but getting into them took seven turns of crawl and
  turn by eye; oxygen fell to 21% and strength to 30% before it recovered. Survivable now, still the hardest read in
  the egg. 3 of 12 brood-mates left.
- **t178-t180.** "Swim up (hold Space)": out at 107 s of game time. Still long for a replay (see problem 7).
- **t183-t190 (fry).** Gold swarms at the start, energy filled, then "Early summer at the weed edge". I fed a little.
- **t242-t268.** Daylight, "Go down after its glow, out over the deep water." At t258 a merganser: caption, chip "the
  bird can reach you: dive", marker "merganser · dive deep" with a pie. I dived; two turns later "deep enough for the
  bird"; it left. Excellent, and it repeated round one's best moment.
- **t279-t290.** Dusk: gold swarms visible and reachable (`aiplay-wildgamer2-02-fry-gold-swarms-dusk.png`); the growth
  bar rose from near zero to about 40% in a few passes. Feeding is a real activity now.
- **t302-t393.** Night, dawn, a second day, winter (energy 52% to 100% resting), spring: "Follow the drifting specks to
  leave, or wait in the weeds to stay."
- **t394-t405.** I tried to leave: burst after the specks, ran energy to 8%, lost them, ended in the shallows with a
  blank, black-green screen (t404) and then "Staying another year." I had not meant to stay. The decision was made for
  me by where I happened to be while lost (problem 5).
- **t406-t468.** The second summer, idling deep: nothing happened for about two minutes of game time. No char came at
  all this life.
- **t471-t495 (smolt run).** The glow ring round the fish reads at once. Char at the outlet: marker "char · burst on"
  with a pie emptying; I burst as it got low; it missed; twice. Clean.
- **t506-t538.** "The river splits: fast and open ahead, or slow under the roots on your right." It came in a quiet
  moment, with no predator up. I took the fast channel on purpose ("The fast, open channel. Dive deep (C) when a shadow
  crosses."). Fixed since round one.
- **t539-t601.** Bird, merganser, bird, merganser, bird, in turn, never two at once. Each label says the move: "bird ·
  dive", "merganser · burst past" (`aiplay-wildgamer2-03-smolt-merganser-burst-past.png`). A burst visibly costs energy
  (100% to 83% in 0.5 s), so I know it happened. I survived all of them, once with "Close. Back into the thick of the
  school." This was the stage that ended every line in round one. It is now fair.
- **t602-t611.** First seal in the river: marker "seal · burst across". It came onto the screen at the top, *under the
  objective text*, with its red label drawn across the words (`aiplay-wildgamer2-04-seal-ring-under-objective.png`). I
  burst across; it passed.
- **t612-t663.** "Gulls, several at once. Watch every shadow." Two bird markers at a time for 25 s; holding C each time
  was enough.
- **t664-t693 (estuary).** "First light, and the estuary." Brackish water chip, salt ready 65%. The objective says "hold
  in the brackish water until you are ready for salt", so I held. A seal marker appeared at once as an **arrow at the top
  edge** (t672) and stayed an edge arrow for 10 s; edge arrows have no pie, so I could not see when it would lunge. At
  salt ready 99% (t693, `aiplay-wildgamer2-05-estuary-seal-arrow-before-strike.png`) the death beat: a seal's face
  filling the screen. Tarn dead after nine minutes of play.
- **t697-t808 (Rowan, resumed at the estuary edge, salt ready 47%).** The same place, the same wait. Seal one: the
  marker came on screen only when I turned the camera (V twice); I watched its pie, burst across as it ran low, and
  lived. Gulls. Seal two: again an edge arrow at the left edge, pinned at 6% across for 8 s whatever I did; I burst
  "across" three times on guesses and lived. Salt ready 100%, "Ready for the sea." Then I swam on toward the sea as the
  objective implies, and seal three, another edge arrow at the left, took me (t809).
- **t812-t855 (Hazel, the last fish).** The same water. Seal one: I turned until its ring was on screen (t823-t824),
  waited for the pie to run low, burst across for a second and let go: it missed. Seal two: an edge arrow at the left
  again, pinned for six turns; I burst on a guess, let go "once it is past" as the objective says, and two turns later
  the seal came on screen from the left with its ring red over its own head and took me
  (`aiplay-wildgamer2-06-seal-lunges-after-burst.png`). The line ends: three fish, three seals, all in the estuary
  (`aiplay-wildgamer2-07-line-ends-three-seals.png`).

### Line 2 (by debug jump): Fen, Tern, Rill
- **t869-t895 (Fen, ocean).** The card names the choice ("feed where the food is thick (hunters come there) or thin
  (safer)"). In play: "thick food" and "thin food" marks, and the caption "Hunters come where the food is thickest."
  Clear. A "seal passing" mark crossed at a distance. I headed for the thick food (I wanted to grow). Eight seconds
  later "A seal. Keep your distance; as it lunges, turn hard and burst (Shift)", marker at the lower right edge, and two
  turns later it filled the top of the screen from behind and took me
  (`aiplay-wildgamer2-08-sea-seal-from-behind.png`). Fair by the rules (I chose the thick patch), but the warning gave
  me two turns, and the camera never showed where it was coming from.
- **t902-t943 (Tern).** This time the thin patch. The marks swung around the screen as I turned and the thin patch's
  mark went off screen; when I got to where it had pointed there was nothing visible to eat on Low (t943). The seal
  passed and did not come back. I jumped on to the return.
- **t948-t966 (Tern, return).** "Here a blue shimmer ahead stands for that sense." The glows are clear, and a dashed
  **TRACK** ring appears the moment I drift off it. "The pull has faded" came after one 0.35 s turn: tight, but the ring
  shows the way back at once.
- **t965-t1021.** The nets. Before any caption I could see a net panel and the glows running through a gap in it
  (`aiplay-wildgamer2-09-net-gap-on-track.png`). The track leads through the gap. I drifted off the track, glanced along
  the mesh ("You brush along the mesh and slide off it. Swim into it head-on and it would catch you." Good.), then
  steered toward the green **GAP** edge arrow at the left. The mesh was between me and the gap; a red **NET** ring came
  up at the centre and the next turn was the death beat. Caught in a gillnet.
- **t1028-t1066 (Rill, last fish).** "Nets ahead, down to the bed. Find a gap between two white buoys." GAP ring ahead,
  NET ring when the mesh was close; I turned along it, glanced off it again, saw TRACK and GAP arrows at the bottom-left
  edge and turned left toward them, into the mesh (`aiplay-wildgamer2-10-turned-into-mesh.png`). Dead. Two fish, two
  nets, both by following the GAP arrow while the mesh lay between.

### Line 3 (by debug jump): Moss, Vetch
- **t1081 (Moss, spawning).** The site choice is clear at once: two rings on the bed, "best gravel · busy" and "fine
  gravel · quiet" (`aiplay-wildgamer2-11-redd-site-choice.png`). A skilled player takes the best gravel and fights for
  it. I did.
- **t1087.** "The warm river took its toll. Spawn without delay." The card had said "A cool year. Low water." (see
  bugs).
- **t1096-t1115.** On the busy site: "Too fast. Stop moving, then try again (hold E)", then "No gravel here" when I was
  plainly next to it, then digging worked: "Good gravel. In the game, it draws other females: expect to defend."
- **t1116-t1133.** "Another female wants this spot. Face her and charge with a burst." I turned to her marker and
  charged; "Too far to reach. Let it come close, then burst." By then I had left the redd and nothing on screen showed
  where it was: no mark for my own redd. Several turns to find the dark pit again (H showed "The redd is dug. Stay over
  it and wait for a male.").
- **t1134-t1207.** Holding still (S) near the pit, a big male beside me: "Driven off", "A rival dug into your redd"
  (seven times), "The redd is ready, but no male is beside it. Wait over it.", "The bear took the guarding male.",
  rival markers drawn on my own fish (t1170). Strength ran to 9% and the season ended: "No spawn. Spawning failed."
  I never saw the spawning act, the cover step or the season pass.
- **t1211-t1239 (Vetch).** The quiet site this time. The fish was drawn over the ring, and still "No gravel here. Find a
  gravel patch ... stop over it and dig" (`aiplay-wildgamer2-12-over-site-no-gravel-here.png`); the depth bar showed me
  high in the water. I dived; the current had carried me downstream past it. Swam back; "Too fast. Stop moving" while I
  held S (hold against the current) with E. I stopped there for time.

## Ranked problems (worst first)

1. **The estuary's seals end Wild lines now, as the merganser did.**
   Expected: the estuary to be the reward for the smolt run, with the same readable marks that made the river fair.
   What happened: all three fish of my one real line reached the estuary and all three died to seals there. The
   objective tells you to wait ("hold in the brackish water until you are ready for salt"), which keeps you there for
   30-40 s while seals cycle (five seal warnings for the three fish). The seal's mark was an edge arrow most of the time
   (at the top edge under the objective, or pinned at the left edge for 8-10 s), and an edge arrow has no pie, so the
   timing the caption asks for ("as the ring on its mark runs out") cannot be seen. Both times I turned the seal into
   view and burst on its pie, it missed; every death came from a seal I could only see as an arrow.
   Suggestion: keep the seal's pie on its edge arrow (or a small timer next to the arrow); frame the seal in view while it
   warns (the soft threat look the sea has); have it lunge at the end of its pie only, and say how far "across" is; or
   make the brackish hold shorter on Wild. As tuned, the advice "wait here" and "seals hunt here" pull against each other.

2. **A GAP arrow that leads into the mesh.**
   Expected: follow the green GAP mark and get through.
   What happened: twice the GAP and TRACK arrows sat at the screen edge pointing to a gap whose straight line ran
   through the net; turning toward them put the fish head-on into the mesh and killed it. Glancing off the mesh works and
   is well explained; the arrow then undoes it.
   Suggestion: when the mesh lies between the fish and the gap, point along the net (an arrow parallel to it, "swim along
   the net"), or show the NET ring earlier and keep it while the heading meets mesh. A second Wild death in 20 s on the
   same line is harsh.

3. **The spawning female's loop is hard to read.**
   Expected: dig, wait, spawn with the male beside me, cover, and decide about the season pass.
   What happened: "No gravel here" while visibly over the site (you must be down on the bed, which the line doesn't say);
   "Too fast. Stop moving" while holding S; the current carries her off her spot; after one charge at a rival nothing
   marks her own redd; rival markers sit on her own fish; a male beside her never spawned with her ("no male is beside
   it"); the season ended with no spawn. I never reached the cover step or the pass.
   Suggestion: a faint ring on her own redd once it is dug (like the site rings), "get down onto the gravel" in the no-
   gravel line when she is over a patch but high, a short "hold position" that really holds in this current, and a
   caption when a male is close but not counted as beside ("closer: he must be at your side").

4. **The sea's first hunter strikes from behind before you can see it.**
   Expected: a hunter I can watch and dodge, as the smolt run now allows.
   What happened: eight seconds after the seal's caption, with its mark at the lower right edge, it hit from behind and
   above. Two turns of warning. The camera looks ahead of the fish; the seal comes from where the camera doesn't look.
   Suggestion: the camera's threat look (or a brief wider view) while a sea hunter warns, and a pie on the edge arrow as
   in problem 1.

5. **A decision made by accident: staying a second year in the lake.**
   Expected: leaving to be a thing I do, staying a thing I choose.
   What happened: I chased the drifting specks, burst my energy to 8%, lost them, ended in the shallows with the screen
   a blank black-green (t404), and the game said "Staying another year." That cost about three minutes of game time and
   a summer with nothing in it (no char, no bird) before the smolt run.
   Suggestion: ask before deciding ("Stay another year? Wait in the weeds to stay, follow the specks to leave" with a
   short count), or keep the specks on screen as a mark, as food and track now are.

6. **Two warnings for the same instant in the river still stack visually.** The river's predators come one at a time
   now, but the marks drawn at the top of the screen fall under the objective text, so a red label is drawn across the
   instructions (`aiplay-wildgamer2-04-seal-ring-under-objective.png`). Suggestion: keep marks out of the objective's box
   as they are kept out of the Field guide's.

7. **The egg is still long to replay.** 107 s for a first life's nest, with 15 s of nothing at the start, and a later
   life's would be shorter, but on Wild a dead line restarts as a stray at the egg. Suggestion: as in round one, start a
   stray line nearer the action, or skip the hatch captions on a replay.

8. **"The pull has faded" is very quick.** One 0.35 s turn off the line and the warning comes. It's honest (the TRACK
   ring shows the way), but it fires so often that it becomes noise. Suggestion: a second of grace before the caption.

## Unfair deaths

- The three estuary seals (Tarn, Rowan, Hazel): each came from a seal shown only as an edge arrow, with no timing I
  could see. Problem 1.
- Fen at sea: struck from behind 12 s into the stage. Problem 4.
- Tern and Rill at the nets: both by following the GAP arrow. Problem 2.

## Outright bugs?

None certain. To check:
- **"The warm river took its toll"** on a spawning jump whose card said "A cool year. Low water." (t1087, t1218). Low
  water may make a warm river in the game, but the words contradict the card.
- **Marker labels drawn over the objective text** at the top of the screen (t607): a layout overlap.
- **Rival markers drawn on the player's own fish** on the grounds (t1170): either a rival is exactly there or the marker
  is attached to the wrong fish.
- **"Too fast. Stop moving"** while holding S (hold against the current) and E on the gravel (t1237-t1239).
- **A black-green screen** in the lake at t404 (camera in deep, dark water by the outlet while lost): only one frame, but
  nothing at all was visible.

## What worked

- **The smolt run's river section.** One predator at a time, labels that say the move ("bird · dive", "merganser ·
  burst past", "char · burst on", "seal · burst across"), a pie that runs down, a burst you can see in the energy ring.
  I survived every bird, merganser and char of three fish. Round one's top problem is gone.
- **The channel choice** came in a quiet moment and was a real choice.
- **The sculpin line** now says the rule that works (crawl to a stone), and following it worked.
- **The flow chip** with "turn left (A)" / "turn right (D)" still makes the flood a fair reaction test.
- **Gold plankton at dusk** can be reached and eaten; the growth bar rises.
- **The lake merganser:** "merganser · dive deep", the chip, "deep enough for the bird". Best moment, again.
- **The sea's thick and thin food marks** and "Hunters come where the food is thickest" make the trade-off clear in one
  line. The "seal passing" before its season is a good tell.
- **The track glows** are easy to follow, and the dashed TRACK ring the moment you leave them is exactly the help needed.
- **The nets:** visible mesh with float lines, glows running through a gap, "You brush along the mesh and slide off it"
  instead of an instant death for a glancing touch, "Nets ahead ... Find a gap between two white buoys".
- **The redd site choice** reads at a glance (two named rings on the bed).
- Death cards are honest and fast, and siblings resume at the estuary rather than the egg.

## Could not judge

The falls, the lake crossing, the spawning act, the cover step, the season pass and the offspring choice: no fish got
there, by play or by jump.

## Compared with round one

**Gone.** The smolt run's merganser is no longer a wall: round one lost every smolt to it within 25 s; this time three
smolts went through the whole river with birds, mergansers, char and a seal, and the marks said what to do each time.
Bird and merganser no longer arrive together. The split caption no longer arrives mid-attack. The sculpin instruction
works as written. The silt has something to look for. The opening and dusk gold swarms are reachable. A burst is visible.

**Remains.** Wild still ends a skilled player's first line before the sea (round one: in the lake or the river; now: in
the estuary). The egg is still long for a replay. Instant-feeling deaths remain, now at the estuary and the sea's first
hunter rather than the lake. The lake still has long empty stretches (a second summer with nothing in it).

**New.** The estuary seals are the new wall (problem 1). The nets' GAP arrow can lead into the mesh (problem 2). The
spawning female's dig-wait-spawn loop is hard to complete from the screen (problem 3). The stay-another-year decision can
be made by accident (problem 5). Marker labels can sit across the objective text.

## Harness notes

No change to the harness. The `?debug=1` panel covers the right half of the screen after a jump; `--debug-panel hide`
clears it, and the play then reads normally.
