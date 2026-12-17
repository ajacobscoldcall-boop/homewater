# Bears on the return after the AI playtests of round nine

Fixes for the bears of the home river and the return lake, and the fat and heat they cost, found in
`docs/aiplay/wildgamer9.md` (problems 1, 2, the bear part of 4, and 8) and `docs/aiplay/firsttimer9.md` (problem 3 and
"A bear again" in 5). Mark words and arrows in general, the camera, and the stuck chip are other sessions' work and are
not touched here.

Measured with a screen-only literal player up the whole home river, `tests/unit/bears9Play.ts`: the real play camera
and the marks as `screens/play.ts` lays them out (`tests/unit/marksScreen.ts`), read 0.8 s late every half second, turn
words as taps; between bears it swims up the middle (the rapids in short bursts, the falls with the test pilot, a hook
tapped off). At a bear's warning it follows the out-of-reach mark ("let go, drift back" lets go, a swim mark is steered
at), holds its place (S) once the hold chip shows and follows the go mark with a short burst. `facingDown` is the
playtests' way of waiting: it reaches the out-of-reach spot swimming, so it waits facing down the river. The lake's home
bear is `lakeBearScreen` in the same file. `HW_PRINT=1 npx vitest run tests/unit/aifixBears9.test.ts` prints the
numbers. Shots are `docs/gallery/aifix-bears9-*.png` (`tests/smoke/aifix-bears9-shots.mjs`; the "before" shots are the
same build with the rule's param switched off).

## What a player perceives

- After holding its place (S) for a bear, the fish turns to face up the river, so "Go now · burst past the bear" is
  ahead, not behind.
- A bear that has missed the fish twice rests a long while: "It has swiped and missed you again, and rests a while now:
  swim on past it, no need to rush", and the go mark's clock runs slowly. No bear warns at a fish more than twice in a
  row any more.
- "It has swiped. Go now" leaves the screen once the fish is past the bear (it stayed up ten turns).
- Heat stress has a ring beside energy and fat ("heat") once it builds, red in water that can kill.
- Out of a bear's reach in water that is cooking the fish, the chip says "too warm to wait here: drop back to cool water
  (marked)", a "cool water · wait here" mark shows where, and the bear's line says the same; it no longer says "hold your
  place" there.
- At the lake's home stream, a fish swimming in at full speed is warned further out (about 18 u instead of 10), in time
  to stop short; one that keeps on swims past as before.
- A later warning from a lake bear uses the lake's line, not the river's "A bear again… drift back".
- The fish's first bear is never "A bear again".

## 1. Bear after bear on Wild (wildgamer9 #1)

**Cause.** Not the number of bears: the home river has four (three riffle bears and the bear on the falls' lip), and a
fish going from the mouth meets two or three of them. A screen-only player who reaches the out-of-reach spot by drifting
and waits facing upstream met 3.1 bears a fish on Wild, each once, at 4.6% fat each, and reached the lake with 40-44%.
What the playtests' fish did differently was to wait facing downstream (they swam back to the out-of-reach mark), so
the go mark was behind them when the bear swiped; turning round took 0.5-1 s of the bear's rest and, with the mark
swinging as they turned, they often did not get past before it fished again. A bear warns again at any fish within its
stretch below it, so one bear warned at Hazel nine times (T1614-T1834, all the bear at the first riffle: she never
reached the rapids) and the waits and bursts spent 82% fat. Tern's six warnings were four bears and two repeats.

**Changes (sim, params, placeholders, each with an off switch).**
- `return.holdFaceUp` (1.5 rad/s): a fish holding its place (S) with no steer key turns its head into the current, as a
  fish holding station does (`faceIntoCurrent` in `return.ts`; not in still water, below 0.3 u/s). See 2.
- `return.bearMisses` (2) and `return.bearGiveUp` (25 s): after two swipes that missed this fish while it waited below
  (each with its go time), a river bear rests 25 s: the go mark stays up with a slow clock, and the shell says
  `return.bearGoLast` instead of `return.bearGo` (`goLine` in `captionConfig.ts`; `bearGoView().last`). Each bear's
  misses are kept in the stage scratch (`bearMissed`), not saved.
- `return.bearGoTurn` (1): the go time also allows for the turn to face up the river. The rest is capped at
  `return.bearRestMax` (10 s), so this matters only for a fish waiting close below the bear (a fish 15 u below already
  gets the cap: 9.4 s facing up, 10 s facing down).

**Before and after** (screen-only player from the river mouth with 78% fat, or a stray adult sibling with 82%; 16 seeds
per cell; waiting facing downstream as the playtests did):

| | warnings a fish | repeats a fish | most from one bear | fat a bear | dead | fat at the lake | go mark behind at "go now" |
|---|---|---|---|---|---|---|---|
| Field guide | 3.38 → 2.38 | 1.06 → 0 | 4 → 1 | 7.8 → 3.9% | 1 → 0 | 38 → 48% | 37/52 → 0/38 |
| Field guide, stray sibling | 3.31 → 2.38 | 0.94 → 0 | 3 → 1 | 7.7 → 3.9% | 0 → 0 | 43 → 52% | 38/52 → 0/38 |
| Wild | 4.13 → 3.38 | 1.19 → 0.19 | 4 → 2 | 10.0 → 5.1% | 8 → 2 (bear 5 → 1, exhausted 2 → 0) | 19 → 33% | 31/41 → 0/33 |
| Wild, stray sibling | 3.75 → 3.31 | 0.88 → 0.31 | 3 → 2 | 9.4 → 5.1% | 8 → 4 (bear 7 → 3) | 29 → 38% | 28/37 → 2/32 |

(Repeats left on Wild are the bear on the falls' lip, which by design warns again while the fish tries to leap.) A
player who waits facing upstream (drifting to the mark) is unchanged: Field guide 0 dead, 48/53% fat at the lake; Wild
3 and 2 dead, 33/37%. A rougher player who also loses 1.5 s circling at every "go now" (12 seeds): dead Field guide
10 → 5, Wild 9 → 7; no river bear warned it more than twice.

**Why not fewer or better-spaced bears.** With the repeats gone, a bear costs 4-5% fat on Wild, and two or three bears
are about 15% of the 45-50% a fish spends from the mouth to the lake; steady swimming is the biggest share (fixes-river8
measured 23% for the rest of the river). Taking a bear away would cut a decision, not the tax the playtests felt.

**Balance probe** (`scripts/balance/probe.ts`, return stage, 200 per cell, deaths novice/average/skilled, before with
this round's switches off → after): Field guide 31.5/16.5/4.0 → 32.5/16.0/4.0%; Wild 63.5/31.5/22.5 → 66.5/31.0/22.5% (details at the end). The bots
dash past bears and never hold S, so they barely notice the river changes; the lake change is built so that a fish that
keeps on swimming swims past as before (see 4).

## 2. The fish left facing downstream (wildgamer9 #2), and the go mark swinging (firsttimer9 #3)

**Cause.** Holding S does not turn the fish; it pushes against the current with the heading it has. The out-of-reach
mark is usually downstream, so a fish that swam to it waits facing down the river, and almost every "go now" mark came
up behind it (wildgamer T1405, 1657, 1705, 1733, 1765, 1791, 2014-2016). The first-timer's go mark swung "turn right",
"ahead", "turn left" (T652-662) while the fish turned round near a mark that lies only 5 u past the bear.

**Change.** `return.holdFaceUp` (above): holding S, the fish turns into the current in about two seconds, about as long
as a bear's warning lasts. Steering while holding is left alone.

**Check.** Go marks behind the fish as "Go now" came, from the screen: 37 of 52 → 0 of 38 (Field guide), 31 of 41 → 0
of 33 (Wild). Shots `aifix-bears9-go-before.png` ("go now · burst past the bear · behind · turn left") and
`aifix-bears9-go.png` ("… · ahead"), the same scene with the switch off and on.

**"Go now" left on screen.** Nothing took the line off once the fish was past: it waited out its time on screen. Now
`screens/play.ts` withdraws `return.bearGo` and `return.bearGoLast` as soon as the go mark is gone (the fish is past the
bear, or the rest is over). Shot `aifix-bears9-past.png`.

## 3. Heat while holding for a bear (wildgamer9 #4, the bear part)

**Cause.** Two things. The hold chip ("out of its reach here: hold your place") took the place of the water chip, and
heat stress and toll were rows in the H panel only; and the hold advice was the same in 25 °C water as in cool. Fireweed
held in 25 °C water for a bear (T1866-1872) with heat stress already building from the hot river, and died of it in the
rapids 25 s later; the bear's wait was a few seconds of a long climb in hot water. In the screen-only player's runs in a
hot year (debug "hot", 12 seeds) heat deaths came from swimming the hot river, and sending the waiting fish to cooler
water changed them little (Field guide 1 → 1, Wild 2 → 1-2): the visible ring is the larger part of the fix.

**Changes.**
- A **heat** ring joins energy and fat on the return once heat stress passes 0.12 (gone below 0.05), amber, red past 0.6
  or past 0.3 in water warm enough to kill a fish whose stress is full (`heatRing` in `vitals.ts`, `VITALS.heat`).
- `hotWaitView` (`return.ts`, a pure read for the HUD): out of a warning river bear's reach in water within
  `return.hotWaitMargin` (1 °C) of the killing temperature, or at or above the stress temperature with stress past
  `return.hotWaitStress` (0.5), the nearest spot up to `return.hotWaitReach` (18 u) down the river that is out of the
  swipe, deep enough, reachable in a straight line and at least `return.hotWaitCooler` (1.5 °C) cooler, the cooler the
  better. Then the chip says `return.cue.holdHot` ("too warm to wait here: drop back to cool water (marked)"), a "cool
  water · wait here" mark shows the spot (`coolMark` in `wayCues.ts`; read aloud "Cooler water to wait in"), and the
  bear's line is `return.bearHot` (way `hot` in `bearWay`/`bearWayLine`). Documentary view has its own words for both.
  `return.hotWaitReach` 0 switches it off.

**Check.** In a hot afternoon, a fish out of reach of the first bear as it warns, 16 seeds at three depths: 34 waits in
water that kills; cooler water was found for all 34, and in each the chip, line and mark say to drop back to it, never
"hold your place". In an ordinary year the chip says "hold your place" as before. Shot `aifix-bears9-heat.png`.

## 4. The lake's home stream mouth (wildgamer9 #8)

**Cause.** A lake bear noticed a fish 11 u away and aimed where the fish was going. A fish swimming in at full speed
(about 4.5 u/s) was already close to the swipe when warned: letting go 0.8-1.2 s later, as the line says, it coasted into
it. Tern held W for three turns (T1542-1544), let go, and the out-of-reach mark, chosen afresh, then said "turn right"
behind him; turning with W held took him into the swipe (T1546-1550). Keeping the old spot on screen was tried
(EscapeHold for the lake) and dropped: the screen-only player was taken more often following a kept spot than the fresh
one, which allows for the fish's heading.

**Change (sim, `returnLake.ts`).** `return.lake.bearNoticeLead` (1.9 s, placeholder; 0: as before): the home site's bear
notices a fish swimming toward it this many seconds of its speed further out, and then swipes when it would have
swiped had it noticed the fish at 11 u: the warning is longer by the time the fish takes to come that far, and the
swipe lands where it would have. A fish that stops when warned stops well short; one that keeps on swims past as
before. A wrong site's bear notices as before. The lake's go time also allows for the turn (`return.bearGoTurn`), and
its go mark leads first in front of the stream's mouth when the fish is off to one side (the straight way crossed the
shallows by the mouth). In the HUD, a lake bear up to 22 u away (was 16) counts for the hold chip, and a later lake
bear's warning uses the lake's line (`lakeBearLine`), not the river's "A bear again… drift back (marked)".

**Check** (screen-only player, 8% fat as Tern had, coming in along the home water from 14 or 8 u out, reading the
warning 0.8 or 1.2 s late, 8 seeds each): taken Field guide 4 of 32 → 0, Wild 19 of 32 → 0. A fish that never reacts and
keeps swimming: home 16 of 16 before and after on both. The first-timer round 5's lake players (`ft5Play.ts`) all get
home. Shots `aifix-bears9-lake-before.png` (warned 10.5 u from the bear) and `aifix-bears9-lake.png` (18.2 u).

## 5. "A bear again" for a first bear (firsttimer9, T618)

**Cause.** When a bear warned while the fish was out of its reach and the fish then swam on into the swipe, the shell
said the line again for the new way out (`bearWayAgain` in `screens/play.ts`), always as `return.bearAgain`, even for
the fish's first bear. **Change:** it counts each bear's warning per fish and stage and says the first as
`return.bear`. Shot `aifix-bears9-first.png` ("A bear. Swim out of its reach (marked)…").

## Left, and why

- Mark words and arrows (go marks drawn at the edge saying "ahead", "behind" flips), the camera, and the stuck chip that
  came late while pinned against a bank with "go now · ahead" (wildgamer9 #3, #5, #6): other sessions' areas. The go
  mark's lane is still chosen by `goLane`; a pinned fish's straight way to it can be open on paper and blocked by the
  bank's slope.
- The heat line `return.heatStress` and the heat toll's lines are unchanged; with the ring, the danger is visible.
- `return.bearGoTurn` is mostly hidden by `return.bearRestMax` (10 s). Raising that cap would lengthen every go time;
  left for the owner.
- The bots: they never hold S and dash past bears, so the river changes do not reach them.

## Switches and determinism

`return.holdFaceUp` 1.5, `return.bearGoTurn` 1, `return.bearMisses` 2, `return.bearGiveUp` 25, `return.hotWaitReach`
18, `return.hotWaitCooler` 1.5, `return.hotWaitMargin` 1, `return.hotWaitStress` 0.5, `return.lake.bearNoticeLead` 1.9,
all placeholders in `params.json`. No determinism hash moved (no case holds S, meets a bear's second miss or swims at a
lake bear). No save change.

## Balance probe

`npx vite-node scripts/balance/probe.ts -- return 200` (after) and the same with `return.bearGoTurn=0
return.bearMisses=0 return.holdFaceUp=0 return.lake.bearNoticeLead=0` (before), deaths novice/average/skilled:

| | novice | average | skilled |
|---|---|---|---|
| Field guide, dead on the return | 31.5 → 32.5% | 16.5 → 16.0% | 4.0 → 4.0% |
| Field guide, dead in the lake (bear) | 25 (2) → 27 (4) of 162 | 12 (1) → 11 (0) of 179 | 5 (0) → 5 (0) of 197 |
| Wild, dead on the return | 63.5 → 66.5% | 31.5 → 31.0% | 22.5 → 22.5% |
| Wild, dead in the lake (bear) | 17 (2) → 23 (8) of 89 | 14 (2) → 13 (1) of 151 | 11 (0) → 11 (0) of 166 |
| fat on entering the lake (all) | unchanged | unchanged | unchanged |

Wild novice bots lost six more to the lake's home bear in this sample: they dash in without noticing the warning, then
turn away with a burst once close to the swipe. Started at the lake checkpoint with 30% fat (300 Wild novice bots, a
scratch probe), the same bots lost 15 to it with the lead off and 10 with it on, so the probe's six is within what a
sample of 89 swings; the novice cell is noted for the next balance run. The first try (the lead for every lake bear and
every fish, the swipe aimed for the earlier warning) had cost Field guide average bots 1 → 32 bear deaths in the lake:
dashing in without noticing became deadly. It was replaced by the rule above (the swipe lands as it would have, only
the home site's bear, only a ready fish swimming in), which keeps the dash as it was.
