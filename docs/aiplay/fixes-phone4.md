# A phone held sideways, round four (13 Dec)

Fixes for `docs/aiplay/phone4.md` (a Field guide first life played by touch only on a Pixel 7 held sideways, 863x360,
from the screen alone): the fish hidden on a short screen, marks that flip, stack and pin to the edges, the egg on a
phone, and the Details panel and stage cards. The estuary's way to the sea, the "against the bank" chips, the
home-river bear wait, Enter on the death screen, the deep char's line, the falls' caption timing and sea food counting
are another session's and are not touched here. Owner checklist: 840-853 in `docs/milestones/M1.md`.

Nothing saved changes and nothing in `src/sim` changed (no determinism hash moved): all of it is camera, render, HUD,
CSS, touch input and HUD words. Where a change also shows on a computer, it says so.

How it was checked: `tests/smoke/aifix-ph4-shots.mjs` drives the built game by touch at 863x360 and 844x390 (one scene
at 1280x720 without touch) against the build before (`e7596ab`) and after, logging where the fish is drawn, which HUD
boxes its ring touches, the chip's words and every mark. The pairs are `docs/gallery/aifix-ph4-*.png` (before left,
after right). Tests: `tests/unit/aifixPhone4.test.ts` (17 cases).

## 1. The fish hidden on a short screen

