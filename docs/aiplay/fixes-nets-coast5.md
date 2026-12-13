# The nets and the coast after the fifth Wild playtest (13 Dec)

Two findings of `docs/aiplay/wildgamer5.md` (problem 5): the GAP ring swinging across the screen on short taps at the
gillnets, and a stray adult lost among the river mouths with nothing on screen. Presentation and UI only: nothing in
`src/sim` changed, nothing saved changed, no determinism hash moved.

Tests: `tests/unit/aifixNets5.test.ts` (with two screen-only players, `tests/unit/netsTapper.ts` and
`tests/unit/coastScreen.ts`). Shots: `docs/gallery/aifix-nc5-*.png` (after) and `aifix-nc5-before-*.png`, taken with
`PORT=<port> node tests/smoke/aifix-nc5-shots.mjs docs/gallery aifix-nc5` against a preview of each build.

## 1. The GAP ring under short taps

**What the playtest saw.** In the low chase view each 0.15 s tap of A or D seemed to swing the ring across most of the
screen (x 485, 972, 449, 561, 737, 362 over six turns), and Fireweed was caught at the second line.

**Cause.** Measured with a screen-only player that does what the playtester did (`netsTapper.ts`: the real play camera,
lined up for the nets as the Renderer does it, and the HUD's real gap pointer; every 0.4 s it looks, and taps toward the
ring for 0.15 s or 0.25 s, lengthened at random up to twice that, as a slow software-rendered frame holds a key):

- **The turn itself.** A 0.15 s tap turns the fish 0.24-0.3 rad (14-17 degrees), a 0.25 s tap about 0.54 rad, and a
  gap 15 u away is only about 7 degrees either side. The camera shows that faithfully: about 170 px of the 1280 px
  screen per 0.3 rad. This is most of the swing, and it is how steering works in every stage, so it was left.
- **The pointer choosing another gap.** On top of that, the pointer picked the gap nearest where the fish's way meets
  the line *at that moment*, so a tap that swung the way across the line moved the ring to the line's other gap, and
  the tap back moved it back: 447 such jumps in 480 runs. This is the jump of 500 px and more the playtest saw.
- **Not the cause:** the camera's line-up (a stiffer camera while lined up made the ring settle sooner but gave no
  clear gain: 31 caught against 38 of 160 without the hold below, 27 against 23 with it), and the ring's projection (moving the ring past the line once the fish is lined
  up with the gap changed nothing measurable: 39 caught against 44 of 480). Both were tried and dropped. A gentler start to the
  steer keys near the nets (small taps, small turns) was also tried: a player who only taps then could not turn far
  enough to reach a gap, and was caught about three times as often. Dropped.

**Change** (`src/ui/markerLayout.ts` `NetGapPointer`, tuning `NET_GAP` in `src/ui/hudConfig.ts`):

- Another gap takes the ring only once the fish's way has pointed clearly nearer it for `NET_GAP.switchHold` (0.8 s).
  A tap leaves the ring where it is; a real change of heading still moves it, 0.8 s later. The faint "next gap" ring
  follows the same rule.
- While the fish's way meets the line inside the gap and its nose points within `NET_GAP.onCourse` (0.7) of the gap's
  half-width of its middle, the ring reads **"gap · on course"** (`NET_GAP_ON_COURSE` in `src/ui/vitals.ts`;
  `NetLines.yaw` from play.ts). The playtester's taps were aimed at putting the ring dead centre, which is narrower
  than the gap itself; "on course" says when to stop correcting. Its nose counts as well as its way: after a tap the way
  still points through the gap for a moment while the nose already points at mesh, and a label read from the way alone
  had the tapper keep straight into the mesh (caught 95 times in 320 against 52).

**Before and after** (the tapper, Wild, a big run and a changing river's five lines, 120 seeds each, 0.15 s and 0.25 s
taps, 480 runs): caught in the nets 94 → 44, the ring jumping to another gap 447 → 42. In the unit test (24 seeds,
96 runs): caught 10 → 6, jumps 100 → 5. How far the ring moves from one look to the next while on screen is about the
same (median about 100 px for 0.15 s taps, 190 px for 0.25 s): that is the fish turning.

