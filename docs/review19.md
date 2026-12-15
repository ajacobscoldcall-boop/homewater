# Review 19: the leftovers after review 18, fish shadows and the photographic look's second round

A reader who did not write them looked at the three rounds of 15 Dec (commits a06b3ca..b978fa7) where they meet the
game and each other: the leftovers after review 18 (f048aa3), the fish shadows on the bed (dd6ba07) and the
photographic look's second round with photo plants, bed patches and algae (6b6106a). Found by reading the seams and by
playing the built game in Chromium (software GL) with Playwright: every stage at Low, Medium and High, both looks, the
look switched in Settings in play, the lazy files blocked, Running dry, photo mode, Documentary view, and the stage
trips for memory.

Tests: `tests/unit/review19.test.ts`. Shots: `PW_PORT=<port> node tests/smoke/review19-shots.mjs docs/gallery`
(saved as `docs/gallery/review19-*.png`). Nothing in `src/sim` changed: no save change, no determinism hash moved.

## Fixed

### 1. Documentary view still sent players to marks it does not draw

**What a player saw.** With Documentary view on, the lake's stage card and the objective in the corner said "from a
merganser, go to the deep water mark and dive"; the smolt run's said "Each hunter's mark says what to do". At the smolt
run's split the line said "Steer by the marks" (the full line: "each is marked, with the way to turn"), and as a female
on the grounds the line and the Field guide's first step said "Two places to dig are marked" / "Choose a marked site".
The view draws no marks; the deep water has a soft green light, the hunters a shadow or a pale flash, the two redd sites
only faint rings on the bed.

**Cause.** The Documentary round gave doc words to captions and steps that matched "(marked)", "the HOME mark" and the
like; the stage objectives had no doc version at all, and "each is marked", "by the marks" and "a marked site" did not
match its pattern (its test covered neither the objectives nor the spawning steps).

**Fix.** `OBJECTIVE_DOC_TEXT` in `src/ui/text.ts` (fry, smolt), read by `OBJECTIVES` and `objectiveSaid` while the view
is on; captions `smolt.split.doc` and `spawn.reddChoice.doc` (tagged in `claims.json`, under the 115-character limit
like the short lines they stand for); `docText` on the female's redd-site step. Recording script regenerated. The new
test checks every objective, every in-play caption and every guide step (spawning roles too) with a broader pattern.

**How a player perceives it.** In Documentary view the cards, the corner objective, the split's line and the redd-site
step name what is on screen (the soft green light, the birds' shadows, the pale flash, the faint rings).
Shots: `review19-fry-card-doc.png`, `review19-smolt-card-doc.png`, `review19-smolt-split-doc.png`,
`review19-redd-doc.png` (and the same with `-plain` for the marks view, unchanged).

### 2. The crowd's redds hid the shadows of the fish over them

**What a player saw.** On the spawning grounds the other females guard their redds, hovering just over them, and had
no shadow there, while every fish elsewhere on the bed had one; in a big run most of the crowd is over a redd.

**Cause.** A crowd redd is a see-through patch on the bed (its pale rim at 0.9 alpha, no depth write). The fish shadows
draw at `renderOrder` -1, so the redds (0) were drawn after them and painted their rim over the shade.

**Fix.** The crowd's redds draw before the shadows (`CROWD_FX.reddOrder` -2, returned by `CrowdLayer.make` and set by
the Renderer). Render only.

**How a player perceives it.** Spawners holding over their redds now cast their shadow on the redd's pale gravel like
any fish. Shot: `review19-redd-shadows.png` (the same frozen frame of a big run, before above, after below).

### 3. Fish shadows switched on all at once at first light

**What a player saw.** Swimming the smolt run from the dark river into the estuary's first light, the school's
shadows on the sand appeared together in one step: measured at High, 0 shadows at x 218 and 13 at x 224, the nearest
at 0.23 darkness. A shower moving the sun's share across the same light could switch them on and off.

**Cause.** Below `FISH_SHADOW.minLight` (0.36) none is drawn; above it each was drawn at its full share of the light,
about a quarter darkness at the threshold.

**Fix.** The shadows come in over `FISH_SHADOW.lightFade` (0.12) more light (`shadowShape`); daylight scenes are as
before (light 0.5 and above is unchanged within 1%). Now the same swim goes 0 at x 224, 6 faint (0.08) at 230, 0.16 at
236, 0.23 at 242.

**How a player perceives it.** At first light in the estuary the school's shadows grow on the sand as the light comes,
instead of popping in. (Checked by the numbers above; a still shot does not show a pop, so there is no picture.)

