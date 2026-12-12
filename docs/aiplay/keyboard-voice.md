# A keyboard-only, low-vision player who listens, played by an AI (11 Dec)

The second playtest of the built game with the turn-based harness in `tests/aiplay/` (README there): the game's clock
stands still between turns, and I saw only what a person sees (the screenshot and the visible text) and heard only what
the game spoke. No simulation state was read and I did not read the game's source to decide what to do. After play I
read the source only to check two causes, which I say where I use them.

This time the player is different from the first one (`docs/aiplay/firsttimer.md`):

- **Keyboard only.** No mouse at all, not even to click a menu: every menu, tab, drop-down and button was reached with
  arrows, Tab, Enter, Esc, End and PageUp.
- **Low vision.** Readability turned on before the first life: caption text size **Largest**, caption background
  slider at full, **High contrast** threat markers, **Reduced motion**, game speed **0.75×**.
- **Listens.** Settings, Audio, **Read captions aloud** on (voice "Stub Daniel", speed 1). What was spoken counts as much
  as what was shown.

Setup: `?quality=low`, 1280x720, Chromium with software GL, a fresh browser profile, **New lineage** with the defaults
(Field guide, quick start, female, small creek, healthy river, Unflinching), Field guide steps on. Turns of 0.3-3 s.

**What I heard.** Headless Chromium has no voices, so I stubbed `speechSynthesis` in a new file,
`tests/aiplay/speechStub.mjs` (`session.mjs start --speech`). It gives the voice picker four fake voices, queues
utterances as a browser does and "speaks" each for an estimated time (62 ms a character at rate 1, divided by the rate,
plus 250 ms) on the page's own timers, so under the fake clock a line lasts that long and the next turn can find it
still speaking or cut. Every start and cut is printed in the turn's report (`HEARD`) with its game-clock time and how
much of a cut line had been heard, and kept in `tests/aiplay/out/kv/speech.log` (local, git-ignored). That log is what
"I heard". The harness also now prints where keyboard focus is (`FOCUS`, with whether it has a visible ring) and where
each marker sits on screen (`MARKS AT`, what a player sees of it). Sound effects and music were not heard (the harness
records no audio); the game has a warning sound for each threat, which a real player would hear and I could not.

Turn numbers refer to `tests/aiplay/out/kv/<turn>.png` (local). Twelve telling shots are
`docs/gallery/aiplay-keyvoice-*.png`.

**Not my play: turns 285-330.** The coordinator told me that about 30 turns of my fry stage, around turn 295, were
driven by another playtester's script by mistake (a helper of theirs with the same name in a shared scratch folder sent
W+A/D into my session for about a minute). That stretch covers Swale's feeding attempt and Swale's death to a Dolly
Varden at turn 328. I draw no conclusions from it; the only thing I keep from there is what the game *spoke* at the
time, which does not depend on who pressed the keys, and the same lines came again for my own fish later. My own
helper scripts were moved into the worktree for the rest of the session.

## How far I got

I did not reach the spawning grounds. The first lineage's whole brood of six died; the last two fish were taken by bears
in the lower home river on the return, about 15 minutes of game time after Begin. The stray then started generation 2,
and I stopped there to write up.

