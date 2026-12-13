# Wild from the screen, round six: the home river, the falls pool and the fork (13 Dec)

Fixes for `docs/aiplay/wildgamer6.md`, the sixth screen-only Wild playtest (four lines died out; 9 of its 12 deaths were
in the home river below the fork, at the falls pool or at the fork), with the home-river items of the sixth phone
playtest (`docs/aiplay/phone6.md`: the rapids with nothing on screen, the go mark that was never reached, the practice
ledge, a bear's pie already part gone). Each finding gives the cause found in the code, the change, the evidence before
and after, and one line on how a player perceives it.

Tests are in `tests/unit/aifixWild6.test.ts` (`HW_PRINT=1` prints the numbers below). Shots are
`docs/gallery/aifix-wild6-*.png` (after) and `aifix-wild6-before-*.png` (the build before, same scenes), made by
`PW_PORT=<port> PREFIX=aifix-wild6 node tests/smoke/aifix-wild6-shots.mjs docs/gallery` (Low, 1280x720, seeded
`Math.random`; `ONLY=<scene>`).

Rule changes are params, all game devices marked placeholder, each with an off value (`return.escapePath`,
`return.goMarkClear`, `return.goBack`, `return.poolRestHold`, `return.siblingSameHome`, `return.forkMisbranchScale`,
`return.forkClearReach`; `return.bearReact` 0.9 → 1.3 and `return.bearWarningMax` 2.6 → 3.2). No save change. No
determinism hash moved (the cases never meet a bear's warning in reach, a resumed return, the pool's rest or a faint
scent at the fork); a new case in `determinism.test.ts` checks every case with them all switched off.

## The return probe

`npx vite-node scripts/balance/probe.ts -- return 200`, before (the dev branch at `4e4f208` with the phone report
merged) and after:

| return, 200 per cell | dead before | dead after | causes after (before) |
|---|---|---|---|
| Field guide novice | 37.5% | 33.0% | exhaustion 17 (18), bear 14 (17), angler 2 (2) |
| Field guide average | 21.0% | 17.5% | bear 7 (13), exhaustion 6 (4), angler 3 (4) |
| Field guide skilled | 5.5% | 4.0% | exhaustion 4 (5), angler 1 (1) |
| Wild novice | 69.5% | 63.5% | exhaustion 28 (23), bear 16 (22), gillnet 11 (11), angler 8 (14) |
| Wild average | 36.0% | 36.5% | exhaustion 17 (16), angler 11 (6), bear 6 (10) |
| Wild skilled | 20.5% | 22.5% | exhaustion 17 (17), angler 3 (1), bear 2 (2) |

Bears take fewer bots everywhere; Wild novice bots, who wait out more warnings now, run out of fat a little more often.
Wild average and skilled are within the probe's noise (about ±3 points at 200).

## 1. River bears: the out-of-reach mark moved, and "drift back" got a fish eaten

**Cause.**
- `bearEscapeView` chose the spot afresh every frame from where the fish was and which way it faced
  (`escapeFrom` scores each spot by a turn and a swim from the current heading). Steering at it changes the heading, so
  the best spot swapped sides: deaths 8 and 9 (the mark went 75,17 → 34,25 → 11,55 → 89,60 over seven reads).
- `escapeFrom` took any spot in the river, with no look at the way there. Just above the falls' lip the quickest was
  "let go … drift back" into the plunge pool, across the rock step: a fish that let go as told was pinned at the lip in
  the lip bear's reach (death 7: Osprey sat at x 157.7 for eight seconds; the "fallen log" in shot 10 is the crest).
- Spots upstream were timed at `return.escapeSpeed` as if in still water; against the crest's 3 u/s current a fish
  swimming at one made no way. A drift was timed from the current's speed, with no time to get going.

**Change.**
- `EscapeHold` (wayCues.ts): once shown for a bear's warning, the spot stays put while that warning lasts and the spot
  is still out of the swipe's reach and reachable (`escapeStillGood`, return.ts); it is chosen again only if it stops
  being so, or for a new warning. play.ts uses it for the mark and the spoken direction.
- `escapeFrom` (behind `return.escapePath`): a spot counts only if the straight way to it is open water (`openWay`: never
  across the falls' step, never through water shallower than 0.6 × `return.escapeWater`); a swim is timed against the
  current along it; a drift adds the time to get going (1 / `swim.drag`). The bear's warning, reckoned from the same
  spot, now gives the time the way out really takes.
- `return.bearReact` 0.9 → 1.3 s and `return.bearWarningMax` 2.6 → 3.2 s, so a screen-only reader has time (phone
  playtest: "a quarter or more of the pie already gone on the first frame"); not for a fish already bursting on past
  or about to be past the bear's reach, where a longer warning only lets the swipe land where it is going.
- The bear's clock is its own warning (`clockFull`, threats.ts): full on the first frame, however long the warning.
  Before, a 1.95 s Wild warning against a fixed 2.5 s clock started 22% gone.
- Just over the lip a bear line says `return.lipBearAbove` ("Swim on up and out of its reach (marked)") instead of
  "drop back into the pool below" (`placeLine`, `addedWarningLines`).

**Evidence.** The literal player (tests/unit/player.ts) follows the mark as it reads on screen, reading every 0.4 s:
swimming up into each river bear's warning in three lanes, still just below one, just above the lip and resting in the
plunge pool, 12 seeds, Wild.

| reader | before | after |
|---|---|---|
| 0.8 s, taken | 10 of 288 | 1 of 288 |
| 0.8 s, mark jumped over 2.5 u between reads | 23 | 0 |
| 0.8 s, mark across the falls' step | 181 | 0 |
| 1.4 s (a slow reader), taken | 19 of 192 | 7 of 192 |

Just above the lip, a frame-by-frame reader letting go as told was taken 18 times in 65 before, 1 in 69 after. Drifting
back, where the mark still says so, was taken 0 times in 12 (it is now offered only where the current carries the fish
out of reach in time). What the playtest found worked (hold still out of reach, then on "Go now" burst past) is what
the marks now lead to.

**A player perceives:** the green "out of reach" ring stays where it is while they steer at it, the bear's pie starts
full, and above the falls the ring and the line say swim on up, never back over the step.

## 2. "go now · past the bear" was never reached

**Cause.** `bearGoView` put the mark `return.bearGoPast` + 1 (6) u past the bear, mid-river at the fish's depth, and let
it go only once the fish was 4 u past it (where the bear stops warning), so a fish heading at it was past the bear before
it got there; the mark stayed while another bear warned; it could sit over a riffle's crest; and from the other half of
the river below the fork it led into the divider. Swimming steadily at it (the line said "swim on past it"), a tired fish
in fast water was not past before the bear fished again (phone: five times in a row, about 5% fat each). A fish that
dropped back more than 10 u beyond the warning reach (as the out-of-reach mark could lead it) got the plain rest.

**Change (behind `return.goMarkClear`, HUD only).** The mark sits just past the bear's reach (4 + 1 u), in a lane deep
enough to swim that the fish can reach in a straight line, mid-river first and away from the bear's bank; from the
other side below the fork it first leads round the divider's end, as the fork's own mark does; it goes as soon as
another bear warns or strikes. The go time is given to a fish up to `return.goBack` 16 (10) u beyond the warning reach.
The line and the mark say a short burst: `return.bearGo` "It has swiped. Go now: a short burst (Shift) carries you past it
while it rests."; mark "go now · burst past the bear". A second of burst costs about 2.4% fat on Wild, five seconds of
swimming about 4%. The low-fat bear line still offers only the wait.

**Evidence.** Waiting 11 u below each river bear, 12 seeds, Wild, a short burst then on at the mark: past 36 of 36, about
4.3% fat per bear. The first-timer round's wait-then-go test (aifixFt4) still passes on both difficulties (none taken
going past; Wild, 30% fat: about 10.5 s and 7.4% fat per bear from the warning).

**A player perceives:** after the swipe the go ring sits just past the bear in open water, a short burst reaches it, and it
never stays up beside the next bear's warning.

## 3. The rapids: no headway with nothing on screen, chips that flipped, the camera in the rocks

**Cause.**
- `StuckWatch` counts "stuck" only while moving slower than 0.7 u/s over the ground and resets at 1.2 u/s along the
  heading; the rapids' uneven lanes (`return.rapidsCurrent`) swing a fish holding station above that now and then, so
  the stuck clock kept restarting and no mark showed (phone: 30-40 s holding still; Wild: circling past one lure).
- Facing upstream with the upstream mark nearly straight ahead, the marks' turn words swapped every wobble and the stuck
  chip followed them (`show.wayTurn`), so it alternated "turn left" / "turn right" (turns 954-963).
- `return.lowFat` says "Don't burst now: swim on steadily", which in the rapids is exactly what fails: steady swimming
  holds station, bursts get through.
- The camera's probe let the boom pass through the rapids' boulders but stopped it only *inside* one; resting just
  outside one, a rock filled half the screen. Logs and roots by the pools were not see-through.

**Change.**
- `StuckWatch.noHeadway`: facing upstream and pushing, gaining under 1.5 u in 3 s (`STUCK.headwayAfter`,
  `headwayGain`; not in the plunge pool or while a bear is about). It shows the upstream mark, in the rapids as
  **upstream · burst rock to rock**, and a red chip `return.cue.rapids` "no headway: short bursts (Shift), rock to rock"
  (also when stuck there facing upstream, in place of the bank chip's turn).
- The stuck chip keeps its side while it shows; the marks' turn changes it only once it has named the other side for a
  second (`VITALS_CHIP_HOLD`).
- In the rapids the low-fat line is `return.lowFat.rapids` (with a short line): "In the rapids, swimming steadily only
  holds you in place: short bursts (Shift) from rock to rock get through for less." And any newer warning on the return
  replaces either low-fat line (SUPERSEDES), so it no longer sits over the leap and the next bear.
- The rapids' boulders carry keep-out cylinders (`userData.cameraKeepOut`, `FALLS_FX.cameraKeepOut` 1 u beyond their
  drawn size): the boom may cross one but never ends inside (`SceneryProbe.keepOutHit`). The coast's logs and roots
  dither out between camera and fish like the rocks (`seeThrough`).

**Evidence.** 8 s from the foot of the rapids, 6 seeds: steady swimming 14.0 u, three one-second bursts 34.8 u (the chip
is true). Held in place pushing W, the mark and chip show within about 3 s (unit test and shot `aifix-wild6-rapids.png`,
where before there was only "upstream" and "stuck: turn right (D), away from the bank" mid-river). The camera: the
earlier harness could not reproduce the boulder case; the shot shows the camera behind the fish with the near boulder
faded, and a unit test checks the keep-out geometry. The owner should look at this one in play (checklist 1022).

**A player perceives:** in the rapids, getting nowhere brings "upstream · burst rock to rock" and a red chip saying
short bursts; the low-fat line agrees; the stuck chip names one key; logs no longer hide the fish.

## 4. The fork with a faint scent

**Cause.**
- A faint scent's specks leaked into the wrong branch with chance `imprint.scentMisbranch` × blur (0.45 at the faintest),
  and wandering specks crossed the divider: near the fork 106 of 201 specks were in the home branch (53%), a coin toss
  (three wrong of three in the playtest, 10-15% fat each).
- `BranchMemory` forgot the tried branch when the fish changed, and a sibling's return rolled its home mouth and branch
  afresh (`return.ts` init draws them each time the stage starts), so the brood-mate's lesson did not carry.

**Change.**
- Within `return.forkClearReach` (40) u above the fork the leak is `return.forkMisbranchScale` (0.35) as often, and a
  speck up a branch stays in that branch. Same random draws. `return.forkFaint` says what to watch: "Watch the specks:
  more of them come down the home branch. Go up that one; back out if they fade." (with a short line). A clear scent is
  unchanged (it already has the HOME mark).
- `World.homeWater` (not saved, not in the determinism snapshot): the first fish of a life to reach the return keeps its
  home mouth and branch; a sibling resuming on the return gets the same (`return.siblingSameHome`). `BranchMemory` keeps
  the tried side for the life (per World), so a sibling at the fork already sees "wrong branch · tried" and the HOME mark
  for the other branch. A reload clears it (as `seaWarmth` was before schema 9); with the switch off the memory never
  points the wrong way.

**Evidence.** Faintest scent, held 8 u below the fork for 30 s, 8 seeds: specks in the first 13 u above the fork, home
branch 106 of 201 (53%) before, 166 of 201 (83%) after. A sibling carrying on in the return keeps the home mouth and
branch in 10 of 10 seeds, and the tried branch stays tried.

**A player perceives:** with a faint scent most specks come down the home branch, the fork's line says to watch for
that, and a sibling never repeats its brood-mate's wrong turn.

## 5. The falls pool

**Cause.** The lip bear's line is said once a stage; its later warnings got App's `return.bearAgain` ("Drop back into the
pool below…"), so the falls had two lines for one bear. The leap ring under it showed the leap's power as
`wait: bear 0% (critical)` climbing with no meaning. Resting deep, the pool's outflow (0.4 × the current at the bottom)
carried a still fish out of the pool in a few seconds.

**Change.**
- At the falls a repeated warning brings the lip bear's own line (`addedWarningLines(…, 'pool')`), and the lip bear's
  line, "A bear again" and "Leap now" replace each other on screen (SUPERSEDES). `return.lipBear` now ends "drop deep
  into the pool and keep still until it has swiped."
- The ring reads **bear: wait for its swipe** and is the bear's own clock, emptying to the swipe; while the bear rests it
  reads **leap now: bear resting** with the leap's power (ready when full).
- While the lip bear warns or strikes, a fish resting in the pool (not swimming, at least 1 u down) holds its place
  against the outflow (`return.poolRestHold`, as the lake's rest does). Not otherwise, so drifting back to the pool's
  foot for a run-up is as before.

**Evidence.** Diving for 1.2 s and then letting go with the lip bear reaching in, 8 seeds: still in the pool after 8 s,
0 of 8 before, 8 of 8 after. Shots `aifix-wild6-pool-wait.png` and `-pool-go.png`.

**A player perceives:** one bear line at the falls; a red ring that counts down to the swipe and then says leap now;
and diving deep as told keeps the fish in the pool.

## 6. Smaller

- **First person by accident:** V now shows the view's name and its key for 3 s (`hud.view.chase/high/first`, HUD
  words, not recorded); in first person the note stays at the top, "First-person view: your own fish is not shown.
  Switch view (V) to see it". **A player perceives:** they always know which view they are in and how to leave it.
- **"Reserves are running low" over newer lines:** any newer return warning replaces it (above).
- **The practice ledge (phone):** the step says it is optional ("If you like, practise a hop … Or swim on.") and goes
  by after two tries as well as once past the ledge. **A player perceives:** the guide no longer holds them at the
  ledge by the angler's pool.

## Left for the owner

- **A stray's sex:** after a Wild extinction the stray is offered with no choice of sex (two of three strays in the
  playtest were males, so a player set on a female line could not play one). Not changed: it is a design choice
  (checklist 1023).
- The camera beside the rapids' boulders could not be reproduced exactly; the keep-out cylinders and see-through logs
  are the change, to check in play.
- A sibling resumed after a reload rolls its home river afresh (nothing new is saved).
