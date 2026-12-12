import { devices, expect, test, type CDPSession, type Page } from '@playwright/test';

/**
 * Touch and tablets: on a phone held sideways (a mobile descriptor with touch),
 * the on-screen controls show in play and only in play, a thumb on the stick
 * swims the fish, the stick and Burst work at the same time, Pause and the
 * menus work by tapping, photo mode has its touch bar, and every menu fits
 * the width and starts at its top at 1024x768 and 844x390. A desktop keeps no
 * touch controls.
 */

const SHOTS = 'tests/smoke/screenshots';
type Pt = [number, number];

async function touch(cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', points: Pt[]): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
}

type HWApp = { mode: string; input: { touch: { held(): Set<string>; stick(): { forward: number; turn: number }; count: number } }; debugJump(i: number): void };
const app = (page: Page) => page.evaluate(() => {
  const a = window.__hw!.app as unknown as HWApp;
  const s = a.input.touch.stick();
  return { mode: a.mode, held: [...a.input.touch.held()].sort(), forward: s.forward, turn: s.turn, fingers: a.input.touch.count };
});
const pos = (page: Page) => page.evaluate(() => (window.__hw!.state() as { body: { pos: { x: number; y: number; z: number } } }).body.pos);

/** Every menu panel fits the width and its top can be seen (scrolled to the top). */
async function fits(page: Page, what: string): Promise<void> {
  const r = await page.evaluate(() => {
    const s = document.getElementById('screen')!;
    s.scrollTop = 0;
    const first = s.firstElementChild?.getBoundingClientRect();
    return { overflowX: s.scrollWidth - s.clientWidth, top: first ? first.top : 0 };
  });
  expect(r.overflowX, `${what} is wider than the screen`).toBeLessThanOrEqual(1);
  expect(r.top, `${what} starts above the top of the screen`).toBeGreaterThanOrEqual(0);
}