| Stage | Fish | Game time (about) | Outcome |
|---|---|---|---|
| Egg and alevin | Marsh | 85 s | washed out in the flood (I reacted late; see t114-118) |
| Egg and alevin | Swale | 135 s | emerged (1 of 12 brood-mates left) |
| Fry in the lake | Swale | 50 s | taken by a Dolly Varden (**not my play**, t285-330) |
| Fry in the lake | Crane | 55 s | taken by a Dolly Varden during the feeding step |
| Fry in the lake | Tamarack | 220 s | escaped the teaching char into the weeds, lived the lake days, wintered, left after one year |
| Smolt run | Tamarack | 40 s | taken by a seal at the river mouth (my reflex held burst through the seal's warning) |
| Smolt run | Aspen | 75 s | reached the sea ("Hunters took 20 of the 40 smolts that left the lake beside you") |
| Ocean years | Aspen | 330 s | 2 years at sea, no attack landed |
| The return | Aspen | 45 s | through the nets, into the home river; taken by a bear 3 s after its warning |
| The return | Pebble (last of the brood) | 35 s | waited out one bear; taken by a second bear with no caption and nothing spoken |

About 1,370 turns. Every menu step in the run was done by keys, and every one of them worked in the end; the problems
below are about how much a low-vision, listening player is told, and where focus lands.

## Running log

### Title, Settings and How to play (keys only)

- **t1.** The title has no focus at first; the first Down focuses New lineage. Focus is a 2 px olive outline
  (rgb 143,160,74) on a dark teal button: easy to lose for low vision. New lineage is always filled red, so it looks
  "selected" whichever button has focus (t5: focus on Field journal, New lineage still the brightest thing on the card;
  `aiplay-keyvoice-01-title-focus.png`). The title says nothing aloud (only stage cards and play are read).
- **t7-10.** Settings: Enter opens it on the Gameplay tab. Left and Right move focus along the tabs but don't switch
  them; Enter does. That works, but nothing says so.
- **t10-16.** Down from the Readability tab skipped the **Text size** row (Normal / Large / Largest sit at the far right)
  and landed on the Background slider; Up from the slider reached Normal. Right twice and Enter: **Largest**. The slider
  takes Right and End. High contrast and Reduced motion: Down, Right, Enter each. The Reduced motion row was half off
  the bottom of the screen when focused (t30-31): the panel did not scroll the focused row fully into view
  (`aiplay-keyvoice-02-readability-settings.png`). The focus ring on a red "selected" button is olive on red, nearly
  invisible.
- **t32-34.** Down from "Reduced motion: On" (right side) went to **0.5×**, the nearest button; Left, Enter for 0.75×.
  Fine once seen.
- **t36-45.** Shift+Tab is not something the harness can send as one chord, so I went back up with Up: from the top row
  Up walks *left* along the tabs (Play log, Content, Audio, Graphics), which surprised me but got me there.
- **t46-52.** Audio: Down from Narration went to **Read captions aloud**; Down again jumped straight to **Back**,
  skipping **Try the voice** and the **Voice** drop-down (both were still disabled; after turning speech on, Right from
  the toggle went to the drop-down, not to Try the voice beside it). Turning speech on said nothing, not even a word to
  confirm it.
- **t53-56.** The Voice drop-down opens with Enter and the arrows move through the voices (English on this device first:
  the stub's French voice was last, as intended); Enter chose. **Try the voice** was reachable only with Tab (t60):
  it read "An egg in the gravel. Cold water seeps between the stones." Good sample line.
- **t69.** Controls tab: the key buttons are named "Steer left, key 1: A. Click to change." and the text says "Click a
  key to change it". A keyboard player presses Enter, and nothing says so.
- **t70.** Esc from Settings went back to the title with focus on **New lineage**, not on Settings where I came from.
- **t77-79.** **How to play** opens scrolled to the bottom with focus on Back (its only control), so the keys table and
  the start of the page are off screen (`aiplay-keyvoice-03-howto-opens-at-bottom.png`). Up does nothing (the menu keys
  take it); PageUp scrolls. A screen-reader user would land at the end of the page.

### Setup and the first stage card

- **t82.** Setup opens with focus on **Next** (pinned row). The selected cards have a red outline and the focused one an
  olive outline of the same weight: for low vision, "chosen" and "focused" look alike.
- **t83-84.** Name: Enter accepts. Stage card: **spoken** "Autumn. An egg in the gravel." Only that line. The year
  ("A warm year. A small run.") and the **objective** ("Face into the current (A/D or the mouse). Stay low (C) in
  surges…") are not read (`aiplay-keyvoice-04-stage-card.png`). The objective is the best summary of the stage, and a
  listener never hears it. **This year** works by keys (Up, Enter; it becomes "Hide the year").

### Egg and alevin

- **t88.** Begin: heard "An egg in the gravel. Cold water seeps between the stones." The Field guide box ("Wait for the
  egg to hatch.") is not read. **No Field guide step is ever read aloud**, in any stage. With Largest captions the
  caption is big and clear; the guide box, the objective and the HUD stay small (they don't follow the caption size).
- **t89.** Heard "Hatched. The alevin lives on its yolk sac, hidden in the gravel."
- **t93-95.** The guide box said "not facing upstream yet: **turn right (D)**". I heard only "The current is working you
  loose. Face upstream and sink deeper into the gravel." No direction. With D held for 0.8 s the box said "facing
  upstream". **The direction fix works on screen, but only on screen.**
- **t96.** The pocket: heard "The water here has stopped. Crawl to where the flecks move." (cutting the previous line at
  48%). Which way are the moving flecks? Not said; W straight ahead got me out (t97-99). The flow chip read "into the
  flow" while the water was still, which seemed odd.
- **t106-113. The sculpin: nothing was spoken.** The guide box said "Something is nosing through the gravel…" and a red
  SCULPIN marker appeared (high contrast works well here), but no caption showed and nothing was read, for 18 s. Then I
  heard "The sculpin moves off over the stones." — the first I heard of any sculpin
  (`aiplay-keyvoice-05-sculpin-not-spoken.png`).
- **t114-118. The flood: the warning was not spoken.** The flow chip said "turn left (A)" for 9 s, the guide box "Rising,
  cloudy water means a flood…" and "not facing upstream yet: turn left (A)", and an amber arrow on the alevin showed the
  flow (`aiplay-keyvoice-06-flood-direction-only-on-screen.png`). What I heard was "The current is working you loose.
  Face upstream…" once, and then "Washed out." I had been waiting for something to be said and was too slow: my
  mistake, but a listener has nothing to react to.
- **t119.** Death screen: heard "Washed out. A surge of water tore the alevin from the gravel…". Not read: "A sibling
  carries on from the last checkpoint. After this one, four siblings left." Accept had focus, so a quick Enter cut the
  death line (54% heard at t120); that is the player's choice.
- **Swale (t122-250).** A sibling hears almost nothing: the science lines are spoken once a life, so the stage-start
  line, "Hatched" and "The sculpin moves off" were silent this time, and the pocket, the sculpin and the flood warnings
  were silent again. In about 130 s of the egg stage I heard four lines. I followed the guide box's small "turn left
  (A)" / "turn right (D)" and lived through the flood.
- **t202-205.** Order: heard the **silt** warning ("The water is clouding with fine silt…", 216.6 s) seven seconds
  *before* "The flood passes. It took 11 of the 12 alevin hatched around you." (223.6 s).
- **t215-238. Silt, oxygen critical, nothing spoken.** The oxygen ring went to 26% ("critical") and the strength ring
  started falling; no line was read. The guide box says "head (W) for a big stone with drifting specks beside it. Some
  of those gaps are low (C), some higher (Space)". In the high, silt-clouded view I could not see specks or a gap;
  I found one by trying D+W then C (oxygen 29% → 91% in 4 s). Nothing told me I had found it.
- **t240.** Guide: "not facing upstream yet: **turn into the flow**" (no left or right in this step). Then I heard "The fry
  wriggles up out of the stones… Spring. Out of the gravel and into the lake." and the stage ended on its own.

### Fry in the lake

- **t252-290 (and again for each sibling).** The lake's controls lessons are quick and work by keys. Heard, six seconds
  apart: "Water from home **drifts** into the lake near the weeds. Linger in it to remember home." then "Water from home
  **flows** into the lake here. In the game, lingering in it helps the fry remember home." Two lines that say the same
  thing, back to back, every fish (heard 4 and 2 times in the session).
- **t260-264.** Feeding: the gold swarms are a clear improvement and the **food** marker is good. But with Largest
  captions the caption box covers the lower right quarter of the screen, and the food was behind it: two gold glows
  peeking out at the box's edge, with the food edge arrow pinned *above* the box and pointing left
  (`aiplay-keyvoice-07-food-behind-large-caption.png`). Nothing spoken says where the food is.
- **t285-330: not my play** (see above).
- **t338-412 (Crane).** Steering by the food marker: it jumps between swarms and between screen edges when the fish
  pitches, and the camera swings to the bed after a dive; 2 bites in 40 s. The teaching Dolly Varden came at 2/5:
  heard "A Dolly Varden has seen you. Rings warn of a chase. In the game, the weeds at the shallow edge give cover." —
  no word on *where* the weeds are. Its marker sat on top of the large caption box (t325). Taken about 8 s later.
  Death screen read "Taken by a Dolly Varden. Trout and Dolly Varden are the main predators…"; again the sibling count
  was not read.
- **t494-502 (Tamarack).** Same warning; the weeds were in view at the top right this time; climbed and dived into them.
  Heard "Hidden in the weeds. The Dolly Varden loses interest." two seconds late (it waited for the warning to finish).
- **t505-640. The lake days were silent.** I heard "Well read…", "Midsummer in the lake.", and nothing else for two lake
  days: no daylight line, no dusk ("rise to feed"), no night, no dawn. The time of day appears only as one small word at
  the end of the guide box ("day, grown 34% of a good summer", then "dusk", "night", "dawn"). A listener can't follow
  "deep by day, up at dusk and dawn".
- **t563-570. The merganser: nothing was spoken.** A MERGANSER marker over the fry and the water chip "too shallow here:
  out past the weeds, then dive" (`aiplay-keyvoice-08-merganser-not-spoken.png`), then "the bird can reach you: dive",
  then "deep enough for the bird". These chips are exactly what a player needs and they worked (I turned to the open
  water, dived and lived), but none of it was read, and the bird's leaving wasn't either.
- **t642.** Heard "Winter comes. Under the ice the fry grows slowly…". Released all keys ("Stop swimming and rest");
  energy 50% → 100% over 40 s. Good.
- **t663-681.** Heard "Spring. The ice breaks up." and "This fry grew slowly this year. Another year in the lake would
  make it bigger when it leaves." The choice itself ("To leave, follow the drifting specks… To spend a second year
  here, go back into the weeds…") is only in the guide box. I did neither and the current took the fish out; heard
  "After one year in the lake, like most sockeye, the young fish follows the current toward the outlet."

### Smolt run

- **t684-690.** Heard "Spring. The young fish turns silver…" and "Leaving is when the memory of home is thought to set.
  In the game, calm swimming helps." Then CHAR markers at the outlet, in a very dark scene, and **no line**
  (`aiplay-keyvoice-09-smolt-char-not-spoken.png`). For a low-vision player the night run is hard to see at all; the
  high-contrast markers were the only readable thing.
- **t694.** Heard "A shadow on the surface: a diving bird. Go deep, or hide under the overhanging banks." — spoken this
  time (the guide had moved on to the river-split step). Dived; lived.
- **t704-720.** Mergansers marked twice, never spoken. Heard "The river mouth, and the first taste of salt. Gulls gather
  overhead and seals hunt the channel." and "Gulls, several at once. Watch every shadow." The **seal warning** was not
  spoken. My reflex burst whenever a seal was marked, so I emptied the energy ring and Tamarack was taken (my mistake;
  the guide says burst when it *lunges*, and nothing heard or seen told me when that was).
- **Aspen (t780-822).** Heard "Close. Back into the thick of the school." after a seal's near miss, then "Too salty, too
  soon: in the game it costs energy. Rise into fresher water, or push through." while the guide box said "Ease off (hold
  S) in the brackish water…": two different instructions for the same moment. "Ready for the sea…" then "The open sea.
  Hunters took 20 of the 40 smolts…". Good lines.

### Ocean years (Aspen)

- **The sea is the best-voiced stage.** Every season and every hunter's pass was read, and the passes say *where*: "Far
  off, high in the water: a seal, passing. In the game it comes back for a fish that feeds near the surface.", "Far off,
  by the richer food: orcas, passing…", "Far below, a long shape passes: a salmon shark… a fish that feeds deep.", then
  the attacks: "A fast grey shape below: a salmon shark. It will strike in a straight line. Swim across its path." and
  "A dark shape at the edge of sight: an orca. Swim across its path, not away from it.", "The orca is gone." Seasons:
  "Autumn, out over the edge of the continental shelf…", "A cool year at sea, and the food is plentiful." (said once a
  sea year, as fixed), "Winter, far out…", "Spring of year 2 at sea. Food comes back near the surface.", "2 years at sea
  in all, then she will turn for home."
- **Thick and thin food** showed as two markers ("thick food", "thin food") from the first turn — clear on screen. Not
  said: which is which, or where. "Feed where the food gathers" is all a listener gets.
- Long silent stretches between seasons (40 s with nothing heard) — fine for a listener; the ocean map said the season.
- **t1200.** The ocean map said "Year 3 at sea · spring · turning for home" while I had just heard "2 years at sea in
  all", and the return card said "2 years at sea." Counting the third spring as "year 3" reads as a contradiction.

### The return

- **t1225.** Heard "The fat ring is all the fuel left for this life. Bursting burns it fast." The track itself ("Follow
  the blue shimmer of the magnetic track…") is only in the guide box. The glows are bright and easy to see now, and a
  **track** edge marker appears when they are off screen. Steering toward the glows got me to the coast in 20 s.
- **t1247-1257. The nets work by ear and by eye.** Heard "Nets ahead, down to the bed. Find a gap between two white
  buoys and swim straight through." The panels read clearly as mesh walls, a **gap** marker appears on the opening, and
  the track glows run through the gap (`aiplay-keyvoice-10-nets-spoken.png`). I lined up on the gap (Right) and swam
  through on the first try. The line doesn't say which way the nearest gap is, but the marker does.
- **t1259-1261.** Heard "Fresh water ahead. The smell of home comes through clearly…" then, cutting it at 30%, "The pull
  has faded: you've drifted off the track. Turn back toward where you last saw the shimmer." The **track** marker sat at
  the left edge; the line could say "left".
- **t1279-1285.** Heard "Cooler water in the deep pool. Rest near the bottom, then push on." "The smell of home. This is
  the river." was shown but not read; then "A bear at the bank. Wait in the pool below until it has swiped, or dash
  across fast." I was holding W and was taken 3.3 s after the warning started (Aspen). "The pool below" is clear only
  if you know where you are.
- **Pebble (t1294-1341), the last of the brood.** The sibling's card read "2 years at sea. The mouth of the home river."
  but its objective still begins "Follow the faint magnetic track to the coast. Slip through the nets…". Heard "The
  smell of home. This is the river." **before** "Fresh water ahead…" (wrong order). Bear warning heard; I held S (ease
  off) for 9 s; heard "The bear took one of the others. In the game, each fish is a little safer in company." — then
  dashed past (burst taps) — good. Heard the lure: "A flash in the pool: an angler's lure… Give it a wide berth."
  Steered right of it; fine.
- **t1338-1341. A second bear with no warning.** A BEAR marker appeared at the bank (amber, then on screen at t1339)
  with **no caption and nothing spoken**, and Pebble was taken about 1.5-2 s later while I held S
  (`aiplay-keyvoice-11-second-bear-no-warning.png`). The first bear's line had been spoken 23 s earlier. Whatever the
  reason (a repeat gap on the line, or a strike begun before its warning could show), for a listener the last fish of
  the brood died in silence.
- **t1342.** Death screen read only "Taken by a bear. Bears feed most easily in shallow creeks…". Not read: "The whole
  brood is gone. But salmon sometimes stray from other streams…" — the most important news of the session.

### After the brood (menus again)

- **t1343-1347.** Continue as the stray, Accept, Begin: the stray's first life keeps the Field guide (the first
  playtester's problem 8 is fixed). Esc pauses; "Paused" is not read, and pausing cuts the line being read (by design).
- **t1349-1351.** Pause menu, Field journal by keys: it opens on the **Spawning** tab with focus on Back, showing one new
  entry, **Egg thieves**, although this line has never reached the spawning grounds. Its unlock list includes the
  warning keys `char` and `gull` (checked in `src/data/journal.json`), which the smolt run's char and gulls also send.
  Esc from the journal returns to the pause menu with focus on Resume, not on Field journal.
- **t1352-1364.** Save and quit, then **Lineages and records** by keys: the page opens with focus on Back at the
  bottom. Up reaches the line; Enter opens it; Up reaches **Show Pebble's journey** (the only node with a button: dead
  siblings are listed, not buttons). Enter opens the journey with its map and every fish's fate, but **focus stays on the
  node, which is now off screen** (the page scrolled to the panel; `aiplay-keyvoice-12-journey-focus-offscreen.png`);
  the panel's Close button is not focused. Esc closes it and focus comes back to the node: good.
- **t1370-1372.** In play, Tab reaches the caption's **more** button (second press) with a visible ring, and Enter reads
  the full line aloud. Useful, but nothing tells a keyboard player it is there.

## Ranked problems (worst first)

1. **With Read captions aloud on, a Field guide first life is silent at most of its dangers.**
   Expected: every warning I can see is also said, at the moment it matters.
   What happened: nothing was spoken for the sculpin, the flood warning, the pocket (second fish), silt and low oxygen,
   the lake days (day, dusk, night, dawn), the merganser in the lake, the char and the seal in the smolt run, and the
   spring choice to leave or stay. Each of these had a guide box (never read) and, in its place, no caption at all. The
   cause appears to be that a Field guide step's `covers` list keeps those captions off screen (checked in
   `src/ui/tutorial.ts`: the sculpin, flood, silt, lake-day, merganser, char and seal captions are all covered), and the
   speech reads only captions. The sea, where the guide covers almost nothing, was fully voiced and was the easiest
   stage to play by ear.
   Suggestion: read the Field guide step aloud when it appears (it is the one line that says what to do), or let a
   covered warning still be spoken when speech is on; and read the HUD's short status words when they change (the flow
   chip's "turn left/right", the merganser chip's "too shallow here", the lake's "dusk").

2. **Directions are shown, not said.** "Turn left (A)" / "turn right (D)" in the egg, the food marker, the weeds' side, the
   lost track's edge marker, the nearest net gap: all visible, none spoken. The spoken lines say "Face upstream", "the
   weeds at the shallow edge give cover", "Turn back toward where you last saw the shimmer". For a low-vision player
   leaning on speech, these are the lines that need a side.
   Suggestion: add the side to the spoken words where the game already knows it ("turn left into the flow", "the weeds
   are to your right", "the shimmer is to your left"), at least when speech is on.

3. **Stage cards and death screens read too little.** Cards read only the place-and-season line: not the year, not the
   objective (the best summary of a stage). Death screens read the death line but not "After this one, four siblings
   left", not "the last of the brood", and not "The whole brood is gone… a stray has found its way into yours".
   Suggestion: read the objective after the place line (it can be skipped by pressing Begin), and read the sibling or
   brood line after the death line.

4. **A bear killed the last fish with no caption and no spoken warning** (t1338-1341), 23 s after the first bear's
   warning was spoken. Only a marker showed, for about 2 s. On the same return the first bear's warning gave 3.3 s.
   Suggestion: check why the second bear's warning did not show; never let a strike come without its warning line when
   speech is on, even if the line was said recently.

5. **Focus is hard to see and sometimes lands in the wrong place.** The focus ring is a thin olive outline, nearly
   invisible on red "selected" buttons and easy to confuse with the red "chosen" outline on setup cards; the primary
   button is always red, so it looks focused. Focus lands at the bottom of How to play and the Lineages page, stays on an
   off-screen node when an ancestor's journey opens, and returns to New lineage (not Settings) after leaving Settings.
   In menus, nearest-in-direction skipped rows (Down from the Readability tab past Text size; Down from Read captions
   aloud straight to Back, past Try the voice and the voice picker).
   Suggestion: a thicker, high-contrast focus ring (white or yellow, with a dark halo) that also changes the button's
   fill; focus the top of long pages (or the heading); move focus to the journey panel's Close; return focus to the
   button that opened a screen.

6. **Large captions cover the game.** With Largest, the caption box takes the lower right quarter, food swarms hid behind
   it, and markers (food, Dolly Varden) were pinned on top of it. The Field guide box, the objective, the HUD chips and
   the ring labels stay small, so the large-caption setting enlarges only one of the four places text appears.
   Suggestion: let caption size also scale the guide box and chips, and keep the caption box narrower or move it when a
   marker or food would sit behind it.

7. **Lines in the wrong order or saying the same thing twice.** The silt warning before "The flood passes"; "This is the
   river" before "Fresh water ahead"; "Water from home drifts… / flows…" back to back in every fry stage; "Too salty…
   Rise into fresher water, or push through" against the guide's "Ease off (hold S)"; "2 years at sea in all" against
   the map's "Year 3 at sea".
   Suggestion: drop the second home-water line when the first has been said; queue "The flood passes" before the silt
   warning; make the estuary's warning say "ease off" like the guide; label the last spring "turning for home" without
   a year number.

8. **Smaller keyboard things.** Settings tabs need Enter after the arrows (fine, but unannounced); the Controls page says
   "Click a key to change it" and names its buttons "Click to change"; How to play can't be scrolled with Up/Down;
   nothing says the caption's **more** button is reachable with Tab; turning Read captions aloud on says nothing to
   confirm it.

9. **Spoiler in the journal.** The spawning entry "Egg thieves" unlocked during the smolt run, because its unlock list
   includes the plain `char` and `gull` warnings that the smolt run also sends.

10. **Reduced motion and 0.75× speed (what I could judge).** The title backdrop held completely still with reduced motion
    (consecutive title screenshots differ only by the focus ring), and no cinematic shot cut in during play. I could not
    judge pulsing markers or camera shake from stills. 0.75× did not feel like the limit: the deaths came from not being
    told (a bear 3.3 s after its warning while I held W; a second bear with no warning; a flood whose warning was
    silent), not from too little time after being told. Where a warning *was* spoken with a direction (birds in the
    smolt run, the sea's hunters, the nets), I had time to act at 0.75×.

## What worked

- **Every screen could be used with the keyboard alone**: title, Settings and all its tabs, the slider (Right, End), the
  voice drop-down (Enter, arrows, Enter), setup, naming, stage cards and This year, the pause menu, the journal, the
  Lineages page and an ancestor's journey (Esc closes it and gives focus back). Arrows, Enter and Esc did what How to
  play says.
- **The ocean is voiced well**: each hunter's pass says where it is (high, deep, by the richer food) and what that means,
  each attack says what to do, each season and the sea year's warmth are said once.
- **The nets**: spoken warning with what to look for, the gap marker, the mesh panels and the track through the gap. I
  passed them on the first try.
- **Fixes that landed today, seen with large captions**: the egg's "turn left/right" in the guide box and the flow chip
  with the amber arrow (correct every time; only not spoken); gold plankton with a food marker (much easier than the
  first playtest; hidden by the large caption once); thick and thin food marked at sea; the return's track glows and
  edge marker, and the nets.
- **High-contrast markers** (SCULPIN, MERGANSER, DOLLY VARDEN, BEAR in a filled label) were the most readable thing on
  screen in every dark scene.
- **The merganser chips** ("too shallow here: out past the weeds, then dive", "the bird can reach you", "deep enough for
  the bird") told me exactly what to do; I followed them and lived.
- **Speech mechanics**: lines are cut cleanly when a more urgent one comes, never overlap, a sibling's stage card is read
  again, the stray keeps the Field guide, and the "more" button reads the full line.

## Harness notes for the next playtesters

- `--speech` and `tests/aiplay/speechStub.mjs` (described at the top and in `tests/aiplay/README.md`) log every spoken
  line; the stub estimates a line's length from its characters, so "cut, 30% heard" is approximate.
- Each turn now prints `FOCUS` (with "NO VISIBLE RING" or "OFF-SCREEN" when that happens) and `MARKS AT` (marker labels
  and their place on screen).
- The scratch folder is shared between sessions: keep helper scripts in your own worktree (`tests/aiplay/out/…` is
  git-ignored), or another session may run yours, or you theirs.
- No game code was changed.
