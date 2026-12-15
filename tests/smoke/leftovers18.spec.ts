import { devices, expect, test, type Page } from '@playwright/test';

/**
 * Leftovers after review 18 (docs/leftovers18.md), on the screen: the lake's bird chip in Documentary view and read
 * aloud; a menu item that says "Loading…" while its file comes; the Play log tab's Back while it loads; the Custom
 * sliders remembered; and on a phone the Pass button held, saying why, while a bear stalks her.
 */
const SHOTS = 'docs/gallery';

/** A Wild fry on the weed shelf's bed with a merganser landing beside it, both held still before and after every sim step. */
async function shelfBird(page: Page): Promise<void> {
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  // Wild: there the merganser reaches the whole weed shelf, so a fry on its bed is too shallow to get clear.
  await page.click('text=Wild');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.waitForFunction(() => !!window.__hw?.app.world);
  await page.evaluate(() => window.__hw!.app.debugJump(1));
  await page.click('#btn-play');
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    for (const t of w.live('trout')) t.alive = false;
    for (const m of w.live('merganser')) m.alive = false;
    const at = { x: -21.5, y: w.arena.floor(-21.5, 0) + 0.25, z: 0 };
    const bird = w.spawn('merganser', { x: at.x + 1.5, y: 0, z: 1 }, { radius: 0.6, state: 'warn', timer: 30 });
    const hold = () => {
      for (const t of w.live('trout')) t.alive = false;
      w.body.pos = { ...at };
      w.body.vel = { x: 0, y: 0, z: 0 };
      bird.state = 'warn';
      bird.timer = 30;
    };
    const step = w.step.bind(w);
    w.step = (i) => {
      hold();
      step(i);
      hold();
    };
  });
}

test('Documentary view: the lake\'s bird chip shows, in its words', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, documentaryView: true, guidance: false }));
    HTMLCanvasElement.prototype.requestPointerLock = function () {} as never;
  });
  await shelfBird(page);
  const chip = page.locator('#hud-water');
  await expect(chip).toBeVisible();
  await expect(chip).toContainText('soft green light');
  // Still no marks in this view.
  expect(await page.locator('#threats .threat').count()).toBe(0);
  await page.screenshot({ path: `${SHOTS}/left18-lake-chip-doc.png` });
});

test('read aloud, the lake\'s bird chip is said', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    const w = window as unknown as { __spoken: string[] };
    w.__spoken = [];
    let speaking: { onend: (() => void) | null } | null = null;
    class Utterance {
      text: string;
      voice: unknown = null;
      rate = 1;
      volume = 1;
      lang = '';
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    }
    const synth = {
      speak(u: Utterance) {
        w.__spoken.push(u.text);
        speaking = u;
        setTimeout(() => {
          if (speaking === u) {
            speaking = null;
            u.onend?.();
          }
        }, 300);
      },
      cancel() {
        speaking = null;
      },
      getVoices: () => [{ name: 'Local Voice', lang: 'en-GB', voiceURI: 'local', localService: true, default: true }],
      addEventListener() {},
      get speaking() {
        return !!speaking;
      },
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true });
    localStorage.setItem('homewater.speech', JSON.stringify({ on: true }));
    localStorage.setItem('homewater.settings', JSON.stringify({ contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: false }));
    HTMLCanvasElement.prototype.requestPointerLock = function () {} as never;
  });
  await shelfBird(page);
  await expect(page.locator('#hud-water')).toContainText('too shallow here');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken.join(' | ')), { timeout: 45_000 }).toMatch(/too shallow here: out to deep water, then dive/);
});

