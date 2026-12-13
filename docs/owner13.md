# Owner decisions of 13 Dec: the stray's sex, setup remembers, the Wild grounds bear

Three changes the owner approved on 13 Dec (checklist items 1023 and 1084, and the setup page that kept going back to
Field guide). Tests: `tests/unit/owner13.test.ts`, `tests/smoke/owner13.spec.ts`; owner checklist 1110-1113.

## How a player perceives each change

- **The stray's sex:** after a Wild line dies out, "A stray from this river" (on the extinction screen or the title)
  now shows "The stray's sex" with ♀ female and ♂ male buttons above the name; the stray, and its siblings, are the sex
  chosen.
- **Setup remembers:** New lineage opens on the difficulty, start, sex, home and river chosen last time on this
  browser, instead of Field guide every time; a browser that has never played still starts on Field guide.
- **The Wild grounds bear:** on Wild the spawning grounds bear's ring now runs about 2 s instead of 1.6 s, so a burst
  started up to about 1.4 s in gets clear (it was about 1 s).

## 1. The player chooses the stray's sex

`foundFromStray` (`src/sim/lineage.ts`) takes an optional `chosen` sex. It still makes the same random draw for the sex
and then uses the choice, so everything else about the stray (its id, inherited traits and their expression, its home,
the year it lives in, the line's random state) is exactly what it would have been: a test founds strays over eight seeds
both ways and compares every field but the sex. Without a choice the sex is drawn as before.

The naming screen for the stray (`showStrayNaming` in `src/app/screens/death.ts`, used by the extinction screen's
"A stray from this river" and the title's button of the same name after a reload) has a labelled group, "The stray's
sex", with two choice buttons (`#btn-stray-sex-female`, `#btn-stray-sex-male`, screen-reader names "Female stray" and
"Male stray", `aria-pressed`). Accept keeps the keyboard focus, as before; Up reaches the choice. It starts on female the
first time and then on the last choice made on this browser (kept as `straySex` in `homewater.setup`, below).

Nothing new is saved: the sex lives on the fish (`Lineage.current.sex`), as it always did, so there is no schema change.
The stray's World is the stray adult's life of before (it starts at the return), and its siblings take its sex as every
sibling does (`makeSibling`). A Field guide line never dies out; its stray rescue (`strayRescue`) is untouched and still
draws the sex.

## 2. Setup remembers the last choices

`src/app/setupMemory.ts` keeps the setup page's choices per browser in localStorage under `homewater.setup`
(difficulty, start, sex, home spawning ground, river, and the stray's sex), never in the save. Every read and write is
wrapped: a blocked or damaged store, or an unknown value, gives the default for that field. Defaults (a first visit):
Field guide, quick start, female, small creek, healthy river, a female stray. The setup page
(`src/app/screens/setup.ts`, loaded with its own file) reads them when it opens and writes them as each choice is made,
so Back keeps them too. Custom trait sliders are not kept (they start at average, as before).

## 3. The Wild grounds bear warns for about 2 s

`difficulty.wild` gains `"spawn.bearWarning": 1.25` (1.6 s × 1.25 = 2.0 s); `spawn.bearWarning` is now marked
placeholder with the reason in its source. Field guide keeps its 1.3 (2.08 s).

Literal player (`tests/unit/player.ts`), a Wild female who has covered her eggs, the grounds bear sent at her, holding
forward and burst from the given time into its warning; eight seeds:

| burst starts | 0.8 s | 1.0 s | 1.2 s | 1.4 s | 1.6 s | 1.8 s |
|---|---|---|---|---|---|---|
| warning 1.6 s (before) | 8/8 | 8/8 | 0/8 | 0/8 | 0/8 | 0/8 |
| warning 2.0 s (now) | 8/8 | 8/8 | 8/8 | 8/8 | 0/8 | 0/8 |

Keeping still is still taken every time. The unit test checks the 1.2 s case both ways and keeping still.

Spawn probe (`npx vite-node scripts/balance/probe.ts -- spawn 200`, both sexes), deaths per fish before → after:
Wild novice 4.5 → 5.0%, average 2.5 → 2.0%, skilled 3.5 → 3.5% (bear deaths 5/3/0 → 5/2/0%); Field guide 1.0/2.0/3.5%
before and after, line for line the same. Fitness and spawning share within noise (Wild skilled 1.30x → 1.24x,
average 1.03x → 1.06x). The bots burst at once, so the longer warning helps the player who reacts late, not them.

Determinism: only the "spawn wild" case moved (every quarter; this Wild male meets the bear's warning in its first
quarter). With `spawn.bearWarning` set back to 1.6 s on Wild it hashes exactly as before (`OWNER13_OFF`,
`BEFORE_OWNER13`); the older switched-off checks put the Wild warning back too.

## Seen from the screen

`tests/smoke/owner13.spec.ts` (Chromium): the setup page after a reload with Wild, lake beach and changing river kept
(`owner13-setup-remembered.png`); the stray's naming screen with male chosen (`owner13-stray-sex.png`), the title's
stray button after a reload opening on male, and the male stray's first card at the coast
(`owner13-stray-male-card.png`); the Wild grounds bear's warning held 1.2 s in, its ring and "bear · burst now" mark
and the "Bear! Burst (Shift) now" line on screen (`owner13-bear-warning.png`).
