# A first-time player, played by an AI: round 2 (12 Dec)

The second screen-only playtest, a day after the first (`docs/aiplay/firsttimer.md`) and the fixes that came from it.
The question: does a newcomer now get through a whole first life, and what still gets in the way?

Same harness as round 1 (`tests/aiplay/`, README there). The game clock stands still between turns. I saw only the
screenshot and the visible text, and pressed real keys. I read no simulation state, no game source and none of the
fix notes, before or while playing.

Setup: build `b051c14`, `?quality=low`, 1280x720, Chromium with software GL, a fresh browser profile. **New lineage**,
all defaults: Unflinching, **Field guide**, quick start, female, small creek, healthy river. The guide was on,
keyboard only (no mouse steering). Port 4454. 2,892 turns of 0.05-3 s game time each. Turn numbers below refer to
`tests/aiplay/out/ft2/<turn>.png` (local, git-ignored); twelve telling shots are copied to
`docs/gallery/aiplay-firsttimer2-*.png`.

Method. As in round 1, for long stretches I scripted my own reactions to what the screen said. For example: "while
the guide says *turn left (A)*, tap A"; "steer toward the `food` mark's place on screen with short taps"; "when a mark
says *bird · dive*, hold C"; "steer toward the brightest blue-green glows in the screenshot". Every rule came from
on-screen words, marks or pixels, and I looked at the screenshots whenever something changed.

## How far I got

**A whole life, through the recap and the choice of offspring, and into the next generation's egg.** The brood took
six fish: the first one (Fireweed) died at the river mouth, and the fifth sibling (Cotton, the last of the brood)
spawned. About 21 minutes of game time from **Begin** to the recap (clock 1.0 s to 1,276 s). In round 1 no life was
finished in about 2,000 turns.

| Stage | Fish | Game time (clock) | Turns | Outcome |
|---|---|---|---|---|
| Egg and alevin | Fireweed | 120 s (1-121) | 5-155 | Emerged first try; 4 of 12 brood-mates left |
| Fry in the lake | Fireweed | 205 s (123-328) | 156-622 | 5/5 fed, two lake days, winter, left after one year ("grown 49% of a good summer") |
| Smolt run | Fireweed, Wren | 31 s + 39 s (329-399) | 623-763 | Fireweed taken by a seal at the river mouth; Wren resumed at the estuary and reached the sea |
| Ocean years | Wren | 362 s (400-762) | 764-1809 | 3 years at sea; a shark, a seal and an orca dodged |
| The return | Wren, Lichen, Moss, Kelp | 373 s (763-1136) | 1810-2661 | Nets passed first try. Then three deaths in the home river (bear, angler, bear). Kelp crossed the lake |
| Spawning | Kelp, Cotton | 138 s (1137-1275) | 2662-2882 | Kelp: no male came, she drifted off her redd and a bear took her. Cotton spawned, covered her eggs and ended the season (R) |
| Recap and offspring | Cotton | (1276-1278) | 2883-2890 | "Cotton spawned, 2,728 eggs, 0.91×"; chose a daughter |
| Next egg | Riffle (generation 2) | | 2891-2892 | Started; no Field guide (right: a life had ended with a spawn) |

Five of the six deaths came after the sea: one at the river mouth in the smolt run, three in the home river and one on
the grounds. Everything up to the sea now worked from the screen alone.

## Running log

### Title and setup (t1-4)
- **t2.** Difficulty is now above the fold, with Field guide chosen. A summary line beside Next reads "Field guide ·
  quick start · female · small creek · healthy river". Clear.
- **t4.** The stage card puts the objective above the map. It is dense (six controls in three sentences) but it is
  all there. "sea year 2?" still reads oddly.

### Egg and alevin (t5-155, 120 s)
- **t9-10.** "The current is working you loose." The guide's line now says **"not facing upstream yet: turn right
  (D)"**, and an orange arrow beside the alevin points upstream (`aiplay-firsttimer2-01-egg-turn-right-arrow.png`).
  D for 0.8 s: "facing upstream". Round 1's biggest egg problem is gone.
