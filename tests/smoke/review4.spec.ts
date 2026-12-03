import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * Review 4 (docs/review4.md), in the real build: with Read captions aloud on, a sibling's
 * death screen is read even when it died of the same cause as the fish before it.
 */

const CAPTIONS = (JSON.parse(readFileSync('src/data/captions.json', 'utf8')) as { captions: Record<string, string> }).captions;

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

test('read aloud: a sibling that dies of the same cause hears its death screen too', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(stubSpeech);
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  const line = (CAPTIONS['death.exhaustion'] ?? '').replace(/\s*\{(key|hold):\w+\}/g, '');
  expect(line.length).toBeGreaterThan(10);
  const said = () => page.evaluate(() => (window as unknown as { __said: string[] }).__said);
  const count = async () => (await said()).filter((t) => t === line).length;

  for (const n of [1, 2]) {
    await page.evaluate(() => document.getElementById('btn-play')?.click());
    await page.waitForFunction(() => window.__hw?.app.world?.status === 'playing');
    await page.evaluate(() => {
      window.__hw!.app.world!.die('exhaustion');
      window.__hw!.step(0);
    });
    await page.waitForSelector('#btn-accept-name', { timeout: 20_000 });
    await expect.poll(count, { message: `death ${n} read aloud` }).toBe(n);
    await page.click('#btn-accept-name');
    await page.waitForSelector('#btn-play');
  }
  expect(errors).toEqual([]);
});
