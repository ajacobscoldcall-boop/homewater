# Wild from the screen, round four: the fixes (13 Dec)

Fixes for `docs/aiplay/wildgamer4.md`, the fourth screen-only Wild playtest (a female line; fifteen fish, none reached
the grounds). Each finding gives the cause found in the code, the change, the evidence before and after, and one line
on how a player perceives it. Tests are in `tests/unit/aifixWild4.test.ts` (`HW_PRINT=1` prints the numbers below);
shots are `docs/gallery/aifix-wild4-*.png` (after) and `aifix-wild4-before-*.png` (the build before, same scenes),
made by `PW_PORT=4350 node tests/smoke/aifix-wild4-shots.mjs` (Medium, 1280x720; `ONLY=<scene>`, `PREFIX=` for the
file names).

No rule changed: the sim gained one caption choice in the lake and two read-only fields on `alevinView`, and the
fork's mark moved (`forkWay`, read only by the HUD). No save change; no determinism hash moved. The return probe
(`scripts/balance/probe.ts -- return 200`) prints the same numbers before and after, to the digit:

| return, 200 per cell | dead | lake deaths (of those that reached it) |
|---|---|---|
| Field guide novice / average / skilled | 35.5 / 23.0 / 6.0% | 27 of 156 / 10 of 164 / 7 of 195 |
| Wild novice / average / skilled | 70.0 / 38.5 / 22.0% | 19 of 78 / 17 of 138 / 16 of 171 |

## 1. The fork: the HOME ring led into the wrong branch