- **t14-20 (pocket).** "Where the flecks have stopped… Crawl (W) out to where they move." I could not see where the
  flecks stopped, but 3 s of W got me out (oxygen 87 → 96%). The "sink deeper" caption overlapped the crawl step for
  only half a second.
- **t21-34.** About 13 s with nothing on screen but the yolk ring: no guide step, no caption. I didn't know whether I
  was waiting or missing something.
- **t35-55 (sculpin).** The step and a `sculpin` mark came together, and the sculpin was drawn clearly as the camera
  rose. I held C beside a stone; "The sculpin moves off over the stones". Good.
- **t56-75 (flood).** The direction words flip each second ("turn left (A)", "turn right (D)"). Holding a key for 1 s
  overshot again and again; 0.35 s taps kept me facing upstream. "The flood passes. It took 7 of the 12 alevin."
  Survived first try (round 1: six fish lost here).
- **t96-130 (silt): the worst moment of the egg.** "Head (W) for a big stone with a bright stream of flecks beside it,
  and get into the stream at its height." White specks appeared about 5 s into the silt, scattered round several
  stones (`aiplay-firsttimer2-02-silt-where-is-the-stream.png`). I could not tell which stone had the stream, or at
  what height. I tried the high view (V), but it turns with the fish, so the picture spun at every correction.
  Oxygen fell 97 → 17% ("critical") and strength 100 → 52%. I lived only because the silt cleared at t126. No caption
  said which way or how far.
- **t131-155.** "Keep facing upstream and stay low (C). Wait for the yolk to run low", then "Now swim straight up
  (hold Space)". Emerged at 120.8 s. The stage card said "Only about 10 to 20 percent of eggs get this far."

### Fry in the lake (t156-622, 205 s)
- **t156-161.** The onboarding (swim and turn, dive and rise, burst) passed in one action each. The burst step now
  says "Keep it short: held down, it drains your energy fast."
- **t161-285 (feeding).** "Feed: the plankton swarms glow gold, just beyond the weeds", with a `food` mark. The gold
  swarms look nothing like the mint home-water plume (`aiplay-firsttimer2-03-fry-gold-swarms.png`): fixed since round 1.
  Steering onto the mark was hard, though. The fry turns fast, so a 0.5 s key press swung the mark 90° or more across
  the screen; only 0.15 s taps worked. 5/5 eaten after about 2 minutes.
- **t181.** A large char hung beside me with no mark.
- **t218-234.** A `dolly varden` mark and a green `weeds` mark. I happened to be near the weeds: "Hidden in the weeds.
  The Dolly Varden loses interest." Good.
