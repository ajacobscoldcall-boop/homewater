# AI first-timer, round three (12 Dec)

A third newcomer's playtest, from the screen alone. I had not seen the game before, read only the handbook's "What this
is" and owner-rule sections and the harness README, and read no game source, fix notes or earlier playtest reports
before or while playing. I saw only screenshots and the visible text the harness prints, and pressed real keys.

## Setup

- Build: commit `761d438` (head of `claude/inspiring-heisenberg-gza4er`, "Docs: 'For the owner' instead of the
  owner's first name…"), `npx vite build`.
- Harness: `node tests/aiplay/session.mjs start --port 4302 --out tests/aiplay/out/ft3`, `?quality=low`, 1280x720,
  fresh profile. Keyboard only.
- Title: Settings, Play log, On; then New lineage with every default (Field guide, Quick start, female, small creek,
  healthy river, Unflinching). Guide on.
- For long stretches I scripted reactions to what the screen printed: the flow chip's "turn left (A)/turn right (D)",
  marks' words and screen positions ("food · turn right (D) · dive (C)@81,78"), the water chip, and, on the return, the
  position of bright blue pixels (the track glows) in the screenshot, plus an image-difference check to notice that the
  picture had stopped changing. Every rule came from the screen; I looked at screenshots whenever something changed.
  Where a death came from my script rather than the game, I say so below.
- About 2,900 turns, 29 minutes of game time (the play log says 28.7 min).

## How far I got

I did **not** finish a life. The founding fish and all five siblings died (five in the lake, one on the smolt run), the
line went on as a stray, and the stray got from the egg to the home river, where one sibling died to a bear and the
next got lost in the rapids below the falls. I stopped there at the turn budget, at 29 minutes of game time. The
previous round finished a life in about 21 minutes; this round I was never close.

| Stage | Fish | Game time (clock) | Turns | Outcome |
|---|---|---|---|---|
| Egg and alevin | Tern | 2 → 133 s (131 s) | 9-158 | survived; flood took 9 of 12 brood-mates |
| Fry | Tern | 134 → 229 s | 159-337 | **taken by a merganser** (first summer, at dawn) |
| Fry | Bramble | 232 → 276 s | 339-427 | **taken by a Dolly Varden** (during the depth lesson) |
| Fry | Lupine | 279 → 312 s | 429-490 | **taken by a Dolly Varden** (just after the feeding step) |
| Fry | Drift | 321 → 601 s | 491-1039 | stayed a second year as the game advised; **taken by a merganser** in the second summer |
| Fry | Harrow | 604 → 670 s | 1040-1173 | **taken by a Dolly Varden** (second summer) |
| Fry | Fern (last of the brood) | 673 → 782 s | 1174-1396 | survived; left after two years |
| Smolt run | Fern | 782 → 975 s | 1397-1776 | **taken by a bird**; ~140 s of it pressed against a bank going nowhere |
| (brood gone) | | | 1777-1779 | "Continue as the stray" |
| Egg and alevin | Alder (stray, "generation 2") | 979 → 1052 s (73 s) | 1780-1870 | survived; flood took 11 of 12 |
| Fry | Alder | 1052 → 1207 s (155 s) | 1871-2116 | survived; one year |
| Smolt run | Alder | 1207 → 1300 s | 2117-2297 | survived; main channel; estuary; "Hunters took 39 of the 40 smolts" |
| Ocean | Alder | 1320 → 1574 s (254 s) | 2298-2560 | survived three years; ate 1 of the guide's 5 |
| Return | Alder | 1574 → 1682 s | 2561-2786 | through the net line; into a wrong river and back; fat 100 → 38%; **taken by a bear** |
| Return | Shale (sibling, at the home river's mouth) | 1689 → 1752 s | 2787-2902 | past one bear; rapids; never found the falls; ended back at the lure pool. Stopped. |

Seven deaths in all: five in the lake, one on the smolt run, one in the home river. Never reached the falls' leap, the
fork, the lake crossing, the spawning grounds, the recap or the offspring choice.

## What got in the way, ranked

### 1. The nursery lake killed five fish in a row, and the marks that should have saved them pointed the wrong way

Five of my seven deaths were in the fry stage (play log: 71% per-fish death rate, 5 of 7 attempts). Each death had a
mark on screen that I was following. My steering was scripted and sometimes clumsy, so not every death is the game's
fault. But in every one the mark had one of the faults below, and a person reading the same mark would have had the
same trouble.

- **The words and the arrow disagree.** Edge arrows often point one way while the label says the other: a "▶" with
  "food · turn left (A)" (turn 697), "DEEP WATER · TURN RIGHT (D)" beside a "◀" arrow while a merganser was on the
  surface (turn 1968, `aiplay-firsttimer3-11-arrow-vs-words.png`), "deep water · behind · turn right (D)" with the
  arrow pointing down-left (turn 1279), and "OUT OF REACH · TURN RIGHT (D)" with a "▼" under the fish (turn 2783).
  Under a 2-3 second warning a player has to choose between the arrow and the word.
- **"Behind" marks flip from side to side.** With the target behind the fish, the side in the label changes as you
  turn: "deep water · behind · turn left (A)" at turns 326-328, then "turn right (D)" at 331-332, then "turn left" at
  333-334, then "turn right" again (`06-merganser-into-slope.png`). I turned the way it said each time and never got
  round before the merganser took Tern (5.5 s from the first mark, turn 337). Later I scripted "commit to one direction
  while the mark says behind". That is a workaround a newcomer would not know to use.
- **"Dive (C)" sends you into the slope.** On the weed shelf the deep-water mark says "dive (C)", and the merganser's
  label says "dive deep". Pressing C there drives the fish nose-first into the shelf's slope, and the camera then looks
  straight down at mud (turn 333; turn 1033, `08-stale-guide-second-summer.png`, where the ring sits above the fish on
  screen yet says "dive"). The water chip does say "too shallow here: out to the deep water mark, then dive". Once I
  read it that way (swim out level first, dive only once the chip says "the bird can reach you: dive"), both later
  mergansers were escaped (turns 1282-1290 and 1968-1977).
- **The weeds ring has no depth and the weeds are almost invisible on Low.** "Hidden in the weeds. The Dolly Varden
  loses interest." came while my fry sat over bare sand next to one flat green flake (turns 215-216,
  `04-hidden-no-weeds.png`). Twice the WEEDS ring sat right on top of my fish (turn 479, `07-weeds-ring-on-fish.png`),
  and I could not tell whether the weeds were in front of the fish, beside it or behind it. Lupine died there. The ring
  vanishes once you are in the weeds, which is the only sign you have arrived. Nothing says "you're in, keep still".
- **Keyboard turning overshoots the ring.** With 0.3-0.5 s of A or D, the weeds ring swung from 56% to 34% across the
  screen (turns 474-489) and from 37% to 5% (turns 549-550). The chase lasts 6-13 s, so a key player oscillates past the
  goal. Bramble's chase (turns 400-426) went like that for 13 s with the ring on screen the whole time.
- **The food mark sometimes points away from food you can see.** At turn 285 (`05-food-mark-vs-swarm.png`) the gold
  swarms glow in the upper right and the mark says "food · turn left (A) · rise (Space)". It may be pointing to the
  nearest swarm rather than the visible one, but to the eye it reads as wrong.
- **A sibling repeats the controls lessons, and a char comes during them.** Each fry sibling started again at "step 1
  of 8: Swim and steer". Bramble was chased by a Dolly Varden while the guide said "step 2 of 8: Change depth", with no
  caption and no change of guide step (turns 400-426). The char's warning caption ("A Dolly Varden. Dart into the weeds
  (Shift)…") only appeared in later chases (turn 1165).
- How badly it hurt: it ended the founding brood, and it is why the life took more than twice as long as the last
  round. Five deaths in a stage that the stage card calls "Fry in the lake" will read as "this game is unfair" to a
  newcomer on the forgiving difficulty.

### 2. Nothing on screen says which way is downstream, or upstream, once you have turned round

Twice a fish was lost for minutes.

- **Smolt run, turns 1444-1727 (about 140 s of game time):** Fern ended up pressed against a dark bank among roots,
  probably at the side channel, with W held. The picture did not change for over two minutes
  (`09-smolt-stuck-bank.png`): no caption, no mark, no "stuck" hint, no arrow. The guide box said "On to the sea. If a
  seal comes…". When I turned free, I could not tell which way was downstream. Diving for each bird ("go deep") pushed
  the fish back into the bank (depth bar at 11%, turn 1775), and a bird took her. For the stray, I worked out the
  direction only by idling and watching which way the school's heads pointed (turn 2173) and which way the fish drifted.
- **Home river, turns 2852-2902:** after "A bear again. Drop back into the pool below…", I held S as told. The fish
  ended up nose into the bank, then among the rapids' boulders. The camera lost the fish behind a boulder (turn 2900).
  Following the other migrants took me back downstream to the lure pool (turn 2902). The guide said "Over the falls.
  From the foot of the pool…" throughout, but I never saw the falls or white water, and nothing pointed upstream. The
  leap ring appeared once at 0% (turn 2898) with the fish facing a bank.
- How badly it hurt: this is what ended my run. The smolt fish died, and the last sibling spent its fat wandering.
  A first-timer who has dodged a hunter has no way to find the river again.

### 3. Some marks give an instruction that fails where you are

- **"Out of reach" was behind me and gave no time.** At low fat the bear line says "drop back into the pool below, out
  of its reach, until it swipes" (turn 2770). The OUT OF REACH ring then appeared with "turn right (D)" and a ▼ under
  the fish (turn 2783, `14-out-of-reach-behind.png`). I turned right for 1.5 s, and the label flipped to "turn left
  (A)" (turn 2785) before the bear took Alder (turn 2786). The ring appeared only about 2.4 s before the strike, and
  the escape needed a turn-round first.
- **"Dive" in shallow river water.** The smolt run's bird mark says "bird · dive". Over a bank or bar, diving only
  noses the fish into the bed; I saw no chip saying "too shallow" there (turns 2156 and 1775), as the lake has.
- **The seal's lunge never showed.** In the estuary I followed "turn side-on and hold still (hold S); when it lunges,
  burst". The pie in the seal's ring emptied (turn 2204, `12-estuary-seal-clock.png`), I burst, and the seal stayed
  for several more seconds with no visible lunge. I survived three seals, but by timing the pie, not by seeing a lunge.
- How badly it hurt: one death directly (the bear); the others were near misses.

### 4. The Field guide box goes stale and repeats itself

- In the second lake summer the guide box kept showing "step 8 of 8: Spring: your choice. To leave, follow the
  drifting specks…" in midsummer (turns 1033, 1166, 1279) with "grown 0% of a good summer" or "grown 22%".
- At sea, "step 1 of 4: Feed: swim through the swarm of food. 0 / 5 eaten" stayed up through the first summer, autumn
  and winter (turns 2298-2400) and then jumped to step 4.
- In the egg stage, "The current is working you loose. Face upstream and sink deeper into the gravel (C)" stayed up
  after the guide had already marked "facing upstream", and the guide box vanished (turns 14-16).
- "grown X% of a good summer" goes **down** at night and in warm water with no explanation (72% → 68% over the first
  night, turns 293-316; 49% → 41% before winter). It reads like losing progress for doing what the guide said.
- How badly it hurt: mild on its own, but it taught me to stop trusting the box.

### 5. The coast's scent lines contradict each other

At the coast, in order: "Fresh water ahead. The smell of home comes through clearly and steadily: this fish learned it
well." (turn 2601), "The smell of home. This is the river." (2624), "Other sockeye from this river are coming home too."
(2633), then "The coast, but this doesn't feel like the right mouth." (2649), "This river smells almost like home. In
the game, a fish that learned home poorly can easily stray into it." (2663), "This river doesn't smell like home… Turn
around." (2665). My script was steering by the blue track glows and track marks at the time, so I may have swum out of
the home river myself. Even so, the lines go from "learned it well" and "this is the river" to "learned home poorly"
within 60 turns, with no mark saying which mouth is home. Alder burned fat from 100% to 38% in the detour. That low fat
is why the bear lines changed to "drop back", which she could not do in time.

### 6. Smaller things

- **The smolt-run camera sometimes sat almost on the fish** (turn 1416: the fish filled a third of the screen,
  sideways, with both channel marks on the left edge). The rapids camera lost the fish behind a boulder (turn 2900).
- **Practice ledge:** the "ledge · hop" ring was easy to miss with keys. I skipped it after one try, and the guide box
  kept "Practice first" up (turns 2805-2852).
- **Ocean food:** with the "thin food"/"thick food" marks and my steering I ate one bite in three years
  (turns 2298-2560). The marks flip between "behind · turn left" and "turn right" as you circle, as in the lake.
- **The setup page:** the Sex choice sits under the pinned Back/Next row at 1280x720 (`6.png`); the summary line beside
  Next ("Field guide · quick start · female · small creek · healthy river") makes up for it.
- **The objective box** in the top right is four lines long on every stage and repeats the stage card. That is fine,
  but it covers the top-right of the view for the whole stage.

## What worked well

- **Egg stage**: the flow chip ("turn left (A)" / "into the flow") and the guide's facing line made the flood easy to
  read. The silt's aqua stream and its MOVING WATER ring plus the "still water: go higher (Space)" chip worked first
  time (turns 97-110, `03-silt-moving-water.png`). The pocket step's "Crawl (W) out to where they move" also worked,
  although I could not see the flecks stop in a still picture.
- **Captions that say what to do** were usually right and short: "A merganser on the surface. Out past the weeds to
  the deep water mark and dive (C)", "A shadow on the surface: a diving bird. Go deep", "Gulls. Dive (C) until they
  strike, then rise (Space) back to the brackish water", "A bear at the bank. Wait in the pool below until it has
  swiped, or dash across fast (Shift)" (dashing worked, turn 2800).
- **The lake's water chip** ("too shallow here: out to the deep water mark, then dive" → "the bird can reach you: dive"
  → "deep enough for the bird") is the best aid in the game. Once I followed it literally, mergansers stopped killing me.
