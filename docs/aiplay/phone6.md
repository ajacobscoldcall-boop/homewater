# Phone playtest 6: a newcomer, touch only, Field guide

An AI playtester played the built game (branch `claude/inspiring-heisenberg-gza4er` at `6cf7a2e`) from the screen only, on a
Pixel 7 held sideways (863x360 CSS pixels, touch only, `?quality=low`), with default settings and the Play log on. It knew
nothing of the game's design: everything it knew came from the screenshots and on-screen text the harness
(`tests/aiplay/session.mjs --viewport phone`) prints. Small reactive helper scripts (untracked, in `scratch/ph6/`) read that
printed text (captions, Field guide, chips, mark labels and their screen positions) and sent touches: the stick, Rise, Dive
and Burst. They never read game state.

2,464 turns, about 37 minutes of game time. Play log: `docs/aiplay/playlogs/ph6.json` (two lives, both `broodLost`).
Screenshots: `docs/gallery/aiplay-phone6-*.png`.

## How far

Not to the spawning grounds. No life spawned, so there was no offspring to choose.

- **First lineage fish (creek, generation 1), six siblings.** Egg (one death), fry (one death), smolt run (one death),
  then two years at sea without trouble. Of the three fish that reached the home river, none got further than the fork.
  Brood lost at turn 1547.
- **The stray (lake beach, generation 2), five more fish.** Egg and fry passed with no death. Then deaths in the
  estuary, at sea, to an angler, to a bear, to exhaustion just past the fork, and to a bear at the fork. Brood lost at
  turn 2462. The next stray ("Brook") was named and not played.

The furthest point was the fork above the falls, with the HOME mark showing the right-hand branch. Two fish got over the
falls.

## Deaths

| # | Turn | Fish | Where | Cause on screen | Whose fault |
|---|------|------|-------|-----------------|-------------|
| 1 | 70 | Osprey | Egg | "Washed out." | **Mine.** I advanced 1.5 s at a time without looking. The chip said "turn left (stick left)" at turn 68; the hold ring first showed at "hold 50% (low)" and the fish was dead within the next 1.5 s. Earlier, hold had gone from 86% to 14% in 3 s. The arrow by the alevin pointed up while the chip said turn left (01). |
| 2 | 352 | Sorrel | Lake | "Taken by a Dolly Varden" | **Shared.** A merganser and a Dolly Varden were hunting at once, with four marks up (03): "DOLLY VARDEN · INTO THE WEEDS · ON YOUR LEFT" (its arrow pointed right), "WEEDS · BEHIND · TURN RIGHT (STICK RIGHT) · DIVE", "MERGANSER · DIVE DEEP · ON YOUR RIGHT" and a food label printed on top of the char's. The caption still said "A merganser on the surface. Out past the weeds to the deep water mark and dive" while the char closed in. My script followed the weeds mark, as the char's mark said, and rose into the char (04). |
| 3 | 630 | Alder | River mouth | "Taken by a seal" | **Mine.** My script read "seal · still, burst on lunge" as "burst now". |
| 4 | 1061 | Ash | Home river | "Taken by a bear" | **Shared.** A second bear began its warning while I was on "go now · past the bear". The "out of reach" mark was "behind · turn left (stick left)", a 3-line label just above the stick. The pie was already three-quarters gone on the first frame I saw. |
| 5 | 1333 | Bramble | Home river | "Exhausted." | **Shared, mostly mine.** My script spent about 60 turns (about 45 s, 15% fat) circling the practice ledge mark without bursting, and 40 s swimming in place with no mark. The game cost about 25% fat in a bear loop (problem 1): five times I swam at "go now · past the bear", the mark sitting on my own fish, and the bear warned again before I got past. |
| 6 | 1547 | Crane | Just past the fork | "Exhausted." | **Shared.** About 15% fat went on the ledge again, and about 20% swimming in place in the rapids with nothing on screen. Three bursts got me over the falls at once. The low-fat line "Don't burst now: swim on steadily." argues against exactly that. I reached the fork with 7% fat. |
| 7 | 1816 | Cobble (stray) | Estuary | "Taken by a seal" | **Shared.** The seal was straight ahead (06). "Side-on and hold still (pull the stick back)": I pulled back, but nothing said which way to turn to be side-on. When "SEAL · LUNGING: BURST" came, I burst straight at it. Once my script turned so the seal was beside it and burst away from it on the lunge, it got past six seals in a row. |
| 8 | 2004 | Willow | Sea, first summer | "Taken by a seal" | **Mine.** A 2.5 s blind cruise turn right after "A seal. Keep your distance; as it lunges, turn hard and burst." |
| 9 | 2204 | Fern | Home river, the lure pool | "Landed by an angler" | **Mostly mine.** My script stopped pressing Burst after two pulls of the three ("hooked: burst 1 more"). Game side: the guide sends you to the practice ledge, and its mark sits beside the swinging lure (10). |
| 10 | 2227 | Lupine | Home river | "Taken by a bear" | **Shared.** On the first frame I saw, the pie had only about a quarter left. The label read "BEAR · BEHIND · ON YOUR LEFT" while its arrow pointed up and right. The fish lay in the shallows by the bank and had to turn round to reach "out of reach". |
| 11 | 2432 | Juniper | Past the fork | "Exhausted." | **Shared.** 25% fat went on the ledge again before the falls, and I left the falls with 21%. |
| 12 | 2462 | Heron | The fork | "Taken by a bear" | **Shared.** Three bear cycles at the fork. After one "It has swiped. Go now" no go-now mark showed. The next "OUT OF REACH" mark sat on top of the Rise button (14). |

