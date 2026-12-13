# Wild from the screen, round seven: the spawning grounds (13 Dec)

Fixes for the three costliest findings of `docs/aiplay/wildgamer7.md`, the seventh screen-only Wild playtest (a Wild
female to the gravel; four of its eight deaths were on the spawning grounds, three of them bears). Scope: the spawning
grounds only. Each finding gives the cause found in the code, the change, the evidence, and one line on how a player
perceives it.

Tests are in `tests/unit/aifixWild7.test.ts` (11 tests) and `tests/smoke/aifixWild7.spec.ts` (the real build). Shots
are `docs/gallery/aifix-wild7-*.png`, made by `PW_PORT=<port> node tests/smoke/aifix-wild7-shots.mjs docs/gallery`
(Low, 1280x720, a Pixel 7 held sideways for the Pass button; `ONLY=clock,end,pass`). The "before" pictures are the
playtest's own: `docs/gallery/aiplay-wildgamer7-06-*` to `-10-*`.

## 1. A female who had spawned and was then taken by a bear "never spawned"

**Cause.** The grounds bear's strike (`src/sim/stages/spawn/bears.ts`) called `w.die('bear')` for the player's fish
whatever it had done. A dead fish goes to the death screen (`screens/death.ts`), which sends a sibling from the last
checkpoint, and when the siblings are gone says "The whole brood died before any of them could spawn"; the play log
marked the life `broodLost`. Only `endLife` (the season's end) looked at whether the fish had spawned.

**Change** (`spawn.afterSpawnDeath.enabled`, 1; 0 restores the old death):
- A fish taken after it has spawned (a female's eggs laid, a large male's or a jack's eggs fertilized: the stage's
  `spawned`) ends its life as a spawned life (`endAfterSpawn` in `spawn/result.ts`): `World.afterSpawnDeath` names the
  cause (not saved), and `finishLife` is called with the result as the rules give it at that moment (her eggs as covered
  so far, the digging-over so far; no guarding after). The result's detail ends "taken by a bear after spawning".
- The post-spawn sequence opens on its own card over her eggs, "A bear took her from the grounds. Her eggs were already
  laid in the gravel." (`end.bearFemale`, `end.bearMale`), then the stream, the seasons and the hatch; no spent fish,
  dying fish or carcass after it (`endCards(…, takenBy)` in `render/goreConfig.ts`). In a passed season the pass's card
  still comes first.
- The life is recorded as spawned (recap "<name> spawned", offspring offered, the lineage record), no sibling is spent,
  and the play log says `spawned` with the attempt's `deathCause` kept as `bear` (`telemetry/recorder.ts`).
- Before spawning a bear kills as before.
- No save change: the record already holds `spawned` and the `result`; the death is named in the result's detail text.

**Evidence.**
- Literal player (4 seeds, Wild): a female played to the quiet site, dug, spawned, covered and then held still under a
  bear ends `lifeComplete`, eggs and young above 0, siblings untouched; uncovered eggs score less than covered ones.
- The real build (`aifixWild7.spec.ts`): the bear card shows, then the recap ("eggs laid"), the life is recorded with
  `spawned: true`; "A sibling carries on" never shows.
- Spawn probe, `npx vite-node scripts/balance/probe.ts -- spawn 100`, deaths per fish before → after (the bear deaths
  that fell were fish taken after spawning, now spawned lives):

| spawn, 100 per cell | dead before | dead after | spawned before → after | relative fitness before → after |
|---|---|---|---|---|
| Field guide novice | 11% (bear 11) | 2% (bear 2) | 89 → 98% | 1.04 → 1.04x |
| Field guide average | 5% (bear 5) | 1% (bear 1) | 95 → 99% | 1.13 → 1.14x |
| Field guide skilled | 3% | 3% | 97 → 97% | 1.28 → 1.25x |
| Wild novice | 16% (bear 16) | 6% (bear 6) | 84 → 94% | 1.01 → 1.03x |
| Wild average | 5% (bear 5) | 2% (bear 2) | 95 → 98% | 1.07 → 1.07x |
| Wild skilled | 5% | 5% | 95 → 95% | 1.30 → 1.32x |

- Determinism: no hash moved (no case has a bear take a spawned fish).
- `tests/unit/review8.test.ts` (a fish that does nothing under a swipe in the season pass's window is taken) now expects that end to be a spawned life (`lifeComplete`, `afterSpawnDeath` `bear`), not a death.

**A player perceives:** taken by a bear after laying her eggs, she gets a card saying the bear took her but her eggs were
already in the gravel, then her recap and the choice of her young; no sibling is spent and the line goes on.

## 2. "Let the season pass" was offered while a bear stalked her

**Cause.** `seasonPassReady` (review 8) held the pass back only while a bear's swipe was aimed at her (`warn`). A bear
in `stalk`, walking the bank to her, did not count. Pressing R then played the rest of the season at once, and that
bear's swipe came inside the fast run, so she was taken "the moment she pressed".

**Change.** `bearStalkingHer` (`spawn/seasonPass.ts`): the pass is not offered while a bear stalks her, or stalks a fish
within its reach of her (`spawn.bearRadius` + `spawn.seasonPass.dodgeMargin`); it comes back once the bear has struck or
turned away. The offer line (`spawn.seasonPass`, said once) also waits, since it is said when the pass is first ready.

**Evidence.** Unit tests: not ready while it stalks her or a crowd fish beside her, ready while it stalks a fish 30 u
away, not ready while it warns at her, ready once it rests; a literal R press while it stalks does nothing and the season
is not passed. Touch shots: no Pass button while the bear stalks (`aifix-wild7-pass-stalked.png`), Pass back once it
has gone (`aifix-wild7-pass-clear.png`).

**A player perceives:** while a bear is coming for her the Pass button (and R) does nothing and its line waits; it comes
back when the bear has gone.

## 3. The grounds bear: a ring on her fish with no countdown and no line

**Cause.**
- Warning clocks (`ActiveThreat.left`) were drawn for the fry, smolt run, sea and return only (`CLOCK_STAGES` in
  `render/threats.ts`), so the grounds bear's ring had no pie.
- Its only line, `spawn.bear` ("…Bears take the biggest males first…"), is said once a fish (`emitOnce`) and is about
  which fish bears take. Later warnings had no line, and the rival and char lines held the caption box.

**Change.**
- The grounds bear's mark has the river bears' clock, full at the start of its own warning (`clockFull`).
- When its swipe will reach her (`bearSwipeAtHer`) the mark reads "bear · burst now" and every such warning brings
  `spawn.bearAtYou`, "A bear is reaching for you! Burst (Shift) now, any way, to get out of its reach before it
  swipes." (`addedWarningLines(…, bearAtYou)` in `app/captionConfig.ts`), warning tier, which supersedes the rival,
  char, gull, site and pass lines (`SUPERSEDES`), so it cuts in at once.
- What escapes it, found with the literal player (`tests/unit/player.ts`, 16 seeds each, female over her covered redd,
  bear warning at her; the warning is 1.6 s on Wild, 2.08 s on Field guide):

| reaction after the warning | keep still | swim on (W) | burst on (W + Shift) | turn from the bank and burst |
|---|---|---|---|---|
| Wild, 0.5 s | 0/16 | 16/16 | 16/16 | 16/16 |
| Wild, 0.8 s | 0/16 | 0/16 | 16/16 | 16/16 |
| Wild, 1.2 s | 0/16 | 0/16 | 0/16 | 0/16 |
| Field guide, 0.8 s | 0/16 | 16/16 | 16/16 | 16/16 |
| Field guide, 1.2 s | 0/16 | 13/16 | 16/16 | 16/16 |

  So the line says burst, any way, now: a burst in any direction within about 0.8 s gets clear; keeping still never
  does. The test keeps 6 seeds on each difficulty at 0.8 s (burst: all live; still: none).

**Evidence.** Shot `aifix-wild7-bear-clock.png`: the rival line was up, then the bear's warning: the pie on her ring,
"BEAR · BURST NOW", and the bear line in the caption box. Unit tests: the clock starts full and empties, a swipe aimed at
a crowd fish far off has a clock and no order, the queue cuts the rival line for the bear's.

**A player perceives:** when the bear comes for her, its ring on her empties like the river bears' and the caption box
says at once to burst now; a burst gets her clear.

## Left for others or the owner

- **Wild's grounds warning is short:** a burst started later than about 1.2 s into it is too late on Wild. The line and
  pie help, but a slow reader may still be taken; a longer Wild `spawn.bearWarning` is the owner's call.
- **A spawned fish taken scores as of that moment:** no later digging-over is counted against her eggs, as no more
  guarding is. Per the probe, fitness is unchanged within noise; a rule that plays out the rest of the season unguarded
  is possible later.
- **A bear stalking is not marked:** while the Pass button is held back the player is not told why (the stalk has no
  mark until its warning).
- From the playtest, not in this scope: the river camera (in front of the fish, behind banks, straight down), the river
  bear's "drop back" words against the keys (S holds in place), merganser cues in the lake and the smolt run, edge-arrow
  words and their direction, the setup page resetting difficulty to Field guide, and no dig progress on the grounds.
