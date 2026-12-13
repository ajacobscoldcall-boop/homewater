# Wild from the screen, round five (an experienced gamer, hard difficulty)

## Setup

- Build: `a7df122` (branch `wg5`), `npx vite build`.
- Harness: `node tests/aiplay/session.mjs start --port 4302 --quality low --viewport 1280x720 --out tests/aiplay/out/wg5`. Keyboard only, keys chosen from what the screen said (captions, marks and their words, chips, rings). I read no source, sim state, docs or earlier reports.
- Settings: Play log on. New lineage: **Wild**, **female**, quick start, small creek, healthy river.
- About 2,460 turns, about 20 minutes of game time (play log: 19.8 min, 4 lives, 13 stage attempts). Play log: `docs/aiplay/playlogs/wg5.json`.
- For long stretches I used small shell loops that read the printed marks and held or tapped the key the mark named. Where a loop, not the game, caused a death I say so below.

**Result: no spawn.** One home-born line died out (egg to estuary), then three stray-adult lines. The best fish (Glacier, the stray's first sibling of the third line) reached the nursery lake with its colours at 100% and 11% fat, and was taken by a bear in the inlet trough at turn 2455. The grounds, the redd choice and "let the season pass" were never reached.

## What happened, fish by fish

| # | Fish | Line | Stage reached | Died | Cause | Whose fault |
|---|---|---|---|---|---|---|
| 1 | Riffle ♀ | Riffle (home-born) | Fry | T165 | Dolly Varden | Mostly mine: my loop swam forward for about 3 s on the "weeds · behind · turn right (D)" mark instead of turning at once. |
| 2 | Cedar ♀ | Riffle | Fry | T217 | Dolly Varden | Shared. I dashed with Shift for 4 s; the weeds mark swapped side almost every 0.5 s turn (turn right, turn left, turn right, dive) and energy ran down to 8%. |
| 3 | Osprey ♀ | Riffle | Smolt run, estuary | T524 | Gull | Shared. "Ready for the sea: swim on out to the open sea (W)" came while two "bird · dive, then up" marks with pies were on screen; I followed the caption and swam W. |
| 4 | Fireweed ♀ | stray adult line 1 | Return, nets | T549 | Gillnet | Mostly mine. My steering taps overshot; the GAP ring swung across the screen (x 485, 972, 449, 561, 737, 362 over six turns) and a NET ring appeared one turn before the catch. |
| 5 | Loon ♀ | line 1 | Home river, first bear | T613 | Bear | Mine, by misreading: the line says "Wait below until it swipes"; I held S (which the seal line calls "hold still"), stayed in place, and was taken. The "out of reach" ring was at the bottom of the screen and I didn't go to it. |
| 6 | Heron ♀ | line 1 | Home river, rapids | T915 | Exhaustion | Shared. Hooked at T762 (freed after 5 pulls; fat 47% to 32%), then lost in the boulders for 140 turns. |
| 7 | Marsh ♂ (jack) | stray adult line 2 | Home river | T1126 | Angler | Mine: my loop held W for 0.8 s after the hook before bursting; three of five pulls done when landed. |
| 8 | Sorrel ♂ | line 2 | Rapids, below falls | T1434 | Exhaustion | Shared: lost among boulders and banks (T1240-1430). |
| 9 | Alder ♂ | line 2 | Plunge pool | T1810 | Exhaustion | Shared. My one leap attempt (T1706) was a W+Shift burst while facing away from the "leap here" ring; fat was then too low to recover. |
| 10 | Cotton ♀ | stray adult line 3 | **Over the falls** (T2218), then upper river | T2230 | Bear | Mine: my loop kept W held through a fresh bear warning. |
| 11 | Glacier ♀ | line 3 | **Nursery lake**, colours 100% | T2455 | Bear | Shared. See problem 3. |

The second stray line was all male (I could not choose the stray's sex), so it could never have done the female tasks.

## Top five problems

### 1. The home river below the falls eats whole lines (5 of 11 deaths, 3 by exhaustion)

The rapids are a maze for someone who sees only the screen. In the low chase view the camera is often down among rocks or against a bank (T1620-1621: the whole frame is grey-brown rock, `08-camera-in-rock`), and the "upstream" mark often says "· behind". Three fish ran out of fat there, swimming without making progress.

- The **stuck chip and the upstream mark disagree**. At T1779 the chip said "stuck: turn right (D), away from the bank" while the mark said "upstream · turn left (A)" (`07-stuck-chip-vs-upstream`). At T861 the chip said "turn left (A)" with the upstream mark on the right. In this case I got stuck by holding W+C into the bed, so I caused the stuck state. The two cues still contradict each other.
- "**You are swimming back down the home river toward the sea. Turn round: home is upstream (marked).**" (T1096, `06-swimming-back-down`) came after I followed the "out of reach · let go, drift back" mark to wait out a bear. Waiting as told carried the fish into a "wrong way" line.
- "**go now · past the bear**" marks stayed on screen for 20 or more turns after the bear was passed (T1461-1473, T2306-2312), sometimes with turn words ("turn right (D)") pointing away from upstream.
- The fat ring falls about 0.5% per 0.4 s turn while swimming. Each bear wait ("drop back out of its reach until it swipes", 15-20 turns) and each lost minute in the rapids costs 5-10% fat that cannot come back.

### 2. The falls: three marks take turns, and a stale caption sits over the whole approach

Approaching the plunge pool, the mark changed between "**falls · leap · turn left (A)**", "**run from here**" (with "· rise (Space)") and "**leap here**" from turn to turn (T1556-1573, T2175-2205). The words do not say which one to follow now. "Run from here" could mean "flee" (`09-run-from-here-stale-ledge`). For the whole falls sequence, including the leap itself, the caption still read "**A low ledge by the bank, just awash. Try a hop over it…**" (T2175-2214), so it did not say anything about the falls.

Once I understood it, it worked well: from the "run from here" ring, turned to the "leap here" ring with no turn words, held W+Shift, the **leap** ring filled 0 → 72 → 100% "(ready)" and Cotton cleared the falls on the first try (T2205-2218, `10-falls-leap-ready`, `11-over-the-falls`). The one failed approach (Alder, T1706) was my burst while the fish faced away from the ring.

### 3. Waiting in the lake: the fish drifts back into the bear trough

Glacier reached the lake ("The river opens into a lake this fish has never seen", T2407). The chip said "**low fat: rest deep and still**", and the caption said "**Not ready to spawn yet. In the game, you wait out in the open lake, past the river's channel.**" I swam 1.5 s in, dived, and rested still. Over about 12 s of resting the fish drifted back into the inlet trough (T2417, `12-lake-wait-drifted-into-trough`), where a bear warned twice. Colours reached 100% at T2440 ("The spawning colours have come on. Ready: go home."), but there was **no HOME mark or home direction** on screen. The fish, still in the trough with 13% fat, made no visible progress up it for three turns (the "go now" mark stayed at y ≈ 107-116). The next bear's mark said "**out of reach · let go, drift back · behind**". I held S, which earlier lines call "hold still", so the fish did not drift, and the bear took it at T2455 (`13-lake-trough-bear`). Partly mine: I stopped too close to the inlet, and S is not "let go". The game's part: resting where the chip told me to carries the fish back into danger, and "let go" names no key.

### 4. Lines that contradict a live threat

- Estuary (T523-524, `03-estuary-ready-vs-gulls`): with salt-ready at 100% the caption said "Ready for the sea: swim on out to the open sea (W), the way marked" and showed a green "to the open sea" ring, while two orange "**bird · dive, then up**" marks with running pies were beside it. Following the caption killed the last fish of the home line.
- Fry (T209-216, `02-fry-weeds-mark-flips`): during one Dolly Varden chase the weeds mark said "turn right (D)", then "turn right (D) · dive (C)", "turn right (D)", "turn right (D) · rise (Space)", "turn left (A) · rise (Space)", "turn left (A)", "turn right (D)" in successive half-second turns. Following each instruction as it came had me zig-zag until energy hit 8%.
- First fry death (T160-164): the first weeds mark was "· behind · turn right (D)". My loop kept swimming forward for about 3 s before I turned, so this one was mine; the point is only that the shelter starts behind the fish.

### 5. Nets and the coast: the GAP ring is hard to steer onto, and the coast after the nets has no mark

On a "more nets" year (T542-549, `04-nets-gap-swings`) the GAP ring is small and far away. Each 0.15 s turn tap swung it across most of the screen width, and the NET ring appeared only once the fish was already at the mesh. My overshooting caused this death, but a quarter of a second of A or D moves the target by about 500 px in the low view. With the high view (V) Cotton and Alder passed three net lines cleanly (T1863-1890). Past the nets, Cotton turned off the track (it had said "turn right (D)") and spent 120 turns at wrong mouths ("This river doesn't smell like home… Turn around", "This river smells almost like home", "The pull has faded…"). For long stretches the screen showed no mark at all (T2012-2043, `14-coast-no-mark`), until a "home river · behind · turn left (A)" mark finally appeared at T2044 and led straight in. That mark is what a stray with a faint scent needs, and it came late.

## What felt fair and good

- **Egg stage** (`01-egg-sculpin-stone`): every threat said what to do and the chip confirmed it. Flow chip "turn left (A)" / "into the flow"; "still water: crawl out (W)" with a "moving water" ring; sculpin "against the stone: keep still"; flood; silt "still water: go higher (Space)" then "in moving water". I survived the full first-life nest (about 2 min, 9 of 12 brood-mates lost to the flood) on the first try.
- **Lake days**: "Lost in the dark water. The Dolly Varden gives up." and "Too deep for the merganser. It gives up." came exactly when I did what the mark said. The "deep enough for the bird" chip is very good.
- **River bears**: "Wait below until it swipes, then swim past while it rests" followed by "It has swiped. Go now…" with a green "go now · past the bear" ring is clear, and it worked every time I waited for the swipe (more than eight bears).
- **Seals in the estuary**: "still, burst on lunge" changing to "lunging: burst" worked both times.
- **Hooks**: the "hooked: burst 5 more" chip counting down is clear and fair. Pressing burst five times freed Heron in time.
- **The leap**: when it worked, the "leap 100% (ready)" ring made the timing obvious. Cleared first try.
- **The stray adult**: the extinction screen's offer and the card ("A stray, born in another river…") were clear. "It starts with 73% fat: what the brood had left by here" on a resumed sibling's card is useful.
- **The lake colours ring** rising 1 → 100% in about 35 s of waiting, with "rest deep and still", is easy to read.

## Notes on my own play

Several deaths were my scripting, as marked in the table: Loon (held S), Marsh (late burst on the hook), Cotton (loop held W through a bear warning), and partly Fireweed and Alder. A careful human would probably have saved two or three of these fish. Even so, the home river below the falls drained fat faster than I could find my way through it.