**Totals:** 4 mine, 7 shared, 0 purely the game's. Every shared death had a script mistake in it, and every one also
had a screen that said two things at once, said it too late, or said nothing.

## Top five problems for a phone player

### 1. The home river drains fat with nothing on screen saying why (4 exhaustion deaths)

On a phone the analog stick gives steady swimming, and in three places steady swimming quietly gets you nowhere.

- **Rapids.** Twice I swam forward for 30-40 s with no mark, no chip and no caption, while fat fell about 1% every
  three seconds: Bramble from 33% to 20%, Crane from 26% to 12% (11). Three one-second bursts then carried Crane through
  the rapids and over the falls. The only hint was the one-off caption "Rapids. Dash from rock to rock…". Once fat is
  low, the game says the opposite: "Reserves are running low, and they will not come back. Don't burst now: swim on
  steadily."
- **Bears.** The "go now · past the bear" ring sits on your own fish (09). Swimming steadily at it, I never got past
  before "A bear again" came. That happened five times in a row, about 5% fat each time. A short burst on "go now"
  fixed it.
- **The practice ledge.** "Practice first: hop the low ledge by the bank (marked)." The mark swung from one side of the
  screen to the other every second among the boulders, and on a stick I could not line up with it. Each fish lost
  15-25% fat and about 50 turns there. The step does not end until you hop, and the mark is in the same pool as the
  angler's lure (10).

### 2. Marks and their labels sit on the thumb buttons and on each other

On the 360 px tall screen, labels wrap to three lines and pile up.

- Up to four marks at once in the lake, with the food label printed through the char's label (03, 04).
- "MERGANSER · DIVE DEEP · ON YOUR RIGHT" ends on the Rise button.
- "OUT OF REACH" sits directly above Rise, under the right thumb (14).
- "WEEDS · BEHIND · TURN RIGHT (STICK RIGHT) · RISE" runs across Rise.
- "OUT OF REACH · BEHIND · TURN LEFT (STICK LEFT)" sits over the stick, under the left thumb.
- At the falls the curtain and the "leap here" mark were behind the Field guide box (12). The box takes the top-left
  quarter of the screen, and its long steps end in "…" with a **more** button (lake days, ocean step 2, estuary).

### 3. Arrows point one way while the words say another

You read the arrow at a glance. Many times it disagreed with the words beside it.

- "SCULPIN · BEHIND · ON YOUR LEFT" with an arrow pointing straight up (02).
- In the flood, the chip said "turn left (stick left)" while the arrow beside the alevin pointed up the screen (01).
- "food · behind · turn left (stick left) · rise" with a right-pointing arrow (05).
- "DOLLY VARDEN · INTO THE WEEDS · ON YOUR LEFT" and "lure · behind · on your right" with arrows pointing the other way.
- "BEAR · BEHIND · ON YOUR LEFT" with an up-right arrow.
- At the river split, the Field guide said "steer right (the stick) into the slow side channel" while the mark said
  "side channel · slow, roots · turn left (stick left)".

### 4. Two hunters give opposite orders, and some orders leave out the direction

- **Lake.** A Dolly Varden ("into the weeds") and a merganser ("Out past the weeds to the deep water mark and dive")
  hunted at once. Doing one is the opposite of doing the other. The caption kept the merganser's line while the char
  struck (death 2).
- **Seals.** "Side-on and hold still (pull the stick back)" never says which way to turn. "LUNGING: BURST" never says
  which way to burst (death 7). The sea's line "turn hard and burst" was clearer, and once I turned away from the seal
  every one missed.
- **Orca.** The label is cut mid-sentence: "ORCA · TURN LEFT TILL IT IS BESIDE YOU, SWIM" (08).

### 5. Warnings are short for a phone

Reading a three-line label and moving a thumb from the stick to a button takes time.

- On the first frame I saw, the river bear's pie was already a quarter or more gone (deaths 4 and 10). Bramble's bear in
  turn 1057 showed with the pie three-quarters gone.
