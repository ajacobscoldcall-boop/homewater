# A phone held sideways after the AI phone playtest (11 Dec)

`docs/aiplay/phone.md` played a Field guide life on a Pixel 7 held sideways (863x360, touch only). This is what changed
for its layout, menu and marker problems: ranked item 1 (the HUD on the fish, the thumbs on the world), item 5 (menus
on a short screen) and three bugs (the pause menu left scrolled, no sign of a picture taken, the nets' GAP/NET ring).
The lake's merganser directions, the burst's energy cost and difficulty (items 2-4) are for other sessions and are not
touched here. Owner checklist: 540-553 in `docs/milestones/M1.md`.

Nothing saved changes and the simulation is unchanged (no determinism hash moved): all of it is UI, CSS and text
layout. Where a change also shows on a computer, it says so.

How it was checked: `tests/smoke/aifix-phone-shots.mjs` drives the built game by touch at 844x390, 915x412, 863x360 and
1024x768 (title, setup, a death screen, the pause menu after Settings, the journal from there, and play on a phone: the
egg and fry with the guide, Large captions, the sea's markers and map, the nets, the smolt run's markers, photo mode),
once against the old build and once against the new, and logs where each box sits. The pairs are
`docs/gallery/aifix-phone-01…15-*.png` (before left, after right; the two builds found different lineages, so fish
and nets are not in the same places).

## 1. The HUD on the fish, the thumbs on the world

**Reproduced** (old build, 863x360): the guide box ran to x 413 of 863 and down to y 228 on the lake-days step (the
stick's ring starts at y 210); the alevin sits at about x 431. At sea "thin food" sat under the caption and "thick
food" ran into "seal passing"; on the smolt run a BIRD arrow sat on the caption; on the return the TRACK arrow sat
under the journal chip; the ocean map opened at y 64-285 on the right, under Rise and Burst (shots 07, 08, 10, 11, 14).

**Changed:**

- **The guide box** (touch, windows under 520 px tall; `touch.css`, `tutorial.ts`): `min(330px, 38%)` wide (was
  `min(400px, 46%)`), so it ends at x 344 on the Pixel 7, left of the fish in the middle. A step shows its first three
  lines (two when a progress line shows), cut with "…", and a **more** button in the box's head opens the whole step
  (**less** folds it); a new step starts folded. The head drops "Field guide ·" to make room ("Step 6 of 8"). The box
  now ends at y 193 at most, above the stick's ring (shot 08). On a computer and a tablet nothing is cut and the button
  never shows.
- **Markers keep off the controls and the HUD** (touch; `src/ui/markerLayout.ts` `layoutMarkers`, wired in
  `screens/play.ts`, tuning `MARKER_LAYOUT` in `hudConfig.ts`): every marker's ring (or arrow) and label are measured as
  rectangles and kept off the boxes of the stick, Rise, Dive, Burst, Act, Pass, Details, Pause, the name line, the
  rings and their chips, the caption, the objective, the details panel, the ocean map, the journal chip and the guide
  box (`touchKeepOut`, read from the page four times a second, since a measure forces a layout). A marker under one
  moves to the nearest side of it that is clear and inside the window; an edge arrow would rather slide along its edge.
  A ring that had to leave its target becomes an arrow pointing back at it. Off touch the guide box is kept clear as
  before (`clearOfGuide`).
- **Labels never run into each other** (every screen, so on a computer too): an edge arrow too close to another steps
  along its edge by its own width; a ring stays on its target and puts its label above it, or flips the other's label
  above, or, if only the label is in the way, leaves it out. "thick foodseal passing" is two labels now (shot 10).
- **The ocean map** (touch, short windows): at the top right, left of Details and Pause (`right: 124px`), 230 px wide,
  ending at y 178, clear of Act, Rise and Burst; while it shows, the name line steps aside and the journal chip sits at
  the top left in its place (shot 11). The test that the chip keeps clear of the map still passes.
- **Captions on touch** (short windows): up to `100% - 400px` wide between the stick and the buttons (was
  `100% - 480px`), so a Large caption takes fewer lines and its top stays under the fish (y 241 on the Pixel 7, was
  212; shot 09). The fish itself isn't moved: a camera shift was considered and left out, since the narrower guide box
  already clears it.

## 2. Menus on a short screen

**Reproduced** at 844x390 (shots 01-06): the title's menu went to y 702 (half below the fold, nothing said so); the
setup page's pinned row was 108 px tall, over the cards; the death screen's name field sat under Accept (field
y 328-370, row y 312-390); after Back from Settings the pause menu stayed scrolled (Resume at y −9) and the journal
opened from there with its heading at y −27.

**Changed:**

- **A new screen starts at its top** (`screens/screen.ts`): `showScreen` keys the screen by its first element's id and
  class (`screenKey`); a different screen resets `#screen`'s scroll, the same screen redrawn (a choice on setup, a tab
  in Settings or the journal) keeps it. This was the pause-menu bug and the journal's cut heading (shots 05, 06).
  On a computer too.
- **"More below"** (`screens/screen.ts` `moreBelow`, `styles.css`): on windows under 520 px tall, a small pill at the
  bottom while a menu scrolls on past it; not on pages whose buttons are pinned at the bottom (they show there is more
  by themselves). Not a control (aria-hidden, no pointer events).
- **The title** (windows under 520 px tall and at least 640 wide): the name and the blurb on the left, the menu on the
  right, two choices to a row for Field journal | Settings and About | How to play, the sub-lines left out except
  Continue's; it fits 863x360 with a save to continue (shots 01, 02). The name block is now its own element
  (`.title-head`, same look on a computer).
- **Pinned button rows** (short windows): one thin line, 52 px instead of 108; setup's summary sits beside Back and
  Next instead of under them (shot 03).
- **Naming** (every screen): the "Or type a name" field is in the pinned row with Accept and Another name, so the row
  can't cover it (shot 04). On a computer the field now sits beside the buttons instead of on its own line above.
- **The pause menu** (short windows): tighter, so all five choices show at 863x360.
- `#screen`'s top and bottom padding is 16 px on short windows (was 24).

## 3. Bugs

- **Back from Settings left the pause menu scrolled:** fixed by the scroll reset above; `tests/smoke/touch.spec.ts`
  scrolls Settings to its end, goes Back and checks the pause menu's scroll is 0 and Resume is on screen, then that the
  journal's heading is on screen.
- **Photo mode gave no sign of a picture taken** (`photoMode.ts`, `photoMode.css`, `PHOTO.takenFlash`/`savedNote` in
  `photoConfig.ts`): a 320 ms white flash (opacity only; none with Reduced motion) and a "Picture saved" note at the
  top for 2.2 s, whether the options panel is open or folded (shot 15). On a computer too.
- **The return's GAP/NET ring read as a status** (`markerLayout.ts` `NetGapPointer`, `NET_GAP` in `hudConfig.ts`;
  `returnMarkers` in `vitals.ts` now takes its result; `netAhead` in `return.ts` is only read). A green **GAP** ring
  sits on a gap in the next net line upstream (the gap's middle, at the fish's depth), as an arrow at the edge when it
  is out of view. The gap chosen is the one nearest where the fish would cross the line, and it is kept until another
  is nearer by 40% and by 2 u (hysteresis), so turning about doesn't make it jump. A hot red **NET** ring shows only
  where the fish's way meets mesh within 5 u, and stays 0.8 s after, so it doesn't flicker. With no line within
  `return.netWarnDistance` nothing shows (shots 12, 13). On a computer too; it replaces item 517's ring.

