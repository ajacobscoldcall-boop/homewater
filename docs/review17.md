# Review 17: a fish taken by the grounds bear after spawning (13 Dec)

A review of commit 9da05f9 (AI Wild playtest 7 fixes, write-up `docs/aiplay/fixes-wild7.md`), by a reader who did not
write it: a fish taken by the grounds bear after it has spawned ends its life as a spawned life
(`World.afterSpawnDeath`, `spawn.afterSpawnDeath.enabled`), the season pass is held back while a bear stalks her, and
the grounds bear's warning has a clock, a "bear · burst now" mark and a warning-tier line, `spawn.bearAtYou`.

Tests: `tests/unit/review17.test.ts` (8), `tests/smoke/review17.spec.ts` (3). No save change; nothing in `src/sim`
changed, so no determinism hash moved.

## What holds

Checked by reading the code and, where it matters, in the built game:

- **The end of the life.** `endAfterSpawn` calls `finishLife`, so the world reaches `lifeComplete`, never `dead`: App's
  `afterStatus` records the life and saves the offspring at once (`recordFinishedLife`, once), the death screen, a
  sibling and the extinction screen are never reached, and `canContinueWithSibling` is false. A Wild line's last fish
  (no siblings left) taken after spawning goes on to her young, with no extinction screen and no stray offered
  (smoke test, which also reloads in the middle of the post-spawn cards: Continue offers her young, the choice opens
  with one record, and generation 2 starts in the egg).
- **The record, score, map and recap.** The record is `spawned: true` with the result as scored at that moment; its
  `deaths` list is the brood's deaths before her, so the life map says "Spawned: N eggs" and shows no death, and the
  recap shows the result's detail ("…; taken by a bear after spawning"). The lineage score counts her young as for any
  spawned life.
- **Males and jacks.** The check is the stage's `spawned` flag, set by the female's laying, the large male's spawning
  and the jack's sneak, and the end card is chosen by sex ("He had already fertilized eggs"), so it reads for a jack
  too. The only kill on the grounds after spawning is the bear (prespawn deaths and the no-spawn end need
  `!spawned`).
- **The season pass.** In a passed season a bear's swipe she would not have dodged goes through `stepBears`, so it too
  ends as a spawned life, and the cards are the pass's then the bear's. The play log's summary counts deaths by
  `outcome === 'died'`, so the `deathCause` kept on a spawned attempt is not counted as a death.
- **Where it must not reach.** `afterSpawnDeath` is cleared by every stage start (so a sibling, a restore and a playtest
  jump), the next generation and Running dry are new Worlds, and it is not saved. With the switch at 0 the bear kills
  as before (the existing test).
- **Determinism.** The full suite passes with every hash as recorded.
- **Documentary view.** The mark and its pie are not shown, as for every marker there; the caption still comes (it is
  added by the shell whatever the view), and the bear keeps its own warning figure in the sound.

## Fixed

