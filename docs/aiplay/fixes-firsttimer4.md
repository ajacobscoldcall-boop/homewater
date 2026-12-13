# After the AI first-timer's fourth playtest (13 Dec)

`docs/aiplay/firsttimer4.md` played a Field guide first life from the screen only and did not finish it: six deaths,
three of them to bears in the home river above the falls, where the line "drop back … until it swipes" never resolved on
screen. This is what changed for each item, how it was found in the code, and how a player perceives it.

Owner's rule: every change should be perceived in normal play. Each fix gives one line on what the player now sees or
hears. Shots are `docs/gallery/aifix-ft4-<scene>-before.png` and `-after.png`, made by
`node tests/smoke/aifix-ft4-shots.mjs` (a preview of the build before this session, `4794e39`, on 4332 and of this one on
4330; `?quality=low`, 1280x720, the playtest's setting; the fish is placed in each moment through `window.__hw`).
Tests: `tests/unit/aifixFt4.test.ts` (the literal player, `tests/unit/player.ts`, reacting 0.8 s after a line or mark
appears, as a screen reader does) and `tests/smoke/aifixFt4.spec.ts`. Owner checklist: 810-818 in `docs/milestones/M1.md`.

Left to another session by the coordinator: everything at the fork ("right-hand branch" against the HOME mark's side,
and the "tried · not home" mark), which a Wild fix agent owns. The fork's lines are unchanged here.

## 1. Home-river bears: "wait until it swipes" now ends (ranked 1)

**Cause.** A river bear warns at a fish within 12 u below it, swipes 1.5-2.6 s later at where the fish was going, then
rests `return.bearRest` (5 s) and, if the fish is still within reach of its warning, warns again (`stepBear` in
`return.ts`). So a fish that waited out of reach as told did see a swipe, but nothing on screen said so: the bear's mark
simply went away at the swipe, and came back with "A bear again" when the rest ran out. And the rest was too short to
use: swimming on (not bursting) from where the out-of-reach mark puts a fish takes about 4.5-6 s to get past the bear,
so the bear was fishing again as the fish went by. Measured with the literal player (one bear at a time, every river bear
on 12 seeds, waiting at the out-of-reach mark, going 0.8 s after the bear's mark went): taken while going past 6 of 33
(Field guide) and 9 of 33 (Wild); in a first probe that started every fish 14 u below, 35 of 60 on Field guide.

**Changed (sim, params marked placeholder).** After a swipe that misses a fish waiting below it (in its stretch of
river, up to 10 u further back than it warns), a river bear rests long enough for the fish to swim past: a reaction
(`return.bearReact`) plus the way to `return.bearGoPast` (5 u) above it at `return.bearGoSpeed` (2 u/s, a little under
what the literal player makes up a riffle), at least `return.bearRest`, at most `return.bearRestMax` (10 s; 0 switches it
off and the bear rests as before). The moment is said, `return.bearGo` ("It has swiped. Go now: swim on past it
(W) while it rests.", warning tier; it supersedes the bear's warning lines, which had stayed up 10-20 s after its mark
had gone), and marked: a green **go now · past the bear** ring past the bear at the fish's depth, with a pie that
empties as the rest runs out (`bearGoView`, `goMark` in `wayCues.ts`; for a bear up the home branch and a fish below the
fork, the ring first sits just inside the branch, clear of the divider). The bear lines now say what comes after the
wait: `return.bear` "…until it has swiped, then swim on past while it rests, or dash…", `return.bearAgain`, and the
low-fat line `return.bearLowFat` "…drop back out of its reach until it swipes, then swim on past while it rests" (it
offers no dash, and its wait is now one swipe long). The lip bear keeps its own "Leap now" line.

**Before → after** (literal player, every river bear on 12 seeds, following the lines at 0.8 s):

| | taken going past | taken dropping back | stuck | got past |
|---|---|---|---|---|
| Field guide, before (go when the mark goes) | 6 of 33 | 2 | 3 | 22 |
| Field guide, after (go on "Go now") | 0 of 33 | 2 | 0 | 31 |
| Wild, before | 9 of 33 | 4 | 0 | 20 |
| Wild, after | 0 of 33 | 4 | 0 | 29 |

The few taken while dropping back are the out-of-reach mark's business (AI Wild playtest 3), not this change. **The wait
is bounded:** on Wild with 30% fat, following the low-fat line, a fish spends 9.9 s and 7.0% fat per bear from its first
warning until past it (the plain Wild swim burn for that time), against an unbounded loop before (the playtest's Sedge
went 35% → 20% in one pool). Balance probe (return, 200 per cell; the bots dash rather than wait, so little moves):
Field guide 35.5/23.0/6.0% → 36.5/23.0/6.0% deaths (novice/average/skilled), Wild 70.0/38.5/22.0% → 70.0/38.5/22.0%.
No determinism hash moved (the return case never waits below a bear).

*Player sees:* after a bear's swipe, "It has swiped. Go now…" and a green "go now · past the bear" ring with a
draining pie; swimming to it gets the fish past (`aifix-ft4-bear-warn-*`, `aifix-ft4-bear-go-before/after.png`).

## 2. Against a bank: which way to turn

**Cause.** The smolt run's chip "against the bank: turn away from it" (`SmoltWayWatch`, `riverWay.ts`) and the return's
"stuck: turn away from the bank" (`StuckWatch`, `wayCues.ts`) named no side; nose-on to a bank the chase camera shows only
the bank, and in the estuary the "downstream" mark is held back on purpose (the fish waits there for its salt ring).

**Changed (UI).** `bankTurnSide` (`riverWay.ts`, pure) probes the water to either side of the heading (0.6-1.6 rad off,
1.2-4 lengths out) and picks the side with more open water; nearly even (a bank met head-on), the side that turns the
fish on its way (+x: downstream on the smolt run, upstream on the return). The side is chosen when the chip comes and held
while it stays. The chips read **against the bank: turn left (A) / turn right (D)** and **stuck: turn left (A) / turn
right (D), away from the bank** (`smolt.cue.bankLeft/Right`, `return.cue.stuckLeft/Right`, HUD words, device). While the
smolt is against a bank the downstream mark shows too (in the estuary "to the open sea"), so the way on is on screen; on
the return the existing upstream mark already showed while stuck in the river. The StuckWatch change is three lines
(a held `side`), to ease the Wild agent's merge there.

*Player sees:* the red chip names the key, and it agrees with the mark's own "turn right (D)"
(`aifix-ft4-smolt-bank-*`, `aifix-ft4-return-stuck-*`). Literal player: nosed into either bank of the smolt river at 50°
on 6 seeds, holding the named key frees the fish every time.

## 3. The estuary: the way out once ready

**Cause.** Once the salt ring filled, the guide said "ready for the sea" and `estuary.ready` explained the gills, but
nothing showed where the sea was; the downstream mark is not shown in the estuary (`SmoltWayWatch`), so it came only once
the fish had wandered back into fresh water.

**Changed (UI, words).** Ready in the estuary, a green **to the open sea** mark shows down the estuary ahead of the fish;
`estuary.ready` (and its new short line) says "Ready for the sea: swim on out to the open sea (W), the way marked."; the
guide's readout says "ready: swim on to the open sea (marked)". Literal player: following the mark from the estuary
ends the smolt run.

*Player sees:* the moment the ring fills, a mark and a line lead out to sea (`aifix-ft4-estuary-ready-before/after.png`).

## 4. Enter on "Any key to skip" also skipped the death screen

**Cause, found in the real build.** The death beat's skip listened for `keydown` and resolved its wait at once; the
death screen and the naming screen were drawn in the same moment, and for a keyboard player the menu navigation
(`menuNav.ts`) focuses the new screen's first choice, Accept, straight away. The same Enter's `keypress`, which presses a
focused button, then landed on Accept. Reproduced in Playwright only with keyboard focus in play (pointer lock stubbed:
headless Chromium's synthetic mouse moves otherwise make the menus treat the player as a mouse user).

**Changed (UI).** A key that skips a wait (`skippableWait` in `endSequence.ts`, so the death beat and the post-spawn
sequence) has its keypress and auto-repeats dropped until it is let go, and for `SKIP_SWALLOW_MS` (250 ms) after; any
other key, or a fresh press of it after that, works as before.

*Player sees:* Enter on "Any key to skip" lands on the death screen with the cause and the sibling count, Accept
focused; a second Enter goes on (`aifix-ft4-death-screen-after.png`; `tests/smoke/aifixFt4.spec.ts` fails on the old
build and passes now).

## 5. A Dolly Varden in the deep by day

**Cause.** The lake-days guide step covers `fry.trout` and `fry.charDeep` (it says "if a Dolly Varden chases there,
swim on away into the dark"), so when one began to hunt there was no line, and its mark said only "dolly varden".

**Changed (UI).** The char's mark carries the move: **dolly varden · swim on away** out in open water, **· into the
weeds** near them and in the lesson (where the weeds mark shows; `fryCharWay`, `actionFor` in `threats.ts`); and a red
chip **a Dolly Varden is hunting you: swim on away (W), into the dark** (`fry.cue.charAway`, HUD words) while one hunts
the fry out in open water. "Swim on away" was already shown to work by the literal player (`aifixLake.test.ts`: 12 of 12
live, against fewer than half doing nothing).

*Player sees:* the moment a char starts, its mark and the chip say what to do (`aifix-ft4-deep-char-before/after.png`).

**Not changed: the char at the lens.** The lake's char is already dithered out from 0.7 × the camera's distance to the
fry and partly up to 1.4 × (`LENS.lakeChar`); a char staged right between the camera and the fry is mostly faded in the
old build too. A cone fade round the line to the fry was tried and showed no visible difference in the shots, so it was
dropped rather than add shader code nobody would notice; the playtest's frame (turn 176, the char's body solid across the
bottom of the screen) was not reproduced.

## 6. Over the falls

**Cause.** "Over the falls!" (`return.firstLeap`) was a science-tier line, so it waited behind the warning-tier miss
line ("Too slow…") and the lip bear's line, about 4 s.

**Changed (UI).** It is a warning-tier line now, and it supersedes the misses' and no-leap lines, the lip bear's two lines,
the side channel's and the falls' own line (`SUPERSEDES`), so it goes up the moment the fish lands above the step.

*Player sees:* "Over the falls!" at once, with no "Too slow" left over (`aifix-ft4-falls-over-before/after.png`).

## 7. Food at sea

**Cause, found with the literal player.** The food circles each patch's middle 2.5-6 u out, faster than the fish swims
(`stepHerring` in `ocean.ts`), and a bite counts within 1.1 u. A fish that swims to the "thin food" mark and waits there,
as the playtester did, ate 0.4 bites in a first season (12 seeds), against 4.5-5 for one that chases bites. The marks
named the patch, not the food, and nothing on screen counted bites after the guide's first step.

**Changed (UI).** Within 12 u of a patch, while the Field guide asks to feed (its first step now points, `point: 'food'`,
and says "chase the bites of food circling in the swarm, at the food mark") or after 4 s without a bite, the nearest bite
there is marked **food** (`FOOD_MARKS.seaNear`, `seaHungry`); after each bite a calm chip says **eaten this season: N**
for 3.5 s (`ocean.cue.fed`; `oceanView` gained a read-only `bites`). Literal player, first season on 8 seeds: waiting at
the thin patch 2.0 bites, following the food mark 4.5, on both difficulties.

*Player sees:* a "food" ring on a bite near the patch, and the count after each bite (`aifix-ft4-sea-food-*`,
`aifix-ft4-sea-fed-*`).

## 8. Smaller

- **The egg pocket:** "The current is working you loose… sink deeper (C)" is no longer shown while the pocket forms, holds
  or clears (`heldBack` in `captionConfig.ts`); the pocket's own lines say crawl out. *Player sees:* one instruction in
  the pocket, not two that contradict each other.
- **Seal advice:** the ocean card and the guide's hunter step now say what the smolt run's seal lines say first: "as at
  the river mouth, you burst as it lunges", then what differs at sea (keep away from its bubbles, turn hard as you burst).
  *Player sees:* the two stages' seal advice read as one rule with a difference, not two rules.
- **Names:** "Silt", "Drift", "Rush" and "Eddy" are no longer suggested (`HAZARD_NAMES` in `screens/naming.ts`; a player
  may still type one). *Player sees:* the suggested name is never a word the game uses for a danger.
- **Not changed:** the fork's "right-hand branch" (another session owns the fork), the teal frame in spring (not
  reproduced in earlier rounds either), the estuary's hunters continuing after the salt ring fills (the way out is now
  marked).

No save change. No determinism hash moved.
