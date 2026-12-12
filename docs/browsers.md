# Browsers

Homewater is built and tuned in Chromium (Chrome, Edge, Brave, Opera). This page says how it
fares in Firefox and in Safari's engine (WebKit), how that is tested, what was fixed and what is
degraded. Last checked 2026-11-28.

## Summary

| | Chromium | Firefox | WebKit (Safari's engine) |
|---|---|---|---|
| The smoke suite (16 tests: a whole life, deaths and siblings, saves and reloads, lineages and extinction, menus by keys and a pad, photo mode, sound, play log, no-WebGL page) | passes (CI) | passes (CI, Firefox 155) | passes (CI, Playwright WebKit 26.6) |
| A whole life in a stock engine, every compiled shader checked, at Low and High | | | passes (WebKitGTK 2.52 MiniBrowser, `browser-check.mjs`) |
| Photo mode: half-float target, focus blur, PNG capture | yes | yes | yes (focus blur seen at High in WebKitGTK) |
| Copy picture to the clipboard | yes | not tested (Firefox 127+ has the API) | API present; not tested |
| Sound: the live graph through a life; the engine on an OfflineAudioContext | yes | yes (live) | yes (both); resumes after an interruption |
| Saves (IndexedDB), reload and Continue | yes | yes | yes |
| Software GL detected, so Auto starts at Low | yes (SwiftShader) | yes ("llvmpipe, or similar") | never: WebKit hides the renderer (see below) |
| Gamepad menus (a scripted standard pad) | yes | yes | yes |
| Pointer lock | yes | refused in CI's virtual display (no window focus), handled | not tested |

Frame rates on GitHub's runners in software GL at Low (3 s per stage, `browser-boot.mjs`): Firefox
headed in xvfb 32-47 fps; WebKit is slower there, so its suite takes about 6 minutes against 1.5.

Oldest versions the build can run in: it uses `Array.prototype.at`, WebGL 2 and `accent-color`,
so Safari 15.4, Firefox 90 and Chrome 92 or newer. Nothing in the CSS needs more (`:has`,
`backdrop-filter` and scrollbar styling are not used).

## How it is tested

- **CI** (`.github/workflows/ci.yml`): after the Chromium job (even if it failed), a `browsers` job runs
  the whole smoke suite in Playwright's Firefox and WebKit, one job each, browsers cached by Playwright
  version. First `scripts/browser-boot.mjs` boots the game and plays every stage for a moment, logging each
  step with its time and the page console, so a browser that hangs says where. Headless Firefox on Linux
  has no GL driver and can't make a WebGL context at all, so Firefox runs headed in a virtual display
  (`xvfb-run`). Screenshots are uploaded as `smoke-screenshots-firefox` and `smoke-screenshots-webkit`.
  WebKit takes about 7 minutes; the Chromium job about 9.
- **Locally:** `npx playwright install firefox webkit` once, then `npm run build && npm run smoke:browsers`.
  `npm run smoke` stays Chromium only. Running the other browsers overwrites the screenshots in
  `tests/smoke/screenshots/`; run `npm run smoke` again before looking at Chromium's.
- **Stock WebKit without Playwright's builds:** `node scripts/browser-check.mjs` plays a life in
  WebKitGTK's MiniBrowser through W3C WebDriver (Ubuntu: `apt install webkit2gtk-driver xvfb`). It
  checks every compiled shader, photo mode, an offline sound render, save, reload and Continue, and
  writes screenshots with `--shots=dir` (`--quality=high` for the full look). `--engine=firefox` should
  do the same with a stock Firefox and geckodriver on the PATH (not tried: neither was available).
  This is how the session that wrote this page tested WebKit: its network blocked Playwright's
  browser downloads, so Firefox was tested only in CI.
- **Finding a hang:** `node scripts/browser-boot.mjs firefox|webkit|chromium [--headed]` boots the build
  and logs each step with its time and the page console.

## What was fixed

- **No WebGL, no game, and no word why:** where the browser can't start WebGL 2 (graphics acceleration
  off or blocklisted, a locked-down machine, headless Firefox), three.js threw while the game started and
  the page stayed blank. Now the page says the game needs 3D graphics (WebGL 2) and what to try
  (`src/ui/noWebGL.ts`, `tests/smoke/nowebgl.spec.ts`, `docs/gallery/browsers-no-webgl.png`). Found by
  the first Firefox run in CI.
- **Sound after an interruption (Safari):** Safari has an AudioContext state the others don't,
  `interrupted` (another app or a call took the audio, or the tab went to the background). The game
  only resumed a `suspended` context, so in Safari the sound could stay off for the rest of the
  session. Any gesture now resumes a context that isn't running (`src/audio/engine.ts`).
- **Saves (Safari especially):** Safari can abort an IndexedDB transaction, or lose its connection,
  without an error event; the save then waited forever, and a failed write was not kept anywhere.
  Each save now runs in a transaction that also ends on abort or a throw, closes its connection, and
  falls back to localStorage when IndexedDB fails; loading takes the newer of the two copies
  (`src/save/save.ts`, `tests/unit/saveStorage.test.ts`).
- **Firefox console warning:** software-GL detection asked for `WEBGL_debug_renderer_info`, which
  Firefox deprecates with a warning on every load. Firefox already names the renderer, so the
  extension is now asked for only where the plain name is the generic "WebKit WebGL"
  (`src/render/qualityRender.ts`).

Also fixed on the way, in the smoke tests rather than the game: five tests assumed a fast machine
or Chromium (a cinematic's skip timed in rendered frames, a passive alevin's death with a random
seed, gamepad presses shorter than a frame, the title read before it was drawn, and the
antialiasing note, which only shows where the page loaded without antialiasing). They now wait for
what they check.

And one performance regression from the round, found while checking: the return was about a third
slower on Low (the water surface's shadow loop). Fixed; see `docs/performance.md`.

## Degraded, and where

- **Auto graphics in Safari:** Safari never says whether WebGL is drawn in software (it reports
  "Apple GPU"), so Auto starts at High there and steps down by frame times as usual.
- **Saves in Safari:** Safari deletes a site's storage after 7 days without a visit (Intelligent
  Tracking Prevention). The game asks once for persistent storage (after starting or continuing a lineage), which Safari may refuse. The title
  already says to export the lineage to keep it; that matters most in Safari.
- **Pointer lock after Esc:** every browser refuses to re-lock the mouse straight after the player
  pressed Esc to leave it; a click on the game locks it again (the existing `help.mouseLock` note).
- **Headless Firefox on Linux** has no WebGL at all; the game now says so (above). Players run
  Firefox with a window, so this only matters for testing.
- **A console warning in Firefox at start:** "WebGL context was lost". It is the throwaway canvas the
  software-GL check makes and frees on purpose (`detectSoftwareGL`); nothing is lost in the game.
- **Clipboard:** browsers that refuse an image on the clipboard show "This browser would not copy
  the picture. Take picture saves it instead." (unchanged).
