# AI play harness

Lets an agent (or a person at a terminal) play the real built game one short turn at a time, seeing only what a
player sees: a screenshot and the text that is visible on screen. It reads no simulation state.

## How it works

- `session.mjs start` launches `server.mjs` in the background. The server runs `npx vite preview` on the given
  port, opens one Chromium page (`?quality=low` by default) with a persistent profile in the output folder, installs
  Playwright's fake clock and stops it. A small HTTP control server listens on `127.0.0.1:<port + 1>`.
- Time moves only inside a turn: `act` presses or holds real keys (Playwright keyboard events, so the game's own input
  path is used), runs the fake clock for the given game time (the game's `requestAnimationFrame` fires every 16 ms, so
  the fixed 60 Hz sim advances exactly that much), stops it again, takes a screenshot and prints the screen's text.
  Between turns nothing moves, however long the agent thinks.
- `requestPointerLock` is stubbed, so steering stays on the keys and a lost lock never pauses the game.
- `window.__hwRealTime` is set, so the game takes none of its test-automation shortcuts (the post-spawn sequence plays at
  its real pace, about 3 s a card; before round 8 it ran in about a second under the harness).
- Text comes only from visible DOM elements (`screenText.mjs`): visible means the browser's `checkVisibility` with
  opacity and visibility, a box inside the viewport and not faded below 15% by its ancestors. It is grouped by screen
  part (screen, caption, Field guide, objective, rings, chips, markers, details panel, journal chip) and followed by the
  controls a player could press. HUD rings are read by their screen-reader name (`energy 80%`) and level (`low`).
- The game mode (`menu`, `playing`, `paused`, …) is printed: a player always knows whether a menu is up.
- Every turn's text is appended to `<out>/turns.log`; screenshots are `<out>/<turn>.png`.
- The save survives `stop` and `start` with the same `--out` (persistent profile): choose **Continue** on the title.

## Usage

Build first (`npx vite build` or `npm run build`). Ports 4300-4309 are the agreed range on the shared machine.

```
node tests/aiplay/session.mjs start --port 4300 [--quality low|medium|high] [--viewport 1280x720|phone] [--url-params "debug=1"] [--out dir]
node tests/aiplay/session.mjs act --keys "W,D" --seconds 1.5     # hold keys while 1.5 s of game time passes
node tests/aiplay/session.mjs act --press "Escape" --seconds 0.2  # tap a key (down, two frames, up), then advance
node tests/aiplay/session.mjs act --click "New lineage"           # button text (role/label/text) or a CSS selector
node tests/aiplay/session.mjs act --type "Ripple" --click Accept  # fill the visible text field, then click
node tests/aiplay/session.mjs act --scroll 600                    # mouse wheel over the middle of the window
node tests/aiplay/session.mjs act --keys W --seconds 3 --shots 3  # extra screenshots inside the turn (<n>-1.png …)
node tests/aiplay/session.mjs look                                # screenshot and text, no time passes
node tests/aiplay/session.mjs release                             # let go of held keys
node tests/aiplay/session.mjs stop
```

Phone (`--viewport phone`, a Pixel 7 in landscape with touch):

```
node tests/aiplay/session.mjs act --tap 1180,600 --seconds 0.5                     # tap a point
node tests/aiplay/session.mjs act --drag 150,600,150,520 --seconds 2               # the stick: drag and hold
node tests/aiplay/session.mjs act --drag 150,600,150,520 --hold-touch 1180,600 --seconds 1   # stick plus a button
node tests/aiplay/session.mjs act --orient portrait --seconds 0.5                   # hold the phone upright (landscape turns it back)
node tests/aiplay/session.mjs act --debug-panel hide                                # hide the ?debug=1 panel after a jump (show brings it back)
```

On a phone, screenshots are in CSS pixels (863x360 for the Pixel 7), so a point read off a screenshot is the point to
tap. Each listed button carries its centre (`[Burst @793,286]`) and each threat marker its place (`food @604,200`),
as a player would see them. A `--tap` holds the finger for three frames (about 50 ms), as a real tap does; a tap that
lifts before a frame runs can be missed by a game that reads its buttons once a frame. A finger lifts at the end of
its turn, so a stick held over several turns is put down again each turn (like re-planting a thumb).

Notes:

- Key names: single letters and digits, `space`, `shift`, `esc`, `enter`, `tab`, arrows (`up`…), or any Playwright key
  name. Separate keys with commas, `+` or spaces.
- Keys held in one turn stay down into the next turn only if that turn holds them too (no fresh key press, and the
  game's steering ramp carries on as under a real finger); others go up when the next turn starts. `--release-now` lets
  go at the end of the turn. A click, `--type` or `--press` releases held keys first.
- Default seconds: 1 with keys or fingers, 0.25 otherwise. At most 120 per turn.
- `AIPLAY_OUT=<dir>` sets the output folder for every command (same as `--out`).
- The output folder (`tests/aiplay/out/`) is git-ignored.

Read captions aloud (`--speech`, added for the keyboard-and-voice playtest):

```
node tests/aiplay/session.mjs start --port 4390 --speech
```

- Headless Chromium has no voices, so `speechStub.mjs` replaces `speechSynthesis` before the game loads: four fake
  voices (three English, one French) for the voice picker, a real queue, and each line "spoken" for an estimated time
  (62 ms a character at rate 1, divided by the rate, plus 250 ms) on the page's own timers, so under the fake clock a
  line lasts that long in game time and the next turn can find it still speaking. `cancel()` logs the line as cut with
  how much of it was heard, and drops the queue, as Chromium does.
- Each turn prints what was heard since the last one as `HEARD:` lines (`START` with the estimated length, `CUT` with
  the share heard; game-clock seconds), and appends them to `<out>/speech.log`.

Every turn also prints `FOCUS:` (where keyboard focus is, with its outline or a warning when it has no visible ring or
is off screen) and, while markers show, `MARKS AT` (each marker's label and its place on screen as a share of the
window from the left and the top), which is what a player sees of them.

The pure parts (key names, the printed format) are tested in `tests/unit/aiplay.test.ts`.

A first playtest with this harness is written up in `docs/aiplay/firsttimer.md`; a phone playtest in `docs/aiplay/phone.md`.
