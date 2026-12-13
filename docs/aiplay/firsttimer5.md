# AI first-timer, round five (13 Dec)

A first life played from the screen only, as a newcomer, on build `a7df122`.

## Setup

- Harness: `tests/aiplay/session.mjs` on port 4300, `--quality low`, 1280x720, out folder `tests/aiplay/out/ft5` (git-ignored).
- I read only `tests/aiplay/README.md`. I read no game source, docs or earlier reports.
- Settings, Play log: On. Then New lineage with every default: Field guide, Quick start, female, small creek, healthy river, Unflinching. Guide on.
- Keyboard only during play. I chose keys only from what the screen said: captions, Field guide steps, marks and their words, and chips.
- 1,938 harness turns. Most turns were 0.3-1 s of game time. In quiet stretches I used small shell loops that read the printed marks and held the key the mark named (for example "turn left (A)"). I looked at a screenshot whenever something new came up.
- Play log exported to `docs/aiplay/playlogs/ft5.json`. The browser download was taken from Playwright's temp artifacts folder. The log holds the whole first life and the first second of the chosen offspring's egg.

## Result

I finished a whole first life. The sixth fish of the brood (Vetch) spawned 3,979 eggs, "0.61× an average female". I chose an offspring (Moss, female). All five siblings were used up; the last one spawned.

| Stage | Fish | Game time (s) | Outcome |
|---|---|---|---|
| Egg and alevin | Tansy | 112 | completed (2 of 12 brood-mates left) |
| Fry in the lake | Tansy | 205 | completed: one year, then the current took her out |
| Smolt run | Tansy | 122 | died: gull, in the estuary after "salt ready 100%" |
| Smolt run (estuary checkpoint) | Lupine | 74 | completed: "Hunters took 35 of the 40 smolts" |
| Ocean | Lupine | 337 | died: salmon shark, year 3 winter |
| Ocean (later spring) | Heron | 113 | died: salmon shark |
| Ocean (later spring) | Aspen | 142 | completed, 3 years at sea |
| Return | Aspen | 158 | died: exhausted at the fork, fat 0% |
| Return (above the falls, 60% fat) | Alder | 70 | died: bear, in the lake while waiting for colours |
| Return (lake, 60% fat) | Vetch | 137 | completed: "The scent is unmistakable. Home." |
| Spawning | Vetch | 120 (48 played; then the season pass) | spawned, quiet site, 3,979 eggs, 0.61× |

The whole life took about 26.5 minutes of game time.

## Deaths and whose fault

1. **Tansy, gull, estuary (turn 559).** My fault. From turn 456 I had "Ready for the sea: swim on out to the open sea (W), the way marked". I spent about 90 s circling in the estuary, because my loop over-turned on the "to the open sea" edge arrow (problem 4). At turns 556-558 "Gulls. Dive (C) until they strike…" was up with two bird marks. My loop kept holding W without diving, and stopped only at the next turn. The game warned clearly.
2. **Lupine, salmon shark (turn 910).** My fault. I was idling in 4 s turns through the later sea years. At turn 906 "shark passing" was shown and at 909 a "SHARK" mark with a filling pie. The strike came inside my next 4 s turn. A person watching would have had time to react.
3. **Heron, salmon shark (turn 996).** Mostly mine. "A fast grey shape below: a salmon shark. It will strike in a straight line. Swim across its path." came at turn 985. My script held W+D for ten turns, which swam the fish in a circle. The shark mark went from left to behind to right and back. I never knew which way "across" was. The mark says only "SHARK", with no direction words (problem 3).
4. **Aspen, exhausted (turn 1482).** Mixed, mostly mine. She entered the home river with 83% fat and reached the fork with 0%. In between I lost about 30 s pressed against banks in the rapids ("stuck" chip, problem 2). I burst four times in a row at the wrong spot (turns 1344-1347), turned back down the river once (turns 1356-1372) and took three runs at the falls before the leap ring filled. The game's lines were right ("Reserves are running low… Don't burst now"). The falls area's marks changed faster than I could follow them.
5. **Alder, bear, lake (turn 1604).** Mine. She was resting deep as the guide said, with colours at 80%. At turn 1603 "A bear, and your fat is low: drop back…" came with an "out of reach · turn right (D)" mark. My loop had no stop in it and idled 2 s more.

