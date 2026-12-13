# Review 16: the river and bears round, the phone marks round and the Documentary view round (13 Dec)

A reader who did not write them went through the two fix rounds merged on the morning of 13 Dec, and then, once it
landed, the Documentary view round where it meets them:

- **River and bears** (`8958892`, write-up `docs/aiplay/fixes-wild6.md`): the out-of-reach spot kept and reachable,
  longer bear warnings, the bear's pie full at the start, the go mark just past the bear, `return.goBack`, no headway in
  the rapids, the low-fat line there, the stuck chip's side hold, the camera by the rapids' boulders and the logs, fork
  specks for a faint scent, `World.homeWater`, branch memory for the life, the falls pool's lines, ring and rest, the
  view note, the optional practice ledge.
- **Phone marks** (`8f8ddbf` to `20feb39`, write-up `docs/aiplay/fixes-phone6.md`): marker layout on touch, arrows that
  agree with their words, the flood arrow's "upstream", the lake's two hunters, the seal and orca words, and the Play
  log tab and Running dry screens loaded when first wanted.
- **Documentary view** (merged at `c8d4ee1`, write-up `docs/aiplay/fixes-documentary6.md`), where it meets the above:
  Settings now also loaded when first wanted, the soft lights against the river round's marks, the shell's added char
  line against the phone round's two-hunter order.

Read: every changed file in `src/` for the three rounds, the tests they added (`aifixWild6`, `aifixPhone6`,
`aifixDoc6`, the determinism case), and the write-ups' claims against them. Played: the built game in Chromium with
Playwright, with the lazily loaded files blocked (`tests/smoke/review16.spec.ts`), and a probe of the lip bear's warning
for a bursting fish (below).

Tests: `tests/unit/review16.test.ts` (3), `tests/smoke/review16.spec.ts` (3). Nothing saved changes, nothing in
`src/sim` changed, and no determinism hash moved.

## Fixed

### 1. A screen loaded when first wanted came up over wherever the player had gone (all three rounds' lazy screens)

`withScreen` (src/app/lazyScreens.ts) tries a failed fetch four times, a second apart, then runs `onFail`; a load on a
slow line can also simply come late. Nothing checked that the player was still where they asked for it:

- **Settings from the pause menu** (Documentary round): chosen, then Resume pressed while its file loaded (or failed),
  Settings or the "could not be loaded" screen came up over play seconds later, with the game running under it.
