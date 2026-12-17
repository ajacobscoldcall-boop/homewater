# A first-timer plays Homewater, round eight

## Summary

I played the built game (commit 7471675) as a newcomer, seeing only the screen, through the AI play harness: default settings, Field guide, a female from a small creek. I finished a whole first life and spawned. It took five fish and about 21 minutes of game time (the harness clock read 1,257 s at the recap), plus about 75 seconds of the next generation's nest and the first 30 seconds of its lake. The first fish was **washed out** by the flood in the nest at 71 s. The second was **taken by a seal** in the estuary. The third was **taken by a bear** in the home river while I was drifting back as the caption told me. The fourth died **exhausted** in the home lake with 4% fat left, swimming at the HOME mark. The fifth, Tansy, started at the lake checkpoint with 60% fat. She rested until her colours came on, got past a lake bear, dug a redd, spawned (3,537 eggs, 0.43× an average female) and let the season pass. I chose a daughter, Moss, and played her nest (flood and silt, survived) and the start of her lake.

To play at all I used short shell loops that read the screen's words and pressed what they said, every 0.4 to 0.6 s of game time. That is a fast, literal reader, not a human. In two places my loops were to blame as much as the game: I reacted 3 s late to the first flood swing, and I held W into a bank in the estuary while a chip said "turn right" and a seal lunged. I say so where it applies.

## What got in the way (most harmful first)

### 1. Steering toward a mark is far harder than it looks, because "ahead" is not the middle of the screen

This hurt everywhere: lake feeding, sea feeding, the bears' "go now" marks, the redd sites and the HOME mark across the lake.

- **What I saw.** A mark with no turn words, sitting near the middle of the screen, slid off to one side as I swam at it and then said "behind". The default chase camera sits off to the side of the fish, so the fish's nose usually points toward the screen's left or right, not into it. I watched this happen with the gap in the first net (turns 1401-1405: gap at x 559, then 754, 810, 1175, then "turn right" just as I hit the mesh). It happened with every "go now · burst past the bear" mark (1451-1456, 1481-1483, 1519-1521, 1543-1546, 1560-1562), with the redd sites (1885-1889) and with the lake HOME mark (1814-1850). In that last run the mark swung between x 221 and x 1179 from one half-second to the next while I made small turns.
- **Turning in place overshoots, and the "behind" tag lags.** Turning right toward "weeds · behind · turn right (D)" for 1.2 s took the mark straight to "weeds · turn left (A)". It never once said "ahead" in between (2077-2082). A moment later, turn 2084 (`aiplay8-ft-21-weeds-behind.png`) shows the weed bed plainly in front of my fish's nose, while its mark says **"weeds · behind · turn left (A)"**. Food in the lake did the same (194-199: behind right, then left, then behind left).
- **What happened.** Feeding was the slowest, most frustrating part of the life. In the first summer I took 4 of the guide's 5 bites in about 75 s of chasing. Then the guide moved on anyway, and the summer ended with "grown 37% of a good summer". At sea I got 1 to 3 bites a season. With Tundra, the go-now marks and HOME mark cost bursts and time I could not afford (see 3).
- **What I expected.** Either a mark in front of the fish should mean "ahead", or the words should guide me all the way in ("a little left", "on course"). The nets' "gap · on course" did exactly that, and it worked first time (1412-1414).

### 2. Edge arrows that point one way while their words say another

- `aiplay8-ft-05-food-arrow-wrong-way.png` and the close-up `aiplay8-ft-05b-food-arrow-crop.png` (turn 386): the food arrow on the bottom edge points up and to the **left**. Its words say "food · turn right (D) · dive (C)", and the visible gold swarms were down and to the right.
- `aiplay8-ft-10-sea-arrow.png` (turn 703): at sea, an arrow on the bottom edge points up and to the **right**, and its words say "food · turn left (A) · dive (C)".
- `aiplay8-ft-04-lake-food-behind.png` (turn 185): "dolly varden · not hunting yet · on your left" is drawn below centre with its pointer aimed up and to the right.
- `aiplay8-ft-12-label-over-map.png` (turn 1126): "orca passing · on your left" sits right of centre, pointing up and to the right.
- **Food straight overhead.** When the food was directly above me, the mark parked on the top edge and flipped between "turn left" and "turn right" every half-second for 7 s, with no "rise" in its words, so I never got there (351-368).

### 3. The home river: bear after bear, and lines that did not match the marks

- **The number of bears.** I counted 8 river-bear warnings across two fish (Wren: 1442, 1470, 1489; Tundra: 1509, 1532, 1551, 1653, 1680), plus a lake bear for Tansy (1851). Each one is: drift back, wait for the swipe, then burst past. It was tense the first time and a grind by the fifth. Each burst-past cost fat. Tundra came in at 83% fat and was at 13% by the fork.
- **The line and the mark pointed different ways, and Wren died following the line.** Wren lay in the shallows against the left bank. The out-of-reach mark was out in the middle of the river, ahead and to the right (`aiplay8-ft-14-bear-drift-wrong.png`, turns 1490-1493). The caption said "Let go of every key to drift back out of its reach (marked)". I let go. The current carried me along the bank, not out to the mark, which slid away and finally said "out of reach · turn right (D)". Then the bear took me.
- **"(marked)" with nothing marked.** At turns 1470, 1653, 1680 (river) and 1851 (lake, `aiplay8-ft-18-lake-bear-marked.png`), the caption said "(marked)", but no out-of-reach mark appeared during the whole warning. Maybe I was already out of reach. If so, the screen should say that.
- **Other confusions here.** I was hooked by an angler once (I burst free with the counted chip, which was clear and worked). The practice-ledge mark kept pulling me toward the bank and into the lure (1462-1466). The "go now" mark drifted away from me every time (see 1).

