# Review 6: today's source changes (Running dry audit, bug hunt, touch wording)

An independent read of `git diff 3346242..HEAD -- src` (sat 28 Nov, evening) by a reviewer that did not write it. Read-only; the coordinator applied the fix.

**Nothing serious.** The six-stage game's simulation is untouched (all nine determinism hashes unchanged); the caption queue's new SUPERSEDES table holds only `dry.*` lines; the touch wording change (`fillKeys`, `echoes`) drops only real echoes across every caption (checked with a script) and leaves no double spaces or stray punctuation; `dryRun.ts` stays pure and deterministic; every new param is documented.

## Findings

1. **Journal note over the ocean map on touch (low, main game; fixed).** The bug hunt moved the touch journal chip to the top right, under Details and Pause. In a guided first life the ocean map also moves to the top right while the Field guide box shows, and the ocean's journal entries unlock during the time skips, exactly when the map shows, so the two overlapped. While the map shows, the chip now goes back to the top middle (`src/ui/touch.css`). Test: `tests/smoke/touch.spec.ts` "on touch the journal chip keeps clear of the ocean map" (fails on the old CSS, passes now).
2. **Speech of a superseded line keeps going (very low, Running dry with read-aloud only; left).** When a newer line makes the one on screen untrue (e.g. "The pumps ease" replacing "Too shallow to pass"), the screen changes but a line already being spoken finishes. Fixing it means stopping speech on a superseding cut; the lines are short, so it was left.
3. **Two doc comments in a row on `controlsSummary` (cosmetic; fixed).**

Verification after the fix: typecheck, 872 unit tests, build, smoke 45/45 (Chromium).

---

# Review 6, part two (5 Dec): the design audit, ocean warmth and bug hunt 7

A reader who did not write the code went through `git diff 45d5767..dee08c7` (src, tests, scripts) on 5 Dec: the saves schema 9 change keeping the ocean's warmth across a resume, the debug run report, asking the browser once to keep storage, an ancestor's journey from the family tree, the outboard hum at the nets, and bug hunt 7's fixes. Findings are ranked by how much a player would notice. Fixes are tested in `tests/unit/review6.test.ts` and `tests/smoke/review6.spec.ts` (each fails on the code before the fix). No save change; no determinism hash moved.

This file already held the 28 Nov review above (by another reader); this second part keeps the name the task gave it.

| # | Finding | Where | How confirmed | Severity | Outcome |
|---|---|---|---|---|---|
| 1 | The family tree's nodes became buttons named "Show <name>'s journey". A button's contents are presentational to assistive technology, so a screen reader heard only that name and the fate: the fish's sex, kind (female, large male, jack), home and stray tag, plain text before the change, were gone from the Lineages page, the recap's Your line and the extinction screen. | `familyTree` in `src/ui/lineageView.ts` | Smoke test reading the node's accessible description: "spawned · 3,283 eggs · 2.66×" before, without "female" or the home | Medium (accessibility regression) | Fixed: the node's description is now its `.who` line (name, sex, kind, home, stray) and its fate (`aria-describedby`); its name stays the action. |
| 2 | `World.restore` kept whatever a save held in `life.seaWarmth`. The ocean's init drops a damaged list, but a resume past the sea (the return, the grounds) never re-rolls it, so the value stayed on the World and every later save of that life copied it with a spread: a number or an object threw (`w.seaWarmth is not iterable`), so nothing was saved again for that life; a string was saved as a list of letters. Only a damaged or hand-edited save gets there. | `src/sim/world.ts`, `buildSave` in `src/app/saving.ts` | Unit test: `buildSave` threw for `5` and `{}` after a restore at the return | Low | Fixed: `restore` keeps only a valid list (`validWarmth` over `SEA_WARMTH_YEARS`, now the one constant the ocean's init rolls) and keeps a copy. |
| 3 | The outboard hum came from each net line's very end (`z = ±halfWidth`), while `boats.ts` draws the skiff past the end by its offset and half its length and a little downstream, about 6 units away, and skips a line whose end is too shallow to float a boat; so the hum peaked beside the hull, and a line with no boat drawn still hummed. | `skiffSpots` in `src/audio/mood.ts` | Unit test comparing the audio's spots with the drawn layout | Low (sound only) | Fixed: one pure layout, `src/render/skiffLayout.ts`, used by `boats.ts` and by the sound (`readScene` passes the sim's floor and surface, as the renderer does). `outboard.test.ts` now expects the drawn spots. |

Checked and found fine:

- **Ocean warmth:** a sibling at each ocean checkpoint, a save written at sea and loaded, a playtest jump (cleared), a new generation (a new World), an old schema-8 life (rolls as before), a life saved before the sea (null), the death-screen reload path (`restore` then `die`, then a sibling keeps the years); the ocean's init still draws four numbers on every path, so hashes are unchanged.
- **Persistent storage:** asked only from clicks (new lineage, a stray line, Continue), never awaited, every failure swallowed, the flag set before the answer.
- **Journeys:** one tree per screen, so `data-journey` keys don't collide for menu focus; record generations are unique within a line (a stray founding a line starts at 1 in a new lineage; a Field guide stray continues the count); Esc closes an open journey first and the hidden panel on another recap page is skipped (`visible`); unknown lake years stay null.
- **Outboard:** a closed fishery has no `netLine` entities, so no hum; the scene's `place` is built fresh each frame, so the hum cannot stick; Running dry (stage id `return`) has no nets; four nodes within the 70-node budget.
- **Bug hunt 7:** the refuge lines only past the coast (the lake lies past the coast; Running dry never calls `stepWater`); a guide-covered line still supersedes; the female's and male's stale lines.
- **Run report:** pure, no network; the clipboard failure path is unchanged.
