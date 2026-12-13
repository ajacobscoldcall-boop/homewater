# Phone playtest 4: a first life by touch, from the screen alone

## Setup

- Build: commit `45e4f31` ("Progress: second publish Saturday evening"), `npx vite build`.
- Harness: `tests/aiplay/session.mjs start --port 4306 --viewport phone --out tests/aiplay/out/ph4` (Pixel 7 held sideways, 863x360 CSS pixels, `?quality=low`).
- New lineage, all defaults: Field guide, quick start, female, small creek, healthy river, Unflinching.
- Touch only: the on-screen stick (`--drag` from its rest point at 92,272), Rise, Dive, Burst, Act, Details and Pause (`--tap`, `--hold-touch`), swipes to scroll menus. No keys at all.
- Read only the screenshots and the visible text the harness prints. No game source, no sim state.
- I scripted reactions in Python over the harness's control port. Every rule came from the screen: guide words, chip words, ring levels, marker labels and positions, and (on the return) bright blue pixels for the magnetic track. The scripts were crude, and several deaths were their fault. Each is marked below.
- 2,488 turns, about 33 minutes of game time.

**How far:** through the egg, the lake, the smolt run and the estuary to the sea, two years at sea, the return through the nets, the right river mouth, the bears and the rapids, and **over the falls**. The fish died of exhaustion at the fork above the falls. Two lines were played: the founding line, whose whole brood died by the estuary, and the stray that replaced it. One sibling of the stray line was left at the end.

## Stages

Times are the harness's game clock in seconds; T is the turn.

| Stage | Fish | Game time | Turns | Outcome |
|---|---|---|---|---|
| Egg | Crane (founder) | 3-58 s | T7-37 | Taken by a sculpin while holding Dive (not near a stone that I could make out) |
| Egg | Sedge | 59-75 s | T38-47 | Washed out: my script didn't act on the turn cue inside the guide box (script) |
| Egg | Cotton | 77-194 s | T48-153 | Survived pocket, sculpin, flood and silt; washed out at "keep facing upstream" while my script only waited (script) |
| Egg | Eddy | 197-322 s | T154-291 | Emerged (full first-life nest, about 2 min) |
| Fry | Eddy | 328-375 s | T293-353 | Taken by a Dolly Varden that filled the screen; the weeds mark was above and moving (part script) |
| Fry | Sable | 379-582 s | T355-585 | Fed, hid from the char, dived from mergansers, wintered, left by the outlet |
| Smolt | Sable | 584-649 s | T588-689 | Past the char (burst too early and too long: script), birds, merganser; taken by a seal in the estuary |
| Smolt | Osprey (last of brood) | 653-695 s | T693-756 | Estuary: taken by a seal after a lunge burst drove it into the bank. Brood gone: "Continue as the stray" |
| Egg | Flint (stray, lake beach) | 700-768 s | T761-841 | Emerged (shorter nest, about 65 s) |
| Fry | Flint | 769-841 s | T843-936 | Taken by a merganser: my script steered at the merganser's own mark (script) |
| Fry | Tundra | 845-1012 s | T938-1129 | Fed, hid, wintered, left |
| Smolt | Tundra | 1013-1168 s | T1131-1357 | River done (side or main channel unclear); taken by a seal in the estuary |
| Smolt | Drift | 1173-1384 s | T1361-1685 | Estuary: taken by a seal |
| Smolt | Shale | 1386-1591 s | T1689-2017 | **Reached the sea** after about 200 s in the estuary and nine seal warnings |
| Ocean | Shale | 1592-1746 s | T2019-2214 | Two years at sea, kept to the thin food; no hunter ever attacked |
| Return | Shale | 1747-1990 s | T2216-2487 | Track, nets (one line), right river, bears, rapids, **over the falls on the first held burst**; exhausted at the fork. About half her fat went circling the practice ledge (script) |

In all: 11 fish played, 10 deaths. Four of the deaths were mostly my script's fault (Sedge, Cotton, Flint and part of Eddy). Four were in the estuary.

## What got in the way, ranked

### 1. The estuary's seals: a loop with no way out (severe)

