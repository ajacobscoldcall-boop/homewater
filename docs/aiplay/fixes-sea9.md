# The sea and the marks' words after the ninth AI playtests

Fixes for the sea and for the marks' words and arrows everywhere, from `docs/aiplay/firsttimer9.md` (#1 feeding at sea and
mark words against arrows, #4 the second orca, the square-edged glow) and `docs/aiplay/wildgamer9.md` (#5 marks against the
picture and the pile along the top edge, #7 feeding at sea). Tests `tests/unit/aifixSea9.test.ts` with a screen-only feeder
in `tests/unit/sea9Play.ts`; shots `docs/gallery/aifix-sea9-*.png` (`BEFORE=4730 AFTER=4731 node tests/smoke/aifix-sea9-shots.mjs
docs/gallery`, the build before the fixes on 4730). Owner checklist 1350-1360.

No save change. Nothing in the sim's rules changed: `src/sim/stages/ocean.ts` gained one pure, read-only forecast
(`foodAhead`) that the HUD uses; no determinism hash moved.

## How a player perceives each change

- **Feeding at sea:** the food mark sits still in the water where a bite will pass, and once the fish is there it says "stop
  and wait (S): it comes to you"; the bite comes and is eaten. About twice the bites a season for a player reading the screen.
- **Rise and dive at sea:** they come for a bigger difference and allow for the fish's own climb, so the fish no longer bobs
  from the depths to the surface and back past the food.
- **Always a mark near a patch:** a fish a little way off a patch always sees the patch marks; there was a band round each
  patch with no mark at all.
- **Arrows as their words say:** an edge arrow saying "rise" points up, "dive" down, a lone "ahead" straight up from the top
  edge's middle; "turn left" and "turn right" arrows sit at their own side edges instead of in a row along the top.
- **An orca straight behind:** its mark never says "turn left: put it beside you" and "on your right" together.
- **A second hunter:** a second orca, salmon shark or seal at sea comes with its own line ("An orca again…"), not a mark alone.
- **The hunter's pass:** the orca and seal passing lines no longer say "far off" while one swims through the fish's patch.
- **The rose glow:** the food patch's glow fades evenly all round; no hard straight top edge.

## 1. Feeding at sea

