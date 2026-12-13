# Keyboard and voice, fifth playtest (kv5)

An AI playtester playing as a keyboard-only, low-vision player who turns on **Read captions aloud**, sets captions to
**Largest**, and chooses keys mainly from what is spoken. Build `a7df122`, Field guide, defaults.

## Setup

- Harness: `node tests/aiplay/session.mjs start --port 4304 --quality low --viewport 1280x720 --out tests/aiplay/out/kv5 --speech`
  (the speech stub logs every line as `START`/`CUT` with the share heard, in game-clock seconds).
- Settings were reached and set by keyboard only (Tab, arrows, Enter, Esc): Audio, **Read captions aloud** On (turn 19)
  and **Try the voice** (turn 21); Readability, caption size **Largest** (turn 32); Play log On (turn 45). High contrast
  markers also ended up On (turn 38; see "Menus" below). Then New lineage with defaults: Field guide, quick start,
  female, creek, healthy river (turns 46-49).
- Turn 1-140 I played by hand in 0.2-6 s turns. From turn 160 on I drove the game with small reactive scripts of my
  own (`scratch/kv5/drive.mjs` and one policy per stage), 0.35-0.8 s of game time a turn. They pick keys from the
  spoken lines first; where nothing usable was spoken they fall back to the big chip by the rings, the Field guide's
  status line, or the mark's own words, which is more than a low-vision player could reliably read. Every place the
  scripts leaned on screen text because speech was silent is a finding below.
- About 2,170 turns in all (a little over the budget).

## How far I got

- **Ember's brood (first life):** six fish. Four were washed out in the nest; the fifth (Basalt) emerged and was taken
  by the lake's teaching Dolly Varden; the sixth (Fern) lived two years in the lake and was taken by a seal at the
  river mouth on the smolt run (turn 1556). The whole brood gone.
- **The stray (Pebble, "Continue as the stray"):** played the shorter nest, two lake years, the smolt run including the
  river split, the estuary wait and its gulls and seals, and reached the **ocean** (stage 4 of 6) at turn 2167. I
  stopped on the ocean's first season.
- Spawning was not reached.

## Deaths and whose fault

| # | Turn | Fish, stage | Cause | Fault |
|---|------|-------------|-------|-------|
| 1 | 66 | Ember, egg | washed out | **Mine.** I waited in 2 s turns through a spoken "turn right" (62.6 s); dead 4.2 s later. |
| 2 | 136 | Shale, egg (flood) | washed out | **Shared.** "turn left" was spoken at 140.7 s and cut at 44%; by 141.3 s the guide read "facing upstream" (shot 02), so the cue was stale and nothing said so. I turned left on it, "turn right" came at 142.6 s, and the hold ring fell 75% → 28% → 0 by 143.6 s. |
| 3 | 459 | Osprey, egg | washed out | **Mostly mine.** My script didn't match "swim straight up" and sat still for 6 s. The step itself was spoken 5 s after it appeared (below), and the surge that killed the alevin brought "The current is working you loose" with no side and no flow chip (the yolk was spent): dead 2.2 s later. |
| 4 | 641 | Bramble, egg (flood) | washed out | **Mostly mine** (a script flag ignored "turn right" at 376.7 s), but for the next 12 s the guide showed "not facing upstream yet: turn right (D)" (shot 03) while speech gave no side: "keep turning upstream" at 380.2 s, then "working you loose" at 386.6 s, then "turn right" at 388.7 s, cut after 0.1 s by "Washed out". |
| 5 | 964 | Basalt, fry | Dolly Varden (lesson) | **Mostly the game's.** "Dart into the weeds" at 578.8 s; the first spoken weeds direction, "Weeds to your right.", at 586.8 s, cut at 14% by the strike. My own turning was poor while the marks flipped. |
| 6 | 1556 | Fern, smolt | seal | **Shared.** My script burst on the word "lunges" in the instruction and drained energy to 17%. The lunge itself had no spoken cue: the mark read "seal · lunging: burst" from 970.6 s, the first spoken line about it was "Seal to your right." at 971.7 s, cut at 25%, and the fish was taken at 972.2 s. |

