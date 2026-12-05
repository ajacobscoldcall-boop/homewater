import { expect, test } from '@playwright/test';

/**
 * Bug hunt 6 (docs/bughunt6.md), in the real build:
 * - a hidden tab pauses play and also stops speech and sound at once (a hidden tab gets no frames, so the
 *   per-frame code that would stop them never ran until the player came back);
 * - leaving a stage card for play stops the card's line, so the stage's opening line is read, and a card does not
 *   read again a closing line already heard to its end;
 * - the title tells apart a first visit where IndexedDB is blocked (no warning), a save this version can't
 *   open (warned), and a browser that keeps nothing (said so).
 */

/** speechSynthesis stubbed (headless Chromium has no voices): lines and cancels are counted. */
const stubSpeech = () => {
  const w = window as unknown as { __said: string[]; __ended: string[]; __cancels: number };
  w.__said = [];
  w.__ended = [];
  w.__cancels = 0;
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
  // Lines last 30 s, so one is still speaking when the tab is hidden.
  const synth = {
    speak(u: Utterance) {
      w.__said.push(u.text);
      setTimeout(() => {
        w.__ended.push(u.text);
        u.onend?.();
      }, (window as unknown as { __lineMs?: number }).__lineMs ?? 30_000);
    },
    cancel() {
      w.__cancels++;
    },
    getVoices: () => [{ name: 'Local Voice', lang: 'en-GB', voiceURI: 'local', localService: true, default: true }],
    addEventListener() {},
    speaking: false,
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true });
  localStorage.setItem('homewater.speech', JSON.stringify({ on: true, voice: null, rate: 1 }));
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0.8, muted: false, contentSeen: true }));
};

test('a hidden tab pauses play and stops speech and sound at once', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(stubSpeech);
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.click('#btn-play');
  await page.evaluate(() => window.__hw?.step(30));
  // The sound starts on the first click. A machine with no sound device (headed Firefox on a CI runner) keeps the
  // context suspended for good; there, only the pause and the speech are checked.
  const ctxNow = () => page.evaluate(() => (window.__hw!.app.audio as unknown as { g: { ctx: AudioContext } | null }).g?.ctx.state ?? 'none');
  let soundRuns = true;
  await expect.poll(ctxNow, { timeout: 8_000 }).toBe('running').catch(() => (soundRuns = false));
  if (!soundRuns) test.info().annotations.push({ type: 'note', description: `audio context ${await ctxNow()}: no sound device, sound not checked` });
  // The tab goes into the background while a line is being read aloud: the browser stops frames, then says the page
  // is hidden. A fresh warning line (the stage's opening line may already be over on a slow browser: the speech
  // watchdog ends a line after a few seconds), and the hide in the same page script the moment it starts.
  const out = await page.evaluate(async () => {
    const said = (window as unknown as { __said: string[] }).__said;
    const n = said.length;
    window.__hw!.app.messages.caption('egg.floodComing');
    for (let t = 0; said.length === n && t < 5000; t += 20) await new Promise((r) => setTimeout(r, 20));
    if (said.length === n) return { mode: 'nothing was spoken', cancelled: false };
    const raf = window.requestAnimationFrame;
    (window as unknown as { __raf: typeof raf }).__raf = raf;
    window.requestAnimationFrame = () => 0;
    const w = window as unknown as { __cancels: number };
    const before = w.__cancels;
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    return { mode: window.__hw!.app.mode, cancelled: w.__cancels > before };
  });
  expect(out.mode).toBe('paused');
  expect(out.cancelled).toBe(true);
  const ctxState = () => page.evaluate(() => (window.__hw!.app.audio as unknown as { g: { ctx: AudioContext } }).g.ctx.state);
  if (soundRuns) await expect.poll(ctxState).toBe('suspended');

  // Back again: frames run, the sound comes back, and play waits on the pause menu.
  await page.evaluate(() => {
    window.requestAnimationFrame = (window as unknown as { __raf: typeof requestAnimationFrame }).__raf;
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  if (soundRuns) await expect.poll(ctxState).toBe('running');
  expect(await page.evaluate(() => window.__hw!.app.mode)).toBe('paused');
  expect(errors).toEqual([]);
});

test('leaving a stage card for play stops its line, so the stage opening line is read', async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(stubSpeech);
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.click('#btn-play');
  await page.evaluate(() => window.__hw?.step(30));
  // The fry card reads the egg stage's closing line and its own place line: a long line (the stub's last 30 s).
  await page.evaluate(() => window.__hw?.completeStage());
  await expect(page.locator('#btn-play')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __said: string[] }).__said.at(-1) ?? '')).toContain('Out of the gravel and into the lake');
  const n = await page.evaluate(() => (window as unknown as { __said: string[] }).__said.length);
  await page.evaluate(() => document.getElementById('btn-play')?.click());
  // The lake's opening caption is read at once, not held behind the card's line until it had left the screen (the stub's
  // line lasts 30 s, so the default 15 s wait still tells the two apart; 4 s was too short for slow Firefox in CI).
  await expect.poll(() => page.evaluate((n) => (window as unknown as { __said: string[] }).__said.slice(n).join(' | '), n)).toContain('The lake.');
});