- **Estuary**: the water chip ("fresh water" → "brackish water"), the salt-ready ring and "ready N%" in the guide made
  the wait clear. The pie in a hunter's ring is a good clock (turns 2203-2226).
- **The magnetic track** reads well (`13-track-glows.png`). The net line on a small run went by in about 10 turns, with
  the GAP ring steady once I steered in short taps.
- **Stage cards with the life map** (`01-egg-card.png`) and the end-of-stage lines ("Only about 10 to 20 percent of eggs
  get this far", "Hunters took 39 of the 40 smolts that left the lake beside you") gave the losses weight.
- **The stray** is a good safety net: "The whole brood is gone. But salmon sometimes stray from other streams…" with one
  button kept the lineage going.
- The play log exported cleanly from the pause menu's Settings (`docs/aiplay/playlogs/ft3.json`).

## Moments that felt good

- The Dolly Varden looming past the lens while my fry sat in the weeds (turn 1958,
  `10-dolly-varden-lens.png`). It is big, close and frightening, and hiding from it worked.
- The night smolt run with the school, and the estuary at first light: holding in the brackish layer with gulls and
  seals around, watching the salt ring fill, then "Ready for the sea."
- The second year in the lake. "This fry grew slowly this year. Another year in the lake would make it bigger" was a
  real choice, and waiting in the weeds to stay worked (turn 894: "Staying another year.").
- The ocean map's season line ("Spring · turning for home") as the years passed.

## Seen versus guessed

- Seen: every quoted line, ring percentage, mark label and position, and the turn numbers, from the harness output
  and screenshots.
- Guessed: that the stuck smolt was at the side channel's roots (I chose that channel at turn 1418, and the screenshot
  shows roots and a dark bank); that Alder's detour started at the home mouth; why the food mark disagreed with the
  visible swarm; and whether a seal lunge happened off screen. Several fry deaths came partly from my script turning in
  0.4-0.5 s steps. A careful hand with a mouse might do better, but the marks' faults in item 1 would still be there.

