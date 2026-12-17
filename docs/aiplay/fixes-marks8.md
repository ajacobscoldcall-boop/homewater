# Marks, edge arrows and the lake's food marks after the eighth AI playtests

From `docs/aiplay/firsttimer8.md` (problems 1, 2 and 8) and `docs/aiplay/wildgamer8.md` (problems 4 and 7, and the smolt
run's merganser death at T270-272). HUD, mark words and CSS, one read-only field on a sim view (`BearGo.bear`), and the
merganser's line. Nothing saved changes; no determinism hash moved.

Every change was checked with a literal player who sees only the screen (`tests/unit/marksScreen.ts`): the real play
camera (`CameraRig`, the default low chase view) beside the sim, the marks drawn through the same path as
`screens/play.ts` (projection, "behind" labels, `MarkWords`, the layout round the desktop HUD's boxes, the last
agreement pass), read 0.8 s late every 0.5 s, turn words pressed as a quarter-second tap, rise and dive held until the
next read, a ring with no words (all rings before) steered to the middle of the screen as the playtesters steered. The
same harness draws the marks as the build before did (`MarkScreen(true)`) for the before numbers. Tests:
`tests/unit/aifixMarks8.test.ts`. Pictures, each before and after from the built game:
`node tests/smoke/aifix-marks8-shots.mjs` with the two builds on 4681 and 4682, saved as
`docs/gallery/aifix-marks8-*.png`.

## 1. Edge arrows that "point against their words"

**Cause.** None of the four arrows in the report pointed against its words. Read from the screenshots' pixels, the
bottom-edge food arrow of turn 386 (`aiplay8-ft-05b-food-arrow-crop.png`) has its wide end up and left and its point
down and right, as "turn right (D) · dive (C)" says; turn 703's points down-left ("turn left · dive"); the Dolly
Varden's of turn 185 down-left ("on your left"); the orca's of turn 1126 up-left ("on your left"). Round seven's narrow
triangle, 10 x 17 px for food, unoutlined and at 85% opacity, loses its point to antialiasing, so its wide base reads as
the head. The arrows were drawn right and read backwards.

**Change.** The edge arrow is now an arrow with a shaft (`ARROW_PATH` in `src/ui/hudView.ts`, an inline SVG in each
`.arrow`), outlined dark, 16 x 24 px (13 x 19.5 for food and sightings, 20 x 30 with High-contrast markers). The tail
says which end is the back at any size, and the outline keeps it on bright gravel.

**Check.** The real marks through the real play camera in the lake, the smolt run and the return (7,278 edge arrows):
none drawn against its words, and no worded arrow pinned to an edge points into the screen.
`docs/gallery/aifix-marks8-arrow-compare.png` puts the old and new arrow side by side.

- *Perceived:* every edge arrow is a small outlined arrow with a tail; which way it points is plain at a glance.

## 2. Turn words from the fish's own heading

**Cause.** The words on an edge arrow came from where the arrow was on the screen, and rings had no turn words at all.
The default low chase camera sits behind the fish and half a radian to one side, so the screen's middle is not where
the fish points, its left and right are not the fish's, and "behind the camera" is not behind the fish. Food straight
above the fry's nose (turns 351-368) sat on the top edge, said "turn left" or "turn right" as the arrow slid along it,
and no "rise" (it was under the 2 u the rise word needed). Weeds plainly in front of the fish (turn 2084) were behind
the camera, so "behind". A ring near the middle of the screen slid off to one side as the fish swam at it
(first-timer problem 1).

**Change.** `MarkWords.apply(ms, fish)` (`src/ui/vitals.ts`): every projection in play carries its world point
(`screens/play.ts` adds `at`, `placeOnScreen` keeps it on the marker), and a mark with a point takes its words from the
fish's nose in the horizontal plane (`MARK_FRAME` in `src/ui/hudConfig.ts`): within 15 degrees "ahead" (kept out to 23),
else "turn left" or "turn right" (a side kept until the place lies 7 degrees the other way, 26 past straight back),
"behind" past 117 degrees (kept down to 103); nearer than 1.6 body lengths, no turn words. A place to go gets them on
its ring as well as on its edge arrow; a hunter's edge arrow says "on your left/right" as before. Rise and dive: as
well as 2 u up or down, a place at least 0.6 u up or down and steeper than about 30 degrees from the fish says it
(food overhead), and both are measured from where the fish's own climb takes it in a second (`MARK_FRAME.lead`): the
pitch eases back slowly once rise is let go, so the word stops before the fish overshoots and "dive" comes if it
would. The arrow goes to the side its words name (`agreeArrow(…, mirror)`). The fry's "deep food" keeps its word for
the same bite until it is nearly level with the fry (`FOOD_MARKS.fryBelowKeep`), so the label no longer swaps with
"food" round the 0.6 u line. Marks without a point (none in play now) keep the old screen rule. New HUD word
`hud.mark.ahead` ("ahead", tagged device).

**Check.** Sweep: 6,732 turn words read off drawn marks, every one toward the side the place lies from the fish.
Food just above the fry's nose while it swings its head: before "food · turn left (A)" throughout, after
"food · ahead · rise (Space)" throughout (`aifix-marks8-food-overhead-*.png`). A place in front of the fish's nose,
pinned behind the camera: never "behind" (`aifix-marks8-weeds-ahead-*.png`: "WEEDS · AHEAD", before "WEEDS · TURN LEFT").
Lake feeding (problem 7 of the Wild playtest), the screen player following the food mark through a first summer, 8
seeds, hunters cleared: Field guide 23 → 38 bites (growth 0.55 → 1.14), Wild 35 → 37 (1.01 → 1.09). A bobbing fry by a
kept deep bite: at most one swap of its word in 400 frames.

- *Perceived:* a mark in front of your fish says "ahead"; "turn left/right" means your fish's left or right, wherever the
  mark is on the screen.
- *Perceived:* food overhead says "ahead · rise" instead of flipping left and right.
- *Perceived:* things in front of the fish are no longer labelled "behind".
- *Perceived:* the green and gold rings on screen (food, out of reach, go now, the way past) carry turn words too.
- *Perceived:* "rise" drops off as you near the food's depth, so you stop climbing instead of shooting past.
- *Perceived:* the fry's food mark no longer switches between "food · rise" and "deep food · dive" every half second.

## 3. The bears' "out of reach" and "go now" marks

**Cause.** Both are usually rings on screen, which had no words, so a player steered them to the middle of the screen,
which is not where the fish points (the camera beside it). The go mark's lane was also chosen afresh every frame from
where the fish was (`return.ts goLane`), and below the fork it swapped between "round the divider's end" and "up the
branch" each time the fish crossed the river's middle (T1137-1146, short taps).

**Change.** The rings carry fish-frame words (above). `GoHold` (`src/ui/wayCues.ts`, used by the marks, the
Documentary light and the spoken direction) keeps the go mark's lane while it can be reached in a straight line, and
takes another stage of the way only once the view has pointed there for 0.8 s (`GO_HOLD.switch`) or the held one can no
longer be reached. `BearGo` gained the bear's id (read-only).

**Check.** The screen player at every river bear, 10 seeds x up to 4 bears (30 scenes each), following the out-of-reach
mark while the bear warns (easing off with none shown) and the go mark after the swipe: Field guide taken while waiting
18 → 4, past the bear 9 → 23; Wild 25 → 4 and 3 → 24. Weaving across the river's middle below the fork every 0.6 s: the
go view moved 57 times between its two places, the mark 0 times.

- *Perceived:* "out of reach" and "go now" say which way to turn (or "ahead") even while they are on screen.
- *Perceived:* the go mark no longer jumps back and forth near the fork as you steer at it.

## 4. The smolt run's merganser (T270-272)

**Cause.** The merganser warns about 20 u down the river, then dives and chases. Its line said burst on downstream past
it, and a merganser coming at this fish also brought the "downstream · to the sea" mark (round seven). The playtester
turned to that mark and burst, which took it straight at the bird, in the middle of the screen at T271; taken. With a
lone fish (the case where it goes for you), a literal probe found bursting straight down the river taken 1 time in 24 at
a 0.8 s reaction and 7 at 1.2 s, and bursting a little off to one side of the bird's line 0 and 1.

**Change.** A green "past it · burst" mark (`mergPass` in `src/render/threats.ts`, kind `pass`) lies 4 u to one side of
the bird, level with it, on the fish's side of its line (the other if that side is bank), while it warns, dives or
chases this fish; a fish already 4 u off its line gets it straight ahead. The downstream mark no longer comes with a
merganser. `smolt.merganser` and its short line say "burst on downstream past it, to one side of it (marked) … Not
straight at it"; new `smolt.merganser.doc` names the soft green light (Documentary view's light for it, `pass` in
`DOC_SAFE_OPENINGS`); the mark sounds the "way out" cue when it appears and is read aloud as "The way past"; the smolt
objective says "to one side of it". A mark that moved on with the fish, 34 degrees off straight down, did worse (4 in
24): the turn took the fish off its run.