### 4. The camera hid my fish or pressed it into the scenery for long stretches

- **At the fork** (`aiplay8-ft-16-fork-bank-fat.png`, turns 1691-1716): I swam forward for about 25 s with my fish's nose in a grassy bank. No "stuck" chip appeared, and fat fell from 22% to 13%. Only when I opened the details panel (H) did I see "depth" almost empty. Earlier the stuck chip had appeared (1531, 1726), so I don't know why it didn't here.
- **Entering the home lake** (`aiplay8-ft-17-lake-camera-blocked.png`, turns 1746-1761): for about 30 s the whole middle of the screen was a dark slab, like the camera sitting inside a log or bank. I could not see my fish at all while resting. That fish (Tundra) also never got the "resting" response from the colours ring: her colours rose at about 3% a second. Tansy, resting in open water, got the glowing "ready" ring and about 8% a second.
- **Fish at the top edge.** In the lake and the estuary, when my fish climbed or dived steeply, the camera looked down at the bed with the fish at the very top of the screen, half out of frame (`aiplay8-ft-06-camera-fish-at-top.png` turn 201; also 182, 384 and 482). The swarms I was told to rise to were off screen.
- **Odd framing on the smolt run** (`aiplay8-ft-08-smolt-channels.png`, turn 432): my fish was huge in the top-left corner, partly under the guide box. Two turns later (434) it was facing the camera from the bottom-right.

### 5. The nest's flood kills fast, and a death there means the whole two-minute nest again

- Ember's "hold" ring fell from 87% to 16% in 3 s once the flow swung (turns 32-34). From then on the words flipped "turn left", "turn right", "turn right" within 1.5 s, and she was washed out at 71 s of game time (`aiplay8-ft-02-flood-turn.png`, `aiplay8-ft-03-washed-out.png`). My 3-second batch was too slow, which is partly on me. But the flood's "upstream" arrow pointed down-right, toward the camera, which makes "turn right" hard to feel.
- The sibling, Harrow, replayed the whole nest from the egg: hatching, pocket, sculpin, flood and silt, about 2 minutes again.
- After the flood: "The flood passes. It took 12 of the 12 alevin hatched around you." In the first nest every brood-mate died. It is stated flatly and rather grimly.
- **Without the guide** (Moss, generation 2): the "Swim up (hold Space)" caption only came at yolk 1% (turn 2058). The yolk ring had read "critical" from 14% for about 4 s before that. The objective does say to swim up "when the yolk is nearly used", but nothing tells you the moment.

### 6. Guide and captions out of step with what was happening

- **The guide skipped steps.** In the fry it went from step 4 (feeding, 4/5 eaten) to step 6 when a merganser came (267). On the smolt run it went from 3 to 5. On the return it went from 2 to 4. Each time the skipped step had said something I never saw.
- **No guide for a while after a resume.** Tundra resumed at the river mouth: the stage card said "The Field guide box will take you through it", but there was no guide box until the plunge pool (1497-1603). Her objective in the corner still read "Follow the faint magnetic track to the coast. Slip through the nets…" although she was already in the river.
- **The falls step names rings I did not see.** It says "from the 'run from here' ring, swim at the 'leap here' ring". I saw "falls · leap", "run from here" and "leap here" come and go, but never together, and I leapt without starting from "run from here". The leap still worked (see "What worked").
- **Stale captions came back out of context:** "Free. The hook tore loose…" returned after a bear (1485-1488); "Other sockeye from this river are coming home too" returned (1526); "Slack water behind the boulder. Rest here…" stayed up through the leap (1633-1634).
- **Two lines at once that disagreed.** In the estuary, "Ready for the sea: swim on out to the open sea (W)" showed while gulls were overhead and the guide said "ready, but gulls overhead: dive until they strike" (529-532).
- **Year wording.** The year card said "High water. A small run.", but the river unlocked the journal entry "Warm, low water" and showed "Cooler water in the deep pool" (1497).
- **Dusk arrived unannounced.** On the first lake day it came without a caption, while the merganser caption stayed up. I missed the whole dusk feeding window (17 s) because I was still "staying deep" (271-278). The phase word ("dusk") is only in the small green progress line of the guide.

### 7. The smolt run's choice of channel went by without my choosing

- The two channel marks appeared while I was bursting away from a char (432). Both said "turn left", then both "turn right", then neither. No "the river splits" line ever showed.
- A bird, a merganser and a seal followed one after another, and by the estuary I could not tell which channel I had taken.

