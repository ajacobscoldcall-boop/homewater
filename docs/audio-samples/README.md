# Sound samples

Clips of the game's procedural sound, rendered offline by `npm run audio:render` (scripts/audio-render.mjs) from the same code the game plays. They are 16 kHz mono WAV files (the game's sound sits well under 8 kHz): open one in any audio player. Headphones help with the quiet ones. Each clip uses a fixed random seed, so re-rendering after a change gives a fair before and after.

Levels are after the game's limiter at the default volume (70%). RMS is over the whole clip; "Loudest 50 ms" is the loudest short stretch, which is how a short cue is heard. The script fails if a clip reaches 0 dBFS (clipping) or is silent.

## Ambience: each place on its own (no music, no cues)

| Clip | Length | Listen for | Peak | RMS | Loudest 50 ms |
|---|---|---|---|---|---|
| [ambience-egg-gravel](ambience/ambience-egg-gravel.wav) | 10 s | In the redd: creek water through stones, a trickle between them, now and then a stone knocking. | -9.0 dB | -21.2 dB | -16.9 dB |
| [ambience-egg-flood](ambience/ambience-egg-flood.wav) | 12 s | The flood coming: a deep rumble rises and stones roll (flood level 0 to 1 over the clip). | -3.2 dB | -15.1 dB | -11.2 dB |
| [ambience-fry-lake-day](ambience/ambience-fry-lake-day.wav) | 10 s | The lake by day: a still hush, faint lapping far above, soft plops at the surface. | -15.1 dB | -27.2 dB | -23.6 dB |
| [ambience-fry-lake-night](ambience/ambience-fry-lake-night.wav) | 10 s | The lake at night: quieter, fewer plops. | -16.6 dB | -29.0 dB | -26.3 dB |
| [ambience-smolt-river-night](ambience/ambience-smolt-river-night.wav) | 10 s | The night river: a steady rush with bubbles. | -7.4 dB | -21.1 dB | -17.8 dB |
| [ambience-smolt-side-channel](ambience/ambience-smolt-side-channel.wav) | 10 s | The smolt run's side channel under the roots: quieter and closer than the river, with drips falling from the roots. | -14.5 dB | -26.7 dB | -23.5 dB |
| [ambience-smolt-estuary](ambience/ambience-smolt-estuary.wav) | 14 s | From the river mouth into the estuary: the river fades and surf swells in toward the sea. | -7.8 dB | -21.1 dB | -17.2 dB |
| [ambience-ocean-open](ambience/ambience-ocean-open.wav) | 16 s | The open ocean: low and vast, long swells overhead, and far off, now and then, an orca calling. | -10.6 dB | -22.1 dB | -18.2 dB |
| [ambience-return-coast](ambience/ambience-return-coast.wav) | 10 s | The coast on the way home: swell and a low wash. | -9.7 dB | -22.2 dB | -18.8 dB |
| [ambience-return-nets](ambience/ambience-return-nets.wav) | 12 s | Past a gillnet skiff on the way in: a faint outboard idling rises and falls as the fish passes. | -10.3 dB | -22.4 dB | -18.3 dB |
| [ambience-return-river](ambience/ambience-return-river.wav) | 10 s | Inside the home river: a brighter rush. | -8.3 dB | -20.8 dB | -17.4 dB |
| [ambience-return-riffle](ambience/ambience-return-riffle.wav) | 10 s | Over a riffle: louder and more turbulent. | -5.4 dB | -17.7 dB | -13.5 dB |
| [ambience-return-falls-approach](ambience/ambience-return-falls-approach.wav) | 16 s | Swimming up to the falls: the roar rises from nothing to a thunder, through the rapids into the plunge pool. | -2.8 dB | -16.2 dB | -10.9 dB |
| [ambience-return-lake](ambience/ambience-return-lake.wav) | 10 s | Crossing the nursery lake at the end of the return: quiet again. | -15.4 dB | -27.1 dB | -24.2 dB |
| [ambience-spawn-small-run](ambience/ambience-spawn-small-run.wav) | 10 s | The spawning grounds in a small run (8 others): a babbling creek and a few splashes. | -11.9 dB | -24.8 dB | -21.3 dB |
| [ambience-spawn-big-run](ambience/ambience-spawn-big-run.wav) | 10 s | The spawning grounds in a big run (100 others): splashing all around. | -11.3 dB | -24.3 dB | -21.1 dB |
| [ambience-rain](ambience/ambience-rain.wav) | 10 s | Rain on the lake (the weather hook at full): a hiss and drops from above. | -15.8 dB | -28.7 dB | -24.3 dB |

