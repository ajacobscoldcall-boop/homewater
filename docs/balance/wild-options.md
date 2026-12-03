# Wild balance: five options for the owner to choose from

A study, not a change. Nothing in the game or `params.json` was changed. Every number below comes from the balance bots playing the game with a Wild-only setting swapped in for the run.

## In plain words

Today, a skilled player on Wild nearly always finishes a life: 96% do, and 80% of their lines are still going after ten generations. The planned range for skilled players is 65-92%. A novice almost never finishes a life (3%, against a planned 25-60%). Each option, as a player would feel it:

- **(a) Fat:** the swim home burns fat faster, so a fish has to rest in slack water and pools on the way up, or it runs out before the grounds.
- **(b) Sea:** the extra years at sea are as dangerous as the advisor's figure (about half survive each extra year), and hunters after the maturation reveal give no extra warning time.
- **(c) Bears:** bears on the spawning grounds come more often, warn a little later and pick out your fish more.
- **(d) Mix:** one sibling fewer per brood (two instead of three), fat on the way home burns a bit faster, and the sea is as dangerous as in (b).
- **(e) Ease and fat:** the nest is as gentle as on Field guide and warnings on the smolt run and from home-river bears are longer, but the swim home burns fat much faster.

## Applied (owner decision, 2 Dec)

You chose option (e). It is in the game, tuned, with option (d)'s sibling and sea parts added; Field guide is unchanged.

- **Eased (as in (e)):** the nest's drift, flood warning, flood scour, pulse warning and sculpin notice, and the smolt run's school protection, strike dilution and near-miss grace are at the plain game's values; bird and seal warnings on the run to sea and the home-river bear warning are 1.3x.
- **Changed from (e):**
  - **Fat on the way home 0.8 -> 1.1, not 1.8.** At 1.2 and above, a fish that swims home efficiently, or one that rests at cool seeps in an extreme warm year as the game tells it to, runs out of fat (two unit tests guard these promises). 1.15 still passed, 1.2 did not; 1.1 leaves a margin.
  - **The flood's swing stays at Wild's 0.8** (the plain value, 1.0, swings harder and made the nest tougher for a player following the instructions).
  - **The merganser warning on the run to sea is not lengthened:** with it longer, turning back upstream also escapes, which makes the in-game advice ("turning back against the current is too slow") untrue on Wild.
- **Added (from (d)):** one sibling fewer on Wild (`lineage.siblings.wild` 3 -> 2; the setup page now reads the number from params.json) and the later years at sea at the advisor's figure (`life.lateOceanSurvival` multiplier 1.4 -> 1.0, `ocean.lateWarningScale` multiplier 0.75).

Measured with the same bots and seeds as the study (single lives on Wild; lives completed):

| Skill | Before | (e) as tuned, alone (600 per skill) | Applied: (e) tuned + siblings and sea (400 per skill) | Planned range |
|---|---:|---:|---:|---|
| Skilled | 96% | 97% | 94% ±2 | 65-92% |
| Average | 82% | 87% | 68% ±5 | 45-80% |
| Novice | 3% | 22% | 12% ±3 | 25-60% |