- **t286.** The lake-days step appeared: five lines of text ("By day, go deep… At dusk and dawn, rise… A bird on the
  surface means dive, out over deep water").
- **t291-294.** A second Dolly Varden mark with a pie clock. The green `weeds` mark sat behind the char, so the escape
  led past the hunter. I dashed the other way and escaped, with no line said.
- **t303-311 (merganser).** The mark said `merganser · dive deep` and a chip said "the bird can reach you: dive".
  Holding W+C for 2 s changed the chip to "deep enough for the bird". This is the clearest hunter in the game now.
  While I was nosed down, the camera looked straight at the mud.
- **t358-382 (night).** The fry was rim-lit and readable. The guide says nothing about nights, and "grown" fell
  58 → 53% while I rested.
- **t383-560 (second day and dusk).** I kept following the `food` mark: "grown" went 53 → 59 → 49% by winter. The
  warm-water caption ("Warm water burns through what you have eaten") stayed up for minutes. Following the guide's own
  pointer lost growth, and nothing said why.
- **t582-603 (winter).** "The cold months. Stop swimming and rest": letting go of the keys did it, and energy refilled.
- **t603-622 (spring).** "Your choice. To leave, follow the drifting specks… To spend a second year here, go back into
  the weeds… Do neither, and the current takes you out." I did neither and was taken out after one year. A clear
  choice.

### Smolt run (t623-763; Fireweed 31 s, then Wren 39 s)
- **t624-635.** The guide steps raced. Step 3 ("Birds next") showed for under a second. Step 4 (the split: main or
  side channel) already read "in the main channel" before I had finished reading it. The start is very dark and I
  could not see the school.
- **t629-633: an instruction that punishes you.** "Get past the lake outlet. If a char closes in, burst on downstream
  (Shift); let go once it is past", with a mark `char · burst on`. A 0.5 s burst brought "You've left the school. A
  lone fish is the predators' only choice." at once (`aiplay-firsttimer2-04-smolt-burst-leaves-school.png`). Doing
  what one line says triggers the next line's warning.
- **t643-672.** The marks carry the move: `bird · dive`, `merganser · burst past`, `seal · burst across`. I did what
  they said and lived. The marks were often pinned to a band at the top of the screen (y ≈ 101).
- **t669-680 (river mouth): Fireweed dies.** The estuary step opened in a letterbox shot while a seal warning was up.
  Then most of the screen was a grey sheet with black spots, which I took for the "halocline" the guide mentions. It
  was the seal's body at the lens (`aiplay-firsttimer2-05-estuary-seal-fills-screen.png`). Its mark went red ("burst
  across"); I burst forward and to the right and was taken. The death screen was clear: "A sibling carries on from
  the last checkpoint. After this one, four siblings left."
- **t683-700 (Wren, resumed at the estuary).** The card said "First light. The estuary", but the guide opened at step 3
  ("Birds next"), and the caption was the lake-leaving line ("Leaving is when the memory of home is thought to set").
  Both were stale for a fish starting in the estuary.
- **t695-708.** The seal's mark was an off-screen arrow pinned beside the guide box, and an arrow has no ring. The
  caption "burst across its path as the ring on its mark runs out" could not be followed: there was no ring to watch.
  I burst when the arrow turned red and survived: "Close. Back into the thick of the school" (no school in sight).
- **t676-725.** Holding S in brackish water: "salt ready" 52 → 100% in about 20 s, then "Ready for the sea". Clear.
- Reached the sea at 398.8 s: "Hunters took 5 of the 40 smolts that left the lake beside you."

### Ocean years (Wren, t764-1809, 362 s)
- **t765.** `thick food` and `thin food` marks, and a rose glow round each patch. The stage's one decision is now
  visible. In a warm year I swam through the thin patch twice before the first bite, and ate 1 of 5 in the whole first
  year. The guide sat on "Feed: swim through the swarm of food. 0 / 5 eaten" for most of a sea year.
- **t854.** The ocean map shows through each time skip (Year 1 at sea · autumn · the shelf edge · little food · a warm
  year), but the `thick food` mark was drawn on top of it (`aiplay-firsttimer2-07-ocean-mark-over-map.png`). A large
  pale pentagon stood in mid-water behind the fish in many frames (a light shaft seen end-on?).
- **Passing hunters.** `orca passing`, `seal passing` and `shark passing` marks with captions such as "Far off, by the
  richer food: orcas, passing. In the game they come back for a fish that lingers there." The empty sea of round 1 is
  gone.
- **Hunts.** A shark (t1008), a seal (t1190) and an orca (t1456). Bursting across each one's path worked every time.
  The ocean warning marks say only `orca`, `seal` or `shark`. Unlike the smolt run's marks, they don't name the move.
- Turned for home at 748 s, after 3 years.

### The return (t1810-2661, 373 s, four fish)
- **t1811-1856 (the track).** The blue glows now run several ahead of the fish and stay in view. Steering toward them
  kept the track all the way to the nets. Round 1's worst problem is gone.
- **t1856 (nets).** "Nets ahead, down to the bed. Find a gap between two white buoys and swim straight through", with
  a `GAP` ring. The mesh is clearly drawn and the track runs through the gap
  (`aiplay-firsttimer2-09-net-gap-readable.png`). Passed first try (round 1: four of five fish caught).
- **t1875-1896.** "This doesn't feel like the right mouth. Swim along the shore and follow the smell of home". I
  followed the specks to the left and got "Fresh water ahead".
- **t1896 onward.** The step "Practice first: hop the low ledge by the bank" stayed up for 3+ minutes and four fish. I
  never saw a ledge or a mark for one. Moss passed it by accident in the rapids at t2174.
- **"Other sockeye from this river are coming home too"** was said three times in 30 s (t1899, t1917, t1928).
- **Bears (t1903, 1918, 1962, 2068, …).** "Wait in the pool below until it has swiped, or dash across fast (Shift)".
  Holding back (S) until the mark went away worked every time I did it.
- **t1948-1989 (Wren in the rapids): lost.** In the rapids the camera went inside my own fish: half the screen was its
  flank (`aiplay-firsttimer2-10-rapids-camera-in-fish.png`, also t1958). No scent specks, no mark and no direction.
  I swam back down and out to sea: "The pull has faded: you've drifted off the track." Fat 100 → 66%.
- **t2034-2060.** Back up the river, I waited out a bear warning with S and C as told. The fish nosed into the bank
  slope, and the bear took Wren at 852 s.
- **Lichen (t2063-2107).** Resumed at the river mouth facing upstream, among fellow migrants. But the view I had
  switched to as Wren (high) carried over, and it took two presses of V to get the chase view back. A lure, "Give it a
  wide berth", and then a red `HOOKED` ring on my fish (`aiplay-firsttimer2-11-hooked-no-instruction.png`). The
  caption box kept the lure line; nothing said what to do when hooked. Landed by an angler 1.8 s later.
- **Moss (t2110-2340).** Hooked again (t2148); I burst four times, which freed her, though still nothing on screen
  said to. The fat ring read "critical" at 73% while I was bursting. A practice hop happened by accident in the
  rapids. Then **the falls: cleared first try** from the plunge pool with W and Shift held (leap ring 0 → 100%
  "ready"). "Over the falls!" came three seconds later. A wrong branch ("The scent is fading. This branch is not
  home"), a third hook (this time "Free. The hook tore loose" was said), then 40 s lost above the falls with my nose
  in the banks. Guide step 6 says only "On past the fork into the lake". Taken by a bear while dashing past it, as the
  caption allows (969 s).
- **Kelp (last sibling but one, t2343-2661).** Resumed above the falls with fat at 64%. Waited out three bears ("The
  bear took one of the others. In the game, each fish is a little safer in company"). The lake at 998 s, where a red
  **colours** ring appeared. Resting deep and still filled it 5 → 100% in about 22 s ("Ready: go home").
- **t2427-2653: "follow the scent home", with nothing to follow.** For 100 s of game time I saw no specks anywhere in
  the lake, though I turned on the spot, swam open water and searched two shores. The H panel's "home scent" bar shows
  a level, not a direction (`aiplay-firsttimer2-08-lake-where-is-home.png`). Turning on the bed put the camera inside
  the bottom (t2430). I found a stream mouth with a bear in it ("A bear in the shallows. Stay out of its reach until
  it swipes and misses, then dash past"), backed off until the mark went away and dashed in: "The scent is
  unmistakable. Home." It was luck.

### Spawning (t2662-2882, 138 s, two fish)
- **t2663.** "Choose a marked site. Further on: the best gravel, but other females come to dig at your redd. Nearer
  where you came in: finer and quieter, but alone when a bear looks." Two rings on the bed with `best gravel · busy`
  and `fine gravel · quiet` marks. A clear choice.
- Getting onto a ring at walking pace took 10-15 s: the marks pin to the screen edges and the fish overshoots.
  Pressing E while still swimming brings "Too fast. Stop moving, then try again (hold E)". That line is useful.
- **Kelp (quiet site, t2707-2779).** The redd was dug in 4 s. A rival female came at once ("Face her and charge with a
  burst"); I took four tries to face her. My burst carried me off the redd, she left, and no line said so. I found my
  redd again by its dark pit. "The bear took the guarding male": I had never seen a male arrive. Then
  "Wait over the finished redd for a male": I let go of the keys for 60 s. No male came, strength fell 82 → 55%, and
  the fish drifted off the redd until it was out of view. "Your strength is fading" came, then a bear took her there
  (`aiplay-firsttimer2-12-spawn-drifted-off-redd-bear.png`). "A sibling carries on from the last checkpoint: the last
  of the brood."
- **Cotton (busy site, t2783-2882).** The view had changed (from high to chase) between fish. "Good gravel. In the
  game, it draws other females: expect to defend it." The redd was dug in 4 s, and a rival came within a second. I
  turned to face her (eight taps) and burst: "Too far to reach. Let it come close, then burst". I dived back to the
  redd, and the spawning happened in a letterbox shot while the rival caption was still up. "The male joins you over
  the redd. The eggs are laid and fertilized" came a second later, after the next step had already appeared.
- **t2834-2839.** "Cover the eggs… (hold E)": 0 → 100% in 4 s. "A char is after the loose eggs. Face it and charge it
  off, then cover the eggs" came at 75% covered and stayed up after the eggs were covered.
- **t2839-2881.** "Now guard the eggs". Every burst at a rival read "Too far to reach". After about 20 s: "Keep
  guarding, or end the season here (R). The rest then plays out at once, with her guarding as she has been." I
  pressed R.
- **t2882.** The post-spawn sequence opened on "The body settles among the stones and slowly breaks down." I did not
  see a "season passes" card, but my turn ran a whole second, so it may have come and gone.

### Recap, offspring and the next egg (t2883-2892)
- **t2883.** "Cotton spawned. 2,728 eggs laid. Young left in the gravel: about as many young as an average female
  (0.91×). Your life says why." Redd quality 100%, eggs covered 100%, dug into 19 times. The life map shows the route,
  the three sea loops and where each sibling died, with a list below. This is a good ending to a life.
- **Your river.** The year (low water: "deep-bodied fish are easier for bears to reach") and the parent's traits
  against it. Readable.
- **Next generation** (`aiplay-firsttimer2-06-offspring-choice.png`). Three cards with portraits, six trait bars each
  against the river's average, and one line on the coming year ("Leans toward the jack strategy, while a small run
  leaves jacks fewer openings"). There was no Suggested badge, so a newcomer has to read eighteen bars.
- **t2889.** I chose **Riffle**. The naming screen that followed offered "Shale". The card's name was not kept, and
  nothing said I could keep it. I typed Riffle.
- **t2890-2892.** The generation 2 egg started without the Field guide, as it should after a life that ended with a
  spawn. The first line: "The water here has stopped. Crawl (W) to where the flecks move."

## Ranked problems (worst first)

1. **Finding the way after the falls and across the lake.**
   Expected: with the guide on, to be shown which way home is, as the magnetic track does at sea.
   What happened: above the falls guide step 6 says only "On past the fork into the lake…", and there were no specks
   or marks in the home river's upper reaches. In the lake, after "Ready: go home", I saw no scent specks for 100 s.
   The H panel's "home scent" bar has no direction. Two fish lost 40-100 s each; one found home by luck, through a
   bear.
   Suggestion: once the colours are full, show the home plume's specks within sight in the lake (or a soft
   edge-of-screen pull, as the track has on the coast), and give step 6 a pointer. Say "home is upstream; keep the
   current on your nose" in the river above the falls.

2. **The home river kills a careful player with too little to read.**
   Expected: bears, lures and rapids that I can read and plan around.
   What happened: three of five deaths in about 4 minutes.
   - A hook. The `HOOKED` ring had no line saying what to do, and the lure caption stayed up. (The fix, bursting, I
     found by trying.)
   - A bear while I waited "in deeper water" with my nose in the bank.
   - A bear while I dashed past it, as its caption allowed.
   The rapids put the camera inside my own fish, so I could not tell up from downstream. One fish swam back out to
   sea.
   Suggestion: a hooked line ("Hooked! Burst again and again (Shift) to tear free"), dropping the lure line when hooked;
   a camera that pulls out of the player's own body (the plant and rock fades don't cover the fish itself); a
   which-way-is-upstream cue in the rapids (the egg's arrow worked well); say on the bear's mark which side is safe.

3. **Waiting on the grounds: drifting off the redd, and no male.**
   Expected: "Wait over the finished redd for a male" to be something I do by doing nothing.
   What happened: with no keys pressed, the female drifted off her redd. No male came in 60 s at the quiet site, and a
   bear took her out of view of the redd. At the busy site, charging a rival carried me off the redd, and every guard
   burst read "Too far to reach". Spawning happened, unannounced, in a letterbox shot after I dived back down.
   Suggestion: hold a waiting female over her redd (as a settled fish holds against the current); show a mark on her
   own redd; say when a male is coming or why none is ("Quiet gravel: males come here more slowly"); say a charge
   worked ("She leaves"); announce the spawning before the cut, not after.

4. **Silt in the egg.**
   Expected: to see the "bright stream of flecks" by a stone and get into it.
   What happened: scattered specks round several stones, nothing marked, the high view spinning with each turn; oxygen
   down to 17% and strength to 52%. I survived because the silt cleared.
   Suggestion: point the egg's upstream arrow (or a ring) at the nearest stone with moving water, and say "higher" or
   "lower" as the flow cue says left and right.

5. **Lines that arrive at the wrong time, or stay too long.**
   - The smolt run: "burst on downstream" followed at once by "You've left the school".
   - The guide steps that raced past (birds, channel choice).
   - The estuary resume opening on lake-leaving lines and "Birds next".
   - "Other sockeye… coming home too" three times in 30 s.
   - The practice-ledge step up for minutes and four fish.
   - The char line after the eggs were covered.
   - The lure line while hooked.
   - "The bear took the guarding male" with no male seen.
   - "The male joins you" after the next step had appeared.
   Suggestion: let the smolt line say how long to burst and that the school follows; drop the ledge step once past the
   rapids; supersede the char line when the eggs reach 100%; start a resumed fish's guide at its checkpoint's step.

6. **Marks that can't be followed as worded.** The seal's "as the ring on its mark runs out" when its mark is an
   off-screen arrow with no ring; ocean hunter marks that say only `orca` or `seal` (the smolt run's marks name the
   move); the `weeds` escape mark placed behind the Dolly Varden; `thick food` drawn over the ocean map; marks pinned
   to a band near the top and bottom edges, so the gap between them shows nothing about up or down.

7. **Steering onto a target is fiddly.** The fry, the alevin in the flood, and the adult on the grounds all turn far
   enough in half a second that a held key overshoots; only 0.15-0.35 s taps work. The marks swing across the screen
   and pin to the edges. A newcomer with a keyboard will feel the fish is twitchy. Suggestion: a slower start to a turn
   on the keyboard (as the stick's response curve does), or a "you're facing it" cue when a mark sits ahead.

8. **The camera.**
   - Inside the player's own fish in the rapids (t1952, t1958, t2177).
   - Inside the bank (t2323) and the lake bed (t2430).
   - Looking at mud when the fish noses down (fry, estuary).
   - A seal's body filling the screen as a grey sheet at the river mouth.
   - The chosen view (high or chase) carrying from one sibling to the next, and changing between Kelp and Cotton
     without my asking.

9. **Smaller things.**
   - 13 s of nothing in the egg before the pocket.
   - The fry's growth fell while I followed the guide's own food pointer, with no line saying why.
   - "Grown" falls at night with no hint.
   - The ocean feed step stuck at 0-1 / 5 for a year in a warm year.
   - The fat ring "critical" at 73%.
   - The naming screen after choosing an offspring offers a new name.
   - No Suggested badge when no fit stands out.
   - "sea year 2?" on the cards.

## What worked well

- **The whole sea and the coast.**
  - The magnetic track can be followed by eye.
  - The nets show their gap, and the track runs through it.
  - The two food patches are marked.
  - Passing hunters are seen before they hunt.
  - The ocean map tells the seasons.
- **The egg's flow cue** ("turn right (D)" and the arrow): the flood went from a coin toss to a skill.
- **The lake.**
  - The gold plankton is clearly distinct from the plume.
  - Onboarding is quick.
  - The merganser's `dive deep` mark and "deep enough for the bird" chip.
  - The weeds escape.
  - Winter rest and the spring choice.
- **The smolt run's marks**, which name the move (`bird · dive`, `merganser · burst past`, `seal · burst across`), and
  the brackish wait with its ring.
- **The falls.** Cleared first try with W and Shift held, the leap ring filling to "ready".
- **The lake wait.** The colours ring and "rest deep and still" filled it in about 20 s.
- **The grounds' site choice**, "Too fast. Stop moving", cover the eggs, and **ending the season with R**.
- **The death screens** (who carries on, how many are left, "the last of the brood"), the **recap** (eggs, "0.91× an
  average female", why, the map with every sibling's death) and the **offspring cards**.
- The Field guide stopped after a life that ended with a spawn, not before.

## Compared with round 1

Round 1's ranked problems, then and now:

| # | Round 1 problem | Now |
|---|---|---|
| 1 | The return's magnetic track cannot be kept by eye | **Gone.** The glows stay ahead; I followed them to the coast with one fish. |
| 2 | Gillnets kill a player who follows the track | **Gone.** "Nets ahead" line, a `GAP` ring, a readable mesh and the track through the gap. Passed first try. |
| 3 | The egg flood is a coin toss | **Gone.** "turn left/right" and the arrow. Only fiddly: holding a key overshoots, taps work. |
| 4 | The fry's feeding is invisible, the lake camera fights the player | **Mostly gone.** Gold swarms and a `food` mark; 5/5 eaten. The camera still looks at the mud when diving, and growth fell while I followed the pointer. |
| 5 | Mergansers kill on the first lake day | **Gone.** `dive deep` mark and the deep-enough chip. |
| 6 | Holding burst is a trap | **Partly.** The lines now say keep it short. But "burst on downstream" at the outlet still leaves the school at once. |
| 7 | The camera hides the fish | **Better in the egg and lake; remains upriver.** Now it goes inside the player's own fish in the rapids, and inside banks and the lake bed. |
| 8 | Losing the Field guide too early | **Gone.** The guide stayed for all six fish and stopped after the spawn. |
| 9 | Instructions that contradict or come at the wrong time | **Remains, in new places.** Egg lines are fixed; the smolt outlet, resumes, the home river and the grounds have their own (problem 5 above). |
| 10 | The ocean is long and empty | **Gone.** Marked patches, passing hunters, the map. Still about 6 minutes; the feed step can stall for a year. |
| 11 | Smaller things (objective behind H, marker over the guide, estuary letterbox, difficulty below the fold, outlet char) | Objective shows by itself; difficulty above the fold; the char mark now says `burst on`. The estuary letterbox still covered a seal warning. Marks no longer cover the guide, but one covers the ocean map. |

**New in this round** (only reachable because the life now gets this far):
- Finding home after the falls and across the lake.
- The hook with no instruction.
- The camera inside the player's own fish.
- The female drifting off her redd while waiting.
- Spawning with no line before it.
- The practice-ledge step that never clears.
- The naming screen after choosing an offspring.

No crash, hang or blank frame showed in the session (the harness doesn't record the page console, so console errors
were not checked). I found no outright bug in the "broken code" sense. The nearest is a line contradicted by the game: "Wait over the finished redd" while the fish drifts off it with
no keys pressed. After it come the stale lines on the estuary resume and the `thick food` mark drawn over the ocean
map.