**Cause.** `forkHome` (return.ts) put the HOME mark at a fixed point up the home branch, `max(fork + 4, fish + 5)`
along and half-way across it, from 12 u below the fork until 10 u past it, wherever the fish was. A fish coming up the
other half of the river steered straight at it; the straight line ran into the end of the divider between the branches
(a wall from the fork up, 1 u either side of the river's middle), and the shallows rule slid the fish along the
divider into the wrong branch. There the mark stayed on the far side of the divider, 5 u ahead of the fish: drawn over
the divider's bank ("HOME ring points through the bank"), while the line said "This branch is not home". The line
naming the branch ("right-hand") was right when facing upstream; it was the mark that disagreed with it. "tried · not
home" carried the word home onto the branch that was not.

**Change.**
- `forkWay(w, known)` (return.ts, pure): a point the fish can swim straight to without meeting the divider. On the
  home side, or up the home branch: up the home branch as before. Below the fork on the other side: just below the
  divider's end, on the home side (the segment never crosses the divider). Up the wrong branch: **back out**, below the
  divider on the fish's own side (`back`). `forkHome` keeps its old meaning for the tests that read it.
- The mark reads **home** or **back out** (`HOME_LABELS`, wayCues.ts). Once the wrong branch has been tried
  (`BranchMemory`), home is known by elimination, so a faint scent gets the marks too (`known`).
- The tried branch's mark reads **wrong branch · tried** (`TRIED_LABEL`), at its mouth, and not while the fish is up
  it (the back-out mark leads out).
- Lines: `return.forkLeft/Right` "The smell of home comes down the right-hand branch as you face upstream: keep right of
  the divide and follow the HOME mark." (short lines for the screen), `return.wrongBranch` "…back out (marked) and try
  the other.". The Field guide's fork step reworded so it doesn't repeat them.

**Evidence.** Literal player 0.8 s late steering with the keys for the mark it saw, arriving at 4 u/s from 5-15 u below
the fork anywhere across the river (2 difficulties × 4 seeds × 4 distances × 6 places across, 192 runs), clear scent:
up the wrong branch **49/192 before, 0/192 now**, home 192/192. Faint scent, taking the wrong branch first: 24/24 home
by the back-out and HOME marks. Before: `aiplay-wildgamer4-06`, `-07`, `aifix-wild4-before-fork-*.png` (HOME through
the divider). After: `aifix-wild4-fork-round.png` (HOME round the divider's near end), `aifix-wild4-fork-back.png`
("back out" down the wrong branch), `aifix-wild4-fork-tried.png` (out again: HOME, and "wrong branch · tried").

**A player perceives:** at the fork the HOME mark leads round the near end of the divide into the branch the line
names; up the wrong branch a "back out" mark leads out; the branch already tried reads "wrong branch · tried".

## 2. No sense of upstream around the falls

**Cause.** The upstream mark (`StuckWatch`, wayCues.ts) showed only after 3 s of swimming (thrust) facing downstream,
and never while any bear warned. A fish turned round by the current while resting after a bear wait, or knocked back
by a missed leap, had no thrust, so no mark; one that swam back down did get "upstream · behind" after 3 s, but
nothing said it was leaving the home river until the coast's nets came into view (`aiplay-wildgamer4-14`). The plunge
pool had no mark at all (item 4).

**Change.**
- Sooner, outside the plunge pool and the fork: facing downstream for `STUCK.turnedAfter` (1.5 s), swimming or not,
  or carried or swimming back `STUCK.driftBack` (6 u) below the furthest it had reached, shows the upstream mark.
  (In the pool the falls' own marks lead, item 4; by the fork its marks do, and backing out of the wrong branch is
  going downstream on purpose.)
- Heading down within `STUCK.mouthWarn` (18 u) of the mouth after having been further up: "You are swimming back down
  the home river toward the sea. Turn round: home is upstream (marked)." (`return.leavingHome`, warning tier, said by
  the HUD once per approach; out at the coast `return.leftHome` takes over and drops it).
- The high view over the plunge pool (`aifix-wild4-falls-high.png`) shows the falls and the fish; the straight-down
  view the playtester saw (turn 2204) did not come back in these shots, so nothing was changed there.

**Evidence.** Unit tests: turned downstream with no thrust, the mark within 1.5 s (was never); carried 7 u back, at
once; swimming down from the rapids (3 seeds), the line comes before the mouth and the mark shows; none in the plunge
pool. Shots: `aifix-wild4-upstream-turned.png`, `aifix-wild4-leaving.png` (the line, the mark, the nets ahead).

**A player perceives:** turned round in the home river, a blue "upstream" mark within a second or two; swimming back
toward the sea, a line saying so before the mouth.

## 3. The lake wait's fat cost on Wild

**Cause.** Fat burns in the lake at `return.lake.fatDrainFactor` (0.3) of the river's rate, the swimming share only
while swimming. The wait's lines ("Not ready to spawn yet…", "Rest deep and still… the days go by faster") never said
the wait costs fat or that resting is the cheap way to spend it. The playtester (Alder, 14% fat) swam about through it
and lost 5 points of fat.

**Change.**
- Coming into the lake under `return.lake.lowFatSay` (0.35, placeholder) fat, the rest line is "Your fat is low, and
  waiting burns it too. Rest deep and still in the cool water: the colours come on three times as fast, for the least
  fat." (`return.lake.restLowFat`, guide tier, short line), and again (after `return.sayAgainGap`) while it waits low
  on fat without resting.
- A chip by the rings while waiting under 40% fat (the fat ring's amber level): "low fat: rest deep and still", then
  "resting: least fat, colours faster" once the rest has taken hold (`lakeFat.ts`). The fat ring is already amber
  below 40% and red below 20% there.
- **No rule change.** Following the line from 14% fat on Wild costs **1.0%** of fat over the whole wait; swimming
  about through it costs **6.6%**. The wait is cheap when done as told, so a lower burn for low fat (which would mostly
  help a fish that ignores the line) was not applied. The bots' lake deaths (table above) are mostly fish that hold off
  their site at cruising depth and swim to hold it, not deep and still: a bot change, not a game one, if wanted.

**Evidence.** Tests: the low-fat line on entering at 14% and the usual one at 80%; the measurement above. Shots:
`aifix-wild4-lake-lowfat.png` (the line and the amber chip), `aifix-wild4-lake-resting.png` (the calm chip, the
colours ring glowing).

**A player perceives:** low on fat in the lake, a line and a chip say waiting burns fat and that resting deep and still
costs least; while resting the chip says so.

## 4. The falls leap: expensive to learn on Wild

**Cause.** After a miss the falling water drops the fish up the plunge pool, near the face. A burst from there is too
short a run ("Too slow", "too close"); the playtester burst again from where he landed, four times. The leap ring reads
the run-up's power anywhere in the pool, but nothing showed where to start a run or where it leaps. Per miss, on the
falls' own costs: `return.leapFailFat` 0.01 on both difficulties plus the run-up's burst, which the falls zone already
halves (`return.fallsEffortFat`); Wild's base and swimming burn is 1.1× against Field guide's 0.75×. Measured with a
player who charges from where each miss leaves it: about 2.0% of fat a miss on Wild, 1.5% on Field guide.

**Change.**
- In the plunge pool before the falls are passed (`fallsWay.ts`): **run from here** at the foot of the pool (where the
  bots and the test pilot start their run) while the fish is away from it and not already running; **leap here** on
  the launch spot (the standing wave in front of the low step, where `leapParts` scores best) once it is at the foot or
  running. Both near the surface. None while a bear warns (the out-of-reach mark or the leap ring's "wait: bear" lead
  then), none once over.
- **No change to the cost per miss.** Halving Wild's `leapFailFat` would save half a point of fat a miss; the marks
  save far more (below), so the cost stays and a miss still costs a little.

**Evidence.** Literal player starting where a miss leaves a fish (up the pool, off the low step), 20 seeds:
| | leapt (not the side channel) | tries | fat spent |
|---|---|---|---|
| Wild, charging the falls from where it is | 1/20 | 2.95 | 12.8% (+8% for the side channel) |
| Wild, following "run from here" / "leap here" | **18/20** | 1.50 | **7.8%** |
| Field guide, charging | 18/20 | 1.85 | 2.4% |
| Field guide, following the marks | 18/20 | 1.05 | 4.7% |
(Field guide's assist from the second try makes charging work there.) Shots: `aifix-wild4-falls-run.png`,
`aifix-wild4-falls-leap.png`, `aifix-wild4-falls-high.png`; before: `aifix-wild4-before-falls-*.png` (no mark).

**A player perceives:** in the plunge pool a green "run from here" ring at its foot and a "leap here" ring on the
white water under the low step; following them, a leap clears far more often.

## 5. Big-run nets: TRACK into the mesh, "next gap" on the NET ring

**Cause.** The track's pull (`trackView`) leads to the gap nearest the magnetic track; the GAP ring to the gap nearest
where the fish's way meets the line (`NetGapPointer`). Off the track the two differ, so TRACK and GAP pointed opposite
ways (`aiplay-wildgamer4-12`); when the next line was beyond `return.trackPullAhead` TRACK pointed at open water short of
the line, in line with mesh. The faint "next gap" ring was hidden only when lined up behind the GAP ring, never when it
fell on the red NET ring (`aiplay-wildgamer4-13`).

**Change.** While a gap ring shows, the track's pull is that gap (`trackForMarks` in vitals.ts; the existing rule then
drops the separate TRACK mark, and in Documentary view the edge light and the spoken direction point at the gap too).
The "next gap" ring is left out while mesh is right ahead (the NET ring is up) and wherever it would sit within
`NET_GAP.nextClear` of the GAP ring.

**Evidence.** Tests on `trackForMarks` and `returnMarkers`. Shot `aifix-wild4-nets-gap.png` (beside the mesh, off the
track: NET and GAP only); before `aifix-wild4-before-nets-gap.png` (TRACK and GAP on opposite sides).

**A player perceives:** at a net line only the GAP ring (and NET when about to touch mesh) shows; no TRACK arrow the
other way, no faint ring on top of the red one.

## 6. The first sculpin

**Cause.** No play-log seed (the log keeps none), so reproduced with the literal player. Fireweed's trace shows her
still, deep (height under 0.2) and about 0.5 u from the nest's middle the whole time the sculpin probed: holding C at
the bottom counts as no movement, so she did keep still and low. She was not against a stone: the sculpin's rule
(`stoneCover`) gives full cover within 0.1 u of a stone's surface, fading to none at 0.3 u (an alevin is 0.35 u long),
and a still alevin in the open is found in about 5 s of probing in reach on Wild. Stopping where a stone "looks close"
on screen, 0.3 u out, is the open. Nothing on screen said whether it was close enough, and "Keep still, low against
your stone" said she was.

**Change.** UI and words only (`sculpinWay.ts`): while a sculpin is in the nest, a green **stone · hide** mark on the
near side of the nearest big stone at the bottom of the gravel, until the alevin lies hidden there; a chip by the yolk
ring: "in the open: crawl (W) to the marked stone", "it is probing right here: keep still" (in the open with its probe
in reach, where moving is what it finds), or "against the stone: keep still" (cover at least 0.6, as the sim reads it:
`alevinView().cover`, `sculpinNear`). `egg.sculpinNear` now reads "It is probing right beside you. Keep still; if you
are not yet against a big stone, crawl to it once it moves on.".

**Evidence.** Literal player 0.8 s late, first-life nests, 30 seeds: following the chip and mark, **0/30 taken** on
Wild and Field guide; crawling to the nearest big stone and stopping 0.3 u short, **8/30** taken on Wild, 6/30 on
Field guide. Shots: `aifix-wild4-sculpin-open.png` (the mark and the amber chip), `aifix-wild4-sculpin-hidden.png`
(the calm chip, the stone dithered out between camera and alevin); before `aifix-wild4-before-sculpin-*.png`.

**A player perceives:** with a sculpin about, a ring on the stone to hide against and a chip saying whether the
alevin is in the open or hidden against it.

## Left, and why

- **The fat budget of the whole river on Wild** (report item 3's wall): unchanged; the owner's call. The lake wait is
  now cheap when done as told, and the falls marks save about 5 points of fat per falls on Wild.
- **The bots' lake behaviour**: they hold off their site at cruising depth, so their lake exhaustion is not what a
  player following the new line gets. A bot change, if wanted.
- **"falls" mark when facing away** and the egg on touch: the phone-fix agent's; my "run from here" / "leap here"
  marks show in the plunge pool whichever way the fish faces, and the upstream mark's sooner rules stay out of the
  pool, so at merge check the two don't both mark the pool.
- **The home-river bear wait, "against the bank" chips, the estuary's way to the sea, the deep char line, falls
  caption timing, sea food counting**: other agents' (not touched).
- **Ocean seal labels, V's view name, stray lines all starting at the coast** (report item 8): not in this round.

## Merged with the phone and first-timer fixes

The phone round (`fixes-phone4.md`) and the first-timer round (`fixes-firsttimer4.md`) landed on the same places as
this one. Merged so that every fix survives and each place shows one set of cues (`tests/unit/merge4.test.ts`; shots
`docs/gallery/merge4-*.png`, made by `scratch/merge4-shots.mjs` against a preview, not kept in the repository):

- **The plunge pool: one falls mark** (`src/ui/fallsWay.ts`, both sets had made a file of that name). The pool's marks
  are this round's: "run from here" at the foot of the pool after a miss, "leap here" on the launch spot from the foot.
  The phone round's "falls · leap" is now the launch spot's own mark while it can't be seen as it is: off screen,
  behind the camera (facing back down the river) or under a touch control or HUD box, then as an edge arrow with its
  turn words, or moved off the box by the marker layout. So there is only ever one falls mark, never two on the same
  spot; none while a river bear warns or strikes (this round's rule now holds for the phone's label too). The upstream
  mark stays out of the pool altogether, stuck or not.
- **The sculpin: one chip and one stone mark**, this round's (`sculpinWay.ts`: "stone · hide", and "in the open:
  crawl to the marked stone" / "it is probing right here: keep still" / "against the stone: keep still", measured
  against the sim's own cover reach). The phone round's sculpin chip and "big stone" ring are gone (captions
  `egg.cue.stoneSafe`, `egg.cue.stoneOpen` removed); its pocket chip and "moving water" ring stay in `eggWay.ts`. The
  chips name the key through `{key:forward}`, so on a touch screen they read "push the stick up" as the phone round's
  did. The guide's pocket and sculpin steps cover their own chips (the caption queue's repeat test passes).
- **The fork and the river** (`wayCues.ts`): the first-timer round's bank chips that name the key (`StuckWatch.side`),
  its "go now · past the bear" mark, and this round's fork marks, `BranchMemory`, sooner upstream rules and the
  "leaving the home river" line all kept. The upstream mark now gives way wherever the fork's HOME or "back out" mark
  shows (`forkWay`), as well as in the plunge pool, so "upstream", the fork's marks and the coast's "home river" mark
  (review 12) never sit together.
- **The HUD** (`play.ts`, `vitals.ts`): every chip and mark from the three rounds kept: bank chips, the pocket and
  sculpin chips (one at a time, the pocket first), the lake's low-fat chip, the sea's "eaten this season" chip,
  `trackForMarks`, the hidden "next gap", the "go now" ring, the estuary's sea mark, the food ring and the phone's fish
  framing.
- **Review 13** (`docs/review13.md`, merged after): its rule that the bank chip names the turn toward the way-on mark
  holds with this round's marks. `stuckTurnSide` (wayCues.ts) turns the stuck chip toward whichever mark shows: in the
  plunge pool the falls' mark, by the fork its HOME or "back out" mark (`forkWay`, with home known once the other branch
  is tried), elsewhere in the home river the upstream mark (review 13's `bankTurnSide(w, true)`); where none shows, the
  side with open water. The smolt run's downstream rule is review 13's, unchanged.
- Captions and claims are the union of the three; the recording script was regenerated. Checklist items 810-818,
  840-853 and 870-880 are in `docs/milestones/M1.md` in number order; 843 and 849 now describe the merged marks.

**A player perceives:** in the plunge pool one green ring, "leap here" or "run from here", and "falls · leap" only as
an arrow when the white water is behind or under the buttons; with a sculpin about one chip and one "stone · hide"
ring; at the fork the HOME or "back out" mark alone, never an "upstream" ring beside it; pressed into a bank, the chip's
"turn left (A)" or "turn right (D)" is the same key the mark beside it names.
