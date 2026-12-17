# Polish after the ninth AI playtests: lines that contradict, the egg, the lake, the smolt run and the grounds (17 Dec)

From `docs/aiplay/firsttimer9.md` items 5 (the egg, lake-wait and grounds parts), 6, 7, 8 and its bugs (the sculpin
over the alevin, no ring on the fry in a later lake, the death card), and `docs/aiplay/wildgamer9.md` item 9 and death 1,
with the turn logs `docs/aiplay/playlogs/*9-turns.log`. Other sessions this round have the return's bears and
way-finding, the sea, the general mark words and the camera; nothing here touches those. Shots:
`docs/gallery/aifix-polish9-*-before/after.png` (`-before` from the build at 823df6b, `-after` from this one, renamed from the script's `<prefix>-<scene>.png`;
`PW_PORT=<port> PREFIX=<name> node tests/smoke/aifix-polish9-shots.mjs docs/gallery`,
`ONLY=pocket,sculpin,lake,ring,cool,school,grounds,death`). Tests: `tests/unit/aifixPolish9.test.ts` (17; `HW_PRINT=1`
prints the numbers below). No save change. Only the smolt run's determinism hash moved (school-mates keep up with the
fish); with `POLISH9_OFF` every case hashes as before.

## How a player perceives each change

- **The egg's pocket:** with "The water here has stopped. Crawl (W) to where the flecks move." the chip by the yolk
  ring now says "still water: crawl out (W)" from the first moment, never "in moving water", and the "turn right" or
  lingering "into the flow" chip gives way to it.
- **The sculpin beside the alevin:** where its body comes between the camera and the alevin it is dithered away, so
  the alevin and its ring are always seen.
- **The lake wait for the colours:** the chip says which half of "rest deep and still" is missing: "too shallow to rest:
  dive (C)" (with low fat "low fat: too shallow to rest. Dive (C)"), "deep enough: let go of the keys and keep still",
  "too shallow here to rest: out into deeper water", or "resting: least fat, colours faster". It shows with any fat.
- **In the lake wait, low fat** brings the lake's own line ("rest deep and still… for the least fat"), not the river's
  "Don't burst now: swim on steadily".
- **The grounds:** "A char is after the loose eggs… cover the eggs" goes the moment the eggs are covered, and
  "Driven off." comes the moment a charge (Shift or E) turns a rival or char away, not seconds later after a science
  line.
- **The season pass held by a bear:** the chip says "a bear is hunting: the season pass waits until it has struck"
  (touch showed it on the Pass button only).
- **The smolt run's merganser:** the green "past it · burst" mark stays where it first showed until the fish reaches it
  or passes it, then goes; it no longer moves while the player bursts at it.
- **The smolt school:** a fish that holds W keeps its school round it and in the picture (before, the school trailed
  behind the camera and a swimming player saw an empty river).
- **The estuary once ready for salt:** about half as many gull and seal warnings on the way out to the sea.
- **The lake's merganser:** the chip and the bird's mark always say the same ("dive" with "dive deep", "deep enough"
  with "stay deep"); before, the chip lagged the mark by half a second.
- **Over the warm weed shelf:** with the chip "warm over the weeds: it burns your growth. Out past them and deep" a
  green "cool water · out past the weeds" mark shows which way out is.
- **The fry's "this is you" ring** is steady while a Dolly Varden is within 14 u, in any life (it showed only in the
  lake's first five seconds).
- **The death card** says its cause once: "Taken by an orca" over the sibling line, not "Taken by an orca" over
  "Taken by an orca.".

## 1. The egg's pocket: caption and chip agree (firsttimer9 T799)

**Cause.** The pocket's chip (`ui/eggWay.ts`, round 4 of the phone playtests) showed from 0.3 of the way to still
water and chose its words by how still the water at the alevin already was (`flowHere` against 0.5). The caption
comes when the pocket begins, so for its first seconds there was no chip, then "in moving water" while the pocket
formed round the fish. And the flow cue (`FlowCueWatch`, which shares the chip's place and comes first) counted the
"working you loose" drift as a surge in the pocket (where that line is held back) and kept a lingering "into the
flow", so "turn right (D)" or "into the flow" sat beside "The water here has stopped" (seen in the shots).

**Change.** The chip shows from the pocket's start and reads by place: inside 0.85 × the pocket's radius (where full
stillness leaves the water at the old threshold) still water, outside it moving water (`EGG_WAY.byPlace`,
`pocketFrom`, `pocketEdge`). In the pocket the drift no longer counts as a surge for the flow cue, and a pocket,
sculpin or silt beginning with nothing shifting the flow clears the flow cue at once (`vitals.ts` `flowRead`,
`FlowCueWatch.step`).

**Before → after.** 12 first-life nests, the alevin lying still through the pocket, 2286 frames inside it: "in moving
water" 459 → 0 frames; no chip beside the caption 684 → 9 (the pocket's first frame). On screen
(`aifix-polish9-pocket-before/after.png`): before, "turn right (D)" beside the caption and no mark; after, "still water:
crawl out (W)" with the "moving water" mark.

## 2. The lake wait: which half of "deep and still" is missing (firsttimer9 T708-723)

**Cause.** The fish rested as told, but about 3.5 u down: in a warm year the top layer is warm, and the rest rule
(`returnLake.ts` restRate) needs 5 u (`return.lake.restDepth`, below the thermocline). The colours came on at the plain
rate (26% → 98% in 25 s), the chip kept saying "low fat: rest deep and still" (it only knew resting or not), the river's
low-fat line said "swim on steadily", and the heat-stress line said "find deeper, cooler water". Nothing said the
fish was too shallow.

**Change.** `ui/lakeFat.ts` reads the sim's own rest rule: too shallow (dive), the bed itself too shallow (out to
deeper water), deep enough but moving (keep still), or resting; with any fat (`LAKE_REST_CHIP.always`), with "low fat:"
first below 40% fat. New HUD words `return.cue.lakeDeeper`, `lakeStill`, `lakeOut`; `return.cue.lakeRest` reworded
("low fat: too shallow to rest. Dive (C)"). In the lake's wait the river's low-fat line becomes the lake's rest line
(`lakeWaitLine` in `captionConfig.ts`, applied by App).