## Music: each slot of the generated score on its own

| Clip | Length | Listen for | Peak | RMS | Loudest 50 ms |
|---|---|---|---|---|---|
| [music-title](music/music-title.wav) | 14 s | Title: sparse, minor, a few bells. | -24.2 dB | -35.6 dB | -33.7 dB |
| [music-egg](music/music-egg.wav) | 14 s | Egg: low, slow and close. | -19.6 dB | -30.1 dB | -28.3 dB |
| [music-fry](music/music-fry.wav) | 14 s | Fry: open and light, the most melodic. | -19.7 dB | -30.3 dB | -28.0 dB |
| [music-smolt](music/music-smolt.wav) | 14 s | Smolt: hushed and unsettled. | -19.3 dB | -29.6 dB | -27.8 dB |
| [music-ocean](music/music-ocean.wav) | 14 s | Ocean: wide and deep, long notes far apart. | -18.1 dB | -27.7 dB | -26.5 dB |
| [music-return](music/music-return.wav) | 14 s | Return: hopeful and a little warmer. | -19.0 dB | -30.3 dB | -27.0 dB |
| [music-spawn](music/music-spawn.wav) | 14 s | Spawning grounds: bright and full. | -19.1 dB | -29.7 dB | -27.5 dB |
| [music-end](music/music-end.wav) | 14 s | End of a life: slow and warm (starts with the life-end bells). | -15.9 dB | -28.5 dB | -25.9 dB |
| [music-danger](music/music-danger.wav) | 20 s | The ocean score with danger: a predator warns at 5 s and strikes at 9 s; the danger layer rises, the bells stop, then it eases off after 13 s. | -13.7 dB | -26.7 dB | -21.0 dB |

## Cues: each event sound on its own

