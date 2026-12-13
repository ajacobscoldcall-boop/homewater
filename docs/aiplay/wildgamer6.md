# Wild from the screen, round six: a female who never reached the gravel

A skilled gamer who had never seen the game played the built game (`6cf7a2e`) on Wild, from the screen only, keyboard
only, default settings except Wild and female, Play log on. The aim was a female who digs a redd, spawns, covers,
guards and tries "let the season pass". Harness: `tests/aiplay/session.mjs` on port 4306, Low quality, 1280x720. Small
reactive helpers in `scratch/wg6/` (untracked) read only what the harness printed (captions, chips, ring names, marks
and their screen places) and pressed keys. 2,291 turns, about 18 minutes of game time.

Play log: `docs/aiplay/playlogs/wg6.json` (exported with the game's own button through a short Playwright script on the
harness profile; the harness did not catch the download). Screenshots: `docs/gallery/aiplay-wildgamer6-*.png`.

## How far

**No fish reached the lake, let alone the spawning grounds. Four lines died out; 12 fish died.** The female goal was
never in reach: the founder's line ended on the smolt run, the first stray was a female who died in the home river, and
the next two strays were **males** (the stray's sex is not offered).

| Line | Fish | Got to |
| --- | --- | --- |
| Riffle (founder, female) | Riffle, Lupine, Wren | the smolt run's split (Wren) |
| Rill (stray, female) | Rill, Tansy, Sorrel | the plunge pool below the falls |
| Osprey (stray, **male**) | Osprey, Riffle, Wren | over the falls, the fork (Osprey) |
| Yarrow (stray, **male**) | Yarrow, Sorrel, Wren | over the falls (first try), the fork, back down the wrong branch |

Nothing past the fork was seen. The lake crossing, the grounds, digging, covering, guarding and the season pass are
untested here.

## Every death

| # | Turn | Fish | Where | Cause on screen | Fault | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 85 | Riffle | egg | "Washed out" | mine, shared | After "The sculpin moves off over the stones." my script idled in 1.5 s turns. The chip said `turn right (D)` at turn 80; the `hold` ring read 83% at 81, 21% (critical) with "The current is working you loose" at 82, dead at 83. About 3 s from chip to death; a player watching would have turned. Shot 01. |
| 2 | 266 | Lupine | lake, by day | "Taken by a Dolly Varden" | shared | I had risen near the surface (depth bar empty) though the line said "not up". Two turns (0.8 s) before death the caption read **"Lost in the dark water. The Dolly Varden gives up."** while the chip still said "a Dolly Varden is hunting you: swim on away (W), into the dark" and a char filled the lens. Shot 02. |
| 3 | 539 | Wren | smolt run, at the split | "Taken by a diving bird" | mostly my script | Chip: "too shallow to dive here: burst (Shift) to the deep water mark, then dive"; the mark read "deep water · burst across · behind · turn left (A)". My helper kept steering for the side channel and never burst. The deep water was behind me, and the bird struck about 2.4 s after the chip. Shot 04. |
| 4 | 865 | Rill (stray) | home river, below the falls | "Exhausted" | shared | 100% fat at the coast to 0 in about 135 s of play. Big costs: ten seconds or more waiting out each of about six river bears; chasing a "go now · past the bear" mark that stayed ahead for 55 turns (791-846, fat 22 → 7%); my own bursts after each swipe (about 1-1.5% fat each). Shot 05. |
| 5 | 1090 | Tansy | rapids | "Exhausted" | shared | Started at 86%. Hooked once (5 pulls, fat 57 → 44%), lost among the rapids' boulders with the camera inside them (turns 1028-1036, 1065), circled on "stuck" chips that changed sides every turn (954-963). Shots 06, 07. |
| 6 | 1262 | Sorrel | plunge pool | "Exhausted" | mine | My bursts at 23-25% fat despite "Reserves are running low ... Don't burst now". Also, from turn 1181 I had pressed V twice and was in first person without knowing it: the screen was one flat colour (shot 08). |
| 7 | 1490 | Osprey (stray, male) | home river | "Taken by a bear" | mostly the game | I did exactly what the mark said, "out of reach · let go of every key, drift back", for four turns (1486-1489, no keys held) and was taken while drifting. A fallen log hid the fish and the ring. Shot 10. |
| 8 | 1580 | Riffle | above the falls | "Taken by a bear" | shared | The out-of-reach mark jumped from the right (82,38) to below the fish (52,64) to the far left ("turn left (A)", 12,67) within three 0.4 s turns. I had also just risen to get over a riffle. Shot 11. |
| 9 | 1636 | Wren | above the falls | "Taken by a bear" | mostly the game | The out-of-reach mark moved 75,17 → 34,25 → 11,55 (turn left) → 89,60 (turn right) → 63,59 → 49,44 over seven turns while I steered at it along a bank. |
| 10 | 1771 | Yarrow (stray, male) | rapids below the falls | "Taken by a bear" | shared | I held S (ease off) beside the bank. The caption was "A bear again. Drop back into the pool below..." and the ring was `wait: bear 0% (critical)`. The "out of reach · turn left (A)" mark came only in the last frames. |
| 11 | 2137 | Sorrel | fork, wrong branch | "Exhausted" | shared | 81% at the mouth. A wrong branch at the fork with a faint scent; the go-now mark again led for 30+ turns. |
| 12 | 2286 | Wren | fork, wrong branch again | "Exhausted" | shared | Started 60% above the falls, went up the same wrong branch as its sibling, then was hooked (fat 28 → 16%). |

Tally: the home river took 9 of 12 fish (4 bears, 5 exhaustion), all in stray lives. Faults: about 3 mine or my
script's, 2 mostly the game's, 7 shared.

## Top five problems, by cost to a player

### 1. Bears in the home river: the "out of reach" mark moves, and following "drift back" gets you eaten (3 deaths, plus most of the fat)

Every pool between the mouth and the fork had a bear. Each warning is "A bear at the bank. Wait below until it swipes,
then swim past while it rests. Or dash across (Shift)." or "A bear again. Drop back into the pool below, out of its
reach, until it swipes; then go past. Or dash (Shift)." Waiting costs 3-10 s each, and fat keeps burning while you wait
("A bear, and your fat is low: ..." from 50% fat on).

- The out-of-reach ring is placed fresh each frame. Steering at it, the target swaps sides (deaths 8 and 9). A player
  can't chase a ring that crosses the screen in a second.
- "out of reach · let go of every key, drift back" is the only mark that tells you to do nothing. Doing nothing got
  Osprey taken (death 7, shot 10), and below the falls Sorrel (Rill's line) got "out of reach · let go of every key, drift back ·
  behind" with the bear also "behind · on your right" (shot 09): drifting back meant drifting toward the bear.
- What worked every time: hold S where I was when the warning came, then on "It has swiped. Go now" press W+Shift for
  about 1 s. That isn't what the marks ask.

### 2. The "go now · past the bear" mark is never reached and pulls the fish along (about a third of the fat in three lives)

After a swipe, "go now · past the bear" sits ahead of the fish and stays there long after the bear: turns 791-846
(Rill, fat 22 → 7%, shot 05), 1150-1157, 1598-1627, 2038-2066. A player who follows it swims on at full effort and
never "arrives"; the mark is still up when the next bear warns, so two hunters' marks are on screen at once (for
example `go now · past the bear@62,31 upstream@52,42` frozen for 10 turns while the chip said "stuck: turn left (A),
away from the bank"). Once it sat over a shallow riffle the fish could not cross without rising (shot 11's lead-up,
turn 1574).

### 3. The rapids: camera inside boulders, chips that flip sides, no upstream for long stretches (2 exhaustion deaths)

- The camera ends up inside or behind the rapids' boulders. A rock wall fills half the screen (turns 1028-1036, 1065,
  1225-1231; shot 07), or a log hides the fish and its ring (shot 10).
