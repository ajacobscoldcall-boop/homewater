# Finding the way on the return and the play camera, after the AI playtests of round 9

Fixes for the return's way-finding cues (the bank, stuck and upstream cues and the coast's mark) and the play camera,
from `docs/aiplay/firsttimer9.md` (item 2 and the bug at turn 610) and `docs/aiplay/wildgamer9.md` (items 3, 5 and 6).
UI and camera only: nothing in `src/sim` changed, nothing saved changed shape, no determinism hash moved. Tests
`tests/unit/aifixNav9.test.ts`, the literal players in `tests/unit/nav9Play.ts`; shots
`docs/gallery/aifix-nav9-*.png` and `aifix-nav9-before-*.png` (`PW_PORT=<port> PREFIX=<name> node
tests/smoke/aifix-nav9-shots.mjs docs/gallery`, the build before on 4721 and after on 4720).

## 1. Above the falls, nosed into one bank after another with nothing on screen (first-timer 9 item 2)

**What the player saw.** After the falls the river is narrow (14 u, then two 6 u branches past the fork). Holding W with
small turns, the fish ran into a bank again and again (turns 663-700, `aiplay9-ft-19`): a wall of bank, no mark, no
chip; one stuck chip in the whole stretch (T611); 84% fat at the mouth, 28% in the lake.

**Cause.** The stuck chip and the upstream mark came only for a fish that got nowhere: swimming but moving over the ground
slower than 0.7 u/s for 2 s (`STUCK.after`), or facing downstream. A fish swimming into a bank at 20-60 degrees slides
along it up the river at 1.5-4 u/s (the shallows rule in `swim.ts`): it is making headway, so it was never "stuck",
while the chase camera, looking along its heading, shows nothing but the bank. A probe (fish above the falls, W held
into the bank, 8 s): at 20-60 degrees the fish pressed the bank 4-7 s and slid 13-33 u up the river with no chip and
no mark; only at 60-80 degrees did the stuck chip come, after about 3 s.

**Change.** `StuckWatch.bank` (`src/ui/wayCues.ts`, tuning `STUCK.bankThrust/bankAfter/bankClear`): swimming with the
bank just ahead of the nose for 0.8 s, sliding or not, is "against the bank" until the nose has been clear of it for
0.6 s. Then, anywhere on the return, a chip names the turn toward the way on, "against the bank: turn left (A)" (new
HUD words `return.cue.bankLeft/Right`; the side as the stuck chip chooses it: toward whichever way-on mark shows, held
while it stays), and in the home river the upstream mark shows too (`StuckWatch.point`; by the fork the fork's own HOME
or "back out" mark leads, one mark per place). The Documentary view's upstream light follows the same rule
(`docPoint`). The stuck chip keeps precedence when the fish really is held.

**Before and after (literal player, `bumpUpRiver`).** A player who holds W all the way and reads the screen once a second:
a chip or mark that names a turn gets a short tap of that key, "ahead" gets nothing, and after 2 s of nothing but bank
it guesses a side. From above the falls to the lake, 48 fish (faint and clear scents, 12 seeds, two starting headings):

| | reached the lake | seconds | nosed into a bank | of them with nothing on screen | longest such stretch | fat spent |
|---|---|---|---|---|---|---|
| before | 48/48 | 36.8 s | 11.9 s | 9.6 s | 12.9 s | 20.3% |
| after | 48/48 | 24.4 s | 3.7 s | 1.3 s | 0.8 s | 13.5% |

The chip's turn and the mark's never named opposite keys (0 of 1,187 reads).

**From the screen.** `aifix-nav9-before-bank.png` / `aifix-nav9-bank.png`: up the home branch past the fork, W held
into its outer bank. Before: the bank fills the screen, no chip, no mark. After: "against the bank: turn left (A)"
beside the rings and "upstream · turn left (A)" at the left edge.

## 2. At the coast, nosed into the bank with no mark of any kind (first-timer 9, turn 610)

**Cause.** The magnetic track's pull is shown only out to 2 u short of the coastline (`trackView`), and the coast's
"home river" mark (`coastWay.ts`) only once the fish has been up the home river, or after 3-15 s among the mouths
(15 s for a clear scent). A fish nosed into the coastline beside its own home mouth had neither.

