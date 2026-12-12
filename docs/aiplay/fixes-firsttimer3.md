# After the AI first-timer's third playtest (12 Dec)

`docs/aiplay/firsttimer3.md` played a Field guide first life from the screen only and did not finish it: seven deaths,
five of them in the nursery lake (71% per fish in the fry stage), one on the smolt run after 140 s pressed against a
bank, one in the home river. This is what changed for the items in this session's area, how each was reproduced, and how
a player perceives it.

Another session at the same time is fixing a Wild playtest and owns these, which this session did not change: edge
arrows whose words disagree with the arrow and "behind" marks whose side flips as the fish turns (MarkWords, the marker
layout), the home-river bear's OUT OF REACH ring, a sense of upstream in the home river and a fish stuck against the
return's banks, the lake crossing's HOME ring, the falls' leap ring, the flood swing's timing, male spawning, and
overlapping labels at sea. Where a finding below is one of these it says "handled by the Wild round-three fixes".

Owner's rule: every change should be perceived in normal play. Each fix gives one line on what the player now sees, with
a shot. Shots are `docs/gallery/aifix-ft3-<scene>-before.png` and `-after.png`, made by
`node tests/smoke/aifix-ft3-shots.mjs` (a preview of the build before this session, `fc69d13`, on 4321 and of this one on
4320; `?quality=low`, 1280x720, the playtest's setting; the fish is placed in each moment through `window.__hw`).
Tests: `tests/unit/aifixFt3.test.ts`. Owner checklist: 780-799 in `docs/milestones/M1.md`.

## How the checks were made

`tests/unit/lakeScreen.ts` is a newcomer in the lake who reads only the screen, built on the literal player
(`tests/unit/player.ts`): a Field guide (or Wild) first life with its siblings, doing what the Field guide's step on
screen says (the controls lessons as a newcomer does them, reading each for `read` seconds with W held, as the
playtester did), steering with the keys at the marks the HUD draws (`fryEscapes`, `foodMarks`), pressing dive or rise
only where a mark's words would say so (more than `MARK_WORDS.vertical` above or below), following the bird chip, and
reacting to each warning 0.8 s late (a screen-reading time). The same file was copied unchanged into a checkout of
`fc69d13` for the before numbers.

| Newcomer (12 broods each) | read 1.5 s | read 5 s | read 10 s |
|---|---|---|---|
| Field guide, before: deaths per fish in the lake | 0% | 48% (11 of 23) | 43% (9 of 21) |
| Field guide, after | 0% | 0% | 0% |
| Wild, before | 0% | 0% | 94% (62 of 66; 8 broods lost) |
| Wild, after | 0% | 0% | 0% |

Every death before was the teaching Dolly Varden (item 1.3). A merganser over the weed shelf, from 20 spots on the shelf
on 6 seeds, the marks and chip followed literally: Wild 68 of 120 lived before, 120 of 120 after (Field guide's slower
merganser: 120 of 120 either way).

Balance probe (`scripts/balance/probe.ts`, 200 per cell; the bots read the sim, not the screen): the fry (`PROBE_FIRST=1`)
and the smolt run are unchanged to the decimal (fry deaths Field guide 28.5/13/10.5%, Wild 45/24.5/10% for
novice/average/skilled; smolt Field guide 25/4.5/1%, Wild 53/21/11.5%). The bots never wander off during the lessons,
and the bank slide moved nothing in their runs.

## 1. The nursery lake (ranked 1)

### 1.1 "Dive (C)" on the weed shelf drove the fry into the slope

**Cause.** While a merganser hunted a fry over the shelf, the green "deep water" mark sat out past the drop-off at the
merganser's reach plus a metre (`threats.ts` `fryEscapes`), two or more units below the fry, so the edge-arrow words
added "dive (C)" (`MarkWords`, the mark well below), and the merganser's own mark said "dive deep". Pressed on the shelf,
dive puts the fry on the bed and noses it into the slope (`aiplay-firsttimer3-06-merganser-into-slope.png`, `-08-…`).

**Changed (render and UI).** The deep water mark sits at the fry's own depth and reads **deep water · swim out**; it
shows only while the fry is over water too shallow to get clear, so out over the deep it goes and the chip says "the bird
can reach you: dive". Over the shelf the merganser's mark says **merganser · out to deep water** (`actionFor`,
`tooShallowToDive`); in deep water still "dive deep".