**What the playtests saw.** "Every turn of 0.3-0.6 s swung the fish past the bite, so the words flipped turn left / turn
right / behind on almost every turn"; 2-5 bites a season "for well over a hundred turns of chasing" (first-timer T415-560);
"the fish overshoots swarms at full swim" (Wild #7).

**Measured first.** A literal player who sees only the screen (`tests/unit/sea9Play.ts` over `marksScreen.ts`: the real play
camera, the marks drawn as `screens/play.ts` draws them, read 0.8 s late every 0.5 s, turns as 0.25 s taps, rise and dive held
to the next read) follows the "food" mark, else the season's patch mark, through a first life's first two seasons at sea,
hunters taken out. It ate **2.3-2.5 bites a season at the thick patch and 1.4-1.7 at the thin one** (6 fish each, both
difficulties), as the playtesters did. Traces showed three causes:

1. **The bites outrun a read.** Each bite circles its patch at 2.5-6 u radius and 0.6-1.4 rad/s: 1.5-8 u/s, as fast as the
   fish. The mark sat on the nearest bite; 0.8 s after reading it the bite was elsewhere, and the nearest bite changed as the
   fish moved, so the words flipped (0.16-0.21 flips a read).
2. **Rise and dive overshoot by metres.** Swimming with rise held tilts the fish up to 63 degrees, and once let go the pitch
   eases back at 0.8/s, so even a half-second "rise" climbs 3-4 u past the place; read late, "rise" and "dive" swung the fish
   between 12 u down and the surface every 4 s (the vertical speed reached 7 u/s). 18 of 25 missed meetings missed by depth.
3. **No mark at all** between 12 and 16 u from a patch (the bite mark shows within 12, the patch marks beyond 16), and for 4 s
   after each bite: the screen player drifted 14 s there.

**Change (presentation; the sim's food is untouched).**

- **Where to meet a bite** (`seaMeeting` in `src/render/foodMarks.ts`, tuning `FOOD_MARKS.sea*`): the sim's orbit and the
  patch's drift give where each bite will be (`foodAhead` in `ocean.ts`, pure, read-only: median error 0.28 u 1.5 s ahead,
  the sim eats within 1.1 u). The mark goes on the earliest place the fish can be in time, by a small forward model of a
  reader (0.9 s to react, then turning in taps at half the sim's turn rate while swimming on at 4 u/s, and a climb at 0.5 u/s
  beyond 0.4 u, so meetings at the fish's own depth come first). The bite and its time are kept (`keepSea`, `PlayHud.seaMeet`):
  the mark holds still in the water until the bite is eaten, gone, or 0.6 s past its time.
- **"stop and wait (S): it comes to you"** (`hud.mark.wait`, short screens `hud.mark.waitWord`; HUD words tagged device) once
  the fish is at the place, or heading for it within the distance it glides when let go (`waitHere`: the sim's drag carries a
  fish at 4 u/s about 2.5 u); such a mark (`ThreatMarker.still`) carries no turn, rise or dive words.
- **Rise and dive at sea** (`RISE_WORDS.sea` in `hudConfig.ts`, set by `play.ts` per frame): 2 s of the fish's climb allowed
  for (1 s elsewhere), at least 3 u up or down (2 elsewhere), or 1.6 u and steep (0.6 elsewhere).
- **No dead band:** within 12 u of a patch the bite mark, beyond it the patch marks (`seaFar` capped at `seaNear` while the
  meeting mark is on); the next meeting shows 1.2 s after a bite (`seaHungryMeet`), not 4 s.

`SEA_MEET.on = false` and `RISE_WORDS.play` at sea give the build before (the probe's "before").

**Before → after** (the screen player, 6 fish × 2 first-life seasons per cell):

| | thick patch | thin patch | turn flips per read (thick) |
|---|---|---|---|
| Field guide | 2.50 → 6.00 | 1.42 → 3.08 | 0.19 → 0.05 |
| Wild | 2.33 → 5.25 | 1.67 → 3.33 | 0.16 → 0.05 |

The same player tapping rise and dive instead of holding them (16 fish × 2 seasons, both difficulties): thick 3.56 → 5.28,
thin 1.63 → 3.88. Rise and dive at sea with the plain words but the meeting mark: thick 3.63, with `RISE_WORDS.sea` 5.00.
The meeting mark was chosen again (a new bite) on 0.40 of reads at first; keeping the meeting until its time brought that to
0.06-0.09. Choosing a meeting (24 bites, a forward model each, with a straight-line bound that skips the hopeless) takes about
0.3 ms in Node on a loaded machine, and only while no meeting is kept.

**The season's choice still matters.** The thick patch still gives more (5.3-6.0 against 3.1-3.3), and it is where the
season's hunter comes (unchanged); two seasons at the thin patch now give about a third of `ocean.fullBites` (18), the thick
patch about two thirds.

**From the screen.** `aifix-sea9-feed-before/after.png`: beside the thick patch, before a ring on the nearest bite ("food ·
ahead"), after a ring where a bite will pass; `aifix-sea9-feed-wait-after.png`: at the place, "food · stop and wait (S): it
comes to you"; `aifix-sea9-feed-ate-after.png`: held still, the eaten-this-season chip counts up.

## 2. Every edge arrow drawn the way its words say

**What the playtests saw.** "food · rise (Space)" with the arrow at the bottom edge pointing down (first-timer T465, T488);
"home · ahead" with a left arrow (T651); "ahead" pinned at the left edge (Wild T2081); at sea every mark in a row along the
top edge with the camera looking down (Wild picture 11).

**Cause.** Round 8 took the words from the fish's own heading and leaned each edge arrow toward its turn words, but kept the
arrow's up or down as projected. When the camera looked down from above and ahead of the fish (T465), a bite above and ahead
of the fish projected off the bottom of the picture: "rise" on a down arrow. A place straight ahead of the fish's nose, off
the side of a picture the camera had swung away from, read "ahead" on a sideways arrow. Turn words only leaned the arrow, so
with the camera looking down every arrow stayed on the top edge.

**Change** (`src/ui/vitals.ts`): MarkWords records what each mark's words say (`ThreatMarker.says`: side, rise or dive, ahead)
and `drawAsSaid` draws its edge arrow to it: "rise" points up and "dive" down (an arrow on the top or bottom edge against them
goes to the other edge), a lone "ahead" points straight up from the top edge's middle (down from the bottom's with "dive",
within `AHEAD_BAND` of the middle), and turn words on an arrow pinned to the top or bottom edge take it to the side edge they
name. `agreeDrawn`, after the layout, turns any edge arrow back to its words (a ring the layout moved off a box keeps pointing
at its target nearby). `ARROWS_AS_SAID.on = false` gives the build before.

**Before → after** (the real play camera through the lake, the smolt run, four first-life seasons at sea and the return,
31,781 edge arrows, `aifixSea9.test.ts` 2): "rise" or "dive" against the arrow 464 → 0 (of about 20,000 with those words); a
lone "ahead" not pointing straight up or down 1,352 → 0 (of about 1,660); turn words against the arrow 0 → 0; at sea the share
of arrows on the top edge 8.9% → 4.2%. With the camera held looking straight down (24 views, 96 arrows): on the top edge
49 → 16.

**From the screen** (the play camera held where the playtests had it): `aifix-sea9-down-before.png` "thick food · ahead · rise
(Space)" points down from the bottom edge, `-after.png` up from the top; `aifix-sea9-pile-before.png` three arrows along the
top edge, `-after.png` the turn-left ones at the left edge.

## 3. An orca straight behind

**Cause** (first-timer T406-407: "orca · turn left: put it beside you · behind · on your right"). Near straight back either turn
puts a charger beside the fish; `acrossTurn` picks one by the orca's id there, while the side said for where it lies is held
(`MARK_FRAME.backHold`). **Change:** within that hold the turn takes the side said (`acrossToSide`). Sweep: 76 → 0 marks with
the two sides at once.

## 4. A second hunter at sea has its line

**Cause** (first-timer #4, T405-409: the second orca, a year later, came with a mark only and took the fish; bug hunt 8 left
it). The sim says each hunter's line once a stage (`emitOnce`). **Change** (shell only, `addedWarningLines`): a warning at sea
with no line of its kind gets `ocean.orcaAgain`, `ocean.sharkAgain` or `ocean.sealAgain` (warning tier, repeated read aloud
after 8 s, covered by the guide's hunter step; tagged device). In 6 first lives at sea: 7 hunter warnings, none without a line.
Shot `aifix-sea9-orca-before/after.png` (a second orca spawned in the build: before no line, after "An orca again…").

At T334 the caption said "Far off, by the richer food: orcas, passing" while an orca filled the screen: the pass is made 22 u
ahead, across the line of sight, and a fish swimming on meets it. `ocean.sight.orca` and `ocean.sight.seal` no longer say
"far off" (recording script regenerated).

## 5. The square-edged rose glow

**Cause** (first-timer turn 513). The water surface (renderOrder 1) writes no depth and paints every pixel whose view ray goes
on to meet it, so a see-through thing drawn before it was cut off along the camera's horizon, as the light shafts once were.
The patch glow, the krill haze and the see-through krill and squid drew before it. **Change** (`krill.ts`): they draw after it
(`FOOD_AFTER_SURFACE`). `aifix-sea9-glow-before/after.png`: before a straight top edge, after an even fade.

## Left, and why

- **Why the camera looks down at sea** (Wild #5, first-timer #1) is the camera round's; the words and arrows here hold
  whatever the camera does.
- **Rings on screen** keep their words from the fish's heading (round 8); a ring can sit right of the fish on screen with
  "turn left" when the camera faces the fish (first-timer T632). Moving a ring off its target would be worse.
- **The vertical swing itself** (a held rise climbs metres past the place) is the sim's swim physics; the words now allow for
  it at sea, and the meeting prefers the fish's own depth. Not changed.
- **Labels cut at the right edge** (first-timer #7, the estuary seal) and the river items are the other rounds'.