**Change.** `CoastWay.step` is told when the fish is pressed into a bank (`StuckWatch.bank`, as last seen): beside the
home mouth (within `COAST_WAY.pressBand` u of its banks) the "home river" mark shows at once, in front of the mouth so
the way to it runs along the shore; elsewhere among the mouths the time to the mark runs `COAST_WAY.pressRate` (3×) as
fast while the fish presses into a bank. The bank chip of item 1 names the turn toward it.

**Before and after (literal player, `coastPress`).** Nosed into the coastline beside the home mouth (24 starts: faint
and clear scents, either side, three headings), holding W and steering at a mark once one shows: nothing on screen
while nosed in 13.5 → 2.8 s on average; into the home river within 30 s 11 → 24 of 24.

**From the screen.** `aifix-nav9-before-coast.png` / `aifix-nav9-coast.png`: before, the bank and nothing else; after,
"home river · turn left (A)" and the chip "against the bank: turn left (A)".

## 3. Held by the current mid-river, the chip said "away from the bank" (Wild 9 item 3)

**What the player saw.** Alder, T2105-2135: fat under 15%, heat stress full, W held mid-river under "go now · burst
past the bear · ahead"; at T2118 "stuck: turn right (D), away from the bank" with no bank in sight
(`aiplay9-wild-23`), and the chip naming a turn while the marks said "ahead" (T2125-2129).

**Cause.** A fish under 15% fat swims at 0.7 of its thrust and full heat stress takes a quarter more off; in the
home river's riffles that is too little against the current (probe: 0.1 fat, stress 1, 5 s of W mid-river: -0.4 to
+5 u). The stuck rule then fired (slower than 0.7 u/s over the ground), and the stuck chip knows only one cause, a bank,
so it named a turn "away from the bank". Turning does nothing there; the current is slower toward the banks (the
river's edge factor halves it at the bank) and in pools.

Not mine, left to the bears agent: before T2105 (fat 29-21%) the fish was not stuck (about 2 u/s up the river in the
probe); the go mark staying at one place on screen is the go mark's own business.

**Change.** `StuckWatch.pinned` tells why a stuck fish gets nowhere: a bank or rock ahead of its nose ('bank'), or,
facing upstream with open water ahead, the current ('current'). Held by the current (or making no headway outside the
rapids), the chip says what works and names no turn: "no headway: keep near a bank, where the current is slower"
(`return.cue.current`), and while heat stress is past the heat line's own threshold (`return.water.stressCaption`) "no
headway, and too warm: rest low in a deep pool first" (`return.cue.currentHot`), as the heat line says (the water by
the banks is shallow and warmer; deep pools are cooler near the bottom and slower). The rapids keep their own "no headway: short bursts (Shift), rock to rock". Red like
the stuck chip.

**Before and after (`pinnedByCurrent`).** A weak, heat-stressed fish mid-river holding W 10 s, six riffle starts: before,
the chip "stuck: turn …, away from the bank" with no bank ahead for 7.8-8 s of the 10; after, the current chip within
2-2.2 s and never a turn. A literal player who does what it says (taps toward 1.5 u off the nearer bank and swims on),
fat 10%, heat stress 0.2, riffles where it stalls, 20 s: 16.8 u up the river staying mid-river, 25.9 u near a bank.

**From the screen.** `aifix-nav9-before-current.png` / `aifix-nav9-current.png`: before, "stuck: turn right (D), away
from the bank" mid-river under "upstream · ahead"; after, "no headway, and too warm: rest low in a deep pool first"
beside the heat line "Find deeper, cooler water and rest" (they agree), under "upstream · ahead".

## 4. The fish facing the camera (Wild 9 item 6)

**What the player saw.** The fish often seen head-on or side-on, in the river (T1352, T1393, T2110, T2133) while bears
warned, at sea and in the lake; steering by eye was impossible, so it steered by the marks' words.

