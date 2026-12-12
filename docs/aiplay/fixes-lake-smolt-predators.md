# The lake and the smolt run's hunters after the AI playtests (11 Dec)

All four AI playtesters (`firsttimer.md`, `phone.md`, `keyboard-voice.md`, `wildgamer.md`) lost most of their fish in the
nursery lake and the smolt run, to mergansers, Dolly Varden and a bird and merganser that came together. On Wild with
the guide off no line of twelve fish reached the sea. The balance bots get through these stages easily. This is why a
person reading the screen could not do what the bots do, what changed, and what a screen-only player achieves now.

Nothing saved changes (no schema change). Two determinism hashes moved, each with its reason in
`tests/unit/determinism.test.ts`: the smolt run (one warning at a time, the split's moment, repeated warning lines;
with `smolt.warnGap` and `smolt.sayAgainGap` at 0 it hashes exactly as before) and the fry (the lesson's teaching char no
longer sends `fry.trout`; only the events in the snapshot changed). Tests are in `tests/unit/aifixPredators.test.ts`;
the instruction tests (`tests/unit/instructions/*`) pass unchanged. Before-and-after shots: `docs/gallery/aifix-pred-*.png`
(`-before` from the playtests' own screenshots, `-after` from the replay below).

## How it was checked

- **The literal player** (`tests/unit/player.ts`) played what each line says with a screen-only player's reaction:
  0.8 s from a warning to the keys (the instruction tests use 0.5 s; a person reading a caption and a marker, and the
  AI testers between turns, take longer). Scripts in the session's worktree played whole smolt runs (40 seeds a cell),
  lake summers (30 seeds) and egg stages (20-24 seeds) with the lines followed literally, and with each alternative a
  player might read into them.
- **The harness** (`tests/aiplay/`, port 4420, `?debug=1` to jump stages, Wild, no guide, then a Field guide line):
  played the weed-edge lesson, a summer merganser, and the smolt run from the screen, with a reflex loop that read only
  what the harness prints (marks with their places across the screen, chips, captions) and pressed keys 0.5 s at a time.
- **Probes** (`scripts/balance/probe.ts`, 200 per cell, both difficulties, later and first lives), before and after.

## 1. The smolt run: the bird and the merganser came together

**Cause.** The birds' and mergansers' clocks start in the outlet and run while the fish crosses it, but neither hunts
until the river (x 80). Both were long run out by then, so the river's first bird and first merganser warned on the
**same step**, every life (5 of 6 seeds in the test; the rest within a few seconds). Only the bird's line showed ("Go
deep"), while the merganser's escape is the opposite: burst on downstream. A fish that dived left the school, a
merganser picks its target when it dives, and a lone fish is always the one; the burst ran out just as the chase began.
The bots never met this: they keep deep, see each hunter's state directly and burst only when a chase is about to land.

**Literal player, whole smolt runs (0.8 s reaction, 40 seeds: dive for a bird's shadow, a 1.5 s burst on downstream
for a merganser, burst while a char comes at this fish, across a seal's path as its ring runs out):** Wild 30 of 40
died before, 15 of them to mergansers; after, 16 of 40, **none to a merganser** (all seals). Field guide 13 → 7 of 40
(the one merganser death gone). Reading the char's line as "burst as soon as it warns" (out of the school at once) made
it worse before: 36 of 40 on Wild, 32 to mergansers.

**Changes (sim, params, placeholders):**
- `smolt.warnGap` (3 s): a bird, merganser or seal waits while another hunter warns or attacks this fish (a chase after
  a school-mate doesn't count), and for 3 s after one began to warn. 0 restores the old timing exactly.
- `smolt.sayAgainGap` (12 s): a bird's, merganser's or seal's line comes again with its warning after 12 s, so a later
  merganser is never a marker without words (`sayWarning` in `smolt.ts`).
- The merganser's escape was checked over seeds, school on and off: with the pair split, "burst on downstream past it
  right away, a second or two, then stop" gets clear; a three-second burst was worse (it empties the energy ring).

## 2. A tapped burst did nothing you could see

**Cause (the game, not only the harness).** Input sent burst only while the key was held at a sim step. A 33 ms tap
gave two steps of burst (about 1% of the ring, which regenerates at once); a press and release inside one frame gave
none at all. Touch was the same (the phone tester had to hold taps for three frames). Repeated short bursts then drained
the ring as fast as a held one while doing little.

**Change (input only, nothing in the sim):** a burst press always dashes at least `INPUT_FEEL.tapDash` (0.3 s,
`src/input/feel.ts`), for keys, touch and the pad (`Input.consume`); held longer it lasts as long as held. Toggle burst
is unchanged. The literal player taps the same way. A one-frame tap now moves the fish visibly and takes about a tenth
of the ring (test).

## 3. The lake: "out" and "deep" could not be found from the screen

**Cause.** Mergansers take fry over the weed shelf, which is never deeper than their reach on Wild; the deep water starts
at the weed edge, a few lengths away, in one direction. The chip said "out past the weeds", but from inside the weeds
with the low camera there is no "out" on screen. Knowing the way, the literal player escaped **every** merganser from the
middle of the shelf on both difficulties even reacting 1.2 s late (30/30): the warning is long enough; the way was the
problem. The same for a Dolly Varden: "dart into the weeds" when the weeds are behind the camera.

**Changes (render and UI):**
- A green **deep water** mark (an opening, like the spawning grounds' "now") at the nearest water deeper than the
  merganser can follow, a little past the drop-off, while a merganser hunts a fry that can't get clear where it is
  (`fryEscapes` in `src/render/threats.ts`); the chip reads "too shallow here: out to the deep water mark, then dive".
- A green **weeds** mark at the weed edge while a Dolly Varden comes for a fry near it, and always in the weed-edge
  lesson (its teaching char never loses a fry by distance: the weeds are the only way out).
- The lesson's teaching char no longer sends `fry.trout` (whose "swim on away into the dark" doesn't hold for it); the
  lesson's own line says dart into the weeds.

**Warnings long enough on Wild (sim, param):** the Dolly Varden's warning was 1.2 s on Wild with nothing to stretch it
(the char's personality doesn't touch it), and turning a fry round with the keys takes up to 1.3 s. A literal player
living the lake days at 1.2 s reaction lost 15 of 30 Wild fry to char; `fry.troutWarning` 1.2 → 1.6 s (Field guide's
1.3× makes it about 2.1 s): 28 of 30 live at 1.6 s (tried: 25 of 30 at 1.5 s, 30 of 30 at 1.8 s). The merganser's warning (2.6 s × personality)
was not changed: with the way marked it was enough.

**Feeding against hiding.** Before, the literal "feed by the lines" player at 0.8 s lived 27/30 on Wild with growth 2.0;
the "hide in the weeds all summer" player 22/30 with growth 0.2 (after: feeding 29/30, growth 2.0; hiding 26/30, 0.2) (it still meets mergansers on the shelf, and the warm
shallows burn what it grows). With the char warning at 1.6 s the feeder lives as well or better at every reaction time
tried, so hiding is not the best play for a person who follows the lines. No growth rule was changed; the probe's lake
growth is unchanged (later lives 2.0-2.6, first lives 3.2-4.2), so `decideMaturation` keeps its scale. A tangible
cost of low growth beyond the smaller smolt (`smolt.scalePerLakeGrowth`) and the spring line is left for the owner.

**Rising from a char.** The char chases in three dimensions; the surface is a wall, so a fry that rises away is pinned
there. No rule change: `fry.trout` (and a new short line) now says "out over deep water, swim on away from it into the
dark, not up: at the surface it pins you".

## 4. The camera worked against hiding

- **Hidden in the weeds** the screen went dark green: the plants' see-through cone round the line to the fish was made
  for open water. In the lake's weed bed it now widens and reaches farther from the lens (`PLANT_NEAR.hidden`, eased in
  and out): `aifix-pred-lake-hidden-before/after.png`.
- **A Dolly Varden at the lens** filled half the screen (a fry pinned at the surface with the char rising under it): the
  lake char's lens fade now reaches twice as far (`LENS.lakeChar`, as `LENS.lakeBird` did for the lake's merganser).
- **The merganser's death beat** over a smolt was its belly across the frame: the smolt-run merganser takes the lake
  bird's wider lens fade too. (The beat's wide framing, `beatWideSpot`, is unchanged.)

