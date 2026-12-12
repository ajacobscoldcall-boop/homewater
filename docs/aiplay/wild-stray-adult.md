# A Wild stray line from the screen: the stray adult (12 Dec)

The owner chose option (f) of `docs/balance/wild-restart-options.md`: after a Wild line dies out, "A stray from this river" starts the new line with an adult coming in from the sea, at the return. This is one session with the turn-based harness in `tests/aiplay/` (port 4520, `?quality=low`, 1280x720, `?debug=1` only to end the first line quickly), playing the built game from the screenshot and the visible text alone. The game clock stood still between turns. Shots are in `docs/gallery/stray-adult-*.png`.

## Setup

New lineage: Unflinching, **Wild**, quick start, female asked for (a male was drawn for the strays), creek, healthy river. The first line (Wren) was ended with the debug panel's **Kill fish** three times in the nest, to reach the extinction screen without playing it; the panel was then hidden and nothing else from it was used.

## What a player sees

| Moment | What is on the screen | Shot |
|---|---|---|
| The line ends | Under "A stray from this river": "On Wild the stray is an adult, in from the sea: its life starts at the coast, and its young will be the first of the new line born in this river." | `stray-adult-offer.png` |
| The stray's first card | "Stage 5 of 6 · Fern", "The return", "2 years at sea. Summer, nearing the coast.", and a blue-edged line: "A stray, born in another river. In the game it comes in from the sea to this one instead, and this river is new to it." The map's route starts out at sea and comes in to the coast; the grounds read "new to it", the open sea "a stray from another river"; the bar reads "Born elsewhere, 2 years at sea" and "Here". | `stray-adult-card.png` |
| Play begins | The first caption is "A stray: in from the open sea to a river this fish was not born in." (with **more** for the full line), then the track's line and the fat hint. | `stray-adult-coast.png` |
| Nearing the coast | "Fresh water ahead, but not its own. In the game a stray smells this river only faintly." | `stray-adult-scent.png` |
| A sibling | The death screen offers a sibling as usual (Wild: two); its card is the same stray card. After the nets, a sibling's card reads "3 years at sea. The mouth of the home river." with the stray line. | |
| The line ends again | The extinction screen's map is the stray's: in from the sea, the deaths at the nets and in the river. | `stray-adult-extinct-map.png` |

A reload during the stray's life (the harness was restarted twice to pick up fixes) brought back **Continue** and the same stray card at the coast.

The recap and the family tree after a stray adult spawns were checked in the smoke test (`tests/smoke/lineage.spec.ts`, which plays the stray's stages through the debug handle): "Born: In another river: a stray", the line "A stray adult: born in another river, it came in from the sea to this one and spawned here…", the map starting at sea, and on Your line a blue **stray adult** tag on the founder with the note "Founded by a stray adult, in from the sea, after the … line died out here." (`stray-adult-recap.png`, `stray-adult-tree.png`). This session's strays did not spawn, so those screens were not reached by play.

## How far a screen-only player got

Two stray lines, six fish, about 4 minutes of game time (52 s and 205 s over two harness sessions), in about 350 turns.

| Line | Fish | Where it got | How it died |
|---|---|---|---|
| Fern (warm, low water, more nets; 2 years at sea, male) | Fern | Into the net lines, about 33 s | Caught in a gillnet: turned into the mesh while trying to reach the gap |
| | Drift | Through the first line, about 13 s | Caught in a gillnet: drifted into the next line's mesh while turning |
| | Crane | Through two gaps | Caught in a gillnet on the third line, swimming at a gap ring |
| Basalt (low water, big run, more nets; 3 years at sea, male) | Basalt | Net lines (camera switched to the high view with V) | Caught in a gillnet while turning against the mesh |
| | Birch | **Through all three net lines**, found the right river mouth ("The smell of home. This is the river."), up the lower river past one bear | Taken by a bear: I held swim for three seconds without reading the marks |
| | **Tern** (resumed at the river mouth) | Waited out a bear, dashed past a lure, up the rapids, **leapt the falls** on the second try (the first miss said "Fast enough, but the drop is higher there. Aim below the low step…"), past the lip bear, to **the fork** | Taken by a bear at the fork, with fat at 32%, after turning back toward its "out of reach" mark too late |

So a screen-only player reached the home river, the rapids, the falls and the fork in about four minutes of play after losing a line. In both round-two Wild playtests nobody reached the return by playing, and one player needed 30 minutes and twelve fish to reach the sea. Neither stray reached the lake or the grounds in this session.

## What got in the way

1. **The gillnets on a "more nets" year (four of six deaths).** Both years here had extra net lines. The lines stand close behind one another, so on passing one gap the GAP ring jumps to the next line's gap, often far to one side; with the default chase camera, which sits off to one side of the fish, a ring at the centre of the screen is not straight ahead, so steering at it slid the fish along the mesh, and turning while touching the mesh was a catch. Switching to the high camera (V) made aiming much easier: the fish that got through did it in that view, by stopping, turning with short taps, letting the camera settle, then swimming at the ring. This is the nets' readability on Wild, not something the stray rule adds; it is the same wall every Wild fish meets at the return.
2. **The current carries you back.** Resting deep in the plunge pool while the lip bear warned, Tern drifted back down into the rapids twice and had to climb them again, with fat falling (from 77% at the river mouth to 32% at the fork in a low-water year). The caption says to drop into the pool, which works, but where the pool ends is not shown.
3. **Bear marks while holding swim.** Both bear deaths came when I held swim for a second or more without reading the marks. The "out of reach" mark is clear once seen.
4. **A stray's scent was faint but enough.** Past the nets I found the right river mouth by its specks at the first try, and at the fork the caption said the smell was faint and to follow the specks up one branch and back out if they fade. I took a branch, and a bear decided it before the scent did. Nothing suggested the scent was too faint to follow.

## Notes for the owner

- The stray's opening line first went unseen: the return's start sends the track's line before the stage's opening line, so a science line waited behind it and was lost. Fixed during the session (the stray's line is now sent first and the track's line waits for it; a unit test checks the order). For an ordinary fish the return's opening line ("Coming home from the open sea…") has the same order; it was not changed here.
- A sibling of a stray adult carries on as a stray adult at the return's checkpoints, as the study assumed (two on Wild).
- Words to check on the checklist: past the nets the game still says "Find the river mouth that smells like home" and, at the right mouth, "The smell of home. This is the river." For a stray this is its new home river; the lines were left as they are.
