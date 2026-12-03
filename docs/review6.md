# Review 6: today's source changes (Running dry audit, bug hunt, touch wording)

An independent read of `git diff 3346242..HEAD -- src` (sat 28 Nov, evening) by a reviewer that did not write it. Read-only; the coordinator applied the fix.

**Nothing serious.** The six-stage game's simulation is untouched (all nine determinism hashes unchanged); the caption queue's new SUPERSEDES table holds only `dry.*` lines; the touch wording change (`fillKeys`, `echoes`) drops only real echoes across every caption (checked with a script) and leaves no double spaces or stray punctuation; `dryRun.ts` stays pure and deterministic; every new param is documented.

## Findings

1. **Journal note over the ocean map on touch (low, main game; fixed).** The bug hunt moved the touch journal chip to the top right, under Details and Pause. In a guided first life the ocean map also moves to the top right while the Field guide box shows, and the ocean's journal entries unlock during the time skips, exactly when the map shows, so the two overlapped. While the map shows, the chip now goes back to the top middle (`src/ui/touch.css`). Test: `tests/smoke/touch.spec.ts` "on touch the journal chip keeps clear of the ocean map" (fails on the old CSS, passes now).
2. **Speech of a superseded line keeps going (very low, Running dry with read-aloud only; left).** When a newer line makes the one on screen untrue (e.g. "The pumps ease" replacing "Too shallow to pass"), the screen changes but a line already being spoken finishes. Fixing it means stopping speech on a superseding cut; the lines are short, so it was left.
3. **Two doc comments in a row on `controlsSummary` (cosmetic; fixed).**

Verification after the fix: typecheck, 872 unit tests, build, smoke 45/45 (Chromium).