test.describe('menus', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true })));
  });

  test('a menu item whose screen is still coming says "Loading…", then opens', async ({ page }) => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((r) => (release = r));
    await page.route(/\/assets\/settings-[\w-]+\.js$/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('./?quality=low');
    await page.click('#btn-settings');
    const btn = page.locator('#btn-settings');
    await expect(btn).toHaveClass(/loading/);
    await expect(btn.locator('.loading-note')).toHaveText('Loading…');
    await expect(btn).toHaveAttribute('aria-busy', 'true');
    await page.screenshot({ path: `${SHOTS}/left18-loading.png` });
    release();
    await expect(page.locator('#settings')).toBeVisible();
  });

  test('a file already fetched opens with no "Loading…"', async ({ page }) => {
    await page.goto('./?quality=low');
    // Prefetched a few seconds after the title (lazyScreens.ts).
    await page.waitForFunction(() => performance.getEntriesByType('resource').some((r) => /\/settings-[\w-]+\.js$/.test(r.name)), null, { timeout: 20_000 });
    await page.evaluate(() => new Promise((r) => setTimeout(r, 300)));
    const saw = await page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          let seen = false;
          const mo = new MutationObserver(() => {
            if (document.querySelector('.loading-note')) seen = true;
          });
          mo.observe(document.body, { childList: true, subtree: true });
          (document.getElementById('btn-settings') as HTMLButtonElement).click();
          setTimeout(() => (mo.disconnect(), resolve(seen)), 400);
        }),
    );
    expect(saw).toBe(false);
    await expect(page.locator('#settings')).toBeVisible();
  });

  test('the Play log tab has its Back while it loads', async ({ page }) => {
    await page.route(/\/assets\/playLogPanel-[\w-]+\.js$/, () => undefined); // never answers
    await page.goto('./?quality=low');
    await page.click('#btn-settings');
    await page.click('#btn-playlog');
    await expect(page.locator('#playlog-loading')).toContainText('Loading…');
    await page.screenshot({ path: `${SHOTS}/left18-playlog-loading.png` });
    await page.click('#playlog-loading #btn-settings-back');
    await expect(page.locator('#title')).toBeVisible();
  });

  test('the Custom sliders are remembered with "Custom"', async ({ page }) => {
    await page.goto('./?quality=low');
    await page.click('#btn-new');
    await page.click('[data-preset="custom"]');
    const size = page.locator('.sliders input[type="range"]').first();
    await size.evaluate((el: HTMLInputElement) => {
      el.value = '1.5';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.reload();
    await page.click('#btn-new');
    await expect(page.locator('[data-preset="custom"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.sliders input[type="range"]').first()).toHaveValue('1.5');
    await page.locator('.sliders').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/left18-custom.png` });
  });
});

test.describe('on a phone held sideways', () => {
  const { defaultBrowserType: _browser, ...pixel } = devices['Pixel 7 landscape'];
  test.use(pixel);

  test('the Pass button says what it does the first time, and stays, held, saying why, while a bear stalks her', async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript(() => {
      localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
      localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: false }));
    });
    await page.goto('./?quality=low');
    await expect(page.locator('html')).toHaveAttribute('data-touch', 'on');
    await page.locator('#btn-new').tap();
    await page.locator('text=Wild').tap();
    await page.locator('[aria-labelledby="setup-sex"] button.choice').nth(0).tap();
    await page.locator('#btn-setup-next').tap();
    await page.locator('#btn-accept-name').tap();
    await page.evaluate(() => window.__hw!.app.debugJump(5));
    await page.locator('#btn-play').tap();
    await page.evaluate(() => {
      const w = window.__hw!.app.world!;
      const s = w.stage as { spawned: boolean; dig: number; quality: number; burial: number; buriedAt?: number; bearTimer: number };
      s.spawned = true;
      s.dig = 1;
      s.quality = 0.8;
      s.burial = 1;
      s.buriedAt = w.stageTime - 60;
      const bear = w.live('bear')[0]!;
      const hold = () => {
        s.bearTimer = 1e9;
        const want = (window as unknown as { __stalk?: boolean }).__stalk;
        if (want) {
          bear.state = 'stalk';
          bear.value = 0;
          bear.timer = 30;
        } else if (bear.state === 'stalk' || bear.state === 'warn') bear.state = 'patrol';
      };
      const step = w.step.bind(w);
      w.step = (i) => {
        hold();
        step(i);
        hold();
      };
    });
    const pass = page.locator('#touch .t-pass');
    await expect(pass).toBeVisible();
    await expect(pass.locator('.t-pass-note')).toHaveText('let the season pass');
    await page.screenshot({ path: `${SHOTS}/left18-pass-first.png` });
    await page.evaluate(() => ((window as unknown as { __stalk?: boolean }).__stalk = true));
    await expect(pass).toHaveClass(/held/);
    await expect(pass).toBeVisible();
    await expect(pass.locator('.t-pass-note')).toHaveText('bear near: wait');
    await page.screenshot({ path: `${SHOTS}/left18-pass-bear.png` });
    // Pressed while held: nothing passes.
    await pass.tap({ force: true });
    expect(await page.evaluate(() => window.__hw!.app.world!.status)).toBe('playing');
    // The bear gone: offered again, no longer held.
    await page.evaluate(() => ((window as unknown as { __stalk?: boolean }).__stalk = false));
    await expect(pass).not.toHaveClass(/held/);
  });
});
