# After the AI first-timer's fifth playtest (13 Dec)

`docs/aiplay/firsttimer5.md` played a Field guide first life whole from the screen (about 26.5 minutes, five sibling
deaths, the sixth fish spawned). The Wild playtest of the same day (`docs/aiplay/wildgamer5.md`) met the same places
from the other side: its rapids, falls, lake and estuary items were handed to this session too. This is what changed for
each item, how it was found, before and after, and how a player perceives it.

Owner's rule: every change should be perceived in normal play. Each fix ends with one line on what the player now sees or
hears. Shots are `docs/gallery/aifix-ft5-<scene>-before.png` and `-after.png`, made by
`node tests/smoke/aifix-ft5-shots.mjs` (the build before this session, `6b732b4`, on 4372 and this one on 4371;
`?quality=low`, 1280x720, the playtest's setting; each scene run on its own with `ONLY=<scene>`). Tests:
`tests/unit/aifixFt5.test.ts`, with the literal player's scenes in `tests/unit/ft5Play.ts` (a screen-only player acting
0.8 s after a line or mark appears). Owner checklist: 960-975 in `docs/milestones/M1.md`.

Left to other sessions (the coordinator's split): speech and read-aloud, `MarkWords` (the side hysteresis of every
mark's turn words, including the fry's food and weeds marks flipping), menus, the nets and the coast.

## Per finding

| # | Finding | Who found it | Changed | Player perceives |
|---|---|---|---|---|
| 1a | Lake bear: "drop back until it swipes" never resolved | first-timer | lake bears get an out-of-reach mark and a go time, as river bears | "It has swiped. Go now" and a green ring into home |
| 1b | Nothing on screen showing the way home | first-timer, Wild | the HOME mark shows from the moment the colours are on | a blue HOME mark or edge arrow at once |
| 1c | HOME mark led into dead-end coves ("back out") | first-timer | the fork's "back out" no longer shows in the lake; the plume keeps to open water | marks that lead over open water into home |
| 1d | Resting deep drifted the fish back into the trough | Wild | a resting fish in the lake holds its place | the fish stays where it rests |
| 1e | "let go, drift back" names no key | Wild | "let go of every key, drift back" | the drift mark says what to do with the keys |
| 2a | "stuck" chip up 16 reads in a row | first-timer | with no mark to turn toward, a chip that doesn't free the fish names the other way | the chip changes side after a few seconds |
| 2b | Stuck chip and upstream mark named opposite turns | Wild | the chip follows the turn toward whichever way-on mark shows | chip and mark name the same key |
| 2c | Falls marks changed from read to read; guide named none | first-timer, Wild | each mark holds 1.6 s; the guide's step names them | one mark at a time; the guide says which ring |
| 2d | Practice ledge line on screen through the falls | Wild | the falls' line and a leap's miss lines replace it | the ledge's line goes at the falls |
| 2e | "go now · past the bear" stayed up after passing | Wild | the mark goes once level with the bear with it behind | no ring pointing back |
| 2f | Drifting back from a bear brought "swimming back down" | Wild | not said within 6 s of a bear's warning, strike or go time | no wrong-way line while waiting out a bear |
| 2g | Camera in a bank or a boulder | first-timer, Wild | not reproduced (see below) | none |
| 3a | Bear's label over "best gravel · busy" | first-timer | rings are laid out before edge arrows | both labels readable |
| 3b | "to the open sea" ring lost its label beside birds | first-timer | a ring with no room for its words steps aside as an arrow | the ring keeps its words |
| 3c | Sea hunters' marks said only SHARK / ORCA | first-timer | the mark says which way to turn to have it beside you | "turn right till it is beside you, swim" |
| 4 | "to the open sea" arrow flipped sides | first-timer | turned round, the mark sits off one side and holds it | one turn named until facing out |
| 4b | "Ready for the sea" came under two gull marks | Wild | the ready line and the open-sea mark wait while gulls warn | the guide says "ready, but gulls overhead: dive" |
| 5a | E at the site's rim: nothing happened, nothing said why | first-timer | ring drawn inside the gravel's edge; a "just off the gravel" line; the step no longer hides the "no gravel" lines | the ring is the dig area; a line says move in |
| 5b | "Wait… for a male" after a male had joined | first-timer | the step's readout says whether a male is beside the redd | "a male is beside the redd: stay over it" |
| 5c | Char line at "covered 100%" | first-timer | readouts round down: 100% only when done | "covered 99%" until the eggs are covered |
| 6a | Three cards with the same line, none Suggested | first-timer | a card leaning another way says so, else a line says they all lean alike | the cards differ, or say why they don't |
| 6b | Fry guide jumped from step 4 to step 6 | first-timer | not changed: step 5 was done during step 4 | none |
| 6c | Near-blank teal frame in the weeds | first-timer | not reproduced | none |