Four fish and about 11 minutes of game time went in the estuary (T626-756 and T1189-2017). After "ready for the sea" a seal came about every 15 s. The routine from the screen works for a single seal: turn side-on, hold still, burst on the red "seal · lunging: burst" mark. Most of my later fish lived through 3-5 lunges this way. But the burst has no stated direction ("burst as it lunges"), and in a narrow channel it put me against a bank. The only cue was then "against the bank: turn away from it", which doesn't say which side (T755, T1274, T1298, T1545, T1565, T1595, T1639, T1658). Each burst cost about 55% energy (100% → 46% in two turns), and while that came back the next gulls arrived.

The bigger problem: after the salt ring filled, nothing on screen held the way to the sea.

- The guide says "Then on to the open sea" and no more.
- A "downstream · to the sea" mark appeared only when I was facing away, usually as "behind · turn left/right", and it vanished again when I was roughly facing it.
- After each seal I came out facing a bank or upstream.
- Twice I found myself back at "The river mouth, and the first taste of salt" (T1408 and T1808, after first reaching it at T1183) after a minute of trying.

Shale got out after about 200 s, and I'm not sure why that time worked. Partly my fault: early on I burst for 0.8 s. A person could read the lunge pie more finely than my 0.2-0.4 s turns.

- `aiplay-phone4-seal-bank.png` (T755): the fish pinned at the top of the screen, a seal's body across the frame, "against the bank" chip.
- `aiplay-phone4-seal-sea-overlap.png` (T1353): the seal's label and the "downstream · to the sea" arrow drawn on top of each other, the seal sitting between the fish and the sea.

### 2. The egg stage on a phone kills fast and the sibling restarts the whole nest (high)

Two fish washed out within 2-4 s of the cue to turn.

- T45 "turn right" → T47 dead.
- T150 "turn left" → T152 dead, at "hold 61% (low)".

My script missed the cue that time: while the guide box is up, the turn hint is inside the guide line, not in the flow chip, and my script read only the chip. A person reading would do better. Still, turning by the stick is slow: about 90° took 3-4 nudges of 0.35 s. On a phone, the window between "not facing upstream yet" and "washed out" was very short.

The first sculpin death (T37) came while I held Dive and had crawled toward what looked like a stone. Nothing on screen said whether I was "close against a big stone". The two later sculpins passed when I simply didn't touch anything.

Each sibling restarted the full two-minute nest on Field guide. Three fish and about five minutes went there before the lake.

The pocket (step 3) had no chip or mark, only the guide line. In the silt, by contrast, the "still water: go higher (Rise)" chip and the MOVING WATER ring made it solvable at once (`aiplay-phone4-silt-moving-water.png`, T135).

### 3. The fish is often hard to find on a phone screen (medium-high)

- **Under the guide box:** on the night smolt run the fish's ring sat half under the Field guide box (`aiplay-phone4-fish-under-guide.png`, T605).
- **At the top edge:** in the estuary the fish was often at the very top edge, partly behind the name line (T687, T755).
- **Hidden by the char:** with a char at the lens the fish couldn't be seen at all, only the giant dithered Dolly Varden (`aiplay-phone4-char-at-lens.png`, T349). Two turns later that fish was taken.
- **Lost in the lake:** after a held Rise the fry sat at the top of the screen with the camera lagging (T329).
- **Inside a rock:** in the plunge pool the camera ended up inside a rock, with a see-through hole round the fish (`aiplay-phone4-rock-camera.png`, T2446).
- **Falls under the buttons:** the falls' white water, the thing you aim at, sat under the Rise, Dive and Burst buttons on one side and under the stick and guide box on the other (`aiplay-phone4-falls-under-buttons.png`, T2442). There was no falls mark. It took me eight turns of turning to face the falls. Once I did, one held burst cleared them (T2448-2449).

### 4. Marks that flip, stack and sit at the edges (medium; partly my script)

- **Flipping "behind" marks:** food marks in the lake and at sea, and the "deep water · swim out" mark, flipped between "behind · turn left" and "behind · turn right" from one turn to the next while sitting near the middle of the screen (e.g. T1066-1070, T2240-2242).
- **Pinned at the top:** many marks sat pinned at y≈50, on the top edge. One merganser mark was at y=7, under the name line (T1177).
- **Stacked labels:** two gull marks in the estuary stacked their "BIRD · DIVE, THEN UP" labels on top of each other (`aiplay-phone4-estuary-labels-overlap.png`, T651).
- **Words that don't match the place:** a seal mark drawn at top centre said "on your right" (T1610).
- **What it cost:** chasing these labels made my fry and my returning adult circle. At the practice ledge my script followed "ledge · hop" for 50 turns while it swung between behind, left and right, and fat went from 52% to 33%. That was my script's fault more than the game's. It is also exactly what that game-style label invites on a small screen, and it is what killed Shale at the fork.