- **Running dry, About, How to play, Lineages and Settings from the title**: chosen, then New lineage, and the
  challenge's intro card (or the failure screen) came up over the setup page. Running dry and Settings are new to this
  (they were in the title's own file until this morning); the others were the same since review 10.
- **Settings' Play log tab** (phone round): its failure put up the whole "could not be loaded" screen, whose Back
  reopened Settings on the same tab, which failed again; switching to another tab while it loaded still brought the
  failure screen up over it three seconds later.

**Change.** `withScreenFrom(stillThere, …)` uses a lazily loaded screen, and says it failed, only while the screen it was
asked from is still up: the title (its New lineage button) and the pause menu (its Resume). The Play log tab says it
could not be loaded in its own place (`unavailableNote`), with Reload and Settings' Back, and only while that tab is
still showing; the rest of Settings stays.

**A player perceives:** on a dropped connection, choosing a menu item and then moving on never brings a screen up over
the game or another menu; a Play log tab that can't load says so inside Settings, with a Back out.

Smoke: the three cases with the files blocked (`review16.spec.ts`), each by click and Running dry by Enter.

### 2. "Dart into the weeds" over the bird's order (phone and Documentary rounds)

The phone round gives a Dolly Varden and a merganser hunting a fry near the weeds one order: the first hunter's way out
is marked, the other says "next", and when the char is first `fry.charFirst` says so. The Documentary round makes the
shell add `fry.trout` to every char warning that comes without a char line (a sibling's char had struck unsaid). With
the merganser first, that added line ("…the weeds at the shallow edge give cover: dart in") cut in as the newest warning
over "out past the weeds to the deep water mark and dive", the opposite of the order on screen.

**Change.** `addedWarningLines` adds no char line while both hunt and their orders differ (`fryTwoHunters(w)`, not
`agree`); the phone round's own line and chip speak then. Out in open water, where one order serves both, and with the
char alone, the line comes as before.

**A player perceives:** with both hunters near the weeds the caption no longer says the opposite of the marks.

### 3. The stuck chip's hold counted time from before

The river round's chip holds its side until the marks have named the other side for a second (`VITALS_CHIP_HOLD`). The
count was not cleared when the chip went, so a chip that came back with the marks mid-change could switch side at once
on time held the last time it showed. Cleared now. Small; a unit test (the round had no test of the hold).

## Checked and found right

- **`World.homeWater` and reloads.** Not saved and cleared by `restore()`, so a reload at a return checkpoint rolls
  the home river afresh, as every resume did before this round (the rng is not saved). The new behaviour is only for a
  sibling carrying on in the same page: it keeps its brood-mate's mouth and branch. A sibling after a reload gets a fresh
  roll, as the write-up says; `BranchMemory` is per World and keyed by the home mouth, and only says "tried" for the
  side that is the wrong one now, so it never points the wrong way after a reload or with `return.siblingSameHome` off.
  The return's init still draws both numbers, so the rest of the stage draws as before.
- **Determinism.** All hashes as recorded; with the river round's switches off (`WILD6_OFF`) every case hashes the same.
  The phone and Documentary rounds change nothing in `src/sim`.
- **Arrows and the river's marks.** `agreeArrow` gives the go mark, the out-of-reach mark and "upstream · burst rock to
  rock" arrows that agree with their turn words; the drift mark ("let go, drift back") has no turn words and is left as
  placed (`MarkWords` skips `kind: 'drift'`), so nothing disagrees. `turnFor` reads the rapids' label (it is in `WAY_ON_LABELS`).
- **Documentary lights.** The out-of-reach light uses the same `EscapeHold` as the mark (one instance, so the light is
  the held spot), the go light the same `bearGoView`, the upstream light `StuckWatch.docPoint` including no headway.
- **Write-ups against tests.** The counts (18 in `aifixWild6`, 16 in `aifixPhone6`, 15 in `aifixDoc6`) and the numbers
  they quote are what the tests print; the stuck chip's side hold had no test (now `review16.test.ts`).

## Left

- **A bursting fish gets the plain bear warning.** `stepBear` skips the longer warning for a fish "already bursting on
  past" with `w.body.burst ||`, which holds for any burst, in any direction. A probe of the lip bear (12 seeds, Wild, a
  fish swimming up the rapids) gave 2.73 s whether bursting or not, with or without `return.escapePath`: the lip bear's
  plain Wild warning is already long, so no fish there was cut short. A river bear below the falls might be; the rule
  could check the heading too. Not changed (a sim rule; the cases that matter were not measured).
- **The stuck chip against the arrow.** For up to a second after the marks change side, the chip still names the old
  turn while the edge arrow (now always agreeing with its words) shows the new one. A trade the river round chose
  against flicker; the owner can judge it in play.
- **Settings' Play log tab while loading** has no Back of its own (Esc does nothing until it arrives). Normally it
  arrives at once.
- **No sign that a menu item is loading.** Choosing Running dry, Settings or About on a slow line does nothing visible
  until the file arrives.
- **The challenge's result screen** when its file can't be fetched shows the plain "could not be loaded" screen with
  Reload only, and the try's best is not recorded. Nothing is lost that is kept.

## Checks

`npx tsc --noEmit` clean; `npx vitest run` 129 files, 1,504 passed, 1 skipped; `npm run build` passes;
`npx playwright test --project=chromium` 71 of 73 passed, the two failures in `instructions.spec.ts` "Target crashed"
(the browser process died mid-test, on a machine shared with other runs); that file alone, rerun: 6 of 6 passed.