## 1. Crossing the home lake

**1a. The lake's bears (sim, params `return.lake.bearGo` 1, placeholder; 0 switches it off).** A lake bear notices a fish
within `return.lake.bearNotice` (11 u) in shallow water, warns, and swipes 1.5 s later at where the fish was going. The
playtest's player did what the low-fat line said, drop back out of reach until it swipes; it swiped and missed every 7 s
(the play log has bear warnings at 103, 110, 118, 127, 135 s, all while Vetch held off the home mouth), but nothing said
it had, so the next warning came with another "drop back" line and the player never went. River bears have had a go time
since round four; lake bears had none, and no out-of-reach mark (`bearEscapeView` stopped at the river's end). Now, in
`returnLake.ts`: the warning lasts long enough to get out of reach (as a river bear's, up to `return.bearWarningMax`);
while it warns, an out-of-reach mark shows (`lakeEscapeView`: where the fish ends up if it lets go, when that is clear of
the swipe, labelled "let go of every key, drift back"; else the quickest spot no nearer the swipe than the fish is now, so
a fish rushing into a mouth is not sent on into it); and after a swipe that misses a ready fish off the home site the
bear rests long enough to swim from where the fish waits to past it (`lakeGoWindow`, the river's `return.bearReact`,
`bearGoSpeed`, `bearRest`, `bearRestMax`), with "It has swiped. Go now…" and a green "go now · past the bear" ring up the
home stream or onto the home beach (`lakeGoView`, through `bearGoView`). `return.lake.bear` (and its short line) now says
"Drop back out of its reach (marked) until it swipes and misses, then swim (on) past it while it rests"; the go line
supersedes it.

Literal player at the home site (16 seeds per cell): following the lines, out of reach then on "Go now":

| | before (no go time) | after |
|---|---|---|
| Field guide, creek | home 0, still waiting after 14 s 16, bear warnings during the wait 16 | home 16, "Go now" 13 (3 got in before the bear warned) |
| Wild, creek | home 0, still waiting 16, warnings 16 | home 16, "Go now" 16 |
| Field guide and Wild, beach | | home 16 of 16 each, none taken |

A whole crossing once ready, following only what the screen shows (HOME mark, out-of-reach mark, go mark; holding still
with nothing on screen), 20 seeds per cell: before (old plume, mark only once lost, no go time) home 0 of 20 in every
cell, about 120 s a run with nothing on screen; after home 20 of 20 in every cell (creek and beach, Field guide and Wild),
none taken, 11-19 s, 0 s with nothing on screen.

*Player sees:* at the home mouth a green ring says where to wait, then "It has swiped. Go now" and a green ring into
home (`aifix-ft5-lake-bear-warn-*`, `aifix-ft5-lake-bear-go-*`).

**1b. The HOME mark at once (UI; `return.lake.pullAlways` 1, 0 for the old delay).** The mark waited until the fish had
been off the home plume `return.lake.pullAfter` (4 s, longer for an unclear scent). A fish on the plume but facing away
saw no specks and no mark (turns 1643-1650, 1731-1739, 1752-1758). It now shows from the moment the colours are on, and
near the end of the plume it goes on into the site (up the home stream, onto the home beach: `siteInside`). While a go
time is open its ring stands in for it (two rings on one mouth pushed each other's words about). The guide's lake step
says "Follow the blue home mark (or the light at the edge) and the pale specks… into home".

*Player sees:* a blue HOME mark or edge arrow the moment "Ready: go home" comes, wherever the fish faces
(`aifix-ft5-lake-home-before/after.png`).

**1c. Coves and "back out" (sim layout, UI).** The "back out" mark at turns 1722 and 1759 was the fork's
(`forkWay`, review 14): it had no limit up the river, so in the lake a fish on the wrong branch's side of the home river's
line was told to back out toward the fork, behind it; it now stops at the river's end. And the plume itself ran over
land: a straight line from beside the inlet trough to the site, bent sideways, crossed water shallower than 1.2 u in 15
of 30 creek lakes and 17 of 30 beach lakes (one ran along the shore for half its length). The plume (`plumeAt`) now starts
on the trough's centre line, keeps inside the trough while in it, and is drawn in toward the lake's middle wherever it
would cross water under 2 u deep, easing off as it nears the site; 0 of 60 lakes cross shallow water now
(`return.lake.plumeOld` 1 restores the old line). The specks and the HOME mark follow the plume, so both now lead over
open water.

*Player sees:* the marks and specks lead across open water into home; no "back out" in the lake.

**1d. Resting in the lake (sim; `return.lake.restHold` 1, 0: carried as before).** The lake drains out through the inlet
trough, so a fish resting still just past the river's end was carried back down into the river (Wild: the fish drifted
back to the river's last bear). A fish resting still and deep (`return.lake.restDepth` × 0.6) while its colours come on
now holds its place against the flow. Literal player resting in the trough for 20 s: before carried from x 259 to 226
(19 u into the river), after 258.

*Player sees:* "rest deep and still" keeps the fish where it rests.

**1e. "Let go" (words).** The drift mark read "out of reach · let go, drift back"; the Wild player held S, which holds the
fish against the current. It now reads "out of reach · let go of every key, drift back".

## 2. The rapids and the falls

**2a-b. The stuck chip (UI, `StuckWatch`).** Where a way-on mark shows (the falls' mark in the plunge pool, the fork's, or
"upstream"), the chip now names the turn toward it as the fish turns (changing side only past 0.3 rad the other way), so
it never names the opposite key to the mark (Wild T1779, T861). Where no mark shows, a chip that has not freed the fish
after `STUCK.retry` (2.5 s) names the other way (the first-timer's 16 reads of "turn right"). Literal player: chip and
mark agree in 24 of 24 stuck cases on both banks; nose into a wrong river's bank, the chip changes side every 2.5 s
until freed.

*Player sees:* the red chip and the blue "upstream" ring name the same key (`aifix-ft5-stuck-after.png`).

**2c. The falls' marks (UI, `FallsWay`; `FALLS_WAY.hold` 1.6 s).** A mark, once shown, keeps its words and place 1.6 s
before another takes its place (a bear's warning, a leap or getting over still clear it at once). Measured with a fish
going up the pool and back, the launch spot passing under a control every third of a second: before 27 changes in 12 s,
the shortest 1 frame; after 8, none shorter than 1.6 s. The guide's falls step now reads 'Over the falls: from the "run
from here" ring, swim at the "leap here" ring just under the surface, holding burst (Shift). A full leap ring means it
will clear.'

*Player sees:* one mark at a time, long enough to read, and the guide names it (`aifix-ft5-falls-before/after.png`).

**2d.** `return.falls` and each `return.leapMiss.*` line supersede the practice ledge's lines (`PRACTICE_LINES`).
*Player sees:* "A low ledge by the bank…" goes when the falls are reached.

**2e.** `bearGoView` gives no mark once the fish is level with the bear and the mark is behind it. *Player sees:* no
"go now" ring pointing back after the bear is passed.

**2f.** `StuckWatch` says nothing about swimming back down within `STUCK.bearAfter` (6 s) of a bear's warning, strike or
go time. *Player sees:* drifting back from a bear as its mark says brings no wrong-way line.

**2g. Camera in a bank or boulder: not reproduced.** `tests/smoke/aifix-ft5-camera.mjs` runs the real `CameraRig` and scenery probe,
1,632 runs of 4 s from the rapids to the lake, fish turning along both banks and the divider, with and without a hot
threat on the bank pulling the camera's look: the camera never ended under the ground, in a wall or inside rock; at most
the bank filled 56-60% of the view in about 1% of frames, with the fish pressed against it. Shot 1563 (Alder's start
above the falls, a bear warning within 2 s) and Wild T1620 may come from something the harness leaves out (the death
beat's camera, a cinematic, the phone's frame shift); left open.

## 3. Marks that hide each other, and the sea's hunters

**3a-b. Layout (UI, `markerLayout.ts`).** Rings on their targets are now laid out before edge arrows, so an arrow steps
along its edge off a ring's label instead of pinning it (the grounds' bear over "best gravel · busy"). A ring whose
label has nowhere to go no longer loses it: it steps aside to the nearest clear spot as an arrow pointing back at its
target, and only where there is none is its label left out (the estuary's "to the open sea" beside two bird marks).
*Player sees:* both labels readable.

**3c. Orcas and salmon sharks (UI, `threats.ts` `acrossTurn`).** Both charge in a straight line at where the fish is when
the warning ends (`stepCharger`). The mark now says what works: "turn left (or right) till it is beside you, swim" (the
smaller turn to have it square beside the fish; straight ahead or behind, one side kept per hunter) or "beside you: swim
on across". Literal player, a charger from 8 bearings × 6 seeds, reacting 0.8 s late:

| | following the mark | circling (W+D, as the playtest's loop) |
|---|---|---|
| shark, Field guide | 48/48 live | 12/48 |
| shark, Wild | 48/48 | 6/48 |
| orca, Field guide | 48/48 | 21/48 |
| orca, Wild | 48/48 | 0/48 |

*Player sees:* "SHARK · TURN RIGHT TILL IT IS BESIDE YOU, SWIM · ON YOUR RIGHT" (`aifix-ft5-shark-before/after.png`).

## 4. Leaving the estuary

**4. The open sea mark's place (UI, `riverWay.ts`; `MarkWords` untouched).** The mark sat 14 u straight down the
estuary, so a fish turned round had it behind and its turn words swapped as the heading wobbled. Facing back up the river
(heading cosine below -0.1), the mark is now put 100° off the heading on the side of the shorter turn, chosen as it turns
away and held until it faces down the river again (cosine above 0.3); then it goes back down the estuary ahead. The river's
"downstream" mark does the same. A fish wobbling ±0.35 rad about straight back for 5 s: side changes before 5, after 0;
turning toward the mark and swimming leads out to sea (3 of 3 seeds).

*Player sees:* "to the open sea · turn right (D)" at one edge, the same until facing out
(`aifix-ft5-estuary-turned-before/after.png`).

**4b. Gulls (sim caption timing; `estuary.readyWaitBirds` 1).** `estuary.ready` waits while gulls are over the fish, the
open-sea mark too, and the guide's readout says "ready, but gulls overhead: dive until they strike". *Player sees:* no
"swim on out" while the gull marks say dive (`aifix-ft5-estuary-gulls-before/after.png`).

## 5. Spawning

**5a. The rim.** The first guide step covered `spawn.needGravel` and `spawn.needGravel.high`, so the lines saying why E did
nothing never showed. It no longer covers them; E held within `spawn.rimNear` (1.5 u, placeholder; 0 off) outside a
patch says `spawn.needGravel.rim` ("Just off the gravel. Move in, inside the ring, stop and dig"); and the redd-site
rings are drawn 0.35 u inside the gravel's edge (`REDD_SITES.outside` -0.35), so everywhere inside a ring can be dug.
*Player sees:* the ring is the dig area, and a line says to move in (`aifix-ft5-rim-before/after.png`).

**5b.** The waiting step reads "Wait over the finished redd, inside its ring. Let go of the keys: you hold your place
there, and spawn when a male is beside you", with "a male is beside the redd: stay over it" or "no male yet: one will
come".

**5c.** The char's line at "covered 100%" was true: the readout rounded 99.6% up, the player let go of E, and the eggs
were still loose. Readouts now round down. *Player sees:* "covered 99%" until the eggs are covered.

## 6. Smaller

**6a. Offspring cards (UI, `litterLines`).** Where every card would say the same line, a card whose fish clearly leans
another way this year says that; if they still all read alike, a line under the cards says so (`offspring.fit.alike`:
"All of them lean the same way for the coming year, so none stands out: the bars show by how much each does.").

**6b. Fry step 4 to 6.** Step 5 ("Keep cover close…") was done while step 4 (feeding) was up: the lesson's char came,
the fry hid in the weeds, and when the feeding goal was reached step 5 was already done. Left as is: the step's job had
been done; the counter jumping is the only trace.

**6c. The near-blank teal frame (shot 14): not reproduced.** A fry placed deep in the weed bed draws as expected. A
fully black frame did appear in the shot script when it jumped straight back from the spawning grounds to the fry; that
is the playtest tool's jump, not normal play.

## Rule changes, determinism and balance

Params added (all placeholder): `return.lake.bearGo`, `return.lake.pullAlways`, `return.lake.plumeOld`,
`return.lake.restHold`, `estuary.readyWaitBirds`, `spawn.rimNear`. No save change. Determinism: only the case "spawn
female, choice and pass off" moved (the scripted female holds E just off a patch, so `spawn.needGravel.rim` replaces
`spawn.needGravel` from its first quarter); with `spawn.rimNear` 0 it hashes as before (`BEFORE_FT5`). The return's case
never reaches the lake; no other hash moved.

Return probe (`scripts/balance/probe.ts -- return 200`, the same seeds before and after; the bots dash past bears and
follow specks, so little moves): deaths novice/average/skilled, Field guide 36.5/23.0/6.0% → 37.5/21.0/5.5%, Wild
70.0/38.5/22.0% → 69.5/36.0/20.5%; deaths on the lake crossing (of 155/164/195 and 78/138/171 that reached it) Field guide
28/10/7 → 30/6/6, Wild 19/17/16 → 18/12/13 (bear deaths there Wild 9/7/0 → 6/3/0); time in the lake unchanged (29-38 s).
Spawning probe (`-- spawn 200`): identical before and after (deaths Field guide 12.5/5.5/4.0%, Wild 15.0/10.5/5.5%; the rim line changes no rule).