No death was clearly unfair. Four of the five came while my own script was idling or circling.

## Top five problems

### 1. Crossing the home lake: the bear "wait until it swipes" never resolves, and the way home disappears (turns 1625-1870)

- After "Ready: go home", the screen often showed nothing to follow. For eight turns (1643-1650) no specks and no mark were on screen. The same happened at 1731-1739 and at 1752-1758. The HOME mark comes only after a while off the plume.
- When it came, it sometimes led into a cove with a "back out" mark (1722, 1759). I swam in and out of two dead ends.
- At a stream mouth: "A bear, and your fat is low: drop back out of its reach until it swipes, then swim on past while it rests." I held S, out of reach, for 20 turns (8 s, 1809-1828) and earlier for 12 s (1667-1698). The bear never swiped. No "go now" came, and the warning caption stayed up all the time. In the home river the same advice had worked, with an "out of reach" ring and then "It has swiped. Go now" (1222, 1495, 1526). At the lake's home stream mouth (1665-1698, 1808-1828) the bear had no "out of reach" ring and no "go now" came. Elsewhere in the lake (1603) an "out of reach" ring did show.
- What finally got me home was the other choice: I dashed past the bear with Shift along dense specks (1869-1872).
- Shots: `aiplay-firsttimer5-01-lake-bear-waits.png` (turn 1828), `-02-lake-lost.png` (1722), `-03-lake-home-specks.png` (1845, the specks that did lead home).

### 2. The rapids and falls: stuck on banks, camera inside rock, too many marks (turns 1247-1460)

- The "stuck: turn right (D), away from the bank" chip stayed up for 16 turns (1269-1285). It came back at 1253, 1564 and 1590. Twice the camera was inside the bank or a boulder: in shot 1563 the screen is a wall of mud with only the chip. Shot 1431 is a grey rock face with the fish behind it.
- Near the falls the marks change from turn to turn: "run from here", "leap here", "falls · leap · behind · turn left (A)", "upstream", "go now · past the bear", "lure". I followed "upstream" round a boulder and got "You are swimming back down the home river toward the sea. Turn round" (1356-1372).
- The guide step ("From the foot of the pool, swim at them just under the surface and hold burst (Shift)") names neither "run from here" nor "leap here". Swimming from "leap here" without Shift got the leap ring only to 30% (1307-1309). Once I held W+Shift from "leap here", the ring filled to 100% "ready" in four turns and she cleared it (1457-1462). That part worked well.
- Shots: `-04-stuck-in-bank.png` (1563), `-05-back-downriver.png` (1361), `-06-leap-ready.png` (1460).

### 3. Marks that hide each other, and hunters at sea with no move words (turns 541, 557, 909, 993, 1885-1887)

- On the grounds the bear's red label "BEAR · ON YOUR LEFT" was drawn over "BEST GRAVEL · BUSY". It could not be read in shot 1887, and in shot 1885 "BEAR" sits under "BEST GRAVEL".
- In the estuary the green "to the open sea" ring lost its label next to two bird marks. The harness read the label as `?` at turns 541 and 557.
- At sea the hunters' marks say only "SHARK" or "ORCA · ON YOUR LEFT" (909, 993, 1015). Earlier stages taught me to read a move from the mark ("bird · dive", "seal · still, burst on lunge", "merganser · burst past"). At sea, the only move ("swim across its path") is in a caption, and the mark doesn't say which way across is.
- Shots: `-07-labels-overlap.png` (1887), `-08-gulls-unlabelled-ring.png` (557), `-10-shark-mark.png` (909).

### 4. Leaving the estuary: the "to the open sea" arrow flips sides (turns 456-559)

