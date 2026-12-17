# Wild from the screen, round eight

A playtest of the built game on **Wild**, by an experienced action-game player who sees only the screen: a
screenshot and the visible text after each short turn (the `tests/aiplay` harness, `--quality medium`, no other URL
settings, 1280 x 720, keyboard). Setup: **Wild**, quick start, **male**, home **River**, healthy river. Build
`7471675`. Turn numbers below are from `docs/aiplay/playlogs/wildgamer8-turns.log`; screenshots named
`aiplay8-wild-*.png` are in `docs/gallery/`.

## Summary

No fish reached the spawning grounds. In about 2 h 15 min of my time (about 17.5 minutes of game time, 1,167 turns)
I played six fish in two lines. The first line (Kestrel, two siblings) got through the egg, the lake, the smolt run
and two years at sea, and its last fish came home up the river; it died there. The game then offered a stray adult;
that line (Tamarack, two siblings) started at the coast and got as far as the falls and, once, over them to the fork,
where its last fish died. Deaths, in order: **merganser** on the smolt run (T272), **seal** in the estuary (T322),
**bear** in the home river (T701), **bear** in the home river (T788, the stray), **exhaustion** in the rapids just
below the falls (T1012), and **exhaustion** at the fork after a hook (T1164). The early stages felt hard and fair,
and most of the warnings could be acted on. The home river on Wild did not feel fair: four or five bears, two
anglers, the rapids and the falls all draw on a fat ring that cannot be refilled, and the advice for bears (let go
and drift back) made me pay that fat twice. I did not reach the lake crossing, the spawning grounds or a spawn, so I
can say nothing about them.

## What got in the way (most harmful first)

### 1. The home river burns more fat than a sibling has, with no way to win it back

- **What I saw.** Sedge, the last of the first brood, had 60% fat left after the first bear (T664), after a clean crossing of the nets. Four
  bears in a row before the rapids (T658, T673, T684, T699) each meant waiting for a swipe and then a burst past
  (about 5-8% fat each, counting the drift back and the burst). Both stray siblings started "at the mouth of the home
  river" with **78% fat** (card, T792, T1013). Rowan had 50% left at the foot of the rapids (T1045) and died of
  exhaustion near the plunge pool (T1012). Wren got over the falls with 29% (T1116) and reached the fork with 15%,
  then a lure hooked her: five pulls cost about 3% fat each, and she died on the third pull at 2% (T1161-1164,
  `aiplay8-wild-fork-home-tried.png`).
- **What I did.** Followed every line: waited for the swipe, burst past on "go now", short bursts rock to rock in the
  rapids, "don't burst now: swim on steadily" when it came (T1126).
- **What I expected.** A run that is tight but can be done with good play. Starting a sibling at the river mouth with
  78% seemed generous until I counted the hazards between the mouth and the falls. Twice the fat ran out with the
  goal (the falls, then home) in sight, with nothing I could have done differently except take fewer of the
  game's own detours (point 2).

### 2. "Let go of every key and drift back" cost me the river twice, and once my fish

- **Bear riffle, T699-701 (`aiplay8-wild-river-bear-drift.png`).** "A bear, and your fat is low: let go of every key to
  drift back out of reach (marked); pass once it swipes." The out-of-reach mark said "behind · turn right (D)". I let
  go of every key as told. The bear took the fish about a second later. Following the line literally killed the fish.
- **Rapids, T957-971 (`aiplay8-wild-rapids-drifted-back.png`).** The same line, at 16% fat. I let go. The bear's
  marker came and went for about six seconds and **it never swiped**; the line stayed on screen. By the time I
  understood, the current had carried me back down the whole rapids into the angler's pool below them. That was the
  end of Rowan.
- **Again with Wren, T1061-1069.** Same line, same result: no swipe, the warning just stopped, and I had drifted back.
- **Plunge pool, T1079-1089.** "A bear on the lip of the falls. When it reaches in, drop deep into the pool and keep
  still." I held dive (C) and kept still. The ring "bear: wait for its swipe" emptied, no "leap now" came, and I had
  drifted out of the pool and back down (lure "behind" at T1088).
- **What I expected.** Either the bear swipes (so waiting is rewarded) or a way to wait **in place**. In fast water,
  "drift back" means losing the ground you just paid fat for. In the end I got past bears more reliably by ignoring
  the line and bursting past them (T1027-1029, T1100-1105).

### 3. The camera ends up inside banks and boulders, hiding the fish and the danger