| Clip | Length | Listen for | Peak | RMS | Loudest 50 ms |
|---|---|---|---|---|---|
| [cue-warnChar](cue/cue-warnChar.wav) | 3 s | Char or trout warning: two low, woody notes rising, with a swish. | -8.6 dB | -24.7 dB | -14.0 dB |
| [cue-warnBird](cue/cue-warnBird.wav) | 3 s | Birds above the smolt run: three soft wingbeats, then a high falling note. | -11.9 dB | -34.1 dB | -23.0 dB |
| [cue-warnGull](cue/cue-warnGull.wav) | 3 s | A gull: two short high notes, falling. | -17.6 dB | -36.3 dB | -22.2 dB |
| [cue-warnMerganser](cue/cue-warnMerganser.wav) | 3 s | A merganser: four paddling ticks. | -12.8 dB | -36.7 dB | -25.3 dB |
| [cue-warnSeal](cue/cue-warnSeal.wav) | 3 s | A seal: a rising swoosh over a falling tone. | -12.9 dB | -28.6 dB | -18.7 dB |
| [cue-warnOrca](cue/cue-warnOrca.wav) | 4 s | An orca: a deep double pulse and a faint whistle. | -5.8 dB | -18.2 dB | -9.4 dB |
| [cue-warnShark](cue/cue-warnShark.wav) | 4 s | A salmon shark: lower, slower, rougher, no whistle. | -3.9 dB | -16.4 dB | -8.7 dB |
| [cue-warnBear](cue/cue-warnBear.wav) | 3 s | A bear: two heavy footfalls on gravel. | -6.0 dB | -21.5 dB | -9.7 dB |
| [cue-warnHook](cue/cue-warnHook.wav) | 3 s | An angler's lure takes hold: a reel's ratchet. | -12.1 dB | -39.2 dB | -25.6 dB |
| [cue-warnRival](cue/cue-warnRival.wav) | 3 s | A rival male: two mid knocks. | -10.7 dB | -29.4 dB | -16.0 dB |
| [cue-surge](cue/cue-surge.wav) | 3 s | A surge of flow (or the flood starting): a swell of water. | -14.9 dB | -32.0 dB | -23.9 dB |
| [cue-opening](cue/cue-opening.wav) | 3 s | A jack's opening: a soft bright tone. | -18.7 dB | -31.7 dB | -24.5 dB |
| [cue-strikeBird](cue/cue-strikeBird.wav) | 3 s | A bird or merganser strikes the water. | -13.4 dB | -33.9 dB | -22.8 dB |
| [cue-strikeBear](cue/cue-strikeBear.wav) | 3 s | A bear strikes: a big low splash. | -3.8 dB | -24.4 dB | -12.1 dB |
| [cue-strikeSeal](cue/cue-strikeSeal.wav) | 3 s | A seal lunges: a rushing swoosh, then a splash. | -11.5 dB | -32.4 dB | -21.5 dB |
| [cue-chargeDeep](cue/cue-chargeDeep.wav) | 3 s | An orca or shark charges: a deep pulse. | -7.4 dB | -18.5 dB | -10.3 dB |
| [cue-nearMiss](cue/cue-nearMiss.wav) | 3 s | A strike that just missed: a rush of water past the fish and a thump. | -6.8 dB | -27.2 dB | -12.7 dB |
| [cue-eat](cue/cue-eat.wav) | 2 s | Eating: a small snap, a gulp and bubbles. | -17.6 dB | -35.8 dB | -23.4 dB |
| [cue-wriggle](cue/cue-wriggle.wav) | 2 s | An alevin wriggling in the gravel. | -15.9 dB | -39.6 dB | -27.0 dB |
| [cue-leap](cue/cue-leap.wav) | 3 s | A leap at the falls: a rush up, then the splash back. | -9.8 dB | -30.0 dB | -19.8 dB |
| [cue-spawned](cue/cue-spawned.wav) | 6 s | Spawning: four rising bells. | -14.1 dB | -29.7 dB | -22.3 dB |
| [cue-stageComplete](cue/cue-stageComplete.wav) | 4 s | A stage completed: two bells. | -18.8 dB | -35.0 dB | -26.1 dB |
| [cue-death](cue/cue-death.wav) | 5 s | Death: a soft low fall with the world muffled; clear, not a shock. | -8.1 dB | -22.3 dB | -14.5 dB |
| [cue-lifeEnd](cue/cue-lifeEnd.wav) | 7 s | The end of a life: a slow, warm rising chord of bells. | -19.8 dB | -32.2 dB | -27.1 dB |
| [cue-splitAhead](cue/cue-splitAhead.wav) | 3 s | The river splits ahead: a hush of water and two soft notes from one pitch drifting apart. | -14.8 dB | -30.2 dB | -21.3 dB |
| [cue-channelMain](cue/cue-channelMain.wav) | 2 s | Into the fast main channel: a quick bright rush of open water. | -15.2 dB | -35.7 dB | -25.8 dB |
| [cue-channelSide](cue/cue-channelSide.wav) | 2 s | Into the side channel under the roots: a soft woody knock and two drips. | -16.7 dB | -33.0 dB | -22.2 dB |
| [cue-clockTick](cue/cue-clockTick.wav) | 3 s | A hunter's warning clock (a seal) running down from 2.5 s: three soft rising ticks in its last second, none before. | -16.0 dB | -36.8 dB | -22.7 dB |
| [cue-netsAhead](cue/cue-netsAhead.wav) | 3 s | Nets ahead: three hollow floats knocking, falling, and a creak of rope. | -13.0 dB | -29.9 dB | -19.5 dB |
| [cue-netBrush](cue/cue-netBrush.wav) | 2 s | Brushing along the mesh and sliding off: twine ticking over a swish. | -14.7 dB | -36.6 dB | -25.3 dB |
| [cue-netFree](cue/cue-netFree.wav) | 2 s | Field guide, tangled and twisting free: a tangle of strands, then a rising tone of release. | -17.2 dB | -36.0 dB | -26.5 dB |
| [cue-gapThrough](cue/cue-gapThrough.wav) | 2 s | Through a gap in a net line: two soft notes up a major third and a bubble. | -16.2 dB | -31.4 dB | -23.3 dB |
| [cue-wayOut](cue/cue-wayOut.wav) | 3 s | A way out appears (deep water, the weeds): a tone gliding up into a soft bell. | -21.8 dB | -35.6 dB | -24.8 dB |
| [cue-foodMark](cue/cue-foodMark.wav) | 3 s | Food marks at sea: three quick high plinks falling. | -19.3 dB | -36.8 dB | -27.1 dB |
| [cue-sitesMark](cue/cue-sitesMark.wav) | 4 s | The two redd sites marked: two calm bells, high then low. | -19.8 dB | -33.7 dB | -26.4 dB |
| [cue-passOffer](cue/cue-passOffer.wav) | 5 s | Let the season pass is offered: one low bell and its fifth, long and calm. | -19.8 dB | -35.8 dB | -26.4 dB |
| [cue-passTaken](cue/cue-passTaken.wav) | 5 s | The season let pass: a slow wash of time going by and three bells falling. | -19.0 dB | -32.8 dB | -25.8 dB |
| [cue-flowSwing](cue/cue-flowSwing.wav) | 2 s | The flood swings to one side: a short whoosh of water (panned to the side to turn to in stereo; this clip is mono). | -14.3 dB | -35.6 dB | -24.5 dB |
| [cue-heartbeat](cue/cue-heartbeat.wav) | 9 s | The weak-fish heartbeat: energy falls from 40% to nothing, and the lub-dub comes in and quickens. | -9.7 dB | -24.7 dB | -13.9 dB |
| [cue-swim-burst](cue/cue-swim-burst.wav) | 6 s | Swimming: a soft rush that follows speed; a whoosh as a burst starts at 2 s, ending at 3.5 s. | -13.6 dB | -32.1 dB | -24.1 dB |

