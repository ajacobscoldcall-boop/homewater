# A skilled player on Wild, played by an AI (11 Dec)

The second playtest with the turn-based harness in `tests/aiplay/` (README there), played as a different person from
`firsttimer.md`: an experienced action-game player who skips tutorials, picks **Wild**, turns the Field guide off and
plays to win. As before, I saw only the screenshot and the visible text, the game clock stood still between turns, and I
read no simulation state and no game source to decide what to do. I read only the first screen of `docs/DESIGN.md`.

Setup: build of `claude/inspiring-heisenberg-gza4er` at `250dfaf` (with today's first-timer fixes), `?quality=low`,
1280x720, Chromium with software GL, a fresh browser. **New lineage**: Unflinching, **Wild**, quick start, **male**,
**river** home, healthy river. In the first pause I opened Settings, Gameplay and turned **Field guide steps** off.
Turns of 0.3-2 s of game time; about 1,370 turns and 23 minutes of game time in about 90 minutes of work.

Turn numbers refer to the screenshots of that session (`tests/aiplay/out/wg/<turn>.png`, local and git-ignored). The
twelve most telling are copied to `docs/gallery/aiplay-wildgamer-*.png`.

A note on method. For long stretches I scripted my own reactions from what the screen said ("while the flow chip says
*turn left (A)*, hold A with C", "on a *merganser* marker in the smolt run, tap burst", "on a *bird* marker, dive"), and
looked at the screenshots whenever something changed. Every rule came from the screen.

## How far I got

Not far. Four Wild lines, twelve fish, **none reached the sea**. Every line ended within 4-6 minutes of game time,
in the lake or in the first half-minute of the smolt run. The fixes for the sea (thick and thin food), the return (a
visible track, readable nets) could not be judged: I never got there.

| Line | Fish | Stage reached | How it died | Fish's time in play (about) |
|---|---|---|---|---|
| 1 Kael (big run) | Kael | Egg | Washed out, 21 s in, 3 s after the first flow chip | 0:21 |
| | Birch | Fry, second lake day | Merganser, while idling in the open by day | 1:50 |
| | Sedge | Smolt run, ~10 s in | Merganser: dived for the "bird" as the caption said, left the school | 3:30 |
| 2 Rook (ordinary year) | Rook | Egg | Sculpin: kept still in the open, as the caption said | 0:45 |
| | Lichen | Fry, first lake day | Dolly Varden in the deep by day, 1.6 s after its marker showed | 1:20 |
| | Silt | Smolt run, ~12 s in | Merganser, same as Sedge | 3:35 |
| 3 Flint (warm year) | Flint | Egg, after the silt | Washed out with 58% strength left after the silt, 1 s after "turn right (D)" | 1:35 |
| | Cedar | Fry, first dusk | Dolly Varden: burst up away from it, pinned at the surface | 1:10 |
| | Bramble | Fry, first lake day | Merganser: tried to go "out past the weeds", went into the weeds | 0:50 |
| 4 Vane (big run) | Vane | Egg | Sculpin: held C and kept still in the open | 0:45 |
| | Crane | Fry, early summer | Dolly Varden: rose to the surface away from it, pinned there | 0:30 |
| | Brook | Smolt run, ~25 s in | Merganser: tapped burst as told (energy did not move), taken | 3:30 |

Of the twelve deaths, five were mergansers (three of them every smolt run I played), four were the egg stage (two
sculpin, two washouts) and three were Dolly Varden. Nine egg stages took about 12 of the 23 minutes.

## Running log

### Setup (t1-t14)
- **t2-t7.** The setup page is fine for this player: Wild says "Harsher, closer to real odds. Two siblings." I picked
  male (to fight) and river ("bears catch fewer").
- **t8.** Stage card: the objective is right there above the map ("Face into the current (A/D or the mouse). Stay low
  (C) in surges ..."). Good: a skipper reads exactly this and nothing else.
- **t10-t13.** Turning the Field guide off: Settings, Gameplay, "Field guide steps", Off. Easy to find.

### Line 1: Kael, Birch, Sedge
- **t15-t19 (Kael).** I watched for a few seconds to see the scene. At t18 "The flow is shifting ... before it surges"
  and the chip "turn left (A)"; three seconds later "Washed out". First death 21 s after Begin
  (`aiplay-wildgamer-01-egg-flow-chip-then-washout.png`). Fair enough on Wild, and the chip *was* the fix doing its job,
  but there is no grace at all: look away for three seconds and the line has lost a third of its fish.
- **t22-t62 (Birch).** With the chip the egg is a reaction test I can pass: hold C, follow "turn left (A)" / "turn
  right (D)", let go at "into the flow". Through the flood the chip flipped every 0.4-1 s and I never lost hold. The
  pocket ("The water here has stopped. Crawl (W) ...") was clear: W for 2 s and oxygen came back. Emerged at 69 s.
- **t64-t67.** Fry start: "Swim through the gold-glowing plankton swarms to feed." Gold swarms on screen
  (`aiplay-wildgamer-04-gold-plankton-at-start.png`, from a later fish): the colour fix reads well. But within two
  seconds "Early summer at the weed edge" and the swarms were gone. I never fed from them.
- **t95-t107.** First Dolly Varden: marker, "Rings warn of a chase", turned into the weeds, "Hidden in the weeds. The
  Dolly Varden loses interest." Clean.
- **t108-t125.** "Daylight ... Go down after its glow, out over the deep water." I went down and found nothing but bed.
- **t128-t137.** Merganser at dusk. The chip "too shallow here: out past the weeds, then dive" is a good addition. I
  turned, burst once, dived: "Too deep for the merganser. It gives up." The best moment of the session.
- **t155-t158.** Second lake day. I let 3 s turns pass, the chip "the bird can reach you: dive" came, and the next
  screen was the death card. A merganser in daylight while the fish idles in mid-water: my fault, but there was no
  caption, only the chip and a marker, and at 3 s a turn I had no chance to react.
- **t160-t307 (Sedge).** I played the rest of the lake the way the game rewards: sat near the drop-off, ran to the
  weeds from char, dived from birds, otherwise did nothing. Two lake days, winter (energy 47% → 100% by resting), spring.
  "This fry grew slowly this year. Another year would make it bigger": I left, because another summer is another two
  minutes of char and mergansers for nothing I can see. Followed the specks (W + Space) and out at t307.
- **t308-t326 (Sedge, smolt run).** Dark, but the fish glows and the school is around me. Char at the outlet: tapped
  burst on, it passed. Then at t321 two markers at once, **BIRD** and **MERGANSER**, and the caption "A shadow on the
  surface: a diving bird. Go deep, or hide under the overhanging banks." I went deep (C, plus a burst): "You've left the
  school. A lone fish is the predators' only choice." (`aiplay-wildgamer-10-smolt-left-school-after-dive.png`). Taken
  at t326, about 10 s into the run. The merganser's death beat filled the screen with its belly
  (`aiplay-wildgamer-11-smolt-merganser-death-beat.png`). **The Kael line ends** (`aiplay-wildgamer-12-line-ends-before-the-sea.png`).

### Line 2: Rook, Lichen, Silt
- **t329.** "A stray from this river" starts a new line at the egg at once. Quick, which a retrying player wants.
- **t339-t388 (Rook, a female from the stray).** Flood and pocket fine. At t374 "A sculpin is probing the gravel. Get
  deep (C) and keep still." I held C, then let go of every key. "It is probing right beside you. Don't move." I didn't.
  Taken at t388 (`aiplay-wildgamer-02-sculpin-kept-still-in-open.png`). Only the death card says what actually works:
  "one that keeps still, deep against a stone, is hard to find."
- **t395-t466 (Lichen).** Pocket, flood (9 of 12 brood-mates gone), emerged.
- **t468-t495.** Gold swarms again at the start, gone again. Went "deep by day" as the objective says; at t492 a Dolly
  Varden marker appeared at the top left with the fish already on screen; at t494 the death beat. 1.6 s from first
  sight to death, with no weeds in reach.
- **t496-t611 (Silt).** Hid in the weeds from a char at t521-t527. While hidden, the camera was inside the weeds and the
  whole screen was dark green (t528, `aiplay-wildgamer-05-hidden-in-weeds-screen-black.png`); V to the high view did not
  help (t529). Went deep by day; nothing to eat; a lake day of drifting; winter; left.
- **t612-t634 (Silt, smolt run).** Same as Sedge. Char: tapped burst. At t626 **BIRD** and **MERGANSER** together again
  (`aiplay-wildgamer-09-smolt-bird-and-merganser-together.png`), caption "Go deep". I went deep; the merganser was over
  me (t630) and took me at t631. **The Rook line ends.**

### Line 3: Flint, Cedar, Bramble (a warm year)
- **t638-t796 (Flint).** Pocket (crawled out), sculpin: this time I crawled toward the nearest big stone (t683-t685)
  and kept still: "The sculpin moves off over the stones." So the stone is the rule, not "keep still".
- Flood fine. Then silt (t731-t793): "Silt is clogging the gravel. Find a gap by a big stone where the flecks still
  move." The water was a brown fog; I could not see any flecks moving anywhere (t777,
  `aiplay-wildgamer-03-silt-no-gap-to-see.png`). I crawled from stone to stone looking for one; oxygen fell to 19% and
  strength to 6%. The silt cleared, and at t795 the flow shifted with "turn right (D)" while strength was at 58%; washed
  out one second later.
- **t799-t877 (Cedar).** Same egg; this time in the silt I stayed put by the stone I was at. Oxygen settled at about 50%
  and held. Staying still beat following the instruction.
- **t878-t940 (Cedar, fry).** Growth rose to about 20% from a swarm by the weeds. At dusk a Dolly Varden came from the
  deep; I burst upward and away; the fish ended at the surface with the char filling half the screen (t937,
  `aiplay-wildgamer-07-dolly-varden-fills-screen.png`); taken.
- **t941-t988 (Bramble).** Hid in the weeds from a char (worked). Merganser (t982): "Go out past the weeds, over deep
  water, and dive". From inside the weeds I could not tell which way "out" was; I turned what looked like open water,
  dived, and hit the sloping bed among the weeds (t985). Taken at t987. **The Flint line ends.**

### Line 4: Vane, Crane, Brook
- **t991-t1062 (Vane).** Sculpin again. I held C and kept still, as the caption says, a few body lengths from a stone.
  Taken at t1062 (the same picture as Rook's, shot 02).
- **t1064-t1162 (Crane).** Egg passed (no sculpin this time; silt survived by staying still at oxygen 52%).
- **t1163-t1191 (Crane, fry).** The opening gold swarms were gone 2 s after the start again. A Dolly Varden early in
  the summer: I rose toward the light, away from it. The fish pinned against the surface and the char came up under it
  (t1190, `aiplay-wildgamer-08-pinned-at-surface-by-char.png`).
- **t1193-t1329 (Brook).** The degenerate plan: swim into the weeds at the start and stay there. One merganser warning
  (one W+C turn out and "deep enough for the bird"), otherwise I touched nothing for a whole lake summer, two lake days,
  winter and spring. Lived. Growth about zero. Left after one year.
- **t1330-t1369 (Brook, smolt run).** This time I did not hold W, so I drifted with the school, and I *tapped* burst
  for the char and the merganser as the objective says ("a short burst on downstream past a merganser ... let go of
  burst once it is past"). The energy ring stayed at 100% after every tap (a held burst for 0.3 s costs about 10%), so I
  cannot tell whether a tap did anything. "The river splits: fast and open ahead, or slow under the roots on your right"
  came in the middle of the bird and merganser warnings; I never consciously chose. "Close. Back into the thick of the
  school." at t1366, death beat at t1369. **The Vane line ends.** Four lines, zero fish at sea.

## Ranked problems (worst first)

1. **The smolt run's merganser ends every Wild line.**
   Expected: one predator, one instruction, a skill I can learn in a try or two.
   What happened: all three smolts I got to the run died to a merganser in its first 10-25 s, and on Wild each was the
   last fish of its line. The bird and the merganser arrive together (two markers), and the words disagree: the caption
   says "a diving bird. Go deep", the objective says "a short burst on downstream past a merganser". Going deep left the
   school ("A lone fish is the predators' only choice"); tapping burst did nothing I could see. "Close. Back into the
   thick of the school." came the instant before the strike.
   Suggestion: do not open with bird and merganser together; give the merganser its own caption that says what to do
   (and only that); show whether a burst happened (a visible dash, the energy ring ticking); give the first merganser of
   a Wild run a near-miss rule like the Field guide's, or a longer warning. If a tap is meant to be a short burst, make a
   tap visibly a short burst.

2. **Wild ends lines before the player has seen half the game, and every retry is the egg again.**
   Expected: hard, but progress; a skilled player should see the sea on a first line or two.
   What happened: 4 lines, 12 fish, 0 at sea, about 23 minutes of play of which 12 were the egg stage (nine times). A
   stray restarts at the egg. With two siblings, one mistake in the egg plus one in the fry and the line is gone.
   Suggestion: let a stray line start where a stray would (at the smolt run or the sea), or give Wild's siblings to
   checkpoints instead of counting them per life, or let a player who has emerged from the egg once skip it on a new
   line. The owner's choice; but as it stands the late-game fixes are invisible to a Wild player.

3. **The sculpin instruction kills you when followed literally.**
   Expected: "Get deep (C) and keep still" to be enough.
   What happened: two of three alevin that did exactly that were taken ("It is probing right beside you. Don't move."
   while not moving). The one that crawled to a stone first lived. Only the death card says "deep against a stone".
   Suggestion: put the stone in the caption ("Get against a big stone, low (C), and keep still"); show the sculpin's
   notice building (the vignette is there, but it reads as generic danger).

4. **The fry's best strategy is not to play.**
   Expected: a trade between food and danger.
   What happened: every fry that fed or followed "deep by day" died (two Dolly Varden in the deep or at the surface,
   three mergansers); every fry that hid in the weeds and touched nothing lived to leave, with growth near zero, and
   the only cost was a caption saying it "grew slowly". The opening gold swarms vanish about two seconds after the stage
   starts. "Deep by day" sends you to the char; escaping a char upward pins you at the surface; "out past the weeds"
   cannot be found from inside the weeds.
   Suggestion: make low growth cost something a player feels soon (a smaller smolt that the merganser takes more easily,
   said on the smolt card), keep the opening swarms long enough to reach, and give the deep and the weeds an on-screen
   cue of which way they are (the chip already says "too shallow here"; add which way is deep).

5. **The camera fights the hiding the game asks for.**
   Expected: to see my fish while it hides.
   What happened: hidden in the weeds the screen went dark green with nothing visible (t528); the Dolly Varden at the
   lens filled half the screen (t937); the merganser's death beat was its belly across the frame (t631).
   Suggestion: fade weeds near the lens as plants are faded elsewhere, or pull the camera above the weed tops while the
   fish is hidden; widen the camera when a char closes from behind.

6. **The silt instruction is worse than doing nothing.**
   Expected: "a gap by a big stone where the flecks still move" to be something I can see.
   What happened: in the brown fog no flecks moved anywhere I could see; crawling between stones took oxygen to 19% and
   strength to 6%, and the weakened alevin was washed out by the next surge one second after the chip said "turn right".
   Two alevin that stayed where they were kept oxygen near 50% and lived.
   Suggestion: draw the moving gap (a bright stream of flecks at one stone), or say "keep still and wait it out" if that
   is the intended answer; give a fish weakened by the silt a few seconds before the next surge.

7. **Decisions arrive in the middle of attacks.**
   Expected: the smolt run's channel choice to be a choice.
   What happened: "The river splits ... (A/D or the mouse)" came while two predator markers were up; I never chose.
   Suggestion: hold the split caption until no warning is up, or put the split before the first attack.

8. **Instant deaths after a first sight.** The Dolly Varden in the deep by day: marker at t492, dead at t494. The
   first washout: chip at t18, dead at t19-t20. On Wild that may be the point, but a skilled player wants one beat of
   warning they could have used. Suggestion: a fixed minimum between the first marker or chip and a strike.

9. **The egg is long to replay.** About 80-100 s each, nine times. On a retry the hatch and scent captions are dead air.
   Suggestion: on a later life or a new line, start at the first event.

## What worked

- **The flow chip with "turn left (A)" / "turn right (D)"** makes the flood a fair reaction test. I followed it through
  five floods and lost hold only once, with a fish already weakened by silt. Today's fix works.
- **Gold plankton** reads as food at once and is clearly different from the teal home-water plume.
- **The merganser chip in the lake** ("too shallow here: out past the weeds, then dive" → "deep enough for the bird")
  is excellent feedback when you are near deep water.
- **Hiding from a char in the weeds** ("Hidden in the weeds. The Dolly Varden loses interest.") is reliable and
  satisfying.
- The pocket, the sculpin's look and approach, the lake's day and night, the winter rest and the spring choice are all
  clear.
- Turning off the Field guide was easy; the objective line on the stage card is the right amount of text for a skipper.
- Death cards and the extinction screen are honest and fast, and "A stray from this river" gets you back in two clicks.

## Could not judge

The thick and thin food patches at sea, the ocean map, the return's visible track and readable nets, the falls, the
lake crossing, the spawning grounds and offspring choice: no fish of four Wild lines got past the smolt run.

## Outright bugs?

None certain. Two things to check:
- **A tapped burst** (the harness presses the key for two frames, about 33 ms) left the energy ring at 100% every time,
  in the smolt run and the lake, while a 0.3 s hold costs about 10%. Either a quick tap does almost nothing, or it is
  too short to register. If a real quick tap does nothing, "a short burst" in the smolt objective can't be followed.
- **Bird and merganser markers together** with only the bird's caption looks like two warnings firing at once where one
  was meant.

## Harness notes

No change to the harness. Keep the session to one turn per decision near predators: with 2-3 s turns the merganser and
char strikes land between turns.
