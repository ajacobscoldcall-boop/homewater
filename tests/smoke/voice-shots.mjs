// Screenshot of Settings > Audio with "Read captions aloud" (voices stubbed: headless Chromium has none).
// Not part of the smoke suite. Usage: build, start `npx vite preview --port 4223`, then
//   node tests/smoke/voice-shots.mjs [outDir]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/voice';
const BASE = `http://localhost:${process.env.PORT ?? 4223}/?quality=high`;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
await page.addInitScript(() => {
  const voices = [
    { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel', localService: true, default: false },
    { name: 'Samantha', lang: 'en-US', voiceURI: 'samantha', localService: true, default: true },
    { name: 'Google UK English Female', lang: 'en-GB', voiceURI: 'google-uk', localService: false, default: false },
    { name: 'Anna', lang: 'de-DE', voiceURI: 'anna', localService: true, default: false },
  ];
  class U { constructor(t) { this.text = t; } }
  Object.defineProperty(window, 'speechSynthesis', { value: { speak() {}, cancel() {}, getVoices: () => voices, addEventListener() {} } });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: U });
  localStorage.setItem('homewater.speech', JSON.stringify({ on: true, voice: null, rate: 1 }));
});
await page.goto(BASE);
await page.click('#btn-settings');
await page.click('#tab-audio');
await page.waitForTimeout(300);
await page.locator('#settings').screenshot({ path: `${OUT}/voice-settings.png` });
await browser.close();
console.log('done');
