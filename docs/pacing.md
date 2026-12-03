# Pacing: the long stretches

The fresh-eyes review (`docs/freshlook.md`, item 9) found stretches of a first life with nothing to look at or decide: much of the ocean, the lake wait on the return, and the fry's dark lake nights. The owner's aim is a first life of 20-30 minutes, so the answer here was to fill those stretches with things worth seeing and small choices, not to cut them.

## How it was measured

`scripts/balance/pacing.ts` plays lives with the balance bots (16 per row, first and later lives, Field guide and Wild, average and skilled bots). For each second of stage time it notes whether something was there besides food: a caption, warning, reveal or leap that second, or a living thing other than food within 30 units of the fish. Ten seconds or more without either is a **quiet stretch**, tagged by where it was (ocean season, fry time of day, the lake wait).

```
N=16 DIFF=fieldGuide,wild SKILL=average,skilled npx vite-node scripts/balance/pacing.ts
```

## Before and after

Quiet stretches per completed life, in seconds (bots; a person looks around more, but the stretches are the same):

| Row | Ocean before | Ocean after | Life before | Life after |
| --- | ---: | ---: | ---: | ---: |
| Field guide, average, first life | 144.8 | 0 | 14.6 min | 14.4 min |
| Field guide, skilled, first life | 169.6 | 3.0 | 14.9 min | 14.9 min |
| Wild, average, first life | 131.5 | 1.6 | 15.3 min | 15.2 min |
| Wild, skilled, first life | 157.7 | 4.3 | 15.1 min | 15.5 min |
| Field guide, average, later life | 97.1 | 2.1 | 11.6 min | 11.6 min |
| Field guide, skilled, later life | 95.8 | 4.0 | 11.6 min | 11.5 min |
| Wild, average, later life | 38.4 | 1.4 | 12.4 min | 12.2 min |
| Wild, skilled, later life | 69.9 | 0.7 | 11.8 min | 12.0 min |

Before, the worst places were the later seasons at sea: the second autumn and winter (about 20 s of nothing each, every life) and the first summer. The other quiet stretches left are the fry's spring choice (13 s, a decision, left alone) and short ones on the river.

Time spent, first lives (Field guide, average bot): the years at sea about 4.5 minutes, 3.5 s per time skip (about 35 s in all), the lake wait 33-38 s, the fry's nights about 24 s of a 3-minute lake stage.

Life length is unchanged within noise: the stretches were filled, not cut.

## What changed

- **The ocean.** Each hunter's season opens with the hunter passing once at the edge of sight (a seal high, a salmon shark deep, an orca by the richer food), across the line of sight and gone, with a line that it will be back. Its hunt waits until the pass is over. Between encounters, loose schools of other sockeye cross in the distance, seabirds rest on the surface overhead, and the far bait balls sit nearer and wander. The later seasons' time skips were not shortened: they are short already and the map in them is what the review liked.
- **The lake wait.** Resting deep and still in the cool water makes the colours come on three times as fast; the colours ring glows and the water's own clock (caustics, ripples, drifting specks) runs faster, a gentle fast-forward. The weeks pass as three lake days, the light dipping to an evening and back. Fellow sockeye mill in the deep water off their own streams or beaches, colouring up, then go in.
- **The fry's nights.** The player's fry keeps the smolt run's moonlit rim, fill and glow, scaled by how dark it is, and pale zooplankton specks drift up into the shallows from dusk and sink at dawn with the plankton the fry feed on.

## Balance

`scripts/balance/probe.ts` before and after (200 lives per cell):

| Ocean, first lives (`PROBE_FIRST=1`), deaths | Novice | Average | Skilled |
| --- | ---: | ---: | ---: |
| Field guide, before → after | 41.5 → 38.0% | 25.5 → 20.5% | 4.0 → 5.0% |
| Wild, before → after | 57.5 → 55.0% | 34.0 → 37.0% | 10.5 → 10.0% |

Within the noise of 200 lives (about ±3.5 points), in both directions. Bites, growth, adult size and jacks are unchanged.

The return's numbers are identical before and after: the bots do not rest in the lake, so the faster wait does not reach them. A player who rests waits less and burns a little less fat there; the lake's fat burn is already a third of the river's.

## Left undone

- **The krill swarm shifting with the light:** the food's depth is the sim's patch depth (the season's choice between a shallow and a deep patch), so moving the drawn swarm would show food where it isn't. Left alone.
- **Char eyes catching the light at night:** the advisor's notes don't cover it, so the fry's nights got rising plankton instead.