Also mine: in Fern's first winter my script kept swimming after "The cold months. Stop swimming and rest"
was spoken (763.9 s), and lake growth fell from 24% to 0% "of a good summer".

## Top five problems

### 1. In the nest, the spoken turn cue never says "stop", goes stale, and is missing when it matters most

The egg's turn cue ("turn left" / "turn right") is the best thing in the voice layer, and fast reactions to it got two
alevin through the flood. But a player listening only has no way to know when to stop turning:

- Turn 80-83 (89-90.5 s): "turn right" was spoken once; I held D in 0.4 s steps. The guide's status went to "facing
  upstream" after 1.2 s (turn 82), nothing was spoken, I turned once more and heard "turn left" (90.5 s). The chip
  "into the flow" and the guide's "facing upstream" are on screen only.
- Turn 131-136 (death 2, shot 02): a cue spoken at 140.7 s was already wrong 0.6 s later, and the next one came with
  1 s to live.
- Turn 619-641 (death 4, shot 03): the guide said "turn right (D)" for 8 s of flood with no spoken side. The flood
  step's spoken line "keep turning upstream until it passes" names no side.
- Turn 455-459: after the yolk is spent the flow chip is off and the last surge's only line is "The current is working
  you loose. Face upstream and sink deeper into the gravel." No side at all.
- The cue is drowned by its own warnings: "The flow is shifting…" was started 12 times and cut nearly every time, often
  at 0-3% by "turn right" and then again by "working you loose" (e.g. 37.0-39.1 s, 86.3-88.3 s, 330.0 s). Of 293 spoken
  lines, 102 were cut and 29 cut at under 10%.

### 2. The moment to act against a hunter is shown, never spoken

- Seal (death 6, shot 09): the instruction "Side-on and hold still; burst as it lunges." is spoken, the lunge is not.
  The mark turns to "lunging: burst" (turn 1552, 970.6 s); speech said "Seal to your right." 1.1 s later and was cut.
- Smolt outlet char (turn 1492): "Char wait at the lake outlet. As its ring runs out, burst on downstream" (946.6 s):
  "as its ring runs out" is a picture, and the warning was cut at 0% by "Char ahead." and then at 9% by "Char to your
  left." (948.3 s).
- Second estuary seal (turns 2153-2165, shot 11): the caption "A seal. Side-on and hold still (hold S); burst (Shift) as
  it lunges." and a "lunging: burst" mark came while speech was reading the estuary step from 1396.0 s; that line ran on
  until 1402.6 s and the seal's warning was never spoken. The stage ended before it struck.
- The ocean card says "here keep away from its bubbles and turn hard as you burst" (1415.5 s): bubbles are a picture.

### 3. Guide steps are read late, out of date, or not at all