## Left alone

- Camera aim with the guide box up: the narrower box clears the fish at the phone sizes tried, so the camera was not
  touched.
- The pause menu's controls line still goes a little below the fold at 360 px tall ("More below" says so).
- The keyboard list on the Controls tab on a phone, the lake lesson repeating, photo mode's hint before Options
  (report item 7) and the merganser, burst and difficulty items (2-4): not in this task.
- Contrast markers (Readability) are a little bigger than `MARKER_LAYOUT` assumes, so their labels may still touch.

## Tests

- `tests/unit/aifixPhone.test.ts`: markers off every box of the playtest's phone HUD, a ring under Burst turned into an
  arrow pointing back, rings clear of every box left alone, nothing moved on a desktop without a clash, "thick food"
  and "seal passing" stepped apart on the top edge, two rings side by side with a label put above; `NetGapPointer`
  (nearest gap, kept while turning, moved when clearly nearer, the next line after passing one, none out of range, the
  mesh warning only close and held); `screenKey` and `moreBelow`.
- `tests/unit/aifixReturn.test.ts`: the nets case rewritten for the gap and mesh rings.
- `tests/smoke/touch.spec.ts`: a new test at 844x390, 915x412 and 1024x768: the title's choices all on screen; setup's
  pinned row at most 60 px tall on a short screen and a card scrolled clear of it; a death screen's name field and
  Accept not covered; the pause menu at its top after Settings; the journal's heading on screen. It fails on the old
  build (the title, first).