- In the egg, hold went from 86% to 14% in 3 s, and from first showing at 50% to "Washed out." within 1.5 s.
- At sea, a seal's first line and its strike came within one 2.5 s turn.

## Smaller points

- In the lake my fry chased the gold swarms at dusk and dawn, and its growth fell from "grown 34% of a good summer" to
  15% ("warm water here burns it: the cold deep costs less"). The food mark jumped between swarms almost every second,
  flipping between "rise" and "dive".
- Winter: "Stop swimming and rest". My script kept swimming, and energy fell to "8% (critical)" with no caption.
- The stray started again from the egg and was taught the lake's controls lessons again (step 1 of 9, "Swim (push the
  stick up) and steer…").
- The estuary took my stray about 170 turns, against about 50 the first time: one seal after another while I waited
  for the salt ring.
- "Leaving is when the memory of home is thought to set. In the game, calm swimming helps." showed twice in the same
  smolt run.
- While hooked, the fat ring read "fat 69% (critical)".
- Between steps the Field guide box vanishes for a long time (17 s after the pocket in the egg). That was fine, but
  "turn left (stick left)" then only showed in the small chip.
- The ledge mark "LEDGE · HOP" sat on my own fish with a left-pointing arrow while the fish hung at the surface pressing
  into it (turn 1460).
- After the ledge, a fish ended up nose-in against a dark bank with no mark at all (turns 1241-1282 and 1468-1473).
  Only after I turned did "upstream · behind" appear.

## What felt good

- **Touch controls.** The stick and the big Rise, Dive and Burst buttons responded well. Stick plus a held button
  worked. Menus scroll with a swipe, and the "More below" pill helps.
- **Chips that say what is true right now.** "in moving water", "still water: go higher (Rise)", "against the stone:
  keep still", "the bird can reach you: dive" / "deep enough for the bird", "hooked: burst 3 more", "a Dolly Varden is
  hunting you: swim on away (push the stick up), into the dark". The sculpin was easy with them.
- **Marks with the move in them** made the smolt run playable from the screen: "bird · dive", "merganser · burst past",
  "char · burst on", "seal · still, burst on lunge" turning to "lunging: burst", and the gulls' "dive, then up". The
  pie clocks help.
- **The sea.** It felt calm and clear: the ocean map in the season skips (07), "thick food" and "thin food", and
  "orca · beside you: swim on across" worked every time.
- **The nets.** "gap · on course" and "next gap" took my fish straight through three nets on the first try.
- **The falls, once found.** "run from here", then "leap here" with the leap ring at "100% (ready)", got the fish over
  on the first try (13).
- **Losing a fish.** Death screens are clear and say what is left: "After this one, four siblings left.", "the last of
  the brood". Resumed siblings start at checkpoints, and the card says the fat left: "It starts with 60% fat: what the
  brood had left by here."
- **The Play log.** Easy to find and turn on, and the export button worked.

## Screenshots

| File | What it shows |
|---|---|
| `aiplay-phone6-01-flood-turn-left-arrow-up.png` | The flood: the chip says turn left, the arrow points up, just before "Washed out." |
| `aiplay-phone6-02-sculpin-behind-arrow-up.png` | "SCULPIN · BEHIND · ON YOUR LEFT" with an up arrow |
| `aiplay-phone6-03-lake-four-marks-overlap.png` | Char and merganser at once: four marks, overlapping labels, labels on Rise |
| `aiplay-phone6-04-lake-char-death-labels.png` | The char strikes; the weeds and food labels are printed over each other |
| `aiplay-phone6-05-dusk-food-arrow-wrong-way.png` | "food · behind · turn left" with a right arrow; the merganser mark cut at the bottom edge |
| `aiplay-phone6-06-estuary-seal-ahead.png` | "SEAL · LUNGING: BURST" straight ahead, with no direction |
| `aiplay-phone6-07-ocean-map-good.png` | The ocean map in a season skip |
| `aiplay-phone6-08-orca-label-cut.png` | "ORCA · TURN LEFT TILL IT IS BESIDE YOU, SWIM" (cut) |
| `aiplay-phone6-09-go-now-on-fish-loop.png` | "GO NOW · PAST THE BEAR" on the player's own fish, in the loop |
| `aiplay-phone6-10-practice-ledge-by-lure.png` | Hooked beside the practice ledge mark |
| `aiplay-phone6-11-rapids-holding-no-cue.png` | Holding in the rapids, fat critical, no mark |
| `aiplay-phone6-12-falls-behind-guide-box.png` | The falls behind the Field guide box |
| `aiplay-phone6-13-leap-good.png` | Mid-leap over the falls |
| `aiplay-phone6-14-out-of-reach-over-rise.png` | "OUT OF REACH" over the Rise button |