- After "salt ready 100%" the way out was an edge arrow that kept changing between "behind · turn right (D)" and "turn left (A)". At turns 643-653 it was right, left, left, right, right, right, left, left within 5 s.
- Gulls and seals kept coming, each with its own instruction, while I tried to leave. I was in the estuary for about 90 s after being ready (my first fish), and again for about 80 s with the sibling.
- Part of this is my turning: I held a turn key for 0.4-0.5 s and overshot. But the arrow gave no sense of how far to turn. It sat at the screen edge saying "behind" until it suddenly became a ring on the other side.
- Shot: `-09-estuary-open-sea-behind.png` (511).

### 5. Spawning: no feedback at the site's rim, and a few lines out of step (turns 1877-1906)

- The guide said "Stop over one and dig (hold E)". I held E for five turns (1877-1881) at the edge of the quiet site's ring. Nothing happened and nothing said why, while the current drifted me off the site (1885). Once I was well inside the ring, digging started at once: "redd 11%… 27%…" (1889-1890).
- "A male has joined you. He stays close while you dig" came while digging (1891). The next step then said "Wait over the finished redd… for a male" (1895).
- At "covered 100%" the line "A char is after the loose eggs. Face it and charge it off (Shift), then cover the eggs (hold E)" appeared (1906). The eggs were already covered.
- Shots: `-11-dig-at-rim.png` (1881), `-12-char-after-covered.png` (1906).

## Smaller points

- Offspring cards: all three said the same line, "Deep-bodied: harder work against the flow in high water." No card was marked Suggested. The bars were the only way to choose (turn 1931; `-13-offspring-same-line.png`).
- Fry: right after "Hidden in the weeds. The Dolly Varden loses interest" the frame went almost blank teal for two turns, with only the HUD and a faint fish (turns 155-156; `-14-fry-empty-frame.png`). It looked like the camera was in the weeds.
- Fry feeding: "4 / 5 eaten" stayed up for about 150 turns (144-291). The food mark flipped between "behind", "turn left" and "turn right" while I chased it. Then the guide jumped from step 4 to step 6; I never saw step 5. My overshooting was part of this.
- Fry spring: I did neither of the two choices, and "Do neither, and the current takes you out" happened as promised.
- The lake's "colours" ring is red and full when ready (1624). Red read as danger to me until I saw "colours 100%".
- The return's first fish began with "Coming home from the open sea" and a big run. I met one net line with a GAP ring and got through on the first try (1175-1190).
- Five sibling deaths meant five naming screens (Accept each time). It is a small stop each time, though the names are a nice touch.
- The ocean card says of a seal "keep away from its bubbles"; I never saw a seal at sea, only sharks and orcas, so I couldn't check it.
- Stage-card texts are long but the "objective" sits above the map; I read it every time.

## What worked well

- **The egg.** "not facing upstream yet: turn right (D)" on the guide, the flow chip ("into the flow", "turn right (D)") and the hold ring made the flood easy. The silt's "MOVING WATER" ring and "still water: go higher (Space)" / "go lower (C)" chip got me to moving water, with oxygen at 21% (turns 67-92).
- **Seals in the smolt run.** "seal · still, burst on lunge" turning into "seal · lunging: burst" with a pie clock worked every time I tried it (about ten seals across both smolt fish): hold S, burst when it says lunging (turns 421-428, 448, 476, 491, 538).
- **Smolt-run birds and mergansers.** "too shallow to dive here: burst (Shift) to the deep water mark, then dive" with a "deep water · burst across" mark (turn 401), and "merganser · burst past", both worked.
- **The channel split.** "side channel · slow, roots" and "main channel · fast, open" marks were clear (388).
- **Home river bears.** "out of reach" ring, then "It has swiped. Go now" with a "go now · past the bear" mark worked three times.
- **The leap ring** at "leap here" filled visibly and said "ready" (1460).
- **The fork:** "Home is up the left-hand branch as you face upstream: follow the HOME mark" was exact and correct.
- **The lake wait:** "rest deep and still" worked: colours went 3% to 100% in about 15 s of game time (1608-1623) with "Cool water below the warm top layer".
- **The season pass** (R) was offered at the right time ("Keep guarding, or end the season here (R)"). It went straight to "Autumn turns to winter" and the recap.
- **The recap's life map** showed the whole route with each sibling's death marked (1929).