### 4. Without the plant pictures, the photographic look's weeds were broken fragments

**What a player saw.** In the photographic look, until the plant atlas arrives (a moment on a slow line) or for good if
it can't be fetched, the lake's weed bed and the bank grass drew as thin, broken, dotted slivers floating apart: not
"plain tapering blades" as the code and the owner's checklist (item 1172) say.

**Cause.** The stand-in blade was measured across the card by the atlas's own across (the leaf's place in its cutout),
centred on 0.5; most leaves sit off the middle of their cutout, so the blade fell partly or wholly outside its card.

**Fix.** Each card carries its own across (0 at one edge, 1 at the other) in `aLeaf.z`, which only the stand-in reads,
and the stand-in fills `PLANT_LOOK.standIn.base` of the card at the root, tapering by `taper` (`extrasConfig.ts`). The
photo cutouts are drawn as before.

**How a player perceives it.** If the plant pictures are late or missing, the weeds are whole green leaves of the
leaf's own outline, swaying as before. Shots: `review19-plants-standin-before.png`, `-after.png` (the atlas blocked).

### 5. Documentary view: the stuck chip at the falls was worked out afresh

**What a player saw (by reading the code).** Review 18 made the stuck chip in the plunge pool turn toward the mark as
shown, so it never names the side channel's turn while "leap here" shows. In Documentary view the chip still shows (the
Documentary round turned it on there) but was given no mark, so it worked the pool's way out afresh and could name the
side channel's turn beside the soft light on the leap spot.

**Fix.** `screens/play.ts` passes `FallsWay.shown()` to the chip in both views; in Documentary view `docWays` has just
worked it out for its light that frame.

**How a player perceives it.** In Documentary view the stuck chip at the falls names the turn toward the soft light.
Not confirmed on screen: the moment (stalled against the pool's bank within the mark's hold after setting off) was not
reproduced in the built game; the rule is review 18's, tested in `leftovers18.test.ts`.

## Checked, no change

- **Shadows by stage:** none in the egg and at sea (`count` 0 every frame), none in the smolt run's night, present in
  the lake, the river, the lake crossing, Running dry and the grounds. A stranded fish in Running dry keeps one under it
  on its side. Stage changes leave none behind (laid afresh each frame; nothing drawn while a card holds the stage).
- **Memory over stage trips:** 12 trips each between the return and the grounds, and between the fry and the grounds
  in the photographic look on High: `renderer.info.memory` geometries 57-79 and textures 7-8 (natural), textures 31-37
  (photographic), varying with what is on screen, not growing trip after trip.
- **The look switched in play:** Settings, Graphics, Look from the pause menu on the grounds, three times: the stage is
  rebuilt behind the pause menu with the photo plants (or without), shadows drawn throughout, no error.
- **Quality switched in play:** shadow counts follow the preset live (Low 8, Medium 28, High 40).
- **Lazy files failing:** with `fishShadows` blocked the game plays with no shadows and no page error; with `extras`
  blocked the first stage card holds for its 180 frames, then the stage builds without the extras and plays; with the
  plant and bed atlases blocked the bed patches stay out (the plants: finding 4).
- **"Loading…" on menu buttons:** cleared on success and on failure (before the "could not be loaded" screen); a button
  left behind when the player moves on is disconnected and never seen again; nothing found that leaves it stuck.
- **Setup memory:** damaged Custom values (strings, NaN, infinities, arrays, null, objects) read as average or the
  nearest quarter step from -2 to 2 (test).
- **Lake chips read aloud:** only in the fry (`lakeChip` is null elsewhere), at most every 2 s and the same words not
  within 20 s; never over a speaking warning (directions wait for the line speaking). As before, no spoken directions
  in Documentary view.
- **The title's download:** 489.9 KB gzipped of 495 (489.6 before this review).

## Left

- **The extras file retried every frame while it fails** (62 failed requests and console errors in one held card), and
  the card's hold is counted in frames (14.7 s under software GL against about 3 s at 60 fps). Not seen by a player:
  the card's button plays at once. A time-based wait and a retry a second would be tidier.
- **Algae above a falling waterline (Running dry, photographic look):** the film is drawn only below the water's level,
  so stones the falling creek lays bare lose their algae at once. Not checked on screen.
- **The carcass at the end of a life:** the end sequence's own contact shade and the fish shadow both lie under the
  carcass. The harness could not hold the end sequence on screen (it runs fast under automation), so not judged.
- **A black wedge in the estuary:** in one of two builds' runs a solid black polygon (a log or bank seen against the
  dawn water) showed briefly at x 228-240; it appeared in the build before this review too and was not reproduced on
  demand.