1. **The pass offer could be lost for good.** `spawn.bearAtYou` superseded `spawn.seasonPass` and `spawn.reddChoice`
   (with its short line). Both are said once (`emitOnce`, or at the stage's start), and both are still true once the
   bear has gone, but a superseded line is dropped, not delayed. A bear coming for her while "Guard on, or let the
   season pass (R)" was on screen or waiting took the only offer of the pass away; on Wild no guide step offers it, so
   a keyboard player never heard of it again (a touch player still had the button). They are out of the list now: the
   warning cuts in over them, and a line cut barely seen comes back (`requeueUnderMs`). The rival, char, gull and
   patch lines, which the bear does make beside the point, are still dropped.
   *A player perceives:* the pass line comes back after the bear's warning instead of vanishing.
2. **The bear line stayed up after the swipe.** "A bear is reaching for you! Burst now" stayed its full time (about
   5 s for its length, the Wild warning being 1.6 s), so it went on saying burst while the bear, having missed, ate up
   the bank. The HUD now withdraws it once no swipe is coming at her (`bearSwipeAtHer` false: it has struck, or she is
   out of its reach), after its least time on screen (2.2 s), as the egg's "working you loose" is withdrawn
   (`screens/play.ts`). In the built game, with the opening lines gone by: 5.2 s on screen before, 2.6 s after.
   *A player perceives:* the line leaves once she is clear, instead of telling her to burst while nothing threatens.
3. **Read aloud, a second bear came in silence.** The line was not in `SPEECH.repeatGapFor`, so read aloud it was said
   at most once in 20 s; the grounds bear on Wild often comes again sooner. The same fault was fixed for the river bears
   in the keyboard-and-voice round. It now repeats after 3 s, as `return.bear` does.
   *A player perceives:* each time the bear comes for her the line is read.
4. **"Burst" came too late to read or hear.** The line puts its order sixth ("A bear is reaching for you! Burst …"),
   about 1.5-2 s into speech, longer than the whole Wild warning, and the literal player needs the burst within about
   0.8 s. It now has a short line, shown on screen and read aloud, `spawn.bearAtYou.short`: "Bear! Burst (Shift) now,
   any way, out of its reach." (tagged `device` in `claims.json`; **more** shows the full line; recording script
   regenerated). The owner checklist item 1083 now quotes it.
   *A player perceives:* the caption and the voice say "Bear! Burst now" first.

5. **The title's file went past its load budget.** Commit 9da05f9 left the JavaScript the title waits for at the edge
   of its budget (`tests/smoke/load.spec.ts`, 495 KB gzipped), and the short line and the withdraw took it 16 bytes
   over. As the budget's note asks, a screen only a menu needs now loads with its own file: the new-lineage setup page
   (`setupScreen` in `src/app/lazyScreens.ts`, prefetched with the others; from the title through `withScreenFrom`,
   and from the extinction screen's New lineage only while that screen is still up). 493.7 KB after.
   *A player perceives:* nothing; New lineage opens as before (the smoke test opens it from the extinction screen).

## Left (not changed)

- **Read aloud, the spoken direction may go first.** A hunter's direction ("Bear to your left") goes before a warning
  begun under `leadInMs` ago (`DirectionVoice`), which puts "Burst" later still on Wild's 1.6 s warning. Whether the
  grounds bear's direction should give way to its line is a call for the voice work.
- **Pressing R in the very frame a bear starts to stalk her.** The season cover goes up (the press was pending and the
  pass ready) and, if the next step's bear begins to stalk before the pass runs, the press is spent and the cover goes
  at once: a one-frame flash and nothing passes. Very rare; noted.
- **The Pass button comes and goes with the bear** without saying why (the write-up's own "no mark while a bear
  stalks").
- **No bear journal entry from a take after spawning.** Journal entries unlock from death keys; a spawned life sends
  none, so "taken by a bear" after spawning does not unlock the bear death entry. Harmless.
- **The result's detail is written in code** ("taken by a bear after spawning"), as the rest of `SpawnResult.detail`
  is; it is not a caption and is not read aloud.
- **The switch covers only the end.** The clock, mark, line and the pass held back while a bear stalks are not behind
  `spawn.afterSpawnDeath.enabled`, as the write-up says; none of them changes the sim.
- The gallery shot `aifix-wild7-bear-clock.png` shows the full line; the screen now shows the short one.
- The first-timer round seven fixes (`docs/aiplay/fixes-firsttimer7.md`) had not landed on the dev branch when this
  review finished, so where they meet this one was not looked at.

## Checks

- `npx tsc --noEmit`: clean.
- `npx vitest run`: 131 files, 1523 passed, 1 skipped.
- `npm run build`: built (initial JavaScript 493.7 KB gzipped).
- `npx playwright test --project=chromium`: 77 tests, 74 passed and 3 failed in the full run, which shared the machine
  with other agents' runs (load average about 9-10): one "Target crashed" (the browser itself) and two that ran out
  of time in real-time play (`instructions.spec.ts`, `life.spec.ts`). Rerun alone with one worker, both files passed
  (11 of 11). The full run before the setup page moved to its own file had only `load.spec.ts` failing, on the budget.