## Mixes: everything together, as played

| Clip | Length | Listen for | Peak | RMS | Loudest 50 ms |
|---|---|---|---|---|---|
| [mix-smolt-split](mix/mix-smolt-split.wav) | 14 s | The night river as played: the split ahead at 2 s; at 6 s the fish takes the side channel and the river goes quieter and closer, with drips from the roots; out of it at 12 s. | -6.7 dB | -21.2 dB | -15.8 dB |
| [mix-hunter-clock](mix/mix-hunter-clock.wav) | 7 s | A seal warns at 1 s (its figure); its clock runs down 2.5 s and ticks three times in the last second; it lunges at 3.5 s. Listen that the ticks sit under the warning and over the river. | -6.5 dB | -19.2 dB | -15.5 dB |
| [mix-return-nets](mix/mix-return-nets.wav) | 13 s | The coast as played, an outboard near: "Nets ahead" at 1 s, a glance off the mesh at 4 s, the Field guide's free touch at 6.5 s, then through a gap at about 10 s. | -8.9 dB | -21.4 dB | -16.4 dB |
| [mix-lake-wayout](mix/mix-lake-wayout.wav) | 8 s | The lake by day as played: a merganser warns at 1 s and the green "deep water" way out appears at 1.5 s (a tone gliding up into a bell), held 4 s and heard once. | -10.6 dB | -26.0 dB | -22.3 dB |
| [mix-sea-food](mix/mix-sea-food.wav) | 8 s | The open ocean as played: a new season's "thick food" and "thin food" marks appear at 2 s (three high plinks), held and heard once. | -7.7 dB | -20.8 dB | -16.6 dB |
| [mix-spawn-pass](mix/mix-spawn-pass.wav) | 18 s | The grounds as played (36 others): the two redd sites appear at 1 s; the season pass is offered at 5 s; taken at 9 s (a wash and falling bells); the life's end chord follows at 11 s. | -10.3 dB | -23.9 dB | -19.5 dB |
| [mix-egg-flood-swings](mix/mix-egg-flood-swings.wav) | 10 s | The flood as played: the flow swings from side to side every 2 s (from 1 s), each swing heard once as a short whoosh as it comes to rest. | -2.9 dB | -13.5 dB | -10.1 dB |
| [mix-read-aloud](mix/mix-read-aloud.wav) | 10 s | Read captions aloud over the night river: a line is spoken from 1 s to 8 s (music and ambience dip); the split cue at 2 s and the side channel at 5 s dip only a little and stay clear. | -8.9 dB | -25.6 dB | -18.1 dB |
| [mix-fry-duck](mix/mix-fry-duck.wav) | 16 s | The lake as played: ambience and score; a narration line starts at 4 s and ends at 10 s, and music and ambience dip smoothly under it (the warning cue at 7 s is not ducked). | -8.3 dB | -26.7 dB | -14.2 dB |
| [mix-falls](mix/mix-falls.wav) | 18 s | Up the rapids to the falls as played: score, roar rising, a bear warning at 8 s, a leap at 14 s. | -2.9 dB | -16.3 dB | -10.5 dB |

Sound graph: 69 nodes built once; at most 15 one-shot voices at once in these clips. See docs/audio.md.
