# Fixes after the seventh AI playtests: arrows, the river bear's words, the egg (13 Dec)

From `docs/aiplay/firsttimer7.md` (a Field guide newcomer on a desktop keyboard) and `docs/aiplay/wildgamer7.md` (a Wild
female). The spawning grounds' items of the Wild report are in `docs/aiplay/fixes-wild7.md` (another session). Shots:
`docs/gallery/aifix-ft7-*.png` (before left, after right), with every mark's words and drawn direction in
`docs/gallery/aifix-ft7-log.txt` (`BEFORE=<port> AFTER=<port> node tests/smoke/aifix-ft7-shots.mjs docs/gallery`).
Tests: `tests/unit/aifixFt7.test.ts`. Nothing saved changes, nothing in `src/sim` changed, no determinism hash moved.

## How a player perceives each change

- **Edge arrows** are narrow pointers that point one way, the way their words say.
- **The river bear's line** says what to press (let go of every key and drift back), and doing it works.
- **The egg's guide box** stays up between dangers with what to do meanwhile.
- **Swim-up and the pocket** each have one order on screen: no "sink deeper" caption or turn chip beside them.
- **The silt chip** keeps one way to go (higher or lower) and, at the right height, says to crawl round to the stream.

## 1. Edge arrows against their words

**Seen.** "falls · leap · turn left (A)" at the top right with its arrow pointing right; "best gravel · busy · turn
right (D)" with its arrow pointing left (first-timer shot 15); "LURE · ON YOUR LEFT" with a right-pointing arrow;
"TRACK · TURN RIGHT (D)" pointing up-left (Wild shot 12); the TRACK words flipping left and right.

**Cause.** The numbers always agreed: the phone round's rule (`MarkWords` leans each edge arrow toward the side its
words name) held in every check made here, with no disagreement: about 15,000 edge arrows with turn words from the real marks
through the real play camera at the coast and on the grounds (a unit probe), about 2,400 read from the built game's
page every frame, and 168 read between turns under Playwright's fake clock as the AI harness runs, in the build the
playtests used. What disagreed was the picture: the arrow was a 22 × 20 px
triangle, nearly equilateral (tip 58°, base angles 61°), so it looks the same turned a third of the way round. An arrow
leaned up and to the right at 60° (as MarkWords leans a "turn right" arrow near the middle of the top edge) has an
upright edge on its right and a corner on its left, and reads as pointing left: exactly shot 15. Shot `aifix-ft7-glyph`
shows the game's own marker at that angle in each build.

**Change.** `.threat .arrow` is a narrow pointer, 14 × 24 px (tip 32°; food and sightings 10 × 17, high-contrast
markers 18 × 30), so it has one obvious tip (`styles.css`). Two holes found on the way are closed too: a point in the
camera's own plane projected to infinity gave NaN places and angles, which the browser drew as the arrow's last place
and rotation under fresh words (`placeOnScreen` now takes it as straight behind); and a last pass right before drawing
(`agreeDrawn` in `vitals.ts`, called in `screens/play.ts` after the layout) leans every edge arrow with turn words
toward the side they name, whatever changed it after the words were written.

**Checks.** `aifixFt7.test.ts` 1: the real marks (threats and the return's track) through the real `CameraRig` and a
three.js camera like the Renderer's, laid out round the desktop HUD's boxes as drawn, six lives at the coast and on the
grounds with a swinging player: every edge arrow with turn words agrees (over 2,000 checked); the infinity case; the
three reported cases put through the last pass; and the arrow's tip angle under 40° for every arrow style.

**Left.** The TRACK words still change side when the side-on chase camera swings across the fish's line (the words
follow the screen, held within ±60° of straight up or down); words from the fish's own heading would need the marks'
world places in `MarkWords`. "food · dive (C)" at the top of the screen with the fish nose down: dive and rise follow
the world's depth, not the screen. Both listed for the owner.

## 2. The river bear's "drop back"

**Seen.** "A bear, and your fat is low: drop back out of its reach until it swipes" and "Wait below until it swipes"
named no key. The only backward-sounding key is S, "Ease off (hold against the current)": holding it kept the fish in
reach (Harrow, Wild) or turned the fish (first-timer).

**Change.** The river bear lines (`return.bear`, its short line, `return.bearAgain`, `return.bearLowFat` and their
Documentary lines) say to let go of every key and drift back out of its reach (marked), as the out-of-reach mark's
drift label already did; the lake's bear (no current to drift on) is unchanged.

**Check.** Literal player, 0.8 s late, every river bear below the falls at three lanes, swimming up into the warning or
lying just below it (`aifixFt7.test.ts` 2), taken by the bear: Field guide holding S 11 of 144, letting go 4 of 144;
Wild holding S 48 of 144, letting go 4 of 144.

## 3. The egg: one order at a time

- **The pocket.** "The current is working you loose … sink deeper (C)" is held back and taken off the screen while
  the pocket forms, lies still and clears (`heldBack` in `captionConfig.ts`, the withdraw in `screens/play.ts`), beside
  the guide's "Crawl (W) out".
- **Swim-up.** Once the yolk is ready the same line is held back, and the flow chip ("turn right (D)") gives way to
  the guide's "Now swim straight up" even in a surge (`FlowCueWatch`). Rising alone, turned side-on, got every alevin
  out (51 of 51 in a probe, both difficulties; 24 in the test); waiting as the old lines said lost all 51 to the yolk.
- **Between dangers.** The guide box no longer vanishes while the next danger's step waits for its warning: an egg
  step with `when` has `waiting` words, "Keep facing upstream and stay low (C) while the yolk feeds you. The guide will
  say when something comes." with the facing line (`GuideStep.waiting`, `EGG_WAIT` in `tutorial.ts`; read aloud under
  its own key, so the step it waits for is read when it comes). In a first life on Field guide the box is hidden under
  2% of the egg's frames, only as steps hand over.
- **The silt chip.** The silt's gap keeps its stone until another is clearly nearer (`WAY_CUES.gapSwitch` 0.7), and
  "go higher" / "go lower" hold until the alevin is well within the gap's height (`heightKeep`); "still water here"
  became "still water: crawl (W) round the stone to its stream". Higher/lower swaps in the test's silt crawl: 8 → 4.

## Load budget

The dev branch's title file stood at 494.97 KB gzipped against a budget of 495 KB (`tests/smoke/load.spec.ts`); this
round took it to 495.6. The field journal's page and the claims it shows now load when the journal is first opened
(`src/ui/journalPage.ts`, prefetched with the other menus three seconds after the title; unlocking stays in
`src/ui/journal.ts`): 493.1 KB. The journal opens as before from the title, the pause menu and J in play; Esc while it
loads closes it instead of letting it come up later. Merged with review 17, which moved the setup page out too: 491.8 KB.

## For the owner

- Edge-arrow words follow the screen, not the fish's heading (TRACK flips as the chase camera swings).
- Dive and rise words follow world depth, which can sit at the top of the screen when the fish is nose down.
- Not in this round's scope: the river camera in front of the fish, the merganser cues' contradictions, setup
  resetting the difficulty, lake feeding readability, the ocean's length.
