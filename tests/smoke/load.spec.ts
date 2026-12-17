import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';

/**
 * The load a player meets (docs/performance.md, "Load"; scripts/load-measure.mjs measures it under throttling):
 * - the files the page fetches before its title stay under a size budget (gzip, as GitHub Pages serves them);
 * - the screens split off into their own files are not fetched before the title, and still open when wanted;
 * - the page shows the game's name from its first paint, and the title menu replaces it;
 * - a new life's stage card comes up and Begin starts the egg stage (the stage is made behind the card).
 */

const DIST = 'dist';
/**
 * The JavaScript the title waits for, gzipped (three.js and the game). 471 KB when set (12 Dec); before the load
 * work it was 501. If a change takes it past this, look first for code only a menu or a later stage needs, and
 * load it from src/app/lazyScreens.ts.
 */
const INITIAL_JS_BUDGET_KB = 495;
/** Files loaded only when their screen is wanted (src/app/lazyScreens.ts). */
const LAZY = ['lineages', 'about', 'endOfLife', 'debugPanel', 'playLogPanel', 'challenge', 'settings', 'setup', 'journalPage', 'extinction', 'lineageView', 'extras'];

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** The scripts and stylesheets index.html loads before anything runs: the entry, its preloads, the CSS. */
function initialFiles(): { js: string[]; css: string[] } {
  const html = readFileSync(join(DIST, 'index.html'), 'utf8');
  const local = (re: RegExp) => [...html.matchAll(re)].map((m) => m[1]!).filter((u) => u.startsWith('./'));
  const js = [...local(/<script[^>]*src="([^"]+)"/g), ...local(/rel="modulepreload"[^>]*href="([^"]+)"/g)];
  const css = local(/rel="stylesheet"[^>]*href="([^"]+)"/g);
  return { js, css };
}

const gzKB = (rel: string) => gzipSync(readFileSync(join(DIST, rel)), { level: 9 }).length / 1024;

test('the initial download stays within its budget, and split-off screens are not in it', () => {
  const { js, css } = initialFiles();
  expect(js.length).toBeGreaterThanOrEqual(2); // the game and three.js (its own file, kept across game updates)
  expect(js.some((f) => /\/three-[\w-]+\.js$/.test(f))).toBe(true);
  const total = js.reduce((s, f) => s + gzKB(f), 0);
  console.log(`initial JS ${total.toFixed(1)} KB gzip (${js.join(', ')}); CSS ${css.map(gzKB).reduce((a, b) => a + b, 0).toFixed(1)} KB`);
  expect(total).toBeLessThan(INITIAL_JS_BUDGET_KB);
  for (const name of LAZY) expect(js.some((f) => f.includes(`/${name}-`))).toBe(false);
  // The shipped params keep every value but not the notes, sources or units (vite.config.ts, slimParams).
  const entry = readFileSync(join(DIST, js.find((f) => /\/index-[\w-]+\.js$/.test(f))!), 'utf8');
  expect(entry).toContain('sim.stepHz');
  expect(entry).not.toContain('steps/s');
  expect(entry).not.toContain('Linear drag on velocity relative to the water.');
  // The journal's titles stay for unlocking and its chip; its text loads with the journal's page (slimJournal).
  expect(entry).toContain('An egg in the gravel');
  expect(entry).not.toContain('Sockeye eggs are buried in a nest of gravel');
});

test('the name shows from the first paint, the title replaces it, and only the title’s files load first', async ({ page }) => {
  // The page as first painted: the loading line is in the HTML itself, before any script runs (a page of its own,
  // whose game script is held back).
  const bare = await page.context().newPage();
  await bare.route('**/assets/index-*.js', (route) => route.abort());
  await bare.goto('./');
  await expect(bare.locator('#boot-splash')).toContainText('Homewater');
  await expect(bare.locator('#boot-splash [role="status"]')).toHaveText(/Loading/);
  await bare.close();

  const errors = watchErrors(page);
  const fetched: string[] = [];
  page.on('request', (r) => fetched.push(r.url()));
  await page.goto('./');
  await expect(page.locator('#btn-new')).toBeVisible();
  await expect(page.locator('#boot-splash')).toHaveCount(0);
  const early = fetched.filter((u) => u.includes('/assets/'));
  for (const name of LAZY) expect(early.some((u) => u.includes(`/${name}-`)), `${name} fetched before the title`).toBe(false);
  // The fonts never hold up the first paint: their stylesheet is not render-blocking.
  const blocking = await page.evaluate(() => [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis"]')].filter((l) => l.media !== 'print' && l.media !== 'all').length);
  expect(blocking).toBe(0);
  expect(errors).toEqual([]);
});

test('lazily loaded screens open: How to play, About, Lineages, the debug panel', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?debug=1');
  await page.click('#btn-howto');
  await expect(page.locator('#panel-howto')).toContainText('Swim forward');
  await page.click('#btn-info-back');
  await page.click('#btn-about');
  await expect(page.locator('#panel-about')).toContainText('Content warning');
  await page.click('#btn-info-back');
  await page.click('#btn-lineages');
  await expect(page.locator('#lineages')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#btn-new')).toBeVisible();
  // The ?debug=1 panel is its own file too.
  await expect(page.locator('#debug button', { hasText: 'Complete stage' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a new life: the card comes up, the egg is made behind it, Begin plays it; the recap loads at the end', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  // The stage is made behind the card (src/app/stagePrep.ts) and then drawn there.
  await expect.poll(() => page.evaluate(() => !!window.__hw?.app.world && !window.__hw.app.stagePrep.holding), { timeout: 60_000 }).toBe(true);
  await page.click('#btn-play');
  await expect.poll(() => page.evaluate(() => window.__hw?.app.mode)).toBe('playing');
  await expect.poll(() => page.evaluate(() => window.__hw?.state()?.stage)).toBe('egg');
  // The end of a life opens the recap (src/app/screens/endOfLife.ts, loaded on its own).
  await page.evaluate(() => window.__hw?.completeStage());
  for (let i = 0; i < 5; i++) {
    await page.click('#btn-play');
    await page.evaluate(() => window.__hw?.completeStage());
  }
  await expect(page.locator('#recap')).toBeVisible({ timeout: 45_000 });
  expect(errors).toEqual([]);
});
