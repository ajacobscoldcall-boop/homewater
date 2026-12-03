import { defineConfig } from '@playwright/test';

// A dedicated port per run (PW_PORT), and never reuse a server someone else started:
// a stale server would test the wrong build.
const port = Number(process.env.PW_PORT ?? 4173);

// Three engines. `npm run smoke` runs Chromium only (fast, with SwiftShader); `npm run smoke:browsers`
// runs Firefox and WebKit (Safari's engine), which need `npx playwright install firefox webkit` once.
// Both draw WebGL in software here, slower than SwiftShader, so their tests get longer.
export default defineConfig({
  testDir: 'tests/smoke',
  timeout: 120_000,
  // Screen checks wait up to 15 s, not Playwright's 5: on a loaded machine or a slow CI runner a screen change (the
  // recap draws its offspring portraits in WebGL) can take longer, and a passing check returns as soon as it holds.
  expect: { timeout: 15_000 },
  // On CI one retry: shared runners draw WebGL in software at a few frames a second, and each round of the public
  // repository's checks turned up a different timing-only failure (docs: CLAUDE.md, "Publishing (3 Dec)"). A test
  // that passes on its retry is still listed as flaky in the report, so it stays visible; a real failure fails twice.
  // Locally there is no retry.
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${port}/`, viewport: { width: 1280, height: 720 }, trace: 'off' },
  webServer: { command: `npx vite preview --port ${port} --strictPort`, url: `http://localhost:${port}/`, reuseExistingServer: false, timeout: 60_000 },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } } },
    { name: 'firefox', timeout: 300_000, use: { browserName: 'firefox', launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true } } } },
    { name: 'webkit', timeout: 300_000, use: { browserName: 'webkit' } },
  ],
});