### 8. Ocean years: long and mostly about chasing single bites

- About 6 minutes of game time (526-885 s) for three sea years. No hunter ever attacked me: I kept to the thin food, and the seal, orca and shark mostly came as "passing" marks. One orca warned me, and "turn right: put it beside you", then "beside you: swim on across", worked.
- Most of the time went on the food-chasing problem in 1. The ocean map in each time skip was lovely (`aiplay8-ft-11-ocean-map.png`).
- A "thick food · turn right" label sat on top of the ocean map and ran off the right edge of the screen (`aiplay8-ft-12-label-over-map.png`, 1126).

### 9. Fat on the return is very tight once anything goes wrong

Wren left the sea at 100% fat. She lost 21% to one net touch, the river mouth and the first bear (turn 1443: 79%). Tundra started at 83% at the mouth and reached the lake at 7%. The cost was four bear waits, each with bursts, the hook, the falls, and about 25 s nosed into the bank at the fork. In the lake she died "Exhausted" swimming at a HOME mark that stayed straight ahead for 15 s without getting closer (1787-1801). The "low fat: rest deep and still" chip came, but only once I was already in the lake at 7%.

## What worked well

- **Title, How to play, setup and stage cards.** They are clear and calm. The route map on each card is a lovely way to show where you are in a life. The content warning and difficulty are easy to choose.
- **The sculpin.** Twice the "stone · hide" mark and the chip "in the open: crawl (W) to the marked stone", then "against the stone: keep still", got me through, even with the sculpin's head right on top of me (turn 22). It was one of the tensest, best moments.
- **The low-oxygen pocket.** The chip "in moving water" told me at once that I was out of it.
- **Silt.** Once the chip said "still water: go higher (Space)", I could find the aqua stream. Generation 2 got through silt and the flood without a hitch.
- **The nets.** I tangled once on Field guide, was freed, turned along the mesh, then "gap · on course" led me straight through.
- **The falls.** I leapt on the first try: holding burst at "leap here" filled the leap ring to "ready" and carried me over (`aiplay8-ft-15-leap.png`). "Over the falls!" felt earned.
- **The seal routine.** "turn right, side-on, still", then "side-on: still, burst on lunge", then "lunging: burst ahead" worked three times in the estuary.
- **The hook.** The countdown chip ("hooked: burst 3 more", then 2, then 1) was perfectly clear.
- **The lake wait, done right.** Tansy rested deep and still, the colours ring glowed "ready", and she was ready in about 14 s.
- **The spawning grounds.** Busy and quiet sites, a male joining, "redd 17% … 97%", cover the eggs, then the season pass with R. Clear, and quick.
- **The recap.** "Your life says why" plus "Redd quality 45%, eggs covered 100%, dug into 14 times" explained the 0.43× (`aiplay8-ft-19-recap.png`). The life map with every death marked is moving. The offspring cards are readable, and each card's last line ("Deep-bodied: easier for bears to reach in the shallows of a low-water year") helps choose (`aiplay8-ft-20-offspring.png`).
- **The look.** The ice ceiling in winter, the river opening up to the falls, the fork's divider and the crowded grounds all looked lovely.

## Smaller notes

- The "this is you" ring in the nest was cut off by a hard straight line along its bottom (`aiplay8-ft-01-hatch-ring-clipped.png`, turns 9, 11, 15, 31).
- The guide header "FIELD GUIDE · STEP 1 OF 8" always wraps, leaving the last number alone on a second line.
- On the setup page, the pinned Back/Next row covers the bottom of the "Start as a jack" card and the sex buttons (turn 5).
- The lake's nights are nearly black (`aiplay8-ft-07-lake-night.png`), with nothing to do but wait.
- The bear above the water shows as legs and a dark body hanging over the bank, with white dots (spray?) around the legs (1456, 1483).
- In the estuary the salt chip read "salt water" for about 6 s while I was diving under gulls. Nothing bad happened, but the guide had told me to stay in the brackish water.
- The season pass ran so fast that the first thing I saw after pressing R (1 s of game time) was "The body settles among the stones…". I never saw a card saying the season passed.
- The death screens repeat the title as their first words ("Washed out" / "Washed out. A surge of water…").
- Generation 2 had no Field guide (the line had spawned), which felt right. Its first Dolly Varden still came with a clear warning.

## What I did not reach or try

- I did not choose a channel on purpose on the smolt run, so I can't say how either channel plays.
- I never played a male, a jack, a Wild life, the phone, read-aloud, Documentary view or Running dry.
- I chose to leave the lake after one year, so I did not try a second lake year.
- I did not see the post-spawn sequence as a whole: it passed in about 1 s of game time after R.
- I stopped generation 2 about 30 s into its lake.

## Files

- Screenshots: `docs/gallery/aiplay8-ft-01` … `-21` (plus `-05b`, a close-up of one arrow).
- The full turn log is `docs/aiplay/playlogs/firsttimer8-turns.log`. Turn numbers above refer to it (the per-turn screenshots stayed in the harness's git-ignored output folder; only the ones above were copied).