*Player sees:* over the shelf no mark says dive; the way out is "deep water · swim out", then the chip says dive
(`aifix-ft3-merganser-shelf-before/after.png`).

### 1.2 The WEEDS ring had no depth and sat on the fish; on Low the weeds were nearly invisible

**Cause.** The weeds mark was 1.5 u inside the weed edge at the fry's own z and depth, so a fry at the edge had the ring
on its body (`-07-weeds-ring-on-fish.png`). On Low the lake drew 40% of its weed clumps (`byDetail`), so the shelf, where
the sim hides a fry anywhere shoreward of the weed edge, looked like bare sand with a flake or two
(`-04-hidden-no-weeds.png`). Nothing said "you're in".

**Changed (render and UI).** The mark sits 4 u inside the bed (`FRY_ESCAPE.weedsInto`) among the weeds' heights; the
weed bed is drawn whole on every preset (`LAKE_WEEDS`, instanced, one draw either way); a calm chip **in the weeds:
hidden** shows while the fry is in the weeds and a Dolly Varden is hunting it or within 10 u (`fryCoverChip` in
`src/ui/riverWay.ts`).

*Player sees:* a full weed bed on Low, the WEEDS ring out in it rather than on the fish, and "in the weeds: hidden" once
there (`aifix-ft3-weeds-mark-*`, `aifix-ft3-weeds-hidden-*`).

### 1.3 Siblings repeated the controls lessons, and the teaching char chased one during them, silently

**Cause, found with the screen player.** In a first life the teaching Dolly Varden is forced to come after the lesson's
cap (`fry.lessonDelayFirst`, 30 s) wherever the fry is; a newcomer reading the lessons had swum 20-35 u out into the
lake, and that char never loses a fry by distance. Its only line, `fry.lesson`, had been said at 1 s. And fleeing to the
WEEDS mark (at the fry's own z) along the lake's edge led onto dry ground: toward the corners the shelf runs up onto the
shore, and fry after fry wedged at the weed edge there and was taken. That is where every death in the table above came
from, and where the playtest's Bramble and Lupine died (both at z 29.9, the lake's edge). Each sibling started again at
"step 1 of 8: Swim and steer".