## 5. The egg: the sculpin and the silt lines

**Sculpin.** The long line named the stone, but the short line, the one shown, said "Get deep (C) and keep still". Literal
player, first lives, 20 seeds: keeping still deep in the open **died 3/20 (Field guide) and 7/20 (Wild)**; crawling to the
nearest big stone first died 0/20 on both. All three sculpin lines and the stage card now say: crawl (W) to a big stone,
get down (C) against it and keep still (`egg.sculpin`, `.short`, `egg.sculpinNear`).

**Silt.** "Find a gap where the flecks still move" could not be seen: in the cloud the flecks are faint and the gap is a
height beside one stone, not a place you can spot. Staying where it was kept the oxygen near 50% (Wild: strength down to
a third on two seeds of four, which the next surge then washes out); going to the nearest stone and into its gap's
height kept it near 100%. The rule is unchanged; the gaps are now drawn: bright flecks stream past each big stone at the
height of its gap while the silt settles and lies (`REDD_FX.silt.gap`, one Points draw), and the lines say so: "Get into
the bright stream of flecks beside a big stone, at its height, and stay" (`egg.silt`, `.short`).

## 6. The channel choice came mid-attack

**Cause.** The split's line comes 30 u before the island, at about the place the river's first bird and merganser came.
**Change:** the line waits while a hunter warns, but comes by `smolt.channel.lastSay` (14 u, about 1.5 s) before the
island at the latest, and from the line until a channel is chosen no new bird or merganser starts (`splitMoment`).
Test: over ten seeds no bird or merganser warned between the line and the choice.