## Screenshots

`docs/gallery/aiplay-firsttimer3-*.png`:

| File | Turn | What it shows |
|---|---:|---|
| 01-egg-card | 8 | Stage card with objective and the life map |
| 02-sculpin-close | 45 | Sculpin over the alevin, vignette, red mark |
| 03-silt-moving-water | 97 | Silt: aqua streams, MOVING WATER ring, "still water here" chip |
| 04-hidden-no-weeds | 216 | "Hidden in the weeds" over bare sand (Low) |
| 05-food-mark-vs-swarm | 285 | Gold swarms upper right; mark says turn left |
| 06-merganser-into-slope | 333 | Merganser; fish nosed into the shelf; "deep water · behind" mark pointing down |
| 07-weeds-ring-on-fish | 479 | WEEDS ring on top of the fish; char on the right |
| 08-stale-guide-second-summer | 1033 | Second summer: "Spring: your choice" guide, "grown 0%", deep-water "dive" ring above the fish |
| 09-smolt-stuck-bank | 1480 | The smolt pressed against a bank; this picture held for ~140 s |
| 10-dolly-varden-lens | 1958 | A Dolly Varden at the lens, the fry in the weeds |
| 11-arrow-vs-words | 1968 | "DEEP WATER · TURN RIGHT (D)" beside a left-pointing arrow |
| 12-estuary-seal-clock | 2204 | Estuary seal ring with its pie, "fresh water" chip, salt ring |
| 13-track-glows | 2562 | The magnetic track's blue glows at the start of the return |
| 14-out-of-reach-behind | 2783 | OUT OF REACH mark under the fish saying "turn right (D)"; bear on the right |
