import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const CAPTIONS = (JSON.parse(readFileSync('src/data/captions.json', 'utf8')) as { captions: Record<string, string> }).captions;

/**
 * Read captions aloud: speechSynthesis is stubbed in the page (headless
 * Chromium has no voices), the setting is turned on in Settings > Audio, and
 * the stage card's place line and the egg stage's opening caption reach
 * speak() in their narration words, one at a time; pausing cancels.
 */
test('read captions aloud speaks the card line and the caption shown', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __speech: { spoken: string[]; cancels: number; voice: string | null; volume: number } };
    w.__speech = { spoken: [], cancels: 0, voice: null, volume: -1 };
    let speaking: { onend: (() => void) | null } | null = null;
    const voices = [
      { name: 'Online Voice', lang: 'en-US', voiceURI: 'online', localService: false, default: true },
      { name: 'Local Voice', lang: 'en-GB', voiceURI: 'local', localService: true, default: false },
    ];
    class Utterance {
      text: string;
      voice: { name: string } | null = null;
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
        w.__speech.spoken.push(u.text);
        w.__speech.voice = u.voice?.name ?? null;
        w.__speech.volume = u.volume;
        speaking = u;
        // A line "takes" 400 ms.
        setTimeout(() => {
          if (speaking === u) {
            speaking = null;
            u.onend?.();
          }
        }, 400);
      },
      cancel() {
        w.__speech.cancels++;
        speaking = null;
      },
      getVoices: () => voices,
      addEventListener() {},
      get speaking() {
        return !!speaking;
      },
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true });
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('./');
  await page.click('#btn-settings');
  await page.click('#tab-audio');
  // Off by default; the voice list puts the local voice first.
  await expect(page.locator('#speech-toggle')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#speech-voice option').nth(1)).toHaveText('Local Voice (en-GB, on this device)');
  await expect(page.locator('#speech-note')).toContainText('online');
  await page.click('#speech-toggle');
  await expect(page.locator('#speech-toggle')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('homewater.speech') ?? '{}').on)).toBe(true);
  await page.click('#btn-settings-back');

  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
  // The stage card: the place and season line only.
  const place = (await page.locator('#card-place').textContent()) ?? '';
  await expect.poll(() => page.evaluate(() => (window as unknown as { __speech: { spoken: string[] } }).__speech.spoken)).toEqual([place]);
  const sp = () => page.evaluate(() => (window as unknown as { __speech: { spoken: string[]; cancels: number; voice: string | null; volume: number } }).__speech);
  expect((await sp()).voice).toBe('Local Voice');
  expect((await sp()).volume).toBeGreaterThan(0);

  await page.click('#btn-play');
  // The first caption shown is spoken in its narration words (no key names, no braces).
  const cap = page.locator('#hud-captions .caption').first();
  await expect(cap).toBeVisible();
  const shownId = await cap.getAttribute('data-shown-id');
  expect(shownId).toBeTruthy();
  // Narration words: key placeholders left out, as in the recording script.
  const expected = (CAPTIONS[shownId as string] ?? '').replace(/\s*\{(key|hold):\w+\}/g, '');
  await expect.poll(async () => (await sp()).spoken[1] ?? '').toBe(expected);
  expect(expected).not.toMatch(/[{}]/);
  // While speech is on, the caption box isn't also read by a screen reader.
  await expect(page.locator('#hud-captions')).toHaveAttribute('aria-live', 'off');

  // Pause stops speech: nothing more is said under the pause menu, and resume does not replay.
  await page.evaluate(() => window.__hw?.step(30));
  await page.keyboard.press('Escape');
  await expect(page.locator('#btn-resume')).toBeVisible();
  const atPause = await sp();
  await page.waitForTimeout(800);
  expect((await sp()).spoken).toEqual(atPause.spoken);
  await page.click('#btn-resume');
  await page.waitForTimeout(800);
  const after = await sp();
  expect(after.spoken.slice(0, atPause.spoken.length)).toEqual(atPause.spoken);
  expect(after.spoken.filter((t, i) => after.spoken.indexOf(t) !== i)).toEqual([]);
  expect(errors).toEqual([]);
});