**Changed.**
- Sim (`fry.ts`, param `fry.lessonNear` 12 u, a game device, placeholder): in a first or guided life the teaching char
  comes only while the fry is within 12 u of the weed edge; it waits (up to the lesson's end) otherwise. Later lives as
  before.
- Sim: when it comes in a first life it says **"Rings spreading: a Dolly Varden is coming. Dart into the weeds
  (Shift)."** (`fry.lessonRings`, warning tier, device).
- The WEEDS mark keeps to water deep enough to swim in (`swimmableZ`, `FRY_ESCAPE.weedsDepth`).
- Guide: a sibling taking over in the lake skips the controls lessons its life has already had (`onboardedBefore`,
  `noteFryLessons` in `tutorial.ts`; held per World, not saved).

*Player sees:* a sibling's lake starts at "Feed"; the teaching char comes once the fry is back by the weeds, with its own
line (`aifix-ft3-lesson-rings-*`); the WEEDS mark never points at the shore.

### 1.4 The food mark pointed away from visible food

**Cause.** By design: by day it marks the nearest food down in the cold water (`nearestFryFood`), so it never points a
fry up into a bird's reach; the swarms in view were shallow. **Changed:** that mark reads **deep food** (`foodMarks.ts`).
*Player sees:* "deep food · dive (C)" by day, "food" at dusk and dawn.

### Not changed in the lake

- "The words and the arrow disagree" and "behind marks flip": handled by the Wild round-three fixes (MarkWords).
- Keyboard turning overshoots the ring: the turn ramp is a feel setting (owner's call); the weeds mark now sits further
  off, so a turn of the same length swings it less across the screen.

## 2. Which way is downstream; stuck against a bank (smolt run)

**Cause.** The smolt was at x 173.3, z 11.4 for 140 s (`docs/aiplay/playlogs/ft3.json`): the side channel's outer bank
where it curves back toward the river. The shallows rule (`constrain`, swim.ts) puts a fish back where it was when both
single-axis moves would leave the water; where a bank runs at a slant to both axes, a fish pushing into it was put back
every step, the current's drift lost too. Reproduced in a unit test: facing 20-80° into that bank with W held it did not
move at all. Turned free, it swam back upstream (to x 112) and nothing said which way the sea was.

**Changed.**
- Sim (`src/sim/bankSlide.ts`, called by smolt.ts; params `smolt.bankSlide` 3 u/s, `smolt.bankSlideMin` 0.5, game
  devices, placeholders): such a step slides the fish along the bank instead, the open way nearest its heading, at least
  half speed. Held into that bank for 20 s from 12 positions and headings: 0 of 12 got 8 u away before, 12 of 12 after
  (20 of 20 in the wider probe). With `smolt.bankSlide` 0 everything hashes as before. Kept to the smolt run: the
  return's banks belong to the Wild round-three fixes, and `constrain` is shared.
- UI (`SmoltWayWatch` in `src/ui/riverWay.ts`): a green **downstream · to the sea** mark down the fish's own channel
  while it has swum upstream for 1.5 s, slipped 6 u back up the river or made under 1 u of way in 3 s of swimming (not
  in the estuary, where holding is the point); it goes once the fish faces downstream again. Read aloud "Downstream
  behind you" and so on. A chip **against the bank: turn away from it** while the fish pushes into a bank.

*Player sees:* a fish turned or pinned gets the way to the sea marked and the bank named (`aifix-ft3-smolt-bank-*`;
before, the playtest's dark, unchanging picture).

## 3. Instructions that fail where you are

### 3.1 "Dive" over the smolt run's shallow edge

**Cause.** Through the split the main channel is open (no bank cover), and its edges are shallower than a bird reaches
(`smolt.birdReachDepth` 2.2; the bed at |z| over 6.8 is shallower than that plus a margin). The bird's mark said "dive",
and diving there only pressed the fish into the bed (the playtest's last fish).

**Changed (UI).** While a bird's shadow warns: a chip like the lake's (**the bird can reach you: dive**, **deep enough
for the bird**, or **too shallow to dive here: burst (Shift) to the deep water mark, then dive**; `smoltBirdChip`), a
green **deep water · burst across** mark straight across to the river's middle while the fish is where it can't get
clear (`smoltEscapes`), and the bird's mark reads **bird · burst to deep water** there. Why a burst: the bird leads its
target, and with the same literal player bursting across escaped 72 of 72 on both difficulties, swimming across 48 of 72
on Wild, and diving where it was (the old "dive") 48 of 72 on both. A mark a little ahead just inside the deep water was
worse (8 of 72): a small turn kept the fish on the bird's line.

*Player sees:* at the edge, a chip and a mark that say to burst across before diving (`aifix-ft3-smolt-bird-edge-*`).

### 3.2 The estuary seal's lunge never showed

**Cause.** In the estuary seals warn from 24-30 u ahead, deep (so a holding school can react), beyond what the dawn
water shows; the pie in the ring empties as the lunge starts, but the lunge itself is out of sight.

**Changed (UI).** While it lunges its mark reads **seal · lunging: burst** (red, the attack in progress).
*Player sees:* the moment to burst named on the mark (`aifix-ft3-estuary-seal-lunge-*`).

### 3.3 Not changed

- "Out of reach" behind the fish with too little time: handled by the Wild round-three fixes.

## 4. The Field guide box went stale

- **Second lake summer:** spring's step ("Spring: your choice…", done never) stayed up all summer with "grown 0%". It is
  done once a second summer begins, and a ninth fry step says what to do in it (deep by day, up at dusk and dawn, a bird
  means swim out then dive), with the lake days' readout (the fry may now have 9 steps).
- **"grown X% … goes down at night":** warm water near the surface and over the shallows burns the summer's growth
  (`fry.warmCost`). While the fry is in it the readout adds **"· warm water here burns it: the cold deep costs less"**.
- **"Feed 0 / 5" through a whole year at sea:** the feeding step is passed over once the first season ends
  (`ocean.shelf`), and the patch lesson that follows stays up through the first autumn (until the first winter, the
  spring or the turn for home) instead of being skipped at once.
- **"The current is working you loose" after "facing upstream":** the line is withdrawn as soon as the alevin faces
  upstream within the sim's tolerance (`facingUpstream` in `screens/play.ts`), not only once the drift has eased.

*Player sees:* the box matches the moment: the second summer's own step (`aifix-ft3-second-summer-*`), the warm note,
the sea's patch lesson after a hungry first season (`aifix-ft3-ocean-guide-*`).

## 5. The coast's scent lines contradicted each other

**Cause.** The coast's first line ("this fish learned it well") was chosen from the imprint alone
(`imprintLevel`), while "a fish that learned home poorly can easily stray into it" came from the scent's clarity
(imprint plus the inherited homing trait, `worldClarity`), the measure the specks themselves use. The playtest's fish (a
stray from another river) had a strong imprint and a poor homing trait, so it got both. Then, having been up the home
river ("This is the river"), it swam back out and heard "this doesn't feel like the right mouth", and the track's pull
and "the pull has faded" sent it off along the coast.

**Changed.**
- Sim: the coast's line is chosen by clarity (`scentLevel` in `imprint.ts`, `imprint.clearAt` 0.73, an average-homing
  fish with `imprint.strongAt`; faint exactly where `imprint.confusedBelow` makes wrong rivers read as home). Words:
  "this fish knows it well"; "a fish with a faint sense of home" in `return.scent.weak` and `return.strayScent`.
- Sim: once the fish has been up the home river, "doesn't feel like the right mouth" becomes **"Back out at the coast,
  away from the home river. Turn back along the shore to its mouth (marked)."** (`return.leftHome`), and the magnetic
  track (its glows, its pull and "the pull has faded") stops: it only leads to the coast.
- UI (`src/ui/coastWay.ts`): a green **home river** mark on the home mouth while the fish is out at sea or up a wrong
  river below the fork, after having been up the home river.

*Player sees:* one consistent description of its sense of home, and, after leaving the home river, its mouth marked
instead of the track and a "wrong mouth" line (`aifix-ft3-coast-home-*`).

## 6. Smaller things not changed

- The smolt-run camera close on the fish (turn 1416), the rapids camera behind a boulder: camera work, and the rapids are
  the Wild round-three fixes' home river.
- The practice ledge's step staying up: the return's falls area; left for the Wild round-three fixes' pass there.
- Ocean marks flipping "behind · turn left/right": MarkWords, handled by the Wild round-three fixes.
- The setup page's Sex under the pinned row at 1280x720: the summary line beside Next says it (as the report notes).
- The objective box: shown 14 s at each stage start, as designed.

## Determinism and saves

Only the smolt hash moved (its last quarter: the scripted fish meets a slanted bank; with `smolt.bankSlide` 0 it hashes
as before, a new test). The first-life lesson wait and line, and the coast's changes, touch no hashed case. No save
change.