**How a player perceives it:** a short tap at the nets no longer throws the GAP ring over to the other gap and back, and
the ring says "gap · on course" when the fish is heading through.

Shots: `aifix-nc5-before-tap.png` / `aifix-nc5-tap.png` (a third of a second of D toward the other gap, moved to 8 u
away for the shot: before, the ring has jumped to it; after, it stays on the gap the fish was heading for);
`aifix-nc5-oncourse.png` (heading straight through: "gap · on course").

## 2. Lost among the river mouths

**What the playtest saw.** Past the nets Cotton, a stray adult, turned off the track and spent about 120 turns at wrong
mouths, for long stretches (T2012-2043, shot 14) with no mark on screen, until a "home river" mark appeared at T2044.

**Cause.** The magnetic track's pull (`trackView`) is shown only out at sea, up to 2 u short of the coastline, and the
"home river" mark (`coastWay.ts`, review 12) only once the fish has been up the home river and come back out. A fish
that reached the coast at the wrong place, or went up a wrong river, had nothing to steer by but the scent, which for a
faint sense of home smells of every river alike ("This river smells almost like home").

**Change** (`src/ui/coastWay.ts` `CoastWay`, tuning `COAST_WAY`; wired in `src/app/screens/play.ts`): once the fish has
been among the mouths (past where the track is shown, not in the home river) for `COAST_WAY.after` seconds (3 for a
stray adult or a faint scent, 8 for a fair one, 15 for a clear one), the way is marked:

- up a wrong river, **"back out"**, straight back down its channel to 3 u out to sea;
- at the coast, **"home river"**: out in front of the home mouth while the fish is off to its side (`COAST_WAY.offshore`,
  so the way to it runs along the shore; aiming straight at the mouth wedged fish in a wrong river's corner), in the
  mouth once it is in front of it, and kept there until the fish is in.

The first time, the line `return.mouthsLost` says so ("Lost at the coast. The way home is marked now: out of any wrong
channel first, then along the shore."; tagged a device in `claims.json`; it drops "The pull has faded" from the queue).
The same point also gives the Documentary view's edge light, the spoken direction, and the side the red "stuck" chip
names when the fish is held against a bank there (`stuckTurnSide(…, coast)`: it had named the other key). The mark
that shows after the home river has been left (review 12) now takes the same way along the shore.

**Before and after**, with a stray that follows only the screen (`coastScreen.ts`: the real play camera, steering for
any way mark, else following the specks it can see, turning round on "This river doesn't smell like home", 0.8 s
late), Wild, 30 seeds per cell:

| Start | Scent | Home before | Home after | Longest stretch with no mark, before → after |
|---|---|---|---|---|
| At the coastline beside a wrong mouth, heading along the shore away from home | stray adult | 18 / 30 | 30 / 30 | 116 → 3.0 s |
| | faint | 25 / 30 | 30 / 30 | 116 → 12.4 s |
| | average | 23 / 30 | 30 / 30 | 116 → 12.4 s |
| Past the nets, off the track toward a wrong mouth | stray adult | 29 / 30 | 30 / 30 | 110 → 1.9 s |
| Up a wrong mouth | all three | 90 / 90 | 90 / 90 | 2.8 → 2.8 s |

Beside a wrong mouth the stray used half its fat on average before (and 6 of 30 ran out); after, 17%.

**How a player perceives it:** a fish lost among the river mouths gets a "home river" mark (or "back out" up a wrong
river) within a few seconds, with a line saying the way is marked, instead of an empty screen.

Shots: `aifix-nc5-before-shore.png` / `aifix-nc5-shore.png` (the playtest's shot 14: before, nothing; after, the
"home river" mark, its line, and the stuck chip naming the same key); `aifix-nc5-before-wrong.png` /
`aifix-nc5-wrong.png` (up a wrong river: "back out").

## Left

- How far a tap turns the fish is unchanged (about 15 degrees for a sixth of a second). The high view (V) shows the fish's
  heading against the ring better, which is why the playtester passed three lines cleanly with it.
- Whether a fish with a clear sense of home should get the coast's mark at all is for the owner (M1 checklist 991).