test.describe('on a phone held sideways', () => {
  // The descriptor without its browser type: this project runs Chromium already.
  const { defaultBrowserType: _browser, ...pixel } = devices['Pixel 7 landscape'];
  test.use(pixel);

  test('touch controls swim the fish, steer and burst together, and pause', async ({ page, browserName }) => {
    // Multi-finger touch is sent over the Chrome DevTools Protocol, which only Chromium has (Firefox and WebKit run the rest).
    test.skip(browserName !== 'chromium', 'drives touch over CDP (Chromium only)');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false })));
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-touch', 'on');
    await page.locator('#btn-new').tap();
    await page.locator('#btn-setup-next').tap();
    await page.locator('#btn-accept-name').tap();
    await expect(page.locator('#btn-play')).toBeVisible();
    // No controls on a card.
    await expect(page.locator('#touch')).toBeHidden();
    await page.evaluate(() => (window.__hw!.app as unknown as HWApp).debugJump(1));
    await page.locator('#btn-play').tap();
    await expect(page.locator('#touch')).toBeVisible();
    await expect(page.locator('#hud-hint')).toBeHidden();
    await page.evaluate(() => window.__hw!.step(30));

    const cdp = await page.context().newCDPSession(page);
    const vp = page.viewportSize()!;
    // A thumb lands in the stick zone and pushes up: the fish swims.
    const start: Pt = [110, vp.height - 110];
    await touch(cdp, 'touchStart', [start]);
    await touch(cdp, 'touchMove', [[start[0], start[1] - 80]]);
    let s = await app(page);
    expect(s.forward).toBeGreaterThan(0.9);
    expect(s.held).toContain('forward');
    const before = await pos(page);
    await page.evaluate(() => window.__hw!.step(180));
    const after = await pos(page);
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(1);

    // Push right as well, and a second finger on Burst: both at once.
    await touch(cdp, 'touchMove', [[start[0] + 60, start[1] - 60]]);
    const burst = (await page.locator('#touch .t-burst').boundingBox())!;
    await touch(cdp, 'touchStart', [[start[0] + 60, start[1] - 60], [burst.x + burst.width / 2, burst.y + burst.height / 2]]);
    s = await app(page);
    expect(s.held).toEqual(expect.arrayContaining(['burst', 'forward']));
    expect(s.turn).toBeGreaterThan(0.3);
    expect(s.fingers).toBe(2);
    await expect(page.locator('#touch .t-burst')).toHaveClass(/down/);
    await page.screenshot({ path: `${SHOTS}/touch-phone-play.png` });
    await touch(cdp, 'touchEnd', []);
    s = await app(page);
    expect(s.fingers).toBe(0);
    expect(s.forward).toBe(0);

    // Details and Pause buttons.
    await page.locator('#touch .t-details').tap();
    await expect(page.locator('#hud-bars')).toBeVisible();
    await page.locator('#touch .t-details').tap();
    await page.locator('#touch .t-pause').tap();
    expect((await app(page)).mode).toBe('paused');
    await expect(page.locator('#touch')).toBeHidden();
    await fits(page, 'pause menu');
    await page.screenshot({ path: `${SHOTS}/touch-phone-pause.png` });

    // Photo mode from the pause menu: no game controls, a touch bar with a capture button.
    await page.locator('#btn-photo').tap();
    await expect(page.locator('#photo-touch-capture')).toBeVisible();
    await expect(page.locator('#touch')).toBeHidden();
    await page.locator('#photo-touch-leave').tap();
    await page.locator('#btn-resume').tap();
    await expect(page.locator('#touch')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test('every menu fits a tablet and a phone held sideways', async ({ browser }) => {
  for (const viewport of [
    { width: 1024, height: 768 },
    { width: 844, height: 390 },
  ]) {
    const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false })));
    await page.goto('./');
    const tag = `${viewport.width}x${viewport.height}`;
    await page.locator('#btn-new').waitFor();
    await fits(page, `title at ${tag}`);
    await page.screenshot({ path: `${SHOTS}/touch-${tag}-title.png` });
    await page.locator('#btn-howto').tap();
    await fits(page, `How to play at ${tag}`);
    await expect(page.locator('#panel-howto')).toContainText('Stick (lower left)');
    await page.locator('#btn-info-back').tap();
    await page.locator('#btn-new').tap();
    await fits(page, `setup at ${tag}`);
    await page.locator('#btn-setup-next').tap();
    await page.locator('#btn-accept-name').tap();
    await fits(page, `stage card at ${tag}`);
    await page.locator('#btn-play').tap();
    await page.evaluate(() => window.__hw!.step(60));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/touch-${tag}-play.png` });
    await page.locator('#touch .t-pause').tap();
    await page.locator('#btn-pause-settings').tap();
    for (const tab of ['tab-gameplay', 'btn-controls', 'btn-access', 'tab-graphics', 'tab-audio', 'tab-content', 'btn-playlog']) {
      await page.locator(`#${tab}`).tap();
      await fits(page, `Settings ${tab} at ${tag}`);
    }
    await page.screenshot({ path: `${SHOTS}/touch-${tag}-settings.png` });
    await ctx.close();
  }
});

/** The element a tap at the middle of this one lands on is it (or inside it): nothing covers it, and it is on screen. */
async function uncovered(page: Page, sel: string): Promise<true | string> {
  // true when the element's centre is on screen and not under another element; otherwise what is in the way, so a
  // browser this machine can't run still explains a failure in CI.
  return page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (!el) return `${sel} missing`;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const where = `centre ${Math.round(x)},${Math.round(y)} in ${innerWidth}x${innerHeight} (visual ${visualViewport?.width}x${visualViewport?.height} +${visualViewport?.offsetTop})`;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return `${where}: off screen`;
    const hit = document.elementFromPoint(x, y);
    if (hit && (hit === el || el.contains(hit))) return true;
    return `${where}: under ${hit ? `${hit.tagName}#${hit.id}.${hit.className}` : 'nothing'}`;
  }, sel);
}