- Coast, T640-644 (`aiplay8-wild-coast-stuck-bank.png`): the whole screen is brown bank; only the "stuck: turn right"
  chip told me where I was.
- Rapids, T892 and T923 (`aiplay8-wild-rapids-camera-in-boulder.png`): the camera is inside a cluster of boulders; the
  fish is a smear through a dithered rock. I switched to the high view (V) to get out and it was no better (T897,
  T923).
- T932 (`aiplay8-wild-rapids-lip-bear-caption.png`): a bear warning arrived while the camera looked at a boulder with
  another fish in front of mine.
- Estuary seal, T321: the moment the seal lunged at Merlin, the screen was filled by a sloping bank; I could not see
  my fish or the seal, only the red "seal · lunging: burst ahead" label. I burst; the fish was taken (T322). I had
  been slow to turn side-on, so I count this death as mostly mine, but I would not have known from the picture.
- T1044: a fellow migrant swimming between the camera and my fish filled a third of the screen.

### 4. The "go now" and "out of reach" marks are hard to reach and their words flip

- T663-697 (`aiplay8-wild-river-go-now.png`): after each swipe the "go now · burst past the bear" ring sat up the
  river; as I steered toward it, it moved ahead, then off to one side. I zigzagged for 10-15 seconds per bear.
- T1137-1146 (`aiplay8-wild-river-go-mark-behind.png`): above the falls the go mark's words went, turn by turn, "turn
  right (D)", "behind · turn right", "turn left (A)", "behind · turn left", "turn right" again while I turned in short
  taps. It seemed to be right next to me, so any turn flipped it. Meanwhile I swam up the wrong branch of the fork.
- T993 (`out of reach` at the bottom edge) and T1061: the out-of-reach arrow pointed "behind" while the caption said
  drift back. Both agreed, but drifting in the rapids did not reach it (point 2).

### 5. The rapids: confusing lines and no sense of progress

- The practice ledge's lines fired again and again while I was only trying to get up the river: "Not quite. Come at
  the ledge faster and burst (Shift) close to it." (T886, T940-951), "Face upstream to leap." (T893-897), and once
  "That is a leap" when I hopped it by accident (T988). I never meant to try the ledge.
- At T938-944 I followed "run from here · turn left (A)" and found myself against a bank by the practice ledge with
  "upstream · behind · turn right" (stuck chip). I do not know where the run-up mark had led.
- "A bear on the lip of the falls" was shown while I was still in the pool below the rapids (T1036); the
  "Rapids" line came only after it (T1045). I thought I was at the falls.
- I never knew how far up the rapids I was. With fat as the clock, I wanted something like "rapids: halfway".

### 6. Anglers on Wild at low fat are a death sentence

- T1029-1036: the bear's line said "Or dash (Shift)". I dashed, straight into the lure, and was hooked. The hook took
  five bursts: fat 69% → 52%, energy 78% → 17%. The bear's caption stayed on screen the whole time; the hook's own
  line did not appear (the red chip "hooked: burst 4 more" did, and was clear).
- T1156-1161: at the fork the lure showed as an ordinary marker ("lure · on your left") with no line; a second later
  "Hooked!" at 8% fat. Five pulls at about 3% fat each cannot be paid from 8%, and the game said so by killing the
  fish two pulls in. A line saying a hook would cost more fat than I had would at least have explained it.

### 7. In the lake I could not feed

- T115-200: the food mark ("food · turn right (D) · rise (Space)", "deep food · dive (C)") changed side or depth
  every half second as I steered; the chip read "nothing eaten, and warm water burns growth: eat, or go deeper (C)"
  for most of two lake days. At winter the game said "This fry grew slowly this year" (T234). I followed the marks
  for over a minute of game time and do not think I ate. Three Dolly Varden chases (T118-122, T135-145, T169-177)
  each cost most of my energy because I burst into the weeds three times in a row as the marks told me.

### 8. The view key cycles into first person

Pressing V twice to get from the high view back to the chase view put me in first person (T240-243). I played the
smolt run's start without seeing my fish (T245: "First-person view: your own fish is not shown"). The note on screen
was clear; the order of the cycle is what tripped me.

### Deaths that felt unfair or unclear

- **Merganser, smolt run (T270-272, `aiplay8-wild-smolt-merganser-taken.png`).** "A merganser diving. Burst past it
  downstream right away (Shift), a second or two, then stop." I turned toward "downstream · to the sea" and burst
  within 0.5 s. Taken 1.5 s after the warning. I did what the mark said; I don't know what I should have done
  instead. Merlin later did the same thing against two mergansers and lived (T288-298).