- "stuck: turn left (A), away from the bank" and "stuck: turn right (D), away from the bank" alternated every turn
  for ten turns (954-963, shot 06); following each one is a zigzag on the spot.
- For long runs there is no mark at all in the rapids, only lure arrows ("lure · behind · on your left"). The one
  green "upstream" mark kept swinging behind me, so I went in circles past the same lure four times (turns 1013-1077).
- On Wild, holding W in the rapids made no headway (turn 1077: W held 4 s, same rocks in view).

### 4. Strays: the sex isn't offered, and the fork is a fat-costly coin toss repeated by siblings

- After an extinction the offer is "A stray from this river". There is no choice of sex: two of three strays were
  males. A player who set out to play a female is blocked for whole lines. (The setup page let me pick female for the
  founder; nothing equivalent comes with a stray.)
- With a stray's faint scent, the fork says "The river forks just above, and the smell of home is faint. Follow the
  specks up one branch; back out if they fade." I picked the wrong branch three times out of three (Osprey, Sorrel,
  Wren). The back-out cost 10-15% fat each time. The "wrong branch · tried" mark appeared only after the sibling had
  tried it again; the sibling seems not to know what its brood-mate learned.

### 5. The falls pool: mixed messages and a current that empties the pool (cost me two approaches, and death 10)

- At the falls the lip bear's line, "A bear on the lip of the falls. When it reaches in, drop deep into the pool.",
  and the river bears' "A bear again. Drop back into the pool below..." came within seconds of each other. The ring
  reads `wait: bear 0% (critical)` and then grows (1%, 6%, 11%, 23%, 25%). I could not tell whether 0% meant "safe" or
  "go", or what the percentage measured. Shot 12.