test('a stage card does not read again a closing line already read aloud to its end', async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(stubSpeech);
  await page.addInitScript(() => ((window as unknown as { __lineMs: number }).__lineMs = 200));
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.click('#btn-play');
  // The egg stage's opening line is read to its end; the playtest skip then ends the stage with it as the last line.
  // Waits for its end (not a fixed time: on a slow runner a busy frame can hold the stub's 200 ms timer back).
  await expect.poll(() => page.evaluate(() => (window as unknown as { __ended: string[] }).__ended.join(' | '))).toContain('Cold water');
  await page.evaluate(() => window.__hw?.completeStage());
  await expect(page.locator('#btn-play')).toBeVisible();
  const place = (await page.locator('#card-place').textContent()) ?? '';
  // The card shows the carried line but reads only its own place line.
  await expect(page.locator('#stage-note')).toContainText('Cold water');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __said: string[] }).__said.at(-1) ?? '')).toBe(place);
});

test('the title: blocked IndexedDB on a first visit is not an unreadable save; a save that will not open is', async ({ browser }) => {
  // IndexedDB blocked, localStorage fine, nothing saved yet: no warning, and New lineage is the main choice.
  const blocked = await browser.newContext();
  const p1 = await blocked.newPage();
  await p1.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { get: () => ({ open() { throw new DOMException('blocked', 'SecurityError'); } }), configurable: true });
  });
  await p1.goto('./?quality=low');
  await p1.waitForSelector('#btn-new');
  await p1.waitForTimeout(500);
  await expect(p1.locator('#save-unreadable')).toHaveCount(0);
  await expect(p1.locator('#save-nostorage')).toHaveCount(0);
  await expect(p1.locator('#btn-new')).toHaveClass(/primary/);
  await blocked.close();

  // A save from a newer version: warned, so New lineage can't quietly replace it.
  const newer = await browser.newContext();
  const p2 = await newer.newPage();
  await p2.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('homewater.save', JSON.stringify({ schemaVersion: 9999, savedAt: '2027-01-01T00:00:00Z', game: 'homewater' }));
    }
  });
  await p2.goto('./?quality=low');
  await p2.waitForSelector('#btn-new');
  await expect(p2.locator('#save-unreadable')).toContainText('cannot open');
  await expect(p2.locator('#btn-new')).not.toHaveClass(/primary/);
  // Review 5: keys start on Lineages and records, not on New lineage (the first button), so Enter can't replace it.
  const focused = () => p2.evaluate(() => document.activeElement?.id ?? '');
  if ((await focused()) !== 'btn-lineages') await p2.keyboard.press('ArrowDown');
  expect(await focused()).toBe('btn-lineages');
  await newer.close();

  // Nothing can be kept: said plainly.
  const none = await browser.newContext();
  const p3 = await none.newPage();
  await p3.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { get: () => ({ open() { throw new DOMException('blocked', 'SecurityError'); } }), configurable: true });
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); }, configurable: true });
  });
  await p3.goto('./?quality=low');
  await p3.waitForSelector('#btn-new');
  await expect(p3.locator('#save-nostorage')).toBeVisible();
  await expect(p3.locator('#save-unreadable')).toHaveCount(0);
  await none.close();
});
