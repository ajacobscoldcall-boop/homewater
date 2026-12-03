# Review 4: the second wave, read by someone who did not write it

Scope: `git diff edf9928..fe2023e` (35 source files): the pacing stream (ocean sightings and passing
schools, the lake wait, fry nights, far schools), bug hunt 5 (naming, stage card, end sequence, the idle
flash, the fry's teaching char, a male's eggs), and the coordinator's fixes (save read and write with the
localStorage copy, read-aloud repeats, mute and the gap timer, touch laptops going back to mouse and keys,
pausing when hidden or turned upright, drop-downs in menus, the sea year's warmth caption).

Every changed line was read with its callers. Each suspected bug was confirmed with a failing test before it
was fixed. Ranked by how much a player would notice.

## Fixed

### 1. A sibling's death screen and stage card went unread with Read captions aloud on

- **What:** the speaker keeps a "spoken once a life" memory, and a sibling is the same life. So when a
  sibling died of the same cause as the fish before it, its death screen was silent; a sibling's stage card
  at a checkpoint an earlier fish's card had already used was silent too. A player relying on speech hears
  nothing on a screen that is waiting for them.
- **Where:** `src/ui/speech.ts` (`Speaker.screen`), `src/app/screens/death.ts` (continuing with a sibling).
- **Confirmed:** `tests/smoke/review4.spec.ts` (real build, stubbed speechSynthesis): two deaths by
  exhaustion; the second death line was never spoken (expected 2, got 1).
- **Fix:** the speaker remembers which keys were screen lines; `Speaker.newFish()` (through
  `Messages.newFish()`, called when a sibling carries on) forgets those, so the sibling's own screens are read.
  Caption lines keep the once-a-life rule (the sibling replays the same stretch). Unit tests in
  `tests/unit/speech.test.ts` ("a sibling").

### 2. A newer save copy that could not be read hid a good older one

- **What:** since the coordinator's fix, every save is kept in IndexedDB and localStorage, and loading takes
  the newer of the two. If that newer copy failed to load (corrupt, cut short, or written by a newer version
  of the game: every project site under the same `github.io` address shares the same storage), loading gave
  up and returned "no save", though the other store held a good copy. The title then offers only New lineage,
  which would overwrite the good copy.
- **Where:** `src/save/save.ts` `readSave`.
- **Confirmed:** `tests/unit/saveStorage.test.ts` ("a bad copy"): a corrupt or newer-version copy in either
  store beside a good one returned null.
- **Fix:** try the newer copy, then the other one. No schema change. The coordinator fixed the same thing in
  parallel (b90d7ec, bug hunt 5's open item); on merging, their version of `readSave` was kept and this
  review's test (a bad copy in either store, corrupt or from a newer game) passes against it.

### 3. Reduced motion: the lake wait's fast-forward still ran

- **What:** resting deep and still in the lake runs the water's clock (caustics, ripples, drifting specks)
  three times as fast. Reduced motion turns down other movement but not this.
- **Where:** `src/render/lakeWait.ts`, one argument in `Renderer.render`.
- **Confirmed:** `tests/unit/review4.test.ts`: `lakeWaitLook` had no way to leave the lapse at 1.
- **Fix:** with reduced motion the lapse stays 1; the lake days (the light dipping to evening) are kept, and
  the colours still come on faster in the sim (that rule is unchanged).

## Checked, no change needed

- **Ocean passes and the older code:** a hunter's `pass` is not in any warning or hot state, so threat markers,
  the camera's threat look, Documentary shadows, danger music, strike cues, wounds, cinematics and the bots all
  ignore it. Its hunt waits for the pass, the pass ends before the hunt can start, and a resumed season builds
  its own pass. A reveal season keeps the old `life` state but returns before it is used.
- **Determinism:** the new sim code draws only from `hashUnit` (fish, stage, key), never from `World.rng`; the
  lake's milling migrants and rest rule use sim time only. No `Math.random` in sim code.
- **Leaks:** the passing-school mesh is built per ocean stage like the pinks' and freed by the entity group's
  clear; birds and night plankton live as long as the Renderer; the migrant tint is set before first compile.
  Photo mode freezes all of it (dt 0, frozen `w.time`).
- **Save writes:** the open timeout closes a late connection; a hung open does not double the wait (the retry
  happens only on a failed transaction, not on a timed-out open).
- **Speech:** a warning, a screen line or "more" cuts in; anything else waits and is dropped when it leaves the
  screen; a caption waiting out the gap is dropped on pause; mute cuts the line and the duck ends. No two lines
  at once that the game starts.
- **Input:** blur clears keys and fingers; hiding the touch controls clears their fingers; pointer lock is
  never requested while touch is on.
- **Menus:** drop-downs keep left and right; up and down still move between rows.
- **Male eggs:** `young` and the score are unchanged (share × the average spawner's young × silt).

## Found, not fixed (and why)

- **Both stores failing at load** (fixed afterwards by the coordinator: `saveReadFailed()`; the title warns and New lineage is no longer the highlighted button; test in `saveStorage.test.ts`): if IndexedDB fails twice and localStorage is unavailable or empty, loading
  still says "no save", and New lineage could later overwrite the IndexedDB copy. Rare (it needs both stores to
  fail), and the fix is a screen telling the player to reload; left for the coordinator.
- **A save too big for localStorage keeps a stale copy there:** when the localStorage copy fails (quota), the
  older one stays. It only matters if IndexedDB's read then fails too, when the stale copy would load. Removing
  it would turn that case into "no save", which is no better. Left as is.
- **Read aloud vs. a recording:** the stage card speaks the carried caption with the browser's voice even when
  that caption has a recording. Nothing is recorded yet; worth one line when narration arrives.
- **The watchdog:** if the browser's voice is slower than the watchdog expects, the next line is queued behind
  it by the browser rather than spoken over it. Not two at once; no change.
- **Touch laptop:** any keydown turns Auto's touch controls off, including media keys (volume) on some
  laptops. Tapping brings them back. Minor.
- **Stage card carried line:** App's last caption is never cleared between lives or for a sibling, so in
  theory a card could carry a line from an earlier fish; every stage emits captions before it ends, so it has
  not been seen.
- **Bots (scripts/balance):** they already filter hunters by state; not touched (the Wild options session owns
  that folder).

## Tests

- `tests/smoke/review4.spec.ts`: a sibling's death screen read aloud (real build).
- `tests/unit/speech.test.ts`: "read captions aloud: a sibling".
- `tests/unit/saveStorage.test.ts`: "a bad copy".
- `tests/unit/review4.test.ts`: reduced motion in the lake wait.

No save change, no new params or captions, no determinism hash moved.
