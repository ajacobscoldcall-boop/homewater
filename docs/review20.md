# Review 20: the round-8 streams where they meet

A reader who did not write them looked at the five pieces merged on the dev branch since e5f378a: the fish and animal
skin of the photographic look (ed4c7e9, `docs/look3.md`), the guide, captions and polish (05494a4,
`docs/aiplay/fixes-guide8.md`), the home river (329a06d, `docs/aiplay/fixes-river8.md`), the marks
(`docs/aiplay/fixes-marks8.md`) and the camera (f83e902, `docs/aiplay/fixes-camera8b.md`). They were written in
parallel and merged by keeping both sides, so the reading went hardest where they meet: the river's bear lines against
the marks' out-of-reach and go marks, the guide's caption queue against the river's widened `SUPERSEDES`, the camera's
look ahead against the marks' words from the fish's heading, spoken directions against those words, Documentary view,
touch, the V key, photo mode, the title's download and determinism.

Found by reading the seams, by probes in Vitest (the real `CameraRig` and the marks' drawing path from
`tests/unit/marksScreen.ts` beside a real World), and in the built game (Chromium, software GL). Tests:
`tests/unit/review20.test.ts` (9). No save change; no determinism hash moved (`src/sim` gained only pure read-only
views used by the HUD: `riverWaitView` and `bearOutOfReach` now also check the swipe's reach, `lakeSwipeReaches` is new).

## Fixed

### 1. "Out of its reach here: hold your place" said of a fish the swipe could reach

**What a player saw.** Pressed against the falling water at the foot of the falls (the plunge pool's white water,
where a fish lands after a missed leap) while the bear on the lip warned, the calm chip by the rings said "out of its
reach here: hold your place (S)", and just over the lip the line became "A bear again, but out of its reach here: hold
your place until it swipes". The fish was well inside the swipe.

**Cause.** The river round's "out of reach" view (`riverWaitView`, behind `bearWay` 'clear' and `holdChipId`) meant
"no out-of-reach mark", not "out of reach": it returned the bear whenever `bearEscapeView` found no spot. Within half a
unit of the falls' face `openWay` treats every way out as crossing the rock step, so `escapeFrom` finds nothing there,
and "no spot to swim to" read as "nothing to fear". A probe over 20 lives (every river bear, a grid of spots inside its
swipe): 120 of 3,234 such spots were called out of reach, all at the lip bear. The lake's version had the same shape
(`return.lake.bearGo` 0 would have made every lake warning "out of reach").

**Fix.** `riverWaitView` returns nothing while the swipe would reach the fish now or a second on along its way (as
`bearEscapeView` reckons it), and the lake's check asks `lakeSwipeReaches` the same. Probe after: 0 of 3,234. At the
face the lip bear's own line shows ("…drop deep into the pool and keep still until it has swiped"), with no hold chip.

**How a player perceives it.** In a bear's reach with nowhere marked to go, nothing tells the fish to sit still: the
lip bear's line says to drop deep into the pool.

**Left.** `openWay` still finds no way out within 0.5 u of the face (no out-of-reach mark there); changing it changes
the sim's warning lengths, so it is for a sim round (the line now says the right thing).

### 2. A bear's new way out waited behind its old line

**What a player saw.** A bear warned while the fish was out of its reach ("…its swipe can't reach you here: hold your
place"), the fish swam on up into the swipe, and the river round's re-said line ("A bear again. Swim out of its reach
(marked)…", play.ts `bearWayAgain`) never showed: it waited behind the line on screen, a warning that a warning does
not cut (with a line waiting it stays about 4-5 s), and was dropped as stale after the 2.5 s a warning may wait. The
old line stayed up, saying hold your place, through the swipe.

**Cause.** `LINE_VARIANTS` gave each variant what its base line supersedes, but no bear line superseded another bear
line: `return.bearAgain.swim` did not supersede `return.bearAgain.clear`, nor `return.bear.*` the others.

**Fix.** One river bear's lines (`return.bear`, `bearAgain`, `bearLowFat` and their `.swim`/`.clear`), the lip
bear's (`.swim`, `.drift`) and the lake bear's (`.clear`) each replace their family's others (`captionConfig.ts`).

**How a player perceives it.** When the way out changes, the line on screen changes at once.

### 3. Read aloud, the marks were said where the screen put them, against their words

**What a player heard.** With Read captions aloud on, a bear's green "out of reach" or "go now" ring that said
"ahead" was read as "Out of reach to your left", and one that said "turn left (A)" as "…ahead"; one marked "turn left"
was read "behind you".

**Cause.** The marks round moved the marks' words to the fish's own heading (`MarkWords`, `MARK_FRAME`), and left the
spoken directions on the screen (`whereOnScreen`), noting it for the owner. The camera round's look ahead narrowed the
gap but the chase camera still sits beside the fish, so a near mark ahead is drawn in the left or right third of the
screen. Through the real chase camera at every river bear (2 difficulties, 8 seeds, 3 bears, 3 lanes, 69,607 frames
with a mark): the spoken side was against the drawn words in 13,488 frames (19%).

**Fix.** `FishWhere` (`src/app/directionVoice.ts`) says where a place lies from the fish's heading with the marks' own
reading and its kept bands (`readFromFish`, now shared with `MarkWords` in `src/ui/vitals.ts`), per cue, and the
screen's side only nearer than the marks' turn words reach. `directionCues` uses it for every place it says (hunters,
openings, the bear's and the falls' marks, the weeds, the track, home, downstream, food) when PlayHud gives it one.
Same probe after: 0 frames against.

**How a player perceives it.** Read aloud, "ahead", "to your left", "to your right" and "behind you" now say what the
mark's own words say.

### 4. The Field guide's count stood still after a waiting step

**What a player saw.** A sibling resumed at the river mouth gets "FIELD GUIDE · STEP 1 OF 5: Swim on up the home
river…" (the practice ledge's step, showing its waiting words). Swimming on past the ledge without trying it, the next
step read "STEP 1 OF 4": the number stayed and the total shrank.

**Cause.** The guide round counts only steps whose own words were shown; the river round's waiting words, shown under
that step's number, did not count, so the step was "passed over unseen".

**Fix.** A step whose waiting words were on screen counts as seen (`advanceGuide`, `visibleNow`). Same case after:
"STEP 2 OF 5".

**How a player perceives it.** The guide's number goes up by one each time.

### 5. Photo mode hid fellow migrants from the picture

**What a player saw.** In photo mode, a migrant between the photo camera and the player's fish vanished from the
picture (and from the saved PNG).

**Cause.** The camera round's veil (`lensVeil.ts`) hides migrants across the line of sight from `this.camera`, which
in photo mode is the photo camera; plants and hunters at the lens are left whole in photo mode, migrants were not.

**Fix.** `migrantVeilOn` (third-person play camera, not photo mode, not the egg).

**How a player perceives it.** A photo framed through a group of migrants keeps them.

### 6. The title's download past its budget

**What a player perceives.** The load budget (`tests/smoke/load.spec.ts`, 495 KB gzipped of JavaScript before the
title can show) guards how fast the game opens; the merged round put it at 496.35 KB (each stream alone was under).

**Fix.** The grounds' scavengers (gulls, the eagle, carcasses: `src/render/scavengers.ts`) load as their own file
with the first stage built, as the fish shadows do (`Renderer.loadScavengers`; until then, or if the file can't be
fetched, the grounds have none). Initial JavaScript 493.75 KB with this review's changes. Checked in the built game:
on the grounds the layer is loaded and in the scene with its meshes (15 drawn in a typical run).

**How a player perceives it.** The title opens no slower than the budget allows; the grounds look as before.

### 7. Two marks tests that no longer held after the camera merge

`tests/unit/aifixMarks8.test.ts` failed on the merged branch: test 3 (the lake's food, Field guide: the old screen
words now fed 41 bites, the new words 38) and test 5 (the merganser: both readings taken once in 24). The camera
round's look ahead put what is ahead of the fish near the middle of the screen, which is what the old screen-side words
assumed. The tests now check what still holds (no more than a tenth fewer bites, more on Wild, the growth floor; the
way-past mark no worse) and say why; checklist item 1254 is reworded.

## Checked, no change

- **Determinism:** `tests/unit/determinism.test.ts` passes on the merged branch with the fixes, and its switched-off
  cases (the river round's `return.bearLateReach`, `practiceHints`, `lureEachSay`) hash as before.
- **The river's bear lines and the marks' words:** at the moment a bear line is chosen the out-of-reach view and the
  kept mark (`EscapeHold`) agree (a new warning starts the hold afresh); "(marked)" lines have Documentary versions
  (`.swim.doc`, `lipBear.drift.doc` and the others); the `.clear` lines name no mark.
- **The caption queue's `hold` and requeue window:** they touch only `estuary.ready` and non-warning lines cut by a
  warning; bear lines are warnings and are not requeued; the river's widening runs after every `SUPERSEDES` entry.
- **The merganser's way-past mark and the smolt guide:** the split step and the merganser have no step in common;
  the way-past mark has its Documentary light (`pass` in `DOC_SAFE_OPENINGS`), its spoken name and its sound.
- **The V key:** documented in `docs/STAGES.md`, `docs/DESIGN.md`, README and How to play; a key repeat no longer
  cycles; typing V in a text field does nothing (the input ignores keys in inputs).
- **The fish skin:** natural look and Low/Medium unchanged (`tests/unit/look3.test.ts`).
- **Return objectives from a checkpoint:** none names a mark, so Documentary view needs no other words.

## Left

- `openWay` and the falls' face (above, finding 1).
- `bearWayAgain` says `return.bearAgain` variants also just over the lip, where the sim's line is `lipBearAbove`.
- Read aloud, `SPEECH.repeatGapFor` has no entry for the lip bear's lines (as before this round), so its second
  warning within 20 s is not read again.
- In photo mode a smolt school-mate right at the photo camera is still not drawn (`LENS.mates`, from an earlier round).
- Holding V on the pause menu changes the view behind it (as tapping it did before).

Owner checklist 1300-1305.
