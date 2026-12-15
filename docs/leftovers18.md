# Leftovers after review 18

The small things reviews 16, 17 and 18 (and the first-timer's round seven write-up) left open that a player would
notice, fixed without changing a rule. Each item: what was wrong, what changed, how it was checked, and one line on
how a player perceives it. What was skipped, and why, is at the end.

Nothing saved changes shape (the setup memory is per browser, in localStorage, not the save) and nothing in `src/sim`
changed but one read-only view (`seasonPassHeldByBear`), so no determinism hash moved.

## 1. The lake's chips in Documentary view and read aloud

**Was.** The lake's chips (the merganser's "the bird can reach you: dive" / "too shallow here …" / "deep enough for the
bird", the char's "swim on away", the cover chip "in the weeds: hidden" and the warm-water chips) were off in
Documentary view, so a Documentary player had nothing that said whether the fry was deep enough for a bird; and with
Read captions aloud on none was ever said (review 18, Left).

**Change.** In the lake the chips show in Documentary view too, in that view's words (`fry.cue.shallow.doc` says "out to
deep water (the soft green light)", the light Documentary view already draws there); the other way chips (the smolt
run's, the sea's, the lake crossing's) stay off there as before (`vitals.ts`, `screens/play.ts`). Read aloud, the lake's
chip is said through the spoken directions (`directionCues` gets the chip from `Vitals.lakeChip`) when it shows and
when its words change, no sooner than `SPEECH.chip.minGapMs` (2 s) after the last, and the same words not again within
`SPEECH.chip.againMs` (20 s) even if the chip went and came back (new `DirCue.againAfterMs` in `directionVoice.ts`). A
hunter's order goes in the way-out marks' rank (0.6), the calm and warm-water chips after them (1.5). (Read-aloud
directions are still off in Documentary view; that is a separate owner call, unchanged.)

**Check.** `tests/unit/leftovers18.test.ts` 1: the bird chip on the weed shelf in Documentary view shows the `.doc`
words; the cover and warm-water chips show there; out of the lake no way chip does; the chip is said on showing, on
changing after 2 s, not again within 20 s, again after; every lake chip has spoken words without keys.
`tests/smoke/leftovers18.spec.ts`: in the built game, Documentary view on, a fry held on the weed shelf with a
merganser landing: the chip shows "… (the soft green light) …" and no mark shows; read aloud (a stubbed voice), the
same scene says "too shallow here: out to deep water, then dive". Shot `docs/gallery/left18-lake-chip-doc.png`.

**A player perceives:** in Documentary view a small line by the rings says whether a merganser can reach the fry and
where to go; with captions read aloud, the voice says it too, and says "deep enough for the bird" once the fry is.

## 2. Food read aloud less often

**Was.** Since the food mark shows in every life after 8 s without a bite, "Food ahead" (or "Deep food below") was said
whenever the mark's side changed (every 9 s at most) and every 20 s while it held: through much of each lake day.

**Change.** `FoodVoice` (`directionVoice.ts`, tuning `SPEECH.food`) says a food mark only when it appears (after being
gone 3 s) or moves on to food more than 6 u from where it was said, and no kind of food mark within 30 s of the last.
"Food" and "deep food" count as one; the sea's "thick food" and "thin food" each their own.

**Check.** Unit: the rule step by step; and a fry that does not eat, turning slowly through 180 s of lake days with
the food mark up, old keys against `FoodVoice`'s: said 10 times before, 3 after, never two within 30 s.

**A player perceives:** with captions read aloud, "Food ahead" is said when food is first marked or the mark moves to
another swarm, about a third as often, so the voice has room for the warnings.

## 3. The Custom sliders remembered

**Was.** The setup page remembered "Custom" but its sliders came back at average (review 18).

**Change.** `homewater.setup` keeps the sliders too (`SetupChoices.custom`, written as a slider moves); a stored value
is read back to the slider's own steps (-2 to 2 in quarters), and anything damaged reads as average.

**Check.** Unit: kept and read back; out-of-range, non-number and missing values; the defaults not shared. Smoke: set
Size to 1.5, reload, New lineage: Custom is chosen and Size reads 1.5. Shot `left18-custom.png`.
`owner13.test.ts`'s first-visit expectation now includes the average sliders.

**A player perceives:** starting a second lineage with Custom, the sliders are where they were left.

## 4. The stuck chip at the falls

**Was.** The stuck chip's turn in the plunge pool was worked out afresh (`fallsWayPoint(w)`), without the run `FallsWay`
keeps and the mark it holds, so for a moment after a fish that set off at "leap here" stopped pushing it could name the
side channel's turn while "leap here" still showed (review 18).

**Change.** `StuckWatch.step` takes the pool's mark as shown (`FallsWay.shown()`), passed by the play HUD; worked out
afresh only where no mark is drawn (Documentary view, tests).

**Check.** Unit: side channel open, a fish between the low step and the side channel on a run, then stopped: the mark
still shows "leap here" while a fresh reckoning says the side channel; the chip now turns toward the leap mark, and the
two turns are opposite. Not shown on the screen: the case lasts at most the mark's 1.6 s hold.

**A player perceives:** at the falls, the stuck chip never names the opposite turn to the mark it shows.

## 5. Loading, and the Pass button

**Loading… (review 16).** On a slow line, choosing Settings, Running dry, Lineages, About, How to play, New lineage, the
journal or the pause menu's Settings did nothing visible until its file came. Now the button pressed shows "Loading…"
under its words (class `loading`, `aria-busy`) if the file takes more than 150 ms (`busy` in `lazyScreens.ts`, from the
click that called `withScreen`); a file already fetched opens with nothing shown. Smoke: Settings' file held back, the
button says "Loading…", then Settings opens; once prefetched, no "Loading…" appears. Shot `left18-loading.png`.
**A player perceives:** on a slow connection the menu item says "Loading…" instead of seeming not to work.

**The Play log tab's Back (review 16).** While its file loads, the tab's place has "Loading…" and its Back (Esc presses
it). Smoke: the file never answers, Back returns to the title. Shot `left18-playlog-loading.png`.
**A player perceives:** a Play log tab that is slow to come can be left.

**The Pass button (review 17).** On a touch screen the Pass button came and went with the grounds bear, unexplained. Now
the first time it shows to a fish it carries a small note, "let the season pass", for 8 s; and while a bear stalks or
swipes at her (when the pass would otherwise be offered: `seasonPassHeldByBear`, a read-only view in `seasonPass.ts`) it
stays, dimmed and dashed, saying "bear near: wait", and does nothing if pressed (`PASS_NOTE` in `touchConfig.ts`).
Unit: held exactly when the pass would be offered but for a stalking or swiping bear. Smoke (Pixel 7 landscape): the
note, then held while the bear stalks, a tap passes nothing, offered again once it has gone. Shots `left18-pass-first.png`,
`left18-pass-bear.png`.
**A player perceives:** on a phone the Pass button says what it does, and stays put, dimmed, saying a bear is near,
instead of vanishing.

## 6. The title's download

**Was.** 492.2 KB gzipped of its 495 KB budget on this branch (review 18 measured 494.0 on its build).

**Change.** The extinction screen, with the family tree, records and trait drift it draws (`src/ui/lineageView.ts`, also
used by the Lineages page and the recap, which were already separate), loads with its own file
(`lazyScreens.ts extinctionScreen`, `src/app/screens/extinction.ts`), prefetched with the others a few seconds after the
title. A line is marked extinct and saved before; the screen goes up only while nothing else has been put up meanwhile
(the screen's key unchanged and the same lineage), and a failed fetch shows the "could not be loaded" screen with Reload
and Title. Now 488.9 KB (`load.spec.ts` checks neither new file is in the first download).

**A player perceives:** nothing different (the title comes the same; the extinction screen comes as before, its file
fetched in the background long before a line can end); the room keeps the next change from pushing the title over.

## Skipped

- **A take after spawning unlocking the bear journal entry (review 17).** The grounds bear warns before it swipes, and
  the warning (`warning.bear`) already unlocks the Bears entry, so by the time a bear takes her the entry is open. Nobody
  would notice a change.
- **Owner calls, left as they are:** read-aloud directions in Documentary view; edge-arrow words following the screen;
  dive and rise following world depth; the camera's 1.7 rad cap; the ocean's length; a bursting fish's plain bear
  warning (a sim rule); the spoken direction going before the grounds bear's line.
- **The challenge's result screen when its file can't be fetched** (review 16): unchanged; a best is not recorded then.

## Checks

- `npx tsc --noEmit`: clean. `npm run build`: built; initial JavaScript 488.9 KB gzipped (`load.spec.ts`).
- `npx vitest run`: 138 files, 1,586 passed, 1 skipped (`owner13.test.ts`'s first-visit expectation updated for the
  sliders).
- `npx playwright test --project=chromium --retries=0 --workers=2`: 87 of 87 passed (the machine shared with other
  agents' runs).
- Looked at: every `docs/gallery/left18-*.png`, and the smoke run's `22-extinction.png` (the extinction screen, now
  from its own file) and `owner13-setup-remembered.png`.
- Not checked: Firefox and WebKit (not run this round); the stuck chip's moment at the falls on screen (unit test only);
  "Loading…" on a real slow line (the smoke test holds the file back instead); the touch Pass button on a real phone
  (Playwright's Pixel 7 descriptor only). Read-aloud was checked with a stubbed voice, not by ear.