**Check.** The screen player, a lone fish on Wild (every other hunter gone), bursting for 1.5 s from 0.8 s after the
warning and steering by the marks: following "downstream · to the sea" (before) taken 6 of 24, following "past it"
(after) 1 of 24. At 1.2 s, 8 → 7 of 24: a reader that late, reading every half second, meets the bird as it dives
whatever it follows. In a school (the usual case) 1 → 0 at 0.8 s.

- *Perceived:* a green "past it · burst" ring beside a diving merganser shows where to burst; the line says to one side,
  not straight at it.

## 5. The ocean's food label over the map (first-timer problem 8)

**Cause.** Off a touch screen the ocean map's box was cleared by `clearOfGuide`, written for the guide box at the left:
a mark on the map moved "to its right", which for the map at the right edge is off the screen ("thick food · turn
right" at x 99%, turn 1126).

**Change.** The map is one of the boxes `layoutOffTouch` keeps marks off (as the guide's and the caption's), and an
edge arrow still sticking out of the window after the layout is moved back in (`layoutMarkers` step 4).

**Check.** From the built game, a season just begun with the map up and the thick patch behind the fish: before, the
label sits on the map and runs off the right edge; after, below the map, inside the window
(`aifix-marks8-ocean-map-compare.png`).

- *Perceived:* food marks at sea never sit on the map or run off the screen.

## Left for the owner

- Spoken directions ("to your left") are still where a mark is on the screen, not from the fish's heading
  (`directionVoice.ts whereOnScreen`); with the words on screen now from the fish, the two can differ when the camera
  is beside the fish. Worth a read-aloud pass.
- At a 1.2 s reaction the smolt-run merganser still takes a lone fish about a third of the time whatever it follows;
  only a longer warning (a sim change) would help a reader that slow.
- The rise and dive words lead by a second of the fish's climb (`MARK_FRAME.lead`); whether "dive" coming on the way up
  to food feels helpful or fussy is a feel call (checklist 1255).
- Rings now carry turn words, so some labels are longer and the layout moves a ring off a box a little more often.