## Smaller

- **Marks say what to do, and when it comes.** Smolt-run marks read "bird · dive", "merganser · burst past", "seal ·
  burst across", "char · burst on"; the lake's merganser "merganser · dive deep". Every warning mark in the lake, the
  smolt run and at sea has a small pie inside its ring that empties as the strike comes (`ActiveThreat.left`,
  `WARN_CLOCK_FULL` 2.5 s; `.threat.clock` in `styles.css`), so "as it comes" and "as its ring runs out" can be timed.
  The seal and char lines say so. Documentary view shows no marks, as before.
- **No mark on a hunter chasing a school-mate** (a merganser or char after another smolt): it sent screen players bursting
  off alone.
- **Stage cards** (egg, lake, smolt run) say the same as the lines.

## Probes (200 per cell; deaths per fish in the stage; before → after)

| Stage | Difficulty | Novice | Average | Skilled |
|---|---|---|---|---|
| Egg, later life | Field guide | 5.0 → 5.0% | 0 → 0% | 0 → 0% |
| | Wild | 22.0 → 22.0% | 0 → 0% | 0 → 0% |
| Egg, first life | Field guide | 25.0 → 25.0% | 3.0 → 3.0% | 0 → 0% |
| | Wild | 40.0 → 40.0% | 12.5 → 12.5% | 0 → 0% |
| Fry, later life | Field guide | 36.0 → 29.0% | 14.0 → 13.0% | 5.5 → 6.0% |
| | Wild | 46.5 → 37.0% | 23.5 → 15.0% | 7.5 → 6.0% |
| Fry, first life | Field guide | 31.5 → 28.5% | 16.0 → 13.0% | 13.5 → 10.5% |
| | Wild | 56.0 → 45.0% | 32.0 → 24.5% | 12.5 → 10.0% |
| Smolt run (first and later the same) | Field guide | 35.0 → 25.0% | 6.5 → 4.5% | 2.0 → 1.0% |
| | Wild | 76.0 → 53.0% | 28.0 → 21.0% | 8.0 → 11.5% |

Every cell is inside its band in `scripts/balance/targets.ts` (Field guide 5-40 / 2-25 / 0-12%, Wild 20-65 / 10-45 /
4-25%). The egg is unchanged (no egg rule changed; the bots never read lines). Lake growth unchanged (later lives
1.97-2.59, first lives 3.19-4.18). Smolt deaths by cause after, Wild: novice seal 28%, gull 10%, merganser 7%; average
seal 16%, merganser 4%; skilled seal 11% (before: seal 4%, merganser 3%). Seals are now the smolt run's main killer for
the bots as for the literal player.

