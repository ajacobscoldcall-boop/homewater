# The home river after the AI playtests of round eight

Fixes for the home river (the return from the river mouth to the fork and the lake's entrance) found in
`docs/aiplay/wildgamer8.md` (Wild: problems 1, 2, 5, 6 and the second bear) and `docs/aiplay/firsttimer8.md` (Field
guide: problems 3 and 9, the bank at the fork). The camera, the marks' arrows and words, lake food and the guide's
timing were other sessions' work and are not touched here.

Each line was played literally by a test player (`tests/unit/player.ts`) at a screen reader's reaction (0.8 s), over
seeds, on both difficulties, against the same lines and rules before this round: `tests/unit/aifixRiver8.test.ts`
(`HW_PRINT=1` prints the numbers below). A literal player up the whole home river is `tests/unit/river8Play.ts`. Shots
are `docs/gallery/aifix-river8-*.png` (after) and `aifix-river8-before-*.png` (the build before), from
`tests/smoke/aifix-river8-shots.mjs`.

## What a player perceives

- A bear's line now says what its green out-of-reach mark shows: "drift back", "swim out of its reach", or, when no mark
  comes up, "out of its reach here: hold your place (S)".
- Every bear line ends in holding the place with S once out of reach, and a calm chip says so at that moment ("out of
  its reach here: hold your place (S)"), so a fish no longer drifts on down the river while it waits.
- A bear that warned while the fish was deep or below its reach, and then the fish swam on into the swipe, now gives
  time to get out from there: its clock no longer arrives mostly gone.
- At the top of the rapids, where the bear on the lip of the falls also reaches, its line is the river bear's (drift,
  swim or hold, by the mark), not "drop deep into the pool" in water that is not the pool.
- Climbing the rapids along the practice ledge's bank throws the fish back with a hop it never meant at most once
  (that first try still says "Not quite…"), and "Face upstream to leap" no longer comes there.
- In the rapids a chip says how far up the fish is ("rapids: 40% of the way up").
- "Run from here" no longer leads into a bank from below the pool.
- Every lure says its line as the fish comes near, the one below the fork too, a little sooner, and the line now says
  what works: "Dive (C) and pass under it". Low on fat it also says a hook now could cost all the fat left.
- Hooked, the hook's line shows at once, over a bear's line.

## 1. Fat over the home river on Wild

**Measured.** A literal player from the river mouth with 78% fat (as both stray siblings started) up to the lake, 16
seeds, through every bear, lure, the rapids and the falls (`river8Play.ts`). It reaches the lake every time, Field guide
with about 45-48% fat left, Wild with about 30-32%. Where it goes on Wild, per fish: the rest of the river (steady
swimming) 23%, bears 11-14% (about 2.4 warnings a fish), the falls 3-4%, the rapids (short bursts rock to rock) 3-4%,
hooks 2-5% (one hook in three to six fish). Per item, on Wild: a river bear met mid-river costs 7-9% (the wait is
nearly free, the go burst about 3%, the swim past about 2%); a hook costs about 15% with taps every 0.3 s after a 0.8 s
reaction (Field guide about 9%); a hook with taps every 0.6 s is landed on Wild (hookTime 2.5 s for five pulls).

**What went wrong in the playtest.** Not the budget for a run that follows the screen, but the advice in three places:
in the rapids "let go of every key and drift back" carried the fish down the whole rapids, which it then paid to climb
again (the scene below: Wild, 14 of 36 carried back below the rapids, 8.5 u lost on average); the lip bear's line said
"drop deep into the pool" to a fish still in the rapids, which dived and was carried down; and the lure below the fork
gave no line and hooked a fish at 8% fat (a hook is the biggest single cost). Following the screen exactly also cost
zig-zags at the go marks (the marks session's work) and re-warnings while it did.

**Decision.** No flat change to the fat budget: the advised way is made cheap and clear instead (hold the place once
out of reach, the river bear's line at the top of the rapids, lures said and passed under). Bot probe (return, 200 per
cell, deaths, novice/average/skilled): Field guide 33.0/17.5/4.0 → 31.5/16.5/4.0%, Wild 63.5/36.5/22.5 →
63.5/31.5/22.5%; home-river deaths Field guide 21/12/2 → 18/11/2%, Wild 43/29/17 → 43/23/17%. (The bots read no
lines; what moved for them is the longer warning when a swipe comes to reach a fish late.)

**For the owner.** If Wild's home river still feels like attrition with the fixes in, the next lever is Wild's
`return.fatDrainSwim` (1.1×; the steady swim is the biggest share) or `return.hookFatCost` (0.06/s), not the bears.

## 2. "Let go of every key and drift back"

**Cause.** Every river bear line said "let go of every key and drift back out of its reach (marked)", but the
out-of-reach mark (`escapeFrom`, the quickest spot out of the swipe) is a drift back only when the spot lies straight
downstream of a fish not swimming on; otherwise it is a turn and a swim, and when the fish is already out of reach there
is no mark at all. Of 144 warnings met swimming up the river, 72 had a mark (the line agreed with it only for a drift)
and 72 had none, while the line still said "(marked)" (the first-timer's four "(marked)" with nothing marked). The
Wild Sedge (T698-701) and the Field guide Wren (T1490-1493) were told to drift while the mark said "turn right"; Wren,
by the bank, drifted along it and was taken. Once out of reach nothing more was said, and with every key let go the
current took the fish on: in the rapids down to the angler's pool below (T957-971, T1061-1069).

**Change (UI and words).** The line is chosen by the way out the mark shows (`bearWayLine`, `bearWay` in
`captionConfig.ts`; App applies it to the sim's line and to the lines it adds): drift (`return.bear`, `bearAgain`,
`bearLowFat`), swim (`.swim`: "Swim out of its reach (marked) and hold your place there (S) until it swipes"), or out
of reach already (`.clear`: "…out of its reach here: hold your place (S) until it swipes, then swim on past"); the
lake's bear too (`return.lake.bear.clear`). The drift lines now end "then hold your place (S)". A pure sim view,
`riverWaitView`/`bearOutOfReach` (return.ts), says when a warning bear's swipe cannot reach the fish where it is; while
it does, a calm chip says "out of its reach here: hold your place (S)" (`return.cue.hold`, `holdChipId`). Holding with
S costs no swimming fat. If the fish was out of reach when the bear warned and then swims on into the swipe, the line is
said again for the way out then (play.ts `bearWayAgain`). New lines are tagged in `claims.json`, those naming a mark
have Documentary words, and the recording script is regenerated.

**Checks.** At each of the 144 warnings the line's way is the mark's way, and "(marked)" only with a mark up. Met
mid-river while swimming up (90 scenes per difficulty): taken 0 → 0 on both, ground lost Field guide 1.1 → 0.4 u, Wild
1.1 → 1.0 u; fat per bear Field guide 5.5 → 6.3%, Wild 7.0 → 8.7% (letting go was already safe here; where the mark is
a few strokes aside the swim costs a little). By the bank with the mark out mid-river (Wren's case, 10 scenes): the
line says swim every time; taken 0 either way in this scene. The rapids: see 3.

## 3. The rapids: the lip bear, the practice ledge and progress

**Causes.** The bear on the falls' lip warns at any fish up to 12 u below it, which is the top third of the rapids, and
the shell showed its line ("drop deep into the pool and keep still") from 4 u below the pool (`atFallsPool`). Diving
there, as told, the fish was carried back down the rapids (wildgamer T932-951, T1036-1044; the plunge pool case at
T1079-1089 began the same way, the fish just below the pool when the bear warned). At the practice ledge any burst near
it started a hop, too slow to clear, which threw the fish back with "Not quite…", or said "Face upstream to leap"
(T886-951); a fish bursting up that bank, as the rapids' line says, met them again and again. From below the pool "run
from here" could lie across the bank by the ledge (T938-944). Nothing showed how far up the rapids the fish was.

**Changes.** Below the pool the lip bear's line is the river bear's, chosen by its mark (`bearWayLine`), and the hold
chip covers the lip bear too; in the pool its line follows the mark as well (`return.lipBear.swim`: "Swim up into the
deep water of the pool… (marked)", `return.lipBear.drift`). At the practice ledge, after a first try (which still says how it
went), only a burst fast enough to clear it hops, and a burst that starts no hop says nothing (`return.practiceHints` 0;
1 restores it). "Run from here" shows below
the pool only where the straight way to the pool's foot is open water (`openWay`, `fallsWay.ts`). In the rapids, with
no other chip up, a calm chip says how far up the fish is (`return.cue.rapidsUp`, `rapidsProgress`, in tenths).

**Checks.** A fish climbing the top of the rapids when the lip bear warns (36 scenes per difficulty), doing what the
line said before (dive, keep still) and now: taken Field guide 6 → 0, Wild 2 → 3 (8 → 3 in all); ground lost Field guide
5.7 → 1.1 u, Wild 8.5 → 1.4 u; carried back below the rapids 2 → 0 and 14 → 0. Bursting up the ledge's bank three times a run (32 runs): "Not
quite"/"Face upstream" lines 29 → 15, hops that threw the fish back 21 → 15 (now at most one a fish). "Run from here" below the pool never crosses water shallower than the escape
depth.

## 4. Anglers at low fat

**Causes.** Hooked while a bear's line was on screen, the hook's line queued behind it (a warning does not cut a
warning) and was then dropped; the wildgamer saw the bear's line through all five pulls (T1029-1036). The angler's line
was said once a stage (`emitOnce`), so the lure below the fork came with only its mark and hooked a fish at 8% fat
(T1156-1161). Its words ("give it a wide berth") gave no way to do it: the lure swings across the whole river.

**Changes.** `return.hooked` supersedes every bear line, the lip bear's, "go now" and the swiped line (`SUPERSEDES`),
so it shows at once. Every lure says its line as the fish comes within 11 u of it (`return.lureEachSay`, `return.lureSay`;
0: the first only at 7 u, as before). The lure swings near the surface (1-1.8 u down, a hook within 0.8 u), and the pools it fishes
are 4-5 u deep, so the line says "Dive (C) and pass under it"; below 20% fat it says "your fat is low: a hook could cost
all you have left. Dive (C) under it" (`return.angler.lowFat`, `lureLine`).

**Checks.** Swimming up past each lure (48 runs per lure per difficulty), as the line said before (no dive; the one below
the fork said nothing) and now (dive on the line): lines below the fork 0/96 → 96/96; hooked Field guide 8 → 0 (first
lure) and 5 → 0 (below the fork), Wild 0 → 0 and 5 → 0. A hook's line replaces a bear's on screen at once (caption
queue test). Shot: `aifix-river8-hooked.png`.

## 5. A second bear with its clock mostly gone

**Cause.** A river bear's warning is lengthened at its start to a reaction and the quickest way out, but only if its
swipe would reach the fish then. A fish deep in a pool, or not yet up to the riffle, when the bear warned got the plain
warning (1.95 s on Wild), swam on up into the swipe, and the out-of-reach mark came up with the clock mostly gone
(wildgamer T787-788; the harness's 1.2 s turns did the rest). The same in the trace of a literal follower above the fork.

**Change (sim).** Once, when the swipe comes to reach the fish after the warning began (as the out-of-reach mark
reckons it), the warning is lengthened to a reaction and the quickest way out from there, never past
`return.bearWarningMax` from its start (`stepLateReach`, `return.bearLateReach`; 0 switches it off and writes nothing).

**Checks.** A fish swimming up the deep water below a bear (about 105 scenes per difficulty): time left when the mark
comes up Field guide 1.7 → 2.1 s, Wild 1.2 → 2.2 s; taken following the mark at 0.8 s Field guide 44 → 0, Wild 59 → 13;
at 1.4 s Field guide 62 → 35, Wild 62 → 23. A warning never runs past `return.bearWarningMax`.

## Tried and dropped

- Counting a fish's way on in the out-of-reach mark (a drift back for a fish still swimming upstream; a turn on an arc):
  the literal player was taken more often (Wild 13 → 18 of 105), so it was taken out.
- Keeping a still fish in the plunge pool through the lip bear's rest, and a "Go now: run from the foot" line: the
  pool's swiped line already comes everywhere in the pool (`leapPower` covers it), and holding the fish there stopped the
  test pilot's drift back to the foot; the playtest's pool case was the top-of-the-rapids case.

## Not reproduced

- The first-timer's 25 s nosed into a grassy bank at the fork with no "stuck" chip (T1691-1716): 300 scenes in the sim
  (five places from just below the fork to past it, both banks, five headings into the bank, W held) all brought the
  stuck chip within its 2 s or made way up the river. The camera hid the fish there (another session's work), so the
  fish may have been swimming slowly up the shallow margin rather than stuck.

## Switches and determinism

`return.bearLateReach` (1), `return.practiceHints` (0), `return.lureEachSay` (1) with `return.lureSay` (11 u), all placeholders in `params.json`.
No determinism hash moved (the cases never meet a bear's warning, the ledge or a lure in reach); a new case checks every
case with them switched off. No save change. Left alone: the camera in the rapids and at the fork, the marks' words and
arrows, the go mark that moves ahead, the stale captions and the objective in the corner (other sessions' work).