**Cause, measured.** `tests/unit/cameraScenes.ts` gained a flag, `faces`: the camera ahead of the fish's beam, so its
head is nearer the camera than its tail (framed moments included). Every swing the rig makes (the view's own angle,
the swing toward a threat, the dodge round scenery, nosed into a bank, the boom's lag on a turn) was held within
`CAMERA.dodge.maxOff` = 1.7 rad of the fish's tail (camera round 8): up to 97 degrees, 7 degrees ahead of the beam.
The swings that reached it: a river bear warning behind or beside the fish (the threat swing, up to `clockSwing` 1.6
rad, turns the boom toward the front on the side away from the bear, and the gaze looks back past the fish at the
bear: the fish seen from its head side, `aiplay9-wild-13`), side-on framing in the plunge pool with the lip bear, and
the wide dodges in the rapids. Frames with the fish facing the camera before: home river with its bears (river8Play's
literal player, 8 runs × 2 views) 286 of 24,378; camera round 8's scenes (the playtests' river paths, the falls, the
plunge pool, the rapids) 943 of 34,344; round 8b's scenes 150 of 6,996.

**Change.** `CAMERA.dodge.maxOff` 1.7 → 1.35 rad (77 degrees off the tail), and the nosed-in swings (`CAMERA.nose.
offsets`) to the same reach: the camera always sees the fish a little from behind, every swing included. A bear behind
the fish is then off screen, shown by its edge arrow ("bear · behind · on your right").

**Before and after (same scenes).** `faces` 286 → 0, 943 → 0, 150 → 0. The other flags: river with bears walled
164 → 148, veiled 28 → 25, close 10 → 7, hidden 5 → 4, inside 1 → 0; round 8's scenes inside 17 → 16, out 9 → 4,
hidden 68 → 71, close 43 → 57, edge 3 → 2, veiled 72 → 79, walled 2,372 → 2,295; round 8b's scenes inside 5 → 6, close
1 → 7, walled 317 → 355 (4.5% → 5.1% of frames; its test allows 18%), veiled and edge unchanged. `front` and `down`
stay 0 everywhere; `aifixCam8.test.ts` and `aifixCam8b.test.ts` pass unchanged.

**From the screen.** `aifix-nav9-before-bear.png` / `aifix-nav9-bear.png`: a river bear warning behind the fish while it
holds its place (S). Before, the camera 86 degrees off the fish's nose, looking back down the river at the bear, the
fish side-on with its head toward the camera; after, 120 degrees, behind the fish looking up the river, the bear's edge
arrow "bear · behind · on your right".

## 5. At sea, "the camera looked straight down" and every mark sat along the top (Wild 9 item 5, the camera part)

**Measured, not changed.** At T632-634 the player held dive (C) with W at the start of the ocean stage. The rig never
looks more steeply down than the chase view's limit (`CAMERA.viewPitch.chase.down`, 0.6 rad, 34 degrees) unless the
fish itself would leave the picture: in a sim probe of that dive the view looked at most 31 degrees down, and in the
built game after 2.2 s of W and C 25 degrees down before and 29 after (`aifix-nav9-sea.png`). The marks sat along the top because the food
and the passing seal were 10 u and more above a fish that had dived, outside the view's 0.38 rad up; their words said
"rise". The deep sea is a uniform colour with no surface or bed in view, which reads as looking straight down. Nothing
to change in the camera; the marks' words and layout belong to the marks agent.

## How a player perceives each change

- Swimming into a bank in the home river or at the coast, a chip says within a second which way to turn ("against the
  bank: turn left (A)"), and in the home river an "upstream" mark shows the way on.
- Nosed into the coastline beside the home river's mouth, a "home river" mark appears at once.
- A weak fish held by the current mid-river is told "no headway: keep near a bank, where the current is slower" (or,
  heat-stressed, to rest low in a deep pool first), not to turn away from a bank that isn't there.
- The camera always shows the fish a little from behind, never its face, also when a bear warns behind it.

## Left

- The go mark at T2070-2088 (fish moving about 2 u/s while the mark seemed fixed on screen): the bears agent's.
- The lake's resting camera in the bank (Wild 9, T1446, T1453) and the practice ledge's camera inside the bank (T1918):
  not reproduced in the scenes here; left.
- A wrong branch past the fork for a faint scent: still no upstream mark there (it dead-ends; the scent says which branch);
  the bank chip names the turn to open water.
- Turning on the spot into a root (first-timer 9, T688): the camera round 8b's `hidden` frames are about level (68 → 71).