## What a screen-only player achieves now

- **Lake, Wild, no guide (harness).** The weed-edge lesson: the "weeds" mark showed with the char's clock filling
  (`aifix-pred-lake-weeds-mark-after.png`). The first two fish were taken: the mark was an arrow pinned at the bottom
  of the screen (the weeds were behind the camera) and turning a fry round took longer than the chase allowed. Read as
  "behind: turn round", the third fish reached the weeds ("Hidden in the weeds. The Dolly Varden loses interest.") and
  was seen there in a clearing (`aifix-pred-lake-hidden-after.png`). In the first summer day a merganser landed over the
  shelf: the chip said "too shallow here: out to the deep water mark, then dive" with the mark on screen; steering at
  it and diving gave "deep enough for the bird" in 2.5 s and the bird swam off (`aifix-pred-lake-deep-mark-after.png`).
- **Smolt run, Wild (harness, same fish).** The river's first bird came alone ("bird · dive", its clock emptying;
  `aifix-pred-smolt-bird-alone-after.png`), the merganser some seconds later with its own line and "merganser · burst
  past" (`aifix-pred-smolt-merganser-after.png`); bursting on past it got clear. The fish was taken by an estuary seal
  (the reflex loop only turned away from the seal's side of the screen).
- **Smolt run, Field guide (harness, a new line jumped to the run, the same reflex loop):** the first bird came alone,
  the merganser about 5 s later with its own line; the loop burst past it ("Close. Back into the thick of the school")
  and reached the river mouth alive with all five siblings left. Its seal dodge (turn away from the seal's side of the
  screen) then turned it back upstream, where it met the river's birds, a merganser and the side channel's char again,
  and lived through all of them over about 100 s of play; it did not reach the estuary within the run.
- **Literal player at 0.8 s, whole smolt runs:** Wild 24 of 40 lived (was 10 of 40), no merganser deaths (was 15);
  Field guide 33 of 40 (was 27 of 40). The deaths left are seals at the mouth and in the estuary for a fish that has left the
  school; in the school a seal is survivable (90%+ for doing what the line says).
- **Lake summer, literal player:** Wild 28/30 at 1.2 s reaction and 29/30 at 0.8 s after (15/30 at 1.2 s before); a merganser from the
  middle of the shelf, following the mark, 10/10 on both difficulties (test).
- **Egg (harness, Field guide first life, the reflex loop holding C and following the flow chip):** it got past the
  sculpin, then lost its oxygen in the silt where it lay (the loop does not look for streams). The streams themselves
  are in `aifix-pred-egg-silt-after.png` (from `tests/smoke/egg-shots.mjs` at `?quality=low`): white flecks running past
  the stones at their gaps' heights, against `aifix-pred-egg-silt-before.png`'s brown cloud.
- **Egg, literal player, first lives:** the sculpin by the new line 0/20 deaths on both difficulties (was 3/20 and 7/20
  for the shown short line); the silt by the new line keeps the oxygen near full.

## Not done, for the owner

- **Wild lines restart at the egg** (the Wild gamer's item 2): a stray starts at the egg, so a lost brood replays the
  nest. An owner decision (where a stray line starts, or checkpoints for siblings across lines).
- **Seals for a lone fish** in the estuary: a head-on lunge from far ahead pins a fish that swims across toward the
  bank. With the school a seal is survivable; alone on Wild it is not reliably. A rule question for the playtest.
- **A cost for not feeding** that a player feels soon (a smaller smolt taken more easily, said on the smolt card): not
  added; the literal player's numbers no longer make hiding the best play.
- **Off-screen arrows behind the camera** sit at the bottom edge; a person has to know that means "turn round". A
  clearer "behind you" arrow would help everywhere.
- **"Taken by a seal / . Seals gather…"**: the seal's death card in the smolt run has a stray full stop after the cause
  (seen on the extinction screen); not looked into here.
