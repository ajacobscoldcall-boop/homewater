# A skilled player on Wild, second round, played by an AI (11-12 Dec)

> A second, independent Wild round-two playtest that ran at the same time as `wildgamer2.md` (port 4460); its shots are renamed `aiplay-wildgamer2b-*`.

The same player as `wildgamer.md`, a few hours and many fixes later: an experienced action-game player who picks
**Wild**, turns the Field guide off and plays to win. As before I used the turn-based harness in `tests/aiplay/` and
saw only the screenshot and the visible text; the game clock stood still between turns. I read no simulation state,
no game source and none of the fix notes before or during play (only `wildgamer.md`, for its shape, and the
harness README).

Setup: build of `claude/inspiring-heisenberg-gza4er` at `b051c14`, `?quality=low`, 1280x720, Chromium with software
GL, a fresh browser profile. **New lineage**: Unflinching, **Wild**, quick start, **female** (to see the redd-site
choice and the season pass), **river** home ("bears catch fewer"), healthy river. In the first pause I set
Settings, Gameplay, **Field guide steps** to Off (the setting's own text says it only applies on Field guide anyway).
About 4,350 turns, about 33 minutes of game time over two harness sessions (the first was lost to a machine restart
part-way through line 2; the save carried on with **Continue**), in about three hours of work (an hour over the
plan: the machine was heavily loaded by other agents' balance runs, turns were slow, and the last fish reached the
sea just as I meant to stop).

Turn numbers refer to the screenshots of that session (`tests/aiplay/out/wg2/<turn>.png`, local and git-ignored).
Twelve of them are copied to `docs/gallery/aiplay-wildgamer2b-*.png`.

**Method.** As in round one I scripted my reactions from what the screen said and looked at screenshots whenever
something changed. The scripts read only the visible text and marker positions: "while the flow chip says *turn left
(A)*, hold A with C"; "while a *deep water* mark shows, steer toward it and dive"; "on a *char · burst on* mark, tap
burst"; "while the *weeds* mark is on screen, steer to it; if not, keep swimming away from the char". Every rule came
from a caption, chip or marker. Where my script was clumsy (a held burst instead of a tap once, one-second turns
near a char, two scripts driving at once for a few seconds) I say so and do not count it against the game.

## How far I got

Further: **one fish reached the sea**, the twelfth. Four Wild lines, twelve fish. Four smolts got through the river;
Birch waited in the estuary until "Ready for the sea" and was taken by a seal at its very end; Osprey, the last fish of
line 4, reached the open sea at 20:40 of the session's game time and was alive in the summer of her second year at
sea when I stopped (she will spend 2 years at sea). Round one's twelve fish never got past the first 25 s of the
smolt run.

So I saw the sea's food-patch choice and the ocean map, but only for about two and a half minutes, and not the
return's track, nets and falls, the lake crossing, the redd site, the season pass or the offspring choice. What I can
say is how far a careful screen-only player gets now, and what still stops them.

| Line | Fish | Stage reached | How it died | Game time in that fish (about) |
|---|---|---|---|---|
| 1 Glacier (warm, low water) | Glacier | Fry, first day | Merganser on the weed shelf by day, following the "deep water" mark | 2:40 (egg 1:44) |
| | Brook | Fry, first summer | Dolly Varden, chased off-screen weeds | 0:35 |
| | Moss | Fry, first summer | Dolly Varden, same | 0:35 |
| 2 Crane (stray; low water) | Crane | Fry, first summer | Dolly Varden from below while I ran for weeds behind me | 2:10 (egg 1:40) |
| | Larch | Fry, first lake day (replayed) | Merganser on the shelf (camera inside the slope, the "deep water" arrow behind) | 4:30 (3:40 before the machine restart, which replayed her stage from its start) |
| | Birch | **Smolt run, end of the estuary** | Seal, after waiting until ready for salt | 5:45 (lake 3:20, run 2:25) |
| 3 Kelp (stray; warm, small run) | Kelp | Egg | Sculpin: crawled toward a stone, held still low | 0:40 |
| | Juniper | Egg (a sibling's shorter nest) | Washed out 3 s after the silt cleared (my late turn) | 0:56 |
| | Flint | Smolt run, past the split | Bird, while holding dive in the main channel | 5:10 (egg 0:58, lake 3:20, run 0:50) |
| 4 Rill (stray; warm, high water) | Rill | Fry, first summer | Dolly Varden 2 s after its mark (my 1 s turns) | 2:16 (egg 1:42) |
| | Pebble | Smolt run, past the split | Seal near the river mouth, as my script tapped burst and turned | 6:30 (lake 3:15, run 0:30) |
| | **Osprey** | **Sea, year 2 summer (alive when I stopped)** | | 3:20 so far (run 0:50, sea 2:30) |

Of the eleven dead: six in the lake (four Dolly Varden, two mergansers), three on the smolt run (two seals, a bird)
and two in the egg (a sculpin, a washout). **Every line still restarts at the egg** (a stray is an egg), so of about
33 minutes of play about 8 were the egg (six nests: a new line's first fish plays the whole 1:40 nest, a sibling now
a shorter one of about a minute), about 17 the lake, 5 the smolt run and 2.5 the sea.

## Running log

### Setup (t1-t14)
- **t2-t7.** The setup page is unchanged and fine: Difficulty first, then sex, home, river, and a summary line beside
  Next ("Wild · quick start · female · river · healthy river").
- **t7.** Stage card: the objective is now first under the title and names the stone: "...for a sculpin, crawl to a
  big stone and keep still low against it."
- **t11-t12.** Field guide steps: Off is the second "Off" on the Gameplay tab. The text says the steps only run on a
  Field guide first life, so on Wild the switch does nothing; harmless, but a Wild player will look for it.

### Line 1: Glacier, Brook, Moss
- **t15-t187 (Glacier, egg).** Hatch, flow chip ("turn right (D)" / "into the flow"), the pocket ("The water here has
  stopped. Crawl (W) to where the flecks move": 2 s of W and the oxygen ring went back to 100%). Sculpin at t66: the
  caption now says "Crawl (W) to a big stone, get down (C) against it, keep still." I crawled to the nearest big stone
  (about 2 s), held C, and at t82 "The sculpin moves off over the stones." **Fixed.** Flood: following the chip, never
  lost hold. Silt at t147: "Get into the bright stream of flecks beside a big stone, at its height, and stay." I
  crawled from stone to stone looking for a bright stream (t148-t163); oxygen fell to 18% and strength to 27% before
  the silt cleared; I could not tell any stream from the general falling specks. Emerged at 104 s.
- **t189-t193 (fry).** The opening gold swarms are now there for several seconds and reachable (t189-t192).
  I ate a few; the growth bar ticked. **Fixed.**
- **t262-t266.** Dolly Varden: "DOLLY VARDEN" and "WEEDS" marks, I steered at the weeds mark, burst, "Hidden in the
  weeds. The Dolly Varden loses interest." Clean.
- **t286-t293.** "Daylight ... Go down after its glow, out over the deep water." I went down and out; no glow, only
  bed. Still nothing to find by day.
- **t308-t322.** Merganser by day: caption "Out past the weeds to the deep water mark and dive (C)", chip "too shallow
  here: out to the deep water mark, then dive", a green **DEEP WATER** mark. Good wording. I steered at the mark; it
  kept swinging to the bottom edge of the screen (behind me), my fish turned after it, and while I was turning the chip
  changed to "the bird can reach you: dive". Taken at t322, about 5 s after the warning.
- **t324-t428 (Brook).** The gold swarms again at the start. At t417 a Dolly Varden: the WEEDS mark was at the top
  edge, then the bottom edge, then the right edge as the fish turned (t417-t427); I chased the weeds mark round in a
  circle and was taken at t428 (about 3.5 s).
- **t430-t545 (Moss).** Same: a Dolly Varden from the deep with the weeds behind me; for 6 s the WEEDS and DOLLY
  VARDEN marks swapped between the screen edges (t528-t544). Taken. **The Glacier line ends** at 3:52 of game
  time, before the first lake day was over.

### Line 2: Crane, Larch, Birch
- **t547-t760 (Crane, egg).** Sculpin: I crawled until I was touching a stone (t634-t642), held C: survived. Silt: I
  crawled toward stones (t713-t731), oxygen to 19%, strength 32%; survived. Emerged.
- **t761-t867 (Crane, fry).** At t856 a Dolly Varden came from above-left while I was over the shelf, with the weeds
  below me (shot 05 is this moment: the char's head, the fry and the WEEDS mark all on screen). My script steered for
  the weeds mark; it was 2 body lengths away; taken at t867, 3.5 s later. With the weeds on screen and 3.5 s, I think
  that one was mine.
- **t870-t1060 (Larch).** Hid in the weeds from a char (t960-t966; reliable). At dusk a Dolly Varden from behind
  (t1052): caption "Dart into the weeds (Shift); out over the deep, swim on away into the dark, not up." I was over deep
  water, so I swam on, flat and fast: "Lost in the dark water. The Dolly Varden gives up." (t1060, shot 06). **The new
  second escape works and is the best moment of this session.**
- **t1082-t1124.** Night, dawn: the fry glows in the dark (good). [The machine restarted here; Continue put me back on
  the fry's stage card with Larch.]
- **t1245-t1406 (Larch again, from the stage start).** Gold swarms, the weeds, a lake day. Merganser on the shelf by
  day (t1393): DEEP WATER mark at the bottom edge, so behind me. I turned toward it; the camera ended up inside the
  sloping bank and the screen was all sand, with the merganser's belly at the top (t1404, shot 04). Taken at t1406.
- **t1408-t2058 (Birch, fry).** I played safe: a little feeding at the start, deep by day, out in the dark from char.
  A merganser by day (t1744): "the bird can reach you: dive", I dived, "deep enough for the bird", it gave up. Two lake
  days, winter (energy to 39% under the ice, back by resting), spring. "This fry grew slowly this year. Another year in
  the lake would make it bigger": I left, as a skilled player would; nothing on screen said what a small smolt costs.
- **t2062-t2097 (Birch, smolt run).** The new objective names each hunter's answer. Char at the outlet: my script
  *held* burst on the char mark (my error), and "You've left the school" (t2097), but no strike. With a tap later the
  energy ring visibly drops about 10% per tap, so **a tap is a burst now**.
- **t2125-t2218.** "The river splits: fast and open ahead, or slow under the roots on your right." It came with no
  hunter about, so this time I could choose (fixed). I steered right for about 3 s to find the side channel and saw
  only dark bed, rock and the left bank (t2127-t2136; shot 08 is the same moment from line 3); the camera then pressed
  against a steep bank so the fish was at the top of the screen and half the view was rock (t2178-t2182, shot 09).
  I came out into "The fast, open channel. Dive deep (C) when a shadow crosses." without having seen a fork.
- **t2268-t2312.** A bird, dive; "Close. Back into the thick of the school."; a merganser with its own caption "Burst
  past it downstream right away (Shift), a second or two, then stop." and mark "merganser · burst past". One tap, it
  passed. **The bird-and-merganser pile-up of round one is gone:** they came 10 s apart with their own words.
- **t2334-t2437.** River mouth ("first taste of salt"), birds two at a time ("Gulls, several at once. Watch every
  shadow.": the two BIRD · DIVE rings overlap and share one label, t2446), then "First light, and the estuary." Chip
  "fresh water", then "brackish water"; salt ready rose 66% → 100% in about 40 s of waiting near the surface. "Ready for
  the sea." Good, readable.
- **t2485-t2544.** Seals: "A seal in the deep. It lunges straight as the ring on its mark runs out: burst across its
  path (Shift)." The mark sat at the right edge, then up in the corner on top of the objective text (t2542, shot 01). I
  tapped burst as its ring emptied, three times in 15 s, swimming on; the third time I was taken (t2544) about 15 s
  from the end of the estuary. I could not tell which way "across its path" was from a mark at the screen edge.
  **The Crane line ends**, at 6:40 of the session's game time.

### Line 3: Kelp, Juniper, Flint
- **t2606-t2647 (Kelp).** Pocket, then the sculpin. I crawled toward a stone until the alevin seemed beside it in the
  low camera (t2636-t2638), held C. "It is probing right beside you. Keep still, low against your stone." Taken at
  t2647 (shot 02: the alevin is a body length from the stone, but from the low camera it had looked touching). The
  caption says "your stone" whether or not you are at one; nothing tells you that you are in cover.
- **t2650-t2760 (Juniper).** The same egg again. Silt: this time I stayed still: oxygen fell to 21% and strength to 61%,
  then "The flow flushes the silt out". 1.5 s later the flow chip said "turn left (A)", the next caption was "The
  current is working you loose", and 3 s after the flush I was washed out. My turns were 1.5 s and I did not react: my
  fault, but it is the same pattern as round one's Flint: the flush, a weak fish and a surge within seconds.
- **t2765-t3099 (Flint).** Egg and lake played safe and slow (1-1.5 s turns, idling deep): one merganser escape by
  diving, char gone into the dark; left after one year.
- **t3110-t3201 (Flint, smolt run).** Char at the outlet: two taps, it passed, I stayed in the school. The split: I
  held right (D) twice for a second and still came out in "The fast, open channel" (t3174). A merganser (one tap,
  passed), then a bird: I held W + C (dive) for 5 s; the depth bar stayed near 15%; taken (t3201, shot 03). It may be
  that the main channel through the split is shallow; nothing said so. **The Kelp line ends.**

### Line 4: Rill, Pebble
- **t3203-t3444 (Rill, egg).** Sculpin: crawled until touching a stone in the low camera, held C: "moves off". Silt:
  stayed still, oxygen 27%, strength 49%, survived; then followed the flow chip at once and emerged.
- **t3445-t3482 (Rill, fry).** A Dolly Varden mark at t3479; dead at t3481. My turns were 1 s here (and for a few
  seconds two of my scripts were driving at once), so I don't count it.
- **t3483-t3786 (Pebble, fry).** Played as Flint did, with 0.6 s turns: a Dolly Varden from the deep with the weeds
  mark swinging between edges again (t3535-t3538), but I burst toward the weeds as they came on screen and "Well
  read. Food in the open is worth having, but only with cover close by." One merganser ("too deep for the merganser");
  "In the game, Dolly Varden hunt the deep by day too. If one chases, swim on into the dark" (a useful new line). Lake
  days, winter, spring; left after one year.
- **t3820-t3896 (Pebble, smolt run).** The split again: I held right for 3 s (t3837-t3843; a school-mate swam right
  across the lens and hid my fish, shot 11) and again came out in the fast, open channel. A merganser (tap, passed),
  then a seal near the river mouth, mark at the right edge: I tapped burst and my script turned right to go "across";
  the mark swung round all four edges as I circled (t3889-t3895) and the seal took me. **Pebble was the last but one.**

### Osprey, the last of the brood, to the sea
- **t3897-t4033 (smolt run, from its start).** This time I went straight down the main channel without trying for the
  side, tapped burst on each char, merganser and seal mark and swam on, dived for birds. "Gulls, several at once"
  (t3964); a dive for them took me into salt water: "Too salty, too soon. Rise (Space) into fresher water and ease off
  (hold S) until ready." (t3972), which is the opposite of "go deep for birds", two seconds apart. I kept swimming on
  rather than waiting; salt readiness still reached 100% before the end ("Ready for the sea", t4025), with one more
  seal tapped past. **"The open sea. Hunters took 18 of the 40 smolts that left the lake beside you."** A good line to
  earn.
- **t4035 (sea).** Card: "Each season, feed where the food is thick (hunters come there) or thin (safer). Swim across a
  charging hunter's path; keep away from a seal's bubbles, then turn hard and burst as it lunges." First caption:
  "Hunters come where the food is thickest. Feed there to grow, or keep to the thin patch." with **thick food** and
  **thin food** marks on screen (shot 12). The choice is clear. As the last fish I took the thin, safe patch.
- **t4036-t4175.** A "seal passing" mark (no hunt). Then for 45 s I failed to reach the thin patch: steering at its
  mark from a chase camera that turns with the fish sent the mark round the screen edges, and the up/down part was
  worse: the camera looked up through Snell's window, so "below the fish on screen" was not "deeper" (t4155, shot 13:
  the thin patch's ring just below my fish, which I circled). I reached the patch's specks once (t4161) and the season
  ended: "The first autumn at sea." I ate nothing that I could see.
- **t4175-t4351.** The ocean map (Year 1 at sea · autumn · the shelf edge · little food · a warm year), the reveal "2
  years at sea in all, then she will turn for home", an "orca passing" mark, the skip to "Summer of year 2 at sea,
  offshore in the open North Pacific" with the map's route drawn on (t4320). A seal passing. I stopped here, at 23:06
  of the session's game time, with Osprey alive, energy 100%.


## Ranked problems (worst first)

1. **Wild still ends most lines before the sea, and every retry is the egg.**
   Expected: after the fixes, a careful skilled player sees the sea on the first line or two.
   What happened: 4 lines, 12 fish; the first fish to reach the sea was the twelfth, the last of line 4, after about
   30 minutes of play. Of 33 minutes, about 8 were the egg (six nests) and 17 the lake. A stray line starts as an egg,
   so each line spends its first minutes on the stage I had already learned. With two siblings, one egg death and one
   lake death end a line before the first summer is over (line 1 ended at 3:52 of game time).
   Suggestion: this is round one's item 2 and it is the biggest thing between a Wild player and the later game. Let a
   stray line start at a later stage (it is a stray adult, after all), or count Wild's siblings per stage, or let a
   line's second and later nests be the short one. The owner's call, but as it stands the return, the grounds and the
   offspring choice are unreachable for a Wild player.

2. **Escaping a Dolly Varden depends on which way the camera faces.**
   Expected: a mark that tells me where to go, and time to go there.
   What happened: four fry died to char (Brook, Moss, Crane, Rill). When the weeds were behind me, the WEEDS mark sat
   on a screen edge and jumped between edges as my fish turned (t417-t427, t528-t544): steering at an edge arrow turns
   the camera, which moves the arrow to another edge. Out over deep water the "swim on into the dark" escape worked
   every time I used it (t1060). From the shelf there is no dark to swim into, and the weeds are often behind.
   Suggestion: when the weeds are behind, say so ("weeds behind you: turn around"), or give the edge arrow a fixed
   "turn left / turn right" word like the egg's flow chip; consider a slightly longer char warning on the shelf when
   the weeds are out of view.

3. **The merganser's "deep water" mark points behind me, and the camera fails while I turn.**
   Expected: follow the green mark and dive, as the caption says.
   What happened: Glacier and Larch died following it. Both times the mark was on the bottom edge (behind me), and
   turning toward it put the camera inside the sloping bank: the whole screen was sand with the bird above (t1404,
   shot 04). The one merganser I escaped by diving was over water that was already deep.
   Suggestion: when deep water is behind, keep the camera off the slope while the fish turns (pull up and out, as the
   lens fix does for hunters), and say "deep water behind you" in the chip.


4. **The smolt run's split can't be seen, so the choice is a coin toss.**
   Expected: two visible ways, one on my right under roots.
   What happened: three times I held right after "slow under the roots on your right" and each time came out in "The
   fast, open channel". At night in the low and high views I saw dark bed, a few stones and one bank; no island, no roots,
   no second channel (t2127-t2136, t3135-t3137, t3837-t3843; shot 08). The camera then rubbed along a steep bank
   (shot 09), and once a school-mate swam across the lens and hid my fish (shot 11).
   Suggestion: a soft mark on the side channel's mouth while the split's line is up (like the deep-water mark), or
   moonlit roots that read at night; keep the camera off the bank there.

5. **Seals at the end of the estuary: "burst across its path" from an edge mark.**
   Expected: as the ring empties, burst across and live.
   What happened: Birch waited in the brackish water as told until ready for salt (the safe play), then met three seal
   warnings in 15 s; the mark was on the screen edge and once on top of the objective text (shot 01). With the mark at
   the edge I could not tell the seal's line, so "across" had no direction. Taken by the third, 15 s from the sea.
   Pebble met a seal near the river mouth: I tapped burst and turned to go across, and the mark swung round all four
   edges as I turned (t3889-t3895). Osprey lived by tapping burst and swimming straight on.
   Suggestion: when a seal's mark is off-screen, say which side to burst ("burst left"); keep marks off the objective
   text (the objective at the top right is in the way of top-right marks). And waiting for salt readiness costs a seal
   or two: maybe say so, or put fewer seals at the estuary's end.

6. **At sea, I could not steer to the food patch I chose.**
   Expected: pick thin food, swim to it, feed.
   What happened: the thick and thin marks are clear (shot 12) and the choice is a real one. But for the 45 s left of
   the first summer I circled the thin patch: its mark swung round the screen edges as I turned, and up and down were
   worse, because from below the camera looked up through Snell's window and a mark under my fish on screen was not
   deeper (shot 13). The season ended before I ate. (A small, scripted player; a mouse player may do better.)
   Suggestion: say "food ahead / to your left / below you" on the mark or a chip, as the egg's flow chip does; or keep
   the camera level while a patch mark shows.

   Items 2, 3, 5 and 6 share a cause: **a mark on the screen's edge is hard to steer to**, because the chase camera
   turns with the fish, so turning toward an edge arrow moves it to another edge. The egg's flow chip solved the same
   problem with words ("turn left (A)"); the same words on the lake, smolt and sea marks would fix most of it.

7. **The sculpin: "against your stone" with no way to know you are.**
   Expected: crawl to a stone, get low, be safe.
   What happened: four sculpins: three survived when I crawled until the alevin touched a stone, one was taken when it
   only looked touching from the low camera (shot 02). The near caption says "Keep still, low against your stone" even
   when you are not at one. The words are right now (round one's item 3 is fixed), but there is no feedback.
   Suggestion: a "hidden" or "in the open" word on the chip (the flow chip already sits there) while a sculpin probes.

8. **Silt: still no visible stream, and staying still is as good.**
   Expected: "the bright stream of flecks beside a big stone" to be something I can find.
   What happened: in three silt events I could not tell a stream at a stone from the other falling specks (shot 10).
   Crawling between stones and staying put both ended at 20-30% oxygen and 30-60% strength; all three alevin lived.
   Then, as in round one, a flood-weakened fish meets a surge within 2-3 s of the flush (Juniper).
   Suggestion: make the gap stream a different colour or a clear rising column; give the first seconds after the silt
   clears no surge.

9. **The lake by day: nothing to do and an unseen cost.**
   Expected: "Go down after its glow, out over the deep water" to lead to food.
   What happened: by day I never found a glow in the deep (four tries). Every fry that sat deep and still lived;
   growth bars stayed low; the spring line said it "grew slowly" and nothing said what that costs. Round one's item 4,
   unchanged for a skilled player.

10. **The smolt run's "go deep" for birds.** Flint held dive for 5 s and the depth bar stayed at about
   15%; taken. If the main channel is shallow through the split, the bird line ("Dive deep (C) when a shadow crosses")
   can't be followed there. I'm not sure of this one; it needs a check from someone who can read the depth.
    In the estuary the same dive took Osprey into salt water: "Too salty, too soon. Rise (Space) into fresher water"
    came two seconds after "Gulls, several at once" and its "go deep" (t3964-t3972). The two instructions pull opposite
    ways; one line that says which wins (or that the brackish layer is deep enough for gulls) would help.

11. **Small things.** The Field guide steps switch has no effect on Wild (fine, but it is the first thing a Wild player
    turns off). Two bird rings overlap with one label in the estuary (readable). After a long chase in the smolt run my
    held burst left the school with no strike, and "You've left the school" came only after; a "stay with the school"
    hint at the first long burst would help.

## What worked

- **The sculpin line now says the stone.** Three of four sculpins escaped by doing exactly what the caption says.
- **Gold swarms at the start** last long enough to reach and eat.
- **Swim on into the dark** from a Dolly Varden over deep water: clear, works, and "Lost in the dark water" is a
  satisfying payoff.
- **The smolt run's hunters come one at a time**, each with its own caption and a mark that names the move
  ("bird · dive", "merganser · burst past", "char · burst on", "seal · burst across"). The pie in the ring shows when it
  strikes. Round one's pile-up of bird and merganser is gone.
- **A tap is a burst:** the energy ring drops about 10% per tap, and the char and merganser passed after one tap.
- **The split's line waits** for a quiet moment.
- **The estuary** reads well: chips for fresh, brackish and salt water, a salt-ready ring, "Ready for the sea".
- **The flow chip** in the egg and the merganser depth chip in the lake are still the best feedback in the game.
- **The sea's opening**: "The open sea. Hunters took 18 of the 40 smolts that left the lake beside you." is earned and
  moving; the card and first caption put the thick-or-thin choice plainly, with marks for both and a "… passing" mark
  for hunters that only pass; the ocean map with season, place, food and the route drawn on is lovely.
- **New lake lines that help**: "In the game, Dolly Varden hunt the deep by day too. If one chases, swim on into the
  dark" and "Well read. Food in the open is worth having, but only with cover close by."
- **A Wild sibling's nest is short** (about a minute), so a death in the egg costs much less than in round one.
- Death screens, the extinction map with each fish's cause, and "A stray from this river" are fast and honest.

## Could not judge

The return's track and nets, the falls, the lake crossing, the redd site, the season pass and the offspring choice:
the one fish at sea was still in her second summer there when I stopped. The sea itself I saw for only one season
of play (the first summer, the autumn reveal and the skip to the second summer), with no hunter charging.

## Outright bugs?

None certain.
- Possibly: in the smolt run's main channel a held dive did not take the fish deeper than about 15% on the depth bar
  (t3195-t3201) before a bird took it. Worth a check.
- Not a bug, but notable: the "Field guide steps" switch is offered and does nothing on Wild.
- Not a bug: after a machine restart, **Continue** put Larch back on her fry stage card and replayed the stage from its
  start; nothing was lost but the 3:40 she had lived.

## Compared with round one

| Round one problem | Now |
|---|---|
| 1. Smolt run: bird and merganser together, words disagree, a tap did nothing | **Gone.** One hunter at a time, each with its own words; a tap is a burst. Four smolts: one reached the sea; the others died to two seals (one at the estuary's very end) and a bird. |
| 2. Wild ends lines before half the game; every retry is the egg | **Remains**, and is now the top problem: four lines, one fish at sea after about 30 minutes, a quarter of play in the egg. |
| 3. Sculpin instruction kills you when followed | **Fixed** in words (the stone is named everywhere); a feedback gap remains (item 7). |
| 4. The fry's best strategy is not to play | **Mostly remains.** The opening swarms are fixed and the dark escape is new and good, but the daytime deep has nothing to find and low growth costs nothing visible. |
| 5. The camera fights hiding | **Partly.** Weeds no longer black out the screen when hidden; the camera now goes into the bank at the merganser's slope and along the smolt run's bank. |
| 6. Silt instruction worse than nothing | **Partly.** The words describe a stream, but I still couldn't see one; staying still is as good. |
| 7. Decisions in the middle of attacks | **Fixed** for the split's line. New: the split itself can't be seen. |
| 8. Instant deaths after a first sight | **Better** in the smolt run (pies in the rings). The lake char still strikes 2-4 s after its mark. |
| 9. The egg is long to replay | **Better for siblings:** a Wild sibling's nest took about a minute (Juniper 0:56, Flint 0:58). A new line's first fish still plays the whole 1:40. |

New this round, mostly from getting further: marks on the screen's edge that can't be steered to (the weeds and deep
water behind the fish, a seal's "across", the sea's food patches; items 2, 3, 5 and 6), the smolt run's split that
can't be seen (item 4), and "go deep" for gulls against "rise" for salt in the estuary (item 10).