- Swim up (turn 437): the step "Now swim straight up (hold Space)" appeared at 279.6 s and was spoken at 284.7 s, after
  the silt-over line ("The flow flushes the silt…") had been cut at 9% by "turn left" and then read again in full. In the
  next two nests (turn 930 and the stray's) the step was never spoken: I swam up from the screen text and the stage
  ended while the silt-over line was still being read.
- Estuary (shot 10): the step "The estuary. Ease off (hold S)… until the salt ring fills" appeared at 1366.3 s (ready
  47%). It was first spoken at 1391.0 s and again at 1396.0 s, after "Ready for the sea" (1386 s) and after the ring
  was full, and the second reading cut into the seal (problem 2). "Gulls, several at once. Watch every shadow." was
  started four times between 1364.7 s and 1368.5 s and cut each time (0-39%).
- Never spoken: "Hatched. The alevin lives on its yolk sac…" (turn 52); the lake's depth lesson "Change depth: hold dive
  (C) until you sink…" (done before it came up); "This fry grew slowly this year. Another year in the lake would make
  it bigger when it leaves." (turn 1352, shot 08), the one line that explains the spring choice; the death screen's
  sibling line unless you wait 9 s for the death line (pressing Accept cut "Washed out…" at 18%, turn 67).

### 4. Spoken lines point at things a listener can't find

- "head for the aqua stream of flecks beside a big stone (marked)" (turn 353): "(marked)" is read aloud, and the mark
  ("moving water") never gets a spoken direction. Same in the pocket step (turns 55-58, shot 04: "Crawl out to where
  they move.") and for the sculpin's "stone · hide" mark (turn 570, shot 05: the chip says "in the open: crawl (W) to
  the marked stone", nothing is spoken).
- "Out past the weeds to the deep water mark and dive" (fry, 665.6 s): no spoken direction for the deep water mark;
  "Merganser to your left." was the only direction, cut at 23%.
- "To leave, follow the drifting specks to the outlet" (spring, 791.7 s): no spoken direction for the outlet or the weeds.
- "swim on out to the open sea, the way marked" (1386 s).
- The fish's own state is never spoken: "facing upstream", "in moving water", "against the stone: keep still", "ready
  47%", "grown 35% of a good summer", "brackish water", "against the bank: turn right (D)".
- Keys are left out of every spoken line, including the stage card objective (shot 01: "Face into the current (A/D or the
  mouse). Stay low (C)…" is read "Face into the current. Stay low in surges…") and the lake's control lessons ("Now a
  burst: a quick dash.", "Swim and steer: turn one way, then the other."). A player who can't read the small key badges
  is never told which key is burst, dive or hold.

### 5. On screen, the large cues contradict each other

What a low-vision player can read gives opposite directions:

- Turn 948 (shot 06): one mark reads "food · behind · turn right (D) · rise (Space)" under a left-pointing arrow.
  Through turns 945-960 the food and weeds marks swap between left and right and between "behind" and not from one
  second to the next ("weeds · behind · turn left (A)" at turn 954, "weeds · turn right (D)" at turn 956).
- Turn 2160 (shot 11): the chip by the rings says "against the bank: turn right (D)"; the mark says "to the open sea ·
  behind · turn left (A)".
- Turn 628 (shot 03): the guide says "turn right (D)" while the arrow beside the alevin points left on screen.
- Turn 960 (shot 07): the Dolly Varden fills the lower third of the screen at the lens, and its red mark sits over its
  body.

## Menus by keyboard

- The yellow focus ring (3 px, 4 px with High contrast) was always easy to see, and every screen I met could be used
  with arrows, Enter and Esc. Settings reopened on the tab I last used.
- Arrow keys move focus along the tabs but don't open them; Enter does. Fine once learned, but no hint says so.
- Odd jumps: Up from "Sound on (M)" went to the Gameplay tab, not Audio (turn 26). Up from "Largest" went to the Play
  log tab, and Right from the Play log tab (the last one) went back down into the panel to "Normal", then "Large",
  "Largest", then the High contrast "On", which I pressed by mistake (turns 33-38). In the Play log tab, Right from
  "Clear play log" went to the Readability tab.
- Parentheses are read as written: "Each season, feed where the food is thick (hunters come there) or thin (safer)."

## What worked

- Turning on Read captions aloud, Try the voice and Largest captions took about 40 key presses with no mouse.
- Stage cards read the season, the year and the objective; death screens read the cause; the stray's offer was read.
- Hunter directions are spoken and right: "Sculpin to your right.", "Dolly varden behind you.", "Merganser to your
  left.", "Bird to your left.", "Seal ahead.", and from the second summer food: "Food above you.", "Deep food below you."
- Fast reactions to the spoken "turn left" / "turn right" got two alevin through the flood (turns 326-342, and the
  stray's nest).
- Confirmations are spoken where they exist: "Staying another year?" then "Staying another year.", "Ready for the sea:
  swim on out to the open sea", "The sculpin moves off over the stones." (most times), "Too deep for the merganser."
  (on screen).
- Captions at Largest are big and readable; the chip by the rings is a good size.

## Files

- Play log: `docs/aiplay/playlogs/kv5.json` (exported with the game's own Export button; 2 lives, 12 stage attempts).
- Screenshots: `docs/gallery/aiplay-kv5-01-egg-card.png` … `aiplay-kv5-11-seal-during-stale-step.png`.
- Raw logs (not committed): `tests/aiplay/out/kv5/turns.log`, `speech.log`; my scripts in `scratch/kv5/`.