**Cause.** The chase camera frames the fish about the middle of the screen, a little high; the screen's own furniture
was never part of that. On a phone the Field guide's box (16-344 x 96-193), the name line and rings (top left), the
caption (bottom middle) and the stick and buttons leave an open middle, and anything that moves the fish off centre
(the look toward a hunter, the camera's swing round a hunter at the lens, a camera pressed by a bank) can put it under
one of them. Separately:

- **The camera inside a rock (T2446):** the rapids' boulders are `cameraPass` (the camera may pass through them, so it
  isn't pulled into the fish), and nothing stopped it coming to rest *inside* one. Reproduced at the foot of the rapids
  (x 149.5, mid-river, facing the falls): the whole screen grey round the see-through hole on the fish.
- **The char at the lens (T349):** a hunter's parts dither out only right by the lens (`LENS.fade`); a Dolly Varden's
  flank lying just in front of the fry, beyond that reach, covered it.
- **The falls under the buttons (T2442):** the white water had no mark; from the pool facing away, or with it under
  Rise, Dive and Burst, there was nothing to turn to.

**Changed.**

- **Framing** (`src/ui/fishFrame.ts`, tuning `FISH_FRAME` in `hudConfig.ts`; `Renderer.setFrameTarget`, eased by
  `FRAME_SHIFT` in `cameraConfig.ts`): on a touch screen up to 520 px tall the picture is shifted (the camera's view
  window, `setViewOffset`: a pure 2D shift of the image; the camera, its collision and everything it reads are
  unchanged) by the least amount that keeps a circle the size of the "this is you" ring clear of every control and HUD
  box and inside the screen, keeping the shift it has while that still works. None during a cinematic, a death beat,
  first person or photo mode. Markers are projected through the same camera, so they stay on their targets.
- **Never resting inside a boulder** (`src/render/sceneryProbe.ts`, `userData.cameraNoRest` on the rapids' boulders in
  `env/falls.ts`): the camera still passes through them, but a boom that would *end* inside one (faces crossed going out
  against faces crossed coming back) stops where it enters, and the rig's usual pull-in, rise and swing aside take over.
  Other pass-through scenery (the set nets) is as before.
- **A hunter between the camera and the fish** (`lensFade.ts` `lensFish`/`lensCone`, tuning `LENS.cone`): parts of a
  hunter inside a narrow cone round the line to the fish (the ring's size on screen) and nearer than it dither out, 90%
  of their pixels, so the fish shows through. The code was already in every fish and animal material; no new shader
  program is compiled when a hunter appears. Off in a death beat, first person and photo mode.
- **The falls' mark** (`src/ui/fallsWay.ts`, `FALLS_MARK`): a green "falls · leap" mark on the low step's launch spot,
  from just below the plunge pool to the face, while that spot is off screen, behind the camera or under a control or
  HUD box (then as an arrow pointing to it, with the turn words every edge arrow has). Not in the air, once over, or
  while the bear on the lip reaches in (the leap ring says wait then).

**Before / after** (863x360): the camera at the foot of the rapids sat inside a boulder; after, the fish and the falls
are in view (`aifix-ph4-pool-camera.png`). Facing back down the river from the pool there was nothing; after, "falls ·
leap · behind · turn left (stick left)" (`aifix-ph4-falls-behind.png`). With a char warning beside the smolt the fish's
ring sat on the caption (y 237); after, 11 px up and clear (`aifix-ph4-night-char-*.png`). With Details open the fish
comes down clear of the boxed objective (`aifix-ph4-details-863x360.png`). A char just in front of the fry: a clear
hole round the fry (`aifix-ph4-char-lens.png`). The exact swings of T605 and T687 (fish at x 295 under the guide box, at
y 60 under the name line) did not come back in scripted scenes; the unit tests place the fish there and check the
shift clears it.

## 2. Marks that flip, stack and pin to the edges

**Causes.**

- **Flipping turn words:** a thing nearly straight behind the camera is pinned to whichever side edge its small
  sideways offset points at, so as the fish turned the arrow and its "turn left"/"turn right" swapped sides; and the
  side was remembered under a key that included " · behind", so a mark crossing between behind and in front started
  afresh, and a mark that blinked out for one frame forgot its side.
- **Stacked labels (T651):** an edge arrow with a warning clock draws its pie between the arrow and the label, 22 px the
  layout didn't count, so it put the label 22 px higher than drawn and missed the clash with the gull ring beside it.
- **Pinned under the name line (T1177):** a mark moved off the rings could be placed above them, at y 7.

**Changed** (`vitals.ts` `MarkWords`, `placeOnScreen`; `markerLayout.ts`; tuning `MARK_WORDS`, `MARKER_LAYOUT.pie`):

- A mark behind the camera keeps the side it said until it lies more than `MARK_WORDS.behindHold` (a fifth of the
  screen's width, about 25-30 degrees off straight back on a phone) to the other side before it is pinned; the side is
  keyed without " · behind" and remembered for 30 frames after the mark last showed. On a computer too.
- The layout counts the clock's pie on an edge arrow, so labels are kept apart as drawn. On a computer too.
- On touch, the name line's row is kept clear across the whole width: no mark sits above its foot.
- `#hud-top` on touch aligns to the top, so the name line's box is its own height (it had stretched to the objective's).

**Before / after:** unit tests replay the playtest's two gull marks (labels no longer overlap), an arrow pinned to the
top edge (now below y 42), and a mark swinging round straight behind (one side said throughout, the other once clearly
across). The desktop scene with both channel marks and the guide box (`aifix-ph4-desktop-markers.png`) lays out as
before.

## 3. The egg on a phone

**Causes.** The stick steered through the swimming curve: a push 60% of the way to the side turned the alevin at a
third of a held key's rate (22 degrees in half a second against 62), and a push to the side within 115 degrees of up
also crawled it forward, which the sculpin notices. The pocket had only the guide's line; nothing said whether the
alevin lay where the sim's cover rule (`stoneCover`, `alevin.sculpinCover`) hides it from the sculpin.

**Changed.**

- **Turning** (`touchPad.ts` `readStick(…, egg)`, `TouchPad.egg` set by App each frame, tuning `TOUCH.eggTurnFull`,
  `eggForwardArc`): in the egg the stick's turn is linear and full from about 60% of a push to the side; it crawls only
  for a push within 40 degrees of up. Measured in the built game, half a second of push: 60% push 22 → 61 degrees, full
  push 61 → 64 degrees, crawl 0.09-0.17 → 0 units. Keys, the gamepad and every other stage are unchanged.
- **The pocket** (`src/ui/eggWay.ts`, tuning `EGG_WAY`): a chip by the yolk ring, "still water: crawl out (push the
  stick up)" while the alevin lies in the still water, "in moving water" once out; and a green "moving water" ring on the
  nearest spot just outside the pocket that it can crawl to.
- **The sculpin:** a chip "in the open: crawl to a stone (push the stick up)" with a green "big stone" ring on the side
  of the nearest stone facing the alevin, and "against a stone: keep still" once the cover rule hides it there.
- Captions `egg.cue.pocketOut`, `egg.cue.stoneSafe`, `egg.cue.stoneOpen` (HUD words, `device` in `claims.json`, listed
  as not recorded in the recording script, regenerated); the guide's pocket and sculpin steps cover them. On a computer
  too (the chips and rings; keys in place of the stick).

**Before / after:** `aifix-ph4-egg-pocket.png`, `aifix-ph4-egg-sculpin-open.png`, `aifix-ph4-egg-sculpin-stone.png`.

## 4. Details and stage cards on a phone

**Causes.** On a short touch screen the Details rows were placed at the guide box's own spot (both `top: 96px` in
`touch.css`); the objective was right-aligned text with only a shadow, ending 19 px from the i button. On a stage card
the objective came after the carried line, the place, the year and its link, so at 360 px it began at y 249 and ran
under the pinned Continue row (from y 309); the journal chip sat over the carried line; and "More below" was left out on
pages with a pinned row.