Every skill moved toward its range; average is now inside it. Skilled is still a little above, novices still well below (the study's second caveat holds). Adding option (c)'s bears on top changed nothing (93/67/12%). The full balance report afterwards (800 lives per skill, `docs/balance/REPORT.md`) agrees: 94/68/10% lives completed, and lines alive at generations 5 and 10: skilled 84/50% (before 92/84%), average 24/2% (before 46/16%). Undo: restore the `difficulty.wild` block and `lineage.siblings.wild` in `src/data/params.json` from commit `8dee872`.

## Recommendation

**Option (e), "Ease and fat"**, if you want Wild to land in its planned ranges.

It is the only option that brings all three kinds of player closer to their ranges. Lives completed:

| Skill | Now | With (e) | Planned range |
|---|---:|---:|---|
| Skilled | 96% | 81% | 65-92%, so mid-range |
| Average | 82% | 56% | 45-80% |
| Novice | 3% | 9% | 25-60% |

Novices more than double, but still fall well short of their range.

It moves danger out of places where a newcomer can't yet react (the nest, the night smolt run) and into a place that rewards knowing the river: pacing the swim home and resting in pools and behind boulders. Life length doesn't change, at about 12 minutes either way.

Two things to weigh before saying yes:

1. **Most of the difficulty moves into the home river.** With (e), a skilled fish that reaches the home river dies there 59% of the time (22% now), nearly all from running out of fat rather than from a predator. Brood-mates take over from the home-river checkpoint, so whole lives still finish. But a skilled player will meet "out of fat" a lot. The fat ring warns early. Whether that feels fair rather than grinding is a feel question only you can judge; try a Wild life with it.
2. **No option fixes novices without making Wild easy for everyone.** Easing the nest and the smolt run lifts novices to about 18%, but then average players finish 90% and skilled 99%. The skill gap between the bots is larger than the planned ranges assume. Either the novice range for Wild is too hopeful, or Wild novices need help that skilled players don't get (for example, a Field guide-style hint the first few times). That would be a separate piece of work.

If you would rather not concentrate the difficulty in one place, **(d) "Mix"** is the second choice. It puts skilled players mid-range (78%), keeps average players just inside theirs (43%, the bottom edge) and spreads the extra danger over the sea and the home river. It is harder on novices (0%), and fewer siblings make every death count more.

**(b) Sea** and **(c) Bears** barely change who finishes a life, so they don't solve this on their own. Brood-mates take over from the checkpoints at sea and before the grounds, so a death there rarely ends a whole life. (b) is still the one that brings Wild closer to the real figures. It could be added to (e) for that reason, at almost no cost to how the game plays.

## The results

Each option was played by the same bots on the same random seeds, so differences between rows come from the option, not from luck.

- **Single lives:** 600 Wild lives per skill, played as later lives.
- **Lineages:** 100 lineages per skill of up to ten generations each. The first generation is a first life.

### Lives completed and lines alive

"Lives completed" means a fish of the brood spawned. "Lines at gen 5/10" means the share of lineages still going at generation 5 and 10.

| Option | Skill | Lives completed | Lines at gen 5 | Lines at gen 10 | Life length (completed) |
|---|---|---:|---:|---:|---:|
| Now | novice | 3% ±1 | 0% | 0% | 12.0 min |
| Now | average | 82% ±3 | 44% | 12% | 11.9 min |
| Now | skilled | 96% ±2 | 95% | 80% | 11.8 min |
| (a) Fat | novice | 1% ±1 | 0% | 0% | 11.8 min |
| (a) Fat | average | 59% ±4 | 11% | 0% | 12.1 min |
| (a) Fat | skilled | 83% ±3 | 47% | 17% | 12.1 min |
| (b) Sea | novice | 3% ±1 | 0% | 0% | 11.5 min |
| (b) Sea | average | 81% ±3 | 41% | 7% | 11.9 min |
| (b) Sea | skilled | 96% ±2 | 90% | 77% | 11.9 min |
| (c) Bears | novice | 3% ±1 | 0% | 0% | 12.0 min |
| (c) Bears | average | 81% ±3 | 43% | 9% | 11.9 min |
| (c) Bears | skilled | 96% ±2 | 95% | 79% | 11.9 min |
| (d) Mix | novice | 0% ±0 | 0% | 0% | 11.3 min |
| (d) Mix | average | 43% ±4 | 1% | 0% | 11.8 min |
| (d) Mix | skilled | 78% ±3 | 28% | 8% | 12.0 min |
| (e) Ease and fat | novice | 9% ±2 | 0% | 0% | 11.8 min |
| (e) Ease and fat | average | 56% ±4 | 13% | 2% | 11.9 min |
| (e) Ease and fat | skilled | 81% ±3 | 48% | 19% | 12.0 min |
| Now, other seed | novice | 4% ±2 | 0% | 0% | 11.7 min |
| Now, other seed | average | 85% ±3 | 27% | 11% | 11.9 min |
| Now, other seed | skilled | 97% ±1 | 92% | 84% | 11.8 min |

Planned ranges for lives completed on Wild (`scripts/balance/targets.ts`): novice 25-60%, average 45-80%, skilled 65-92%. There are no planned ranges for lines alive.

### Deaths per stage

Each figure is the share of fish that reached the stage and died in it. Brood-mates count, so a life can lose several fish. "Return" is split into the sea approach, the home river and the lake crossing.

| Option | Skill | Egg | Fry | Smolt | Ocean | Return: sea | Return: river | Return: lake | Spawn |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Now | novice | 69% | 53% | 81% | 50% | 33% | 81% | 24% | 9% |
| Now | average | 6% | 21% | 40% | 29% | 7% | 31% | 14% | 6% |
| Now | skilled | 0% | 10% | 18% | 10% | 0% | 22% | 5% | 3% |
| (a) Fat | novice | 69% | 53% | 81% | 50% | 33% | 88% | 70% | 0% |
| (a) Fat | average | 6% | 21% | 40% | 29% | 7% | 62% | 35% | 5% |
| (a) Fat | skilled | 0% | 10% | 18% | 10% | 0% | 56% | 29% | 2% |
| (b) Sea | novice | 69% | 53% | 81% | 53% | 33% | 83% | 9% | 19% |
| (b) Sea | average | 6% | 21% | 40% | 32% | 5% | 30% | 14% | 9% |
| (b) Sea | skilled | 0% | 10% | 18% | 18% | 0% | 20% | 5% | 3% |
| (c) Bears | novice | 69% | 53% | 81% | 50% | 33% | 81% | 24% | 32% |
| (c) Bears | average | 6% | 21% | 40% | 29% | 7% | 31% | 14% | 8% |
| (c) Bears | skilled | 0% | 10% | 18% | 10% | 0% | 22% | 5% | 3% |
| (d) Mix | novice | 69% | 53% | 82% | 59% | 29% | 96% | 50% | 0% |
| (d) Mix | average | 6% | 21% | 40% | 35% | 8% | 55% | 32% | 5% |
| (d) Mix | skilled | 0% | 10% | 18% | 18% | 1% | 42% | 26% | 3% |
| (e) Ease and fat | novice | 57% | 53% | 64% | 48% | 33% | 77% | 37% | 16% |
| (e) Ease and fat | average | 1% | 24% | 25% | 28% | 7% | 69% | 33% | 7% |
| (e) Ease and fat | skilled | 0% | 11% | 7% | 12% | 1% | 59% | 29% | 2% |

The novice lake and spawn figures rest on few fish, because few novices get that far. A novice figure of 0% at spawning means hardly any reached the grounds, not that the grounds are safe.

### How big is the noise

- **Lives completed:** the ± is a 95% range from 600 lives. A second seed for "Now" came out within 1-3 points of the first. A difference of 5 points or more between options is real.
- **Lines at gen 5 and 10:** these rest on 100 lineages, so they are much noisier. For average players at generation 5, "Now" gave 44% on one seed and 27% on the other. Read differences under about 15 points at generation 5, or 8 points at generation 10, as noise.
- **Deaths per stage:** mostly within ±2-4 points. Late stages for novices rest on few fish and can swing by 10 points or more.

## Exactly what each option would change in `params.json`

All values below are in the `difficulty.wild` block, which multiplies the base value on Wild only, unless the line says it is a base value. "(new)" means there is no entry today, so the multiplier is 1.

**(a) Fat**
- `return.fatDrainBase`: 0.8 → 1.5
- `return.fatDrainSwim`: 0.8 → 1.5

**(b) Sea**
- `life.lateOceanSurvival`: 1.4 → 1.0 (survival per extra year at sea goes from 0.7 to the advisor's 0.5)
- `ocean.lateWarningScale`: (new) 0.75 (after the reveal, Wild warnings go from 1.35× to about 1.0× of the usual warning)

**(c) Bears**
- `spawn.bearInterval`: 0.85 → 0.6
- `spawn.crowd.bearAttention`: (new) 1.6
- `spawn.bearWarning`: (new) 0.85

**(d) Mix**
- `return.fatDrainBase`: 0.8 → 1.3
- `return.fatDrainSwim`: 0.8 → 1.3
- `life.lateOceanSurvival`: 1.4 → 1.0
- `lineage.siblings.wild` (a base value, outside the `difficulty.wild` block): 3 → 2. A brood on Wild then has 3 fish instead of 4.

**(e) Ease and fat**
- `return.fatDrainBase`: 0.8 → 1.8
- `return.fatDrainSwim`: 0.8 → 1.8
- The nest, made as gentle as Field guide:
  - `alevin.driftRate`: 1.6 → 1.0
  - `alevin.floodWarning`: 0.7 → 1.0
  - `alevin.pulseWarning`: 0.65 → 1.0
  - `alevin.floodScour`: 1.3 → 1.0
  - `alevin.floodWobble`: 0.8 → 1.0
  - `alevin.sculpinNotice`: 1.3 → 1.0
- The smolt run:
  - `smolt.birdWarning`: (new) 1.3
  - `smolt.sealWarning`: (new) 1.3
  - `smolt.mergWarning`: (new) 1.2
  - `smolt.strikeDilution`: 0.4 → 1.0
  - `smolt.nearMissGrace`: 0.5 → 1.0
  - `smolt.schoolShield`: 0.85 → 1.0
- The home river: `return.bearWarning`: (new) 1.3

After any of these changes, the unit tests and the balance report (`npm run balance`) should be rerun.

## Other settings tried while tuning

All of these used 300 Wild lives per skill, single lives only. Results are lives completed, novice / average / skilled.

| Setting tried | Novice / average / skilled |
|---|---|
| Fat burn ×1.05 (a near no-op) | 4 / 78 / 95% |
| Fat burn ×1.3 | 2 / 67 / 91% |
| Fat burn ×1.4 | 2 / 65 / 87% |
| Fat burn ×1.5 | 1 / 60 / 80% |
| Sea odds only (`life.lateOceanSurvival` 1.0) | 4 / 80 / 95% |
| Sea odds with shorter warnings (0.85×) | 3 / 81 / 97% |
| Bears, stronger still (interval 0.45, attention 2.5) | 4 / 82 / 96% |
| Two siblings only | 1 / 64 / 93% |
| Two siblings and fat ×1.0 | 0 / 60 / 90% |
| Easing alone, first try (gentler smolt run only) | 4 / 88 / 97% |
| Easing alone, as in (e) | 18 / 90 / 99% |
| Easing with fat ×1.5 | 11 / 72 / 95% |
| Easing with fat ×1.8, i.e. (e) | 10 / 58 / 82% |
| Easing with fat ×2.1 | 6 / 42 / 70% |

What the sweep shows:

- **Fat burn is the only single setting that moves skilled players.** Skilled bots meet threats they can see in time, so more of those barely touches them. Running short of fat over the long swim home does.
- **Deaths at the checkpoints barely change whole lives.** A brood-mate takes over from the checkpoints at sea, in the home river, at the falls and in the lake. So making the sea or the grounds deadlier mostly adds deaths, not failed lives.
- **Easing the nest alone does little for novices.** A Field guide-gentle nest takes novice egg deaths only from 69% to 57%. The bigger gain came from the smolt run (81% to 64%) and from home-river bears.

## How to rerun

```
npx vite-node scripts/balance/wildOptions.ts -- all 600 100 --seed2 7 --out docs/balance/wild-options.json
```

- **The arguments:** options (or `all`), then single lives per skill, then lineages per skill. `--seed2` replays "Now" on a second seed to measure noise.
- **Time:** about two hours on four cores. `-- current,easeFat 100 0` gives a look in a few minutes.
- **Trying your own setting:** `WILD_EXTRA='name:id=mult,!id=value'` adds one. `!` sets a base value instead of a Wild multiplier.

The raw numbers are in `docs/balance/wild-options.json`.

## Open questions

- Should Wild novices have a planned range of 25-60% at all, given these bots? The bots' novice is weak enough that no Wild-only multiplier lifts it there without making Wild easy for everyone else. Real play logs (`docs/playtesting.md`) would show where real newcomers sit.
- With (e), dying of exhaustion in the home river becomes the main way skilled lives end. Is that the kind of difficulty Wild should have? Only you can judge that, by playing it.