**Before → after.** A literal player from 25% fat, 3.5 u down in the open lake (Field guide): holding still there as
the playtester did, 20.3 s and 1.2% fat to full colours; following the chip, 9.7 s and 0.6% fat. On screen
(`aifix-polish9-lake-shallow-before/after.png`): before, "low fat: rest deep and still" beside "Reserves are running
low… swim on steadily"; after, "low fat: too shallow to rest. Dive (C)". At 6 u, still, both read "resting: least fat,
colours faster".

## 3. The grounds' lines (firsttimer9 T768, T774, item 8)

**Cause (char).** A female covering steadily is always met by a char as the last gravel goes on: the char comes once
the eggs have been uncovered `spawn.char.delay` s, which falls about half a second before covering ends (10 of 10
covered redds in the probe, at 87% covered). Its line, a warning, showed and stayed beside "covered 100%".
**Change.** Once the eggs are covered the screen withdraws the char's and the gull's lines at once
(`screens/play.ts`, `Messages.withdraw(id, 0)`; covering already superseded them while waiting).

**Cause ("Driven off.").** E (act) also charges, so pressing E near a rival while covering drove it off; "Driven off."
waited 4 s behind a science line and came up when the player was doing nothing. **Change.** `spawn.chargeWorked` and
`spawn.charDriven` are warning tier: said the moment the charge works.

**Cause (pass).** The pass waits while a bear stalks or swipes at her (reviews 8 and 17); only touch said so.
**Change.** A chip on every screen: "a bear is hunting: the season pass waits until it has struck"
(`passBearChip` in `ui/riverWay.ts`, `spawn.cue.passBear`). Shots `aifix-polish9-pass-bear-before/after.png`.

**Left.** "Bear! Burst now, any way" with a burst 0.6 s long that still lost the fish (item 8): the playtester's burst
came on the turn after a 2 s wait, late in Field guide's 2.08 s warning; the line is the bears session's and the
warning was set by the owner (13 Dec).

## 4. The merganser's "past it" mark stays put (wildgamer9 death 1, T309-312)

**Cause.** `mergPass` (round 8) worked the spot out afresh each frame from the bird and the fish, so as the bird dove
and the fish burst it moved (right and up, then left, then ahead and down).
**Change.** The spot is kept from its first showing for that bird's hunt and goes once the fish is within 1.5 u of
it or 0.5 u past it (`MERG_PASS.hold`, `reached`, `past`; `forgetMergPass` for tests).
**Before → after.** A lone smolt on Wild steering for the mark 0.8 s late and bursting 1.5 s, 16 seeds: mark jumps of
over 1 u 7 → 0 (in 16 showings); taken 0 → 0.

## 5. The smolt school keeps up with a fish holding W (wildgamer9 item 9)

**Cause.** School-mates swam at most `flock.smolt.maxSpeed` (6 u/s) plus the current, and the pull to each one's
place trails it by about speed / `flock.smolt.anchor`; a fish holding W goes about 9.2 u/s, so the school fell
behind and sat behind the chase camera. The wild player saw "In a school it may take another fish" with an empty
river (T284; `aiplay9-wild-06`).
**Change (sim, placeholders).** While the player is not bursting a school-mate may swim up to 1.15 × the player's own
speed (`smolt.schoolKeepUp`), and each place round the player is led by 0.45 s of the player's own way through the
water (`smolt.schoolLead`). 0 for either restores the old school.
**Before → after.** Holding W for 40 s, 6 runs each, of 40 school-mates: within 6 u, Field guide 17.8 → 40, Wild 19.7 →
40; within 8 u and not behind the fish (in the picture) 3.8 → 25.4 (Field guide), 5.2 → 25.4 (Wild). On screen at 20 s (`aifix-polish9-school-before/after.png`).
**Balance (probe, smolt run, 200 per cell, deaths before → after):** Field guide 25/4.5/1 → 10.5/3.5/0%, Wild
53/21/11.5 → 32/9/5% (novice/average/skilled). The school's shield now works for a fish that swims as well as one that
drifts. Every cell is in its band except Wild average, now 9% against a band of 10-45%; if the owner wants it back
there, `smolt.schoolShield` on Wild (1.0 now) is the lever, or `smolt.schoolKeepUp` 0 keeps only the lead. Two older
tests changed with it: the side-channel trade-off's "the open channel costs the school more" (main 4.3 vs side 1.3
before; now about one school-mate either way, 0.8 and 1.1) and the predators' "before" tally, which now also switches
the school's keeping up off.