**Changed** (`touch.css`, `styles.css`, `screens/screen.ts`):

- While Details is open on a short touch screen its rows take the guide box's place on a dark panel (the guide comes
  back when Details closes), and the journal chip waits; the objective is boxed, left-aligned, 136 px clear of the right
  edge.
- On a short window a stage card shows what to do right after the place line (then the year, the carried line, the
  map), with tighter spacing; the journal chip waits while a card or menu is up; "More below" shows in the pinned row
  while the card scrolls on.

**Before / after:** `aifix-ph4-details-863x360.png`; `aifix-ph4-card-863x360.png` and `-844x390.png` (objective
y 249-348 under the button → y 133-221, above it; chip hidden; "More below" shown).

## How a player perceives each change

- On a phone, the fish's ring keeps clear of the guide box, the caption, the name line and the controls; the picture
  eases aside when they would cover it.
- At the foot of the rapids the camera no longer fills the screen with the inside of a boulder.
- A char (or any hunter) right in front of the fish leaves a clear hole where the fish is.
- In the plunge pool, a green "falls · leap" mark points to the white water when it is behind or under the buttons.
- An arrow to something behind says the same "turn left" or "turn right" while the fish turns, instead of swapping.
- Two warning marks with clocks no longer write their labels over each other.
- No mark sits up in the name line's row.
- In the egg, a part push of the stick to the side turns the alevin as fast as a held key, without crawling it.
- In the still-water pocket a chip says "crawl out" and a green ring shows where the water moves.
- With a sculpin about, a chip says whether the alevin is in the open or against a stone, and a ring marks the nearest
  stone.
- Details on a phone shows its rows on a panel where the guide box was, and the objective in its own box.
- A stage card on a phone shows what to do above the Continue button, with no journal chip over it.

## For the owner

- **A Field guide sibling replays the whole nest.** On Field guide a sibling that restarts the egg after a death there
  plays a first life's full two-minute nest (the shorter nest is Wild only: `alevin.siblingShortNest.fieldGuide` 0, your
  call of 11 Dec). In this playtest three Field guide fish and about five minutes went into the nest before the lake.
  Setting it to 1 gives Field guide siblings the shorter nest too; not changed here.
- The framing shift only applies to touch screens up to 520 px tall; a desktop or tablet frames as before.

## Left alone

- The estuary's way to the sea, the "against the bank" chips, the home-river bear wait, Enter on the death screen, the
  deep char's line, the falls' caption timing and sea food counting: another session.
- The `more` chips' tap size and the guide's opened box covering a third of the screen (smaller things in the report).
