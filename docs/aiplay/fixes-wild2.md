# Wild from the screen, round two: what changed (12 Dec)

Fixes for the two Wild round-two playtests, `wildgamer2.md` and `wildgamer2b.md` (a skilled player who skips the guide,
seeing only the screen), and for the spawning-grounds part of `firsttimer2.md`. The balance bots never met these
problems because they read the simulation; each fix makes the screen say what the bots know. Readability and
instructions first; a rule changed only where a true, readable instruction still could not be followed, with a switch
that restores the old rule exactly (the determinism test's `WILD2_OFF` case proves every hash comes back).

How it was checked:

- **The literal player** (`tests/unit/player.ts`) did what each line says, a screen-only player's 0.8 s late
  (`tests/unit/aifixWild2.test.ts`), before and after.
- **From the screen:** `tests/smoke/aifix-wild2-shots.mjs` sets each moment up in the built game under Playwright's fake
  clock (as the `tests/aiplay/` harness plays) and photographs it; shots `docs/gallery/aifix-wild2-*.png`. Local probes in
  `tests/aiplay/out/w2probe/` (git-ignored) read the markers off the page while the estuary's seals came, and turned a
  fry round on the lake's shelf.
- **Probes** (`scripts/balance/probe.ts`, 200 lives per cell, both difficulties) where a rule moved.

Nothing saved changes (no schema change).

## What a player perceives (the owner's rule: every change must show in normal play)

Each fix was checked from the screen at `?quality=low` (and Medium), 1280x720, guide off, at the moment it matters:
`node tests/smoke/aifix-wild2-shots.mjs` (`Q=low`), shots `docs/gallery/aifix-wild2-*.png`. None sits under the guide
box, a caption or the objective.

| Fix | What the player sees, hears or can now do | Shot |
|---|---|---|
| Clock on edge arrows | A seal's arrow at the screen's edge has a small pie beside it that empties as it strikes | `estuary-seal-clock` |
| Seal line | "A seal. Side-on and hold still (S); burst (Shift) as it lunges." on screen with the warning; mark "seal · still, burst on lunge" | `estuary-seal-clock` |
| Edge labels on screen | The arrow's words start at the left edge instead of running off it | `estuary-seal-clock` |
| Turn words | Arrows say "turn left (A)" / "turn right (D)" (places to go) or "on your left / right" (hunters), steady while turning | `nets-to-gap`, `spring-marks`, `split-turning` |
| Rise / dive words | "thick food · turn right (D) · rise (Space)", "thin food · dive (C)" at sea | `sea-seal-ahead` |
| Nets routed | Beside the mesh the green ring reads "to gap" and sits out in open water in front of the gap | `nets-to-gap` |
| Your redd | A pale ring on the bed and a "your redd" mark while she is off it | `your-redd` |
| Waiting over the redd | Letting go near the redd, she stays and eases back over it instead of drifting off | (play: checklist 637) |
| Spawning lines | "A male has joined you", "Another male…", "He is beside you over the redd. Keep still: the eggs are coming" at once | (play: checklist 638) |
| No gravel, high | "No gravel under you. Go down to the bed (C)…" | (play: checklist 639) |
| Sea seal | The first seal appears to the side, in view, with its ring and pie | `sea-seal-ahead` |
| Spring | "outlet · leave" and "weeds · stay" marks; "Staying another year? …" before it happens | `spring-marks`, `spring-staying` |
| Split marks | "main channel · fast, open" and "side channel · slow, roots" at night | `split-marks` |
| Lake shelf camera | Facing the shore the view shows water above the slope, the fish in frame | `shelf-before-after` |
| Field guide switch | Settings on a Wild line says "Field guide steps: None on Wild" | `settings-wild` |
| Smaller lines | "The low water took its toll" (cool low-water year), "The pull has faded" a moment later, gull and salt lines in the estuary in order | (play: checklist 646, 649) |

Not perceivable, so not claimed as a fix: none were dropped; the determinism `WILD2_OFF` switches exist only to prove
the old rules come back.

## 1. The estuary's seals were the wall

**Cause.** Two things. (a) A hunter's warning clock (the pie inside its ring) was drawn only on a ring: once the mark was
an edge arrow there was no clock, so "as its ring runs out" could not be timed. (b) The line itself led players wrong.
"It lunges straight as the ring runs out: burst across its path" was read as "burst across as the ring empties"; but the
seal aims its lunge where the fish *will be*, from the fish's velocity at the moment it lunges. A fish already bursting
across is led and caught; and in the estuary, 16 u wide, a fish that keeps bursting "across" ends against a bank with
the seal coming along it. The literal player showed it: holding in the brackish water as the objective says (about five
seal warnings in the wait on Wild), the AI player's reading survived **11 of 30** times.

**What works**, found over seeds: turn side-on to the seal and hold still (S); when its ring runs out and it lunges,
burst. Still at the lunge, the seal aims at where the fish is; the burst then takes it out of the line. Wild, 0.8 s late,
the whole wait to "ready for the sea" and on: **29 of 30** live (Field guide 30 of 30), with gull shadows dived from as
the line says.

**Changes (no rule change):**
- Every warning mark keeps its clock: an edge arrow shows a small pie beside it (`.threat.clock.off .pie`,
  `hudView.ts`: the clock's `--left` now sits on the marker, read by the ring's pie and the arrow's alike).
- The line, the mark and the objective say the move that works: `smolt.seal` "Turn side-on to it and hold still (S).
  When its ring runs out and it lunges, burst (Shift)", a short line, the mark "seal · still, burst on lunge", the
  smolt objective and the Field guide step.
- The camera looks fully toward a hunter whose warning has a clock and may swing up to `CAMERA.clockSwing` (1.6 rad)
  toward it, so a seal beside a fish turned side-on stays on or near the screen (render only).
- Edge arrows' labels keep on screen (they ran off the left edge): an arrow at the left edge starts its label there, one
  at the right ends it there, long ones wrap.
- From `wildgamer2b` (d): in the estuary a gull warning has its own line, `estuary.gulls` "Dive out of their reach until
  they have struck, then rise back into the brackish water: the salt below costs energy", and "Too salty, too soon. Rise…"
  waits while gull shadows are up (it came two seconds after "go deep").

## 2. The GAP arrow led into the mesh

**Cause.** The gap ring pointed straight at the gap. From beside the mesh (after a glance, sliding along it), a gap off
to the side or behind is reached by turning, and a turn there swings the fish into the mesh head-on. The track's pull
did the same when it led to a gap.

**Change (HUD only):** `routeToGap` (`markerLayout.ts`): a gap whose sideways distance is more than 1/`NET_GAP.slope` of
the fish's distance short of its line is pointed at by way of a spot straight out from it, `slope` × that sideways
distance back from the line (at most `backMax`); the ring there reads "to gap"; once the fish is that far back it points
at the gap itself (hysteresis, `enter`). The track's pull is routed the same way (`NetGapPointer.routeTrack`). The drawn
gap is still exactly the sim's (`gillnet.ts`).

**Literal player** (Wild, beside the mesh 1.2 u short of it, sliding along it, the gap 7 u to one side, ahead or
behind, 25 seeds × 4): following the ring with W held, **7 of 86** caught (was 40 of 86 steering straight at the gap);
turning on the spot toward a mark well off to the side, as a person does, **0 of 86** (was 10 of 86), all through.

## 3. The female's spawning loop

**Causes, from the screen and the literal player:**
- *"No gravel here" while over the site:* seen from behind and above, a fish high in the water looks over gravel it is
  not over. Rule unchanged (the dig needs the fish over the patch, at any height); the line now sends her down:
  `spawn.needGravel.high` "No gravel under you. Go down to the bed (C), where you see what is under you, stop and dig (hold E)"
  when she is more than `spawn.highAboveBed` above the bed.
- *"Too fast" while holding S:* said on the first step E was held while still gliding; over gravel E settles her and she
  stops in a moment. Now only after `spawn.tooFastAfter` (0.6 s) of E held while moving.
- *Nothing marked her redd after a charge:* a pale ring on the bed at her redd (`reddSites.ts`, at `spawn.overRadius`,
  stronger while she is away) and a "your redd" mark while she is off it.
- *A male beside her and no spawn:* she counted as over her redd within 1.5 u, but a still female was held in place
  anywhere within 2.2 u (`spawn.settleRadius`). Held at the rim, she never spawned; just past it the river's current
  swept her 20 u downstream. Literal player, back "at the pit" after a charge by eye and still: **1 of 10** spawned.
  **Rule change (placeholders):** over the redd is now inside its ring, `spawn.overRadius` 2.2; a still female within
  `spawn.settleRadius` (2.2 → 5) is held against the current and eased back over the redd (`spawn.settleDraw`,
  1.2 u/s, a game device). Now **10 of 10**. A male beside the finished redd while she is off it brings
  `spawn.overRedd` "…Get back inside its ring and keep still" (`spawn.overHintAfter`).
- From `firsttimer2` (3): "Wait over the finished redd" while she drifted off it (no keys pressed) is now true; each
  male that comes says so (`spawn.maleArrives`, `spawn.maleAgain`), the act is said as it begins (`spawn.actStart`
  "He is beside you over the redd. Keep still: the eggs are coming"), these lines show at once (warning tier), and
  "The bear took your male. Wait over your redd: another will come." (it had come with no male seen). Male arrival
  itself was checked: a male comes as soon as the redd is 40% dug and 6 s after one is lost, at either site; the
  60 s without one was the female drifted out of view of her redd while he waited at it.
- Rival rings drawn on her own fish: a rival right at her (digging into her redd) is marked `RIVAL_BESIDE` out on its
  side, beside her fish, not over it.

**Probe** (spawn, 200 per cell, deaths and spawners' mean fitness, before → after): Field guide 12.5/5.5/4.5% →
12.5/5.5/4.0%, Wild 14.5/10/5.5% → 15/10.5/5.5%; spawned share and fitness within 0.02x. Bots wait over the middle of
the redd, so the rule change barely touches them; it is for people.

## 4. The sea's first seal struck from behind

**Cause.** The seal showed at a random bearing round the fish, 11 u off: in 23 of 40 first summers at its warning it was
outside the chase camera's view (behind or far to the side), and its mark was an edge arrow with no clock.

**Change (rule, one draw as before, placeholder):** the seal shows to one side of the fish's heading, between
`ocean.sealArcMin` (1.0 rad) and `ocean.sealArc` (1.5 rad), where the camera looks (with its clock-look swing), not dead
ahead where a fish swimming on would close on it at once. `ocean.sealArc` π restores the old placement exactly. With
the clock on edge arrows and the clock look, the screen now shows where it comes from and when.

**Probe** (ocean, first lives, `PROBE_FIRST=1`, 200 per cell, deaths novice/average/skilled, before → after; seal
deaths in brackets): Field guide 39.5/21.5/5.0% (seal 17/8/1) → 41.5/21.5/4.5% (16/7/0); Wild 57.5/38/21.5% (30/15/3)
→ 63.5/36/19.5% (34/13/1). Within the noise but for Wild novices, whose seal deaths rise a little (the seal now in
front of a bot that swims on); growth and adult size unchanged.

Tries: anywhere within 1.1 rad of the heading, dead ahead included, made bots swimming on toward it die to it more
(seal deaths Field guide 24/15%, Wild 46/28% novice/average); a band of 0.7-1.3 rad was better (19/9%, 39/19%); 1.0-1.5
rad, where the chase camera and its clock look still show it, is the one kept. The literal player at 0.8 s, reacting
only once the seal is within view, lived 39 or 40 of 40 on Wild in every placement (the seal drifts in and the bot
turns): what changed is where it starts, always beside the fish within 1.5 rad (at the camera's edge at worst, where the
clock look swings the view to it and its arrow now has a clock), never behind (anywhere round the fish, 23 of 40 started
outside the view). The shot shows it at Low: `aifix-wild2-sea-seal-ahead`.

## 5. Staying a second lake year by accident

**Cause.** In spring, four seconds anywhere in the weeds chose a second year, moving or not; a fry lost and darting about
in the shallows stayed. The screen then faded for the time skip with the caption still queued behind "This fry grew
slowly", which is the "black-green frame" (item 6): the skip's fade, unannounced.

**Change (rule, placeholders):** the wait counts only while the fry is nearly still in the weeds (`fry.stayStill`);
after `fry.stayHold` comes "Staying another year? Keep waiting here in the weeds to stay. To leave now instead, swim out
of the weeds after the drifting specks." with `fry.stayConfirm` (5 s) to undo it by leaving the weeds ("Not staying
after all…"); only then "Staying another year.", on screen at once with the fade. Spring marks the outlet
("outlet · leave") and the weeds ("weeds · stay"); the Field guide step shows the countdown. `fry.stayConfirm` 0 and a
large `fry.stayStill` restore the old rule. The bots never stay (they leave), so no probe; the literal player: waiting
still in the weeds stays, swimming out within the moment leaves, darting about lost does not stay.

## 6. Smaller things

- *"The warm river took its toll" after a card that said "A cool year. Low water."*: real. The warmth came from low
  water. In a year the card calls cool the line is `spawn.heatToll.lowWater` "The low water took its toll. In the game,
  shallow water warms even in a cool year…" (and the high-toll line likewise).
- *Marker labels across the objective text:* the objective's box is now kept clear off touch screens, as the Field
  guide's and the caption's are (`layoutOffTouch(…, objective)`).
- *Rival markers on her own fish:* above (3).
- *A black-green frame in the lake:* the second year's time skip (5).
- *"The pull has faded" after one short turn:* now after `return.lostTrackGrace` (1.2 s) off the track; the TRACK ring
  shows at once as before.

## From the second report (`wildgamer2b.md`)

- **(a) Marks at the edge can't be steered to.** The chase camera turns with the fish, so steering at an edge arrow moved
  it to another edge. Now every edge arrow on a place to go says the way to turn in the player's keys, "turn left (A)" /
  "turn right (D)", held while the arrow is near the middle of the top or bottom edge so it doesn't flip as the fish
  turns (`MarkWords` in `vitals.ts`, `MARK_WORDS.hold`); a hunter's arrow says "on your left / right". A place to go well
  above or below the fish (food at sea, deep water) says "dive (C)" or "rise (Space)", on screen too: from below, the
  camera looks up and lower on screen is not deeper. HUD words (`hud.mark.*`), not recorded.
- **(b) The camera while turning.** On the lake's sloping shelf, facing the shore, the view filled with sand: the gaze
  now lifts over ground rising ahead (`liftOverSlope`, `CAMERA.slopeLift`, render only); before and after in
  `aifix-wild2-shelf-before-after.png`. A school-mate right at the lens is not drawn (`LENS.mates`). The look up through
  Snell's window at sea is left to the dive/rise words above.
- **(c) The split can't be seen at night.** While the split's line is up, "side channel · slow, roots" marks the side
  channel's own water (at its start, then a few lengths ahead along it to the island's nose) and "main channel · fast,
  open" the main channel's middle (`channelMarks` in `threats.ts`). The literal player steering at the side channel's
  mark, 0.8 s late, took it every time; steering at a mark that ran ahead of the fish (the first try) never did, because
  between the rivers' start and the nose the water beside the main channel is too shallow to cross.
- **(d)** In the estuary, gulls and salt: above (1).
- **(e) "Dive" in the main channel stayed shallow.** Not a bug: the main channel through the split is 6.6 u deep in the
  middle and 1.4 u at its banks, shallower than a bird reaches (2.2 u). The player held right toward the side channel and
  hugged the island's shallow edge. The main channel's line now says "keep to the middle, where it is deep… By the banks
  it is too shallow to dive", and the side channel's mark shows where to go instead.
- **(f)** On a Wild line, Settings shows "Field guide steps: None on Wild" instead of a switch that does nothing.

## Determinism

Moved, each recorded with its reason in `tests/unit/determinism.test.ts`: the ocean (the seal's side band), the return
(the lost-track line's grace) and the two female spawning cases (the "too fast" delay, the new lines). With `WILD2_OFF`
(the old values of every switch above) every case hashes exactly as before.

## Left open

- A sibling of a dead Wild line still starts at the egg (`wildgamer2b` problem 1; the owner's call, as in round one).
- The lake by day ("nothing to do, an unseen cost"), the sculpin's "against your stone" feedback and the silt stream's
  look (`wildgamer2b` 7-9) were not in this pass.
- The night split is marked, not lit: moonlit roots are a render job for later.