### 5. The Details panel on a phone (medium)

Tapping **i** (T1265, `aiplay-phone4-details-under-guide.png`) drew its rows (salt ready, salinity, home scent, depth) under the Field guide box, where they couldn't be read. The objective came up as unboxed white text over the scene, running into the **i** button itself.

### 6. Stage card text hidden by its button (low-medium)

On the fry card (T292, `aiplay-phone4-fry-card-cut.png`) the objective fades out behind the pinned Continue button. The journal chip ("New journal entry: Emergence") sits over the card's first line. You can scroll, but on a phone nothing says to. On the smolt and ocean cards (`aiplay-phone4-sea-card.png`) the instructions also run under Continue.

### Smaller things

- **The `more` chips:** the ones on captions and the guide box are small to tap (about 40x18 px). Opening the guide's `more` made the box cover a third of the screen until I tapped `less`.
- **The fry's deep food:** "deep food · … · rise" by day sits oddly beside the guide's "by day go deep".
- **Growth fell by day:** "grown 48% of a good summer" dropped to 31% (warm water burns it) while I chased day-time food marks.
- **Sibling wording:** "After this one, four siblings left" read oddly the first time ("after this one" means after the fish taking over).
- **The split:** the smolt split marks ("side channel · slow, roots", "main channel · fast, open") were clear. I couldn't tell from the screen afterwards which channel I had actually taken.

## Nothing needed a keyboard

Every screen I met worked by touch:

- title, setup, naming, stage cards, This year, death screens and the stray offer;
- the Field guide's Skip and more/less;
- Details and the play controls.

I didn't open the pause menu or Settings in this run.

## What worked well

- **Menus fit:**
  - The title fits 863x360 in two columns (T2).
  - The setup page scrolls with a swipe, and its pinned Back/Next row carries a one-line summary of the choices.
  - The naming screen and the death screens fit.
- **The stick:**
  - It lands where the thumb lands and never missed a drag.
  - Stick plus Rise, Dive or Burst held together (two fingers) worked every time.
  - A short Burst tap gave a real dash.
- **Rings:** they're small but readable, with level words ("low", "critical", "ready").
- **Chips that name the move:** "turn left (stick left)", "still water: go higher (Rise)", "in the weeds: hidden", "the bird can reach you: dive" / "deep enough for the bird" and "against the bank" each said what to do in touch terms. The flow chip and the arrow made the egg's turns doable.
- **Marks that carry the move:** "merganser · dive deep", "seal · still, burst on lunge", the red "seal · lunging: burst" and the green "out of reach" by the bears turned hunters into clear instructions (`aiplay-phone4-bear-out-of-reach.png`). The lunge mark was the best single cue in the game for me.
- **Nets:** with one gillnet line, the GAP ring led straight through (T2231-2239).
- **Falls:** the "leap" ring went to 100% (ready), and one held burst cleared the falls first time once I faced them (`aiplay-phone4-over-falls.png`).
- **Controls stayed clear:** marks and labels mostly kept off the stick and the right-hand buttons. The closest were "bear @175,216" and "lure · on your left" just above the stick, never on it.
- **The stray:** after the brood died, the stray took over cleanly and started with the shorter nest (65 s against about 2 min).

## Screenshots

`docs/gallery/aiplay-phone4-*.png`:

- `egg-start`: the HUD on a phone.
- `silt-moving-water`: the silt solved by its chip and ring.
- `fry-card-cut`: the objective under Continue.
- `char-at-lens`: the fish hidden by the char.
- `fish-under-guide`: the fish's ring under the guide box.
- `estuary-labels-overlap`: two gull labels stacked.
- `seal-bank`: a seal over a fish pinned at the bank.
- `seal-sea-overlap`: the seal's label and the sea arrow on top of each other.
- `details-under-guide`: the Details rows under the guide box.
- `sea-card`: the ocean card.
- `bear-out-of-reach`: the green ring by a bear.
- `falls-under-buttons`: the falls under the right-hand buttons.
- `rock-camera`: the camera inside a rock.
- `over-falls`: the leap that cleared the falls.

The full turn log (local, git-ignored) is `tests/aiplay/out/ph4/turns.log`.
