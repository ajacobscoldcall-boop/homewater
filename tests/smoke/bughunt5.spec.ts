import { devices, expect, test } from '@playwright/test';

/**
 * Bug hunt 5 (docs/bughunt5.md), in the real build:
 * - desktop: the idle edge flash is hidden (not a transparent full-screen shadow that is repainted under the HUD);
 *   a stage card reads aloud the line carried from the stage before, then the place line it shows, and a sibling's
 *   card after a reload reads the line it shows for its checkpoint;
 * - phone: the post-spawn sequence says "Tap to skip", and the naming screen's Accept stays on screen under a death notice.
 */

/** speechSynthesis stubbed (headless Chromium has no voices): every line spoken is kept in window.__said. */
const stubSpeech = () => {
  const w = window as unknown as { __said: string[] };
  w.__said = [];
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
      w.__said.push(u.text);
      setTimeout(() => u.onend?.(), 300);
    },
    cancel() {},
    getVoices: () => [{ name: 'Local Voice', lang: 'en-GB', voiceURI: 'local', localService: true, default: true }],
    addEventListener() {},
    speaking: false,
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true });
  localStorage.setItem('homewater.speech', JSON.stringify({ on: true, voice: null, rate: 1 }));
};

test('desktop: the idle flash is hidden; stage cards read the carried line and the line they show', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(stubSpeech);
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => document.getElementById('btn-play')?.click());
  await page.evaluate(() => window.__hw?.step(30));

  // The flash: hidden while idle, shown for a warning.
  const vis = () => page.evaluate(() => getComputedStyle(document.getElementById('flash')!).visibility);
  expect(await vis()).toBe('hidden');
  await page.evaluate(() => window.__hw!.app.messages.flash('on'));
  expect(await vis()).toBe('visible');

  // The egg stage ends with a caption; the fry card shows it and reads it, then the place line.
  await page.evaluate(() => window.__hw?.completeStage());
  await expect(page.locator('#btn-play')).toBeVisible();
  const note = (await page.locator('#stage-note').textContent()) ?? '';
  const place = (await page.locator('#card-place').textContent()) ?? '';
  expect(note.length).toBeGreaterThan(10);
  // The card reads the carried line and the place line together; since the keyboard-and-voice fixes it then reads the
  // year line and the objective too, so the pair is one of the lines said, not always the last.
  // If the carried line was already read to its end (here the egg's opening line, when the stage ends before another
  // line), the card leaves it out and reads the place line alone (bug hunt 6).
  await expect
    .poll(() => page.evaluate((wants) => wants.some((w) => (window as unknown as { __said: string[] }).__said.includes(w)), [`${note} ${place}`, place]))
    .toBe(true);

  // A smolt dies after the estuary checkpoint; after a reload, the sibling's card reads the line it shows.
  await page.evaluate(() => window.__hw!.app.debugJump(2));
  await page.evaluate(() => document.getElementById('btn-play')?.click());
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    w.checkpoint = { stageIndex: 2, marker: 1, progress: { ...w.progress } };
    w.die('exhaustion');
    window.__hw!.step(0);
  });
  // Clicked through the DOM: Playwright's pointer click on the sticky Accept sometimes landed on its panel (bug hunt 6: 1 run in 10).
  await page.waitForSelector('#btn-accept-name', { timeout: 20_000 });
  await page.evaluate(() => document.getElementById('btn-accept-name')?.click());
  await expect(page.locator('#card-place')).toContainText('estuary');
  await page.waitForTimeout(800);
  await page.reload();
  await page.click('#btn-continue');
  await expect(page.locator('#card-place')).toContainText('estuary');
  const shown = (await page.locator('#card-place').textContent()) ?? '';
  // The card reads its place line, then the year line and the objective, so the place line is among the lines said.
  await expect.poll(() => page.evaluate((want) => (window as unknown as { __said: string[] }).__said.some((l) => l.includes(want)), shown)).toBe(true);
  expect(errors).toEqual([]);
});

test.describe('phone', () => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { defaultBrowserType: _browser, ...pixel } = devices['Pixel 7 landscape'];
  test.use(pixel);
  test('phone: "Tap to skip" after spawning, and Accept on screen under a death notice', async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('./?quality=low');
    const tap = async (sel: string) => {
      await page.waitForSelector(sel);
      await page.evaluate((s) => window.__hw!.click(s), sel);
    };
    await tap('#btn-new');
    await tap('#btn-setup-next');
    await tap('#btn-accept-name');
    await tap('#btn-play');
    await page.waitForFunction(() => window.__hw?.app.world?.status === 'playing');

    // A death: the naming screen under the death notice keeps Accept in view on a short screen.
    await page.evaluate(() => {
      window.__hw!.app.world!.die('exhaustion');
      window.__hw!.step(0);
    });
    const accept = page.locator('#btn-accept-name');
    await expect(accept).toBeVisible({ timeout: 20_000 });
    const box = await accept.boundingBox();
    const height = page.viewportSize()!.height;
    expect(box && box.y + box.height).toBeLessThanOrEqual(height);
    await tap('#btn-accept-name');

    // On to the grounds and spawning: the post-spawn sequence's hint names a tap, not a key.
    await page.waitForSelector('#btn-play');
    await page.evaluate(() => window.__hw!.app.debugJump(5));
    await tap('#btn-play');
    await page.evaluate(() => window.__hw?.completeStage());
    await expect(page.locator('.gore-skip')).toHaveText('Tap to skip', { timeout: 20_000 });
    expect(errors).toEqual([]);
  });
});