## 6. The estuary once ready (firsttimer9 item 7, T226-294)

**Cause.** Readiness came quickly while resting in the brackish band (44% → 100% in about 20 s), then the way out to
the sea was about 40 s of gull, seal, gull, seal: the estuary's gulls (every 6 s) and seals (every 13 s) came as often
after the fish was ready as before.
**Change (sim, placeholder).** Once ready (`estuary.readyDone`), the estuary's gull and seal clocks run at 1 / 2.5
(`estuary.readyCalm`; 1 as before).
**Before → after.** A literal player holding in the brackish water until ready, then swimming out, reacting 0.8 s
late (Field guide, 15 runs): from ready to the sea 13.3 s with 2.21 warnings → 12.9 s with 1.29 (14 runs that got ready); deaths 2 → 1 of 16.

**Left.** The seal's words flipping and its clipped label (marks session), the "to the open sea" mark against the bank
(seen in item 7, the smolt run's way-on mark is round 3's; not reproduced here).

## 7. The lake's merganser: chip and mark read together (firsttimer9 T136)

**Cause.** One reading (`fryBirdRead`) served the chip and the bird's mark, but the chip held a new reading 0.5 s
against flicker (`ChipHold`, Wild round 7) and the mark did not, so for half a second the chip said "the bird can reach
you: dive" beside "merganser · stay deep".
**Change.** The hold moved into the reading itself: "deep enough" must hold 0.5 s of sim time before it replaces a
danger reading; a danger reading (dive, too shallow) shows at once, so no way out is ever late; a jump in place or time
(a resume, a tool) reads afresh (`FRY_ESCAPE.readHold`, `readJump`, `readJumpU`; `VITALS.bird.hold` 0).
**Before → after.** A fry rocking across the bird's reach for 8 s: frames where chip and mark disagree 158 → 0.

## 8. The warm weed shelf: which way out (firsttimer9 T107-111)

**Cause.** "warm over the weeds: it burns your growth. Out past them and deep (C)" with nothing to show which way out
was; the first-timer wandered the shelf for half a minute.
**Change.** While that chip would show and no hunter is after the fry (and no char near, where hiding in the weeds is
right): a green "cool water · out past the weeds" mark 5 u past the weed edge, below the warm layer (`fryCoolMark`,
`FRY_COOL` in `ui/riverWay.ts`). Shot `aifix-polish9-fry-cool-after.png`.

## 9. Bugs

- **The sculpin over the alevin (firsttimer9 T24).** The sculpin's material had none of the hunters' lens fade; its
  body, lying over the alevin toward the camera as it probed past, hid it. It now carries the fade (`sculpin.ts`, the
  same injection as animals.ts, its own program key) and is in `LENS.kinds`, so parts between the camera and the alevin
  dither out. Shots `aifix-polish9-sculpin-before/after.png` (the sculpin held swimming away from the camera, just past
  the alevin).
- **No ring on the fry in a later lake (T842, T848).** The "this is you" glow pulsed only for the fry stage's first
  five seconds. It is steady (0.4) while a Dolly Varden is within 14 u (`charNear` in `youGlow.ts`,
  `YOU_GLOW.steady.fry`, `charNear`). Shots `aifix-polish9-fry-ring-before/after.png`.
- **The death card repeats its cause (T412).** `deathBody` (`ui/text.ts`) drops the cause from the start of the line
  under the heading; a line that is only the cause shows nothing.

## Left, and why

- **The first lake's camera** (item 6: the fry pitching into the bed and the view swinging with it): the camera
  session's.
- **Feeding the five bites took about 30 s** (item 6): the round 8 lake fixes (`fixes-lake8.md`) made the food mark keep
  its bite and say "deep food" only below the fry; nothing new was found here.
- **T172, on the bottom over the shelf with no deep-water mark:** not reproduced; the reading there said dive, not too
  shallow, so the fry was not on the shelf's bed.
- **T10, the egg's arrow against the chip:** the arrow shows where upstream is on screen and the chip the key that turns
  toward it; with the camera beside the alevin they can point different ways on screen. Left to the marks session (it
  was left at round 5 for the same reason).
- **The estuary's seal words and clipped label, the split's words against its ring:** the marks session's.