- **Bear after the swipe, stray Tamarack (T784-788).** I had passed one bear on "go now". At T787 "A bear again"
  appeared with its pie already mostly empty; the fish was taken in the same 1.2-second turn. My turns there were
  1.2 s long, so part of this is my step size, but I had no chance to act on that warning.
- **Bear riffle, Sedge (T701)**: see point 2.

## Difficulty by stage

- **Egg (about 100 s):** fair and busy. Flood, pocket, sculpin and silt each had a chip or mark I could follow; the
  silt took me five tries to find the moving water (oxygen down to 35%) but I always knew what to look for.
- **Fry (about 3.5 min):** dangerous but readable; two hunters at once were handled well. Feeding did not work for me.
- **Smolt run (about 1 min per fish):** hard and mostly fair; two of three fish died here or in the estuary. Seals
  were survivable every time I turned side-on and burst on the lunge.
- **Ocean (about 4 min):** fair and steady; four charges (two orcas, two salmon sharks) all escaped by "put it beside
  you, then swim on across". A little long between events.
- **Coast and nets:** fair and tense; the GAP/NET rings got me through two different net mazes with small taps.
- **Home river to the falls (Wild):** too hard, and hard in the wrong way: attrition of fat by waiting and drifting
  rather than by mistakes I could learn from. Four fish, four deaths.
- **Falls:** once I was actually in the plunge pool with the bear resting, the leap worked on my first proper try.
- **The lake crossing, the grounds and spawning:** not reached.

## What worked well

- **Egg marks.** "stone · hide" and the chip "in the open: crawl (W) to the marked stone" then "against the stone: keep
  still" (T22-28, `aiplay8-wild-egg-sculpin-stone.png`); the silt's "moving water" ring and the chip
  "still water: crawl (W) round the stone to its stream" (T56-69, `aiplay8-wild-egg-silt-stream.png`).
- **Two hunters in the lake** (T169, `aiplay8-wild-fry-two-hunters.png`): "dolly varden · first: into the weeds",
  "merganser · next" and the chip "the char strikes first: into the weeds (Shift), then the bird". I did exactly that
  and both gave up (T177, T181).
- **Smolt run channel marks** (T249-255, `aiplay8-wild-smolt-channel-marks.png`): "main channel · fast, open" and
  "side channel · slow, roots" let me choose on sight.
- **Seals**: "turn left, side-on, still" → "side-on: still, burst on lunge" → "lunging: burst ahead". Five of the six
  seals I met missed; the one that struck was the one I was slow to turn side-on to (T320-322).
- **Ocean**: thick and thin food marks, the passing hunters as previews, and "turn right: put it beside you" →
  "beside you: swim on across" worked every time (T471-479, T501-508, T525-533, T565-572;
  `aiplay8-wild-ocean-food-marks.png`).
- **Nets**: the GAP ring and the red NET ring when I drifted toward mesh (T615-627, T724-746,
  `aiplay8-wild-coast-net-gap.png`).
- **The falls, once there**: "run from here", "falls · leap" at the launch spot, hold burst at the surface, "Over the
  falls!" (T1106-1116, `aiplay8-wild-falls-leap-spot.png`). A missed leap explained itself: "Fast enough, but the drop is
  higher there. Aim below the low step".
- **The fork**: "The scent is fading. This branch is not home: back out (marked)", then "home" and "wrong branch ·
  tried" marks (T1149-1160, `aiplay8-wild-fork-home-tried.png`). Clear at a glance.
- **The stray**: the extinction screen's map of the whole line and its losses (`aiplay8-wild-extinction-map.png`),
  "A stray from this river" with a choice of sex, and a card that says what a stray adult is.

## Smaller notes

- The extinction text for a River home said "Bears feed most easily in shallow creeks" (T702); I chose River because
  its card said "bears catch fewer".
- The stray's line ended with a plain exhaustion screen and no death moment.
- "fat 52% (critical)" right after the hook (T1036): the label reads as an alarm about the rate, not the level, which
  confused me at first.
- The coast's track glows: "The pull has faded" came within a second of following the track mark (T602, T717), twice.
- The ocean's hunter "passing" previews were nice, but the thick/thin food labels sometimes stacked at the screen edge.
- The return's objective in the corner never changed from "Follow the faint magnetic track to the coast..." even in
  the rapids.

## What I did not reach

The lake crossing on the return, the wait for spawning colours, the spawning grounds, fights as a large male,
spawning itself, the recap and offspring choice. I also did not try Field guide, touch, read-aloud or Documentary
view.