test('short screens: the title, setup, a death screen and the pause menu fit a phone held sideways (AI phone fixes)', async ({ browser }) => {
  for (const viewport of [
    { width: 844, height: 390 },
    { width: 915, height: 412 },
    { width: 1024, height: 768 },
  ]) {
    const tag = `${viewport.width}x${viewport.height}`;
    const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false })));
    await page.goto('./?quality=low');
    await page.locator('#btn-new').waitFor();
    // The title: every choice on screen without scrolling.
    const below = await page.evaluate(() => [...document.querySelectorAll('#title .menu-item')].filter((e) => e.getBoundingClientRect().bottom > innerHeight).map((e) => e.id));
    expect(below, `title choices below the fold at ${tag}`).toEqual([]);
    await page.screenshot({ path: `${SHOTS}/touch-${tag}-title-fits.png` });
    // Setup: the pinned Back/Next row is one thin line, and a choice under it can be scrolled clear of it.
    await page.locator('#btn-new').tap();
    const row = (await page.locator('#screen .sticky-actions').boundingBox())!;
    if (viewport.height < 520) expect(row.height, `setup's pinned row at ${tag}`).toBeLessThanOrEqual(60);
    await expect(page.locator('#btn-setup-next')).toBeInViewport();
    await page.locator('[data-preset="quick"]').scrollIntoViewIfNeeded();
    expect(await uncovered(page, '[data-preset="quick"]'), `quick start under the pinned row at ${tag}`).toBe(true);
    await page.locator('#btn-setup-next').tap();
    await page.locator('#btn-accept-name').tap();
    await page.locator('#btn-play').tap();
    await page.evaluate(() => window.__hw!.step(20));
    // A death screen: the name field is not under the Accept row.
    await page.evaluate(() => {
      window.__hw!.app.world!.die('exhaustion');
      window.__hw!.step(0);
    });
    await expect(page.locator('#screen')).toContainText('A sibling carries on', { timeout: 30_000 });
    await expect(page.locator('#own-name')).toBeVisible();
    // The touch controls go on the next frame after play stops; a slow browser may not have drawn it yet.
    await expect(page.locator('#touch')).toBeHidden();
    expect(await uncovered(page, '#own-name'), `name field covered at ${tag}`).toBe(true);
    expect(await uncovered(page, '#btn-accept-name'), `Accept covered at ${tag}`).toBe(true);
    await page.screenshot({ path: `${SHOTS}/touch-${tag}-death.png` });
    await page.locator('#btn-accept-name').tap();
    await page.locator('#btn-play').tap();
    await page.evaluate(() => window.__hw!.step(10));
    // Pause, Settings scrolled to its end, Back: the pause menu starts at its top with Resume on screen (it stayed
    // scrolled, Resume off the top).
    await page.locator('#touch .t-pause').tap();
    await page.locator('#btn-pause-settings').tap();
    await page.locator('#btn-access').tap();
    await page.evaluate(() => (document.getElementById('screen')!.scrollTop = 99999));
    await page.locator('#btn-access-back').tap();
    await expect(page.locator('#btn-resume')).toBeVisible();
    expect(await page.evaluate(() => document.getElementById('screen')!.scrollTop), `pause menu scrolled at ${tag}`).toBe(0);
    expect(await uncovered(page, '#btn-resume'), `Resume off screen at ${tag}`).toBe(true);
    await page.screenshot({ path: `${SHOTS}/touch-${tag}-pause-after-settings.png` });
    // The journal from there opens at its top, heading and all.
    await page.locator('#btn-pause-journal').tap();
    await expect(page.locator('#journal')).toBeVisible();
    const top = await page.evaluate(() => document.querySelector('#journal h2')!.getBoundingClientRect().top);
    expect(top, `journal heading cut off at ${tag}`).toBeGreaterThanOrEqual(0);
    await ctx.close();
  }
});

test('on touch the journal chip keeps clear of the ocean map', async ({ browser }) => {
  // The chip sits under Details and Pause on touch; the ocean map moves to the top right while the Field guide
  // shows. Both at once (a guided first life's time skip at sea) must not overlap.
  const { defaultBrowserType: _b, ...pixel } = devices['Pixel 7 landscape'];
  const ctx = await browser.newContext({ ...pixel });
  const page = await ctx.newPage();
  await page.goto('./?quality=low');
  await page.waitForSelector('#btn-new');
  const r = await page.evaluate(() => {
    document.documentElement.dataset.touch = 'on';
    const hud = document.getElementById('hud')!;
    hud.hidden = false;
    const guide = document.createElement('div');
    guide.id = 'guide';
    guide.textContent = 'Field guide';
    hud.append(guide);
    const map = document.getElementById('hud-oceanmap')!;
    map.hidden = false;
    map.style.height = '180px';
    const chip = document.createElement('div');
    chip.id = 'journal-chip';
    chip.className = 'show';
    chip.textContent = 'New journal entry: The route at sea';
    document.getElementById('app')!.append(chip);
    const a = map.getBoundingClientRect();
    const b = chip.getBoundingClientRect();
    return { overlap: a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, mapRight: a.right, chipTop: b.top };
  });
  expect(r.overlap, JSON.stringify(r)).toBe(false);
  await ctx.close();
});

test('a desktop shows no touch controls', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-touch', 'off');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.click('#btn-play');
  await page.waitForTimeout(200);
  await expect(page.locator('#touch')).toBeHidden();
});