- "Drop deep into the pool" as told (I held C) and the current carried the fish out of the pool and back down into
  the rapids (turns 1835-1854). Then the run back up met another rapids bear.
- When it worked, it worked well (see below).

## Smaller points

- **First person by accident:** V cycles three views, and nothing on screen says which one is on. After two presses
  the screen was one flat colour with only the HUD (shot 08, turn 1181). I played about 200 turns without seeing my
  fish before I understood.
- **Egg:** the surge after the sculpin comes fast. The chip and the `hold` ring are clear, but 83% → dead took about 3 s.
- **Fry:** "Lost in the dark water. The Dolly Varden gives up." followed by death 0.8 s later (shot 02) reads like a
  broken promise. Early in the lake the camera looked straight down at the bed (turn 256). Long stretches with nothing
  to do: about 35 turns (turns 281-316) of empty screen in the first summer, and winter is about 30 s of holding still.
- **Smolt split:** the channel labels interleave. "MAIN CHANNEL · FAST, OPEN" sits beside the right-hand ring and
  "SIDE CHANNEL · SLOW, ROOTS" under the left-hand one (shot 03), so it is not obvious which ring is which.
- **Smolt bird:** the escape mark was behind me, "deep water · burst across · behind · turn left (A)". The bird gave
  about 2.4 s; turning round and bursting across in that time is hard.
- **Lures:** lure arrows ("lure · behind · on your left", "lure · on your right") were on screen nearly all the time in
  the home river. They are noise beside the marks that matter.
- **Hook:** the countdown chip ("hooked: burst 5 more" → 1 more) is clear; but on Wild each hook took 8-13% fat.
- **The "Reserves are running low" caption** stays on screen through the leap and the next bear, and covers newer lines.
- **Play log panel** said "4 lives logged (14 stage attempts)" for 12 fish; fine once you know siblings are attempts.

## What felt fair and clear

- **Egg:** the flow chip ("turn left (A)" / "turn right (D)" / "into the flow"), the "moving water" mark in the pocket,
  and the sculpin's "stone · hide" plus "against the stone: keep still" got a fish through pocket, sculpin and flood
  on the second try ("The flood passes. It took 10 of the 12 alevin hatched around you.").
- **Fry merganser:** "too shallow here: out to the deep water mark, then dive", then "deep enough for the bird". Clear,
  and it worked.
- **Nets:** "gap · on course" took every stray through the coastal nets with no trouble (three crossings).
- **The falls leap:** "run from here", then "leap here" with W+Shift held, the ring at `leap 100% (ready)`, and "Over
  the falls!" on the first try, twice (turns 1390 and 1964; shot 13).
- **Bear swipe-then-dash** in deep water: holding S and dashing on "It has swiped. Go now" never failed.
- **Death and extinction screens** are clear, and the route map with crosses (shot 14) shows at a glance where the
  line died.

## Screenshots

| File | What |
| --- | --- |
| `aiplay-wildgamer6-01-egg-current-working-loose.png` | hold ring critical, "working you loose", seconds before the washout |
| `aiplay-wildgamer6-02-fry-char-gives-up-caption.png` | "The Dolly Varden gives up." with a char at the lens, just before death |
| `aiplay-wildgamer6-03-smolt-channel-labels.png` | the two channel labels interleaved with their rings |
| `aiplay-wildgamer6-04-smolt-bird-deep-water-behind.png` | "too shallow to dive here", deep water mark behind |
| `aiplay-wildgamer6-05-go-now-mark-unreached.png` | "go now · past the bear" still ahead, fat critical |
| `aiplay-wildgamer6-06-rapids-stuck-chip.png` | stuck chip in the rapids (it alternated left/right) |
| `aiplay-wildgamer6-07-rapids-camera-in-boulder.png` | camera inside a rapids boulder |
| `aiplay-wildgamer6-08-first-person-blank.png` | first person by accident: a flat screen |
| `aiplay-wildgamer6-09-drift-back-toward-bear.png` | "drift back · behind" with the bear also behind |
| `aiplay-wildgamer6-10-bear-death-behind-log.png` | taken while drifting as told; a log hides the fish |
| `aiplay-wildgamer6-11-out-of-reach-jumps.png` | the out-of-reach mark now on the left, a moment after it was right |
| `aiplay-wildgamer6-12-plunge-pool-wait-bear.png` | plunge pool, "A bear again", `wait: bear` ring |
| `aiplay-wildgamer6-13-over-the-falls.png` | "Over the falls!" on the first leap |
| `aiplay-wildgamer6-14-line-ends-map.png` | "The Rill line ends" with the route map |
