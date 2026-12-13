import { expect, test } from '@playwright/test';

/**
 * Review 15 (docs/review15.md), in the real build with Read captions aloud on: in the plunge pool below the falls the
 * pool's mark ("run from here") is said where it is, as the other marks are since the keyboard-and-voice round. Before,
 * the Field guide's falls step was read naming rings no listener could see, and nothing said where they were.
 */
test('read aloud, the plunge pool\'s mark is said where it is', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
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
    // (Not muted: read-aloud is silent at volume 0.)
    localStorage.setItem('homewater.settings', JSON.stringify({ contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
    HTMLCanvasElement.prototype.requestPointerLock = function () {} as never;
  });
  await page.goto('./?quality=low');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.locator('#btn-play').waitFor();
  await page.evaluate(() => window.__hw!.app.debugJump(4));
  await page.locator('#btn-play').click();
  await page.waitForFunction(() => window.__hw?.app.world?.status === 'playing' && window.__hw.app.world.stageId === 'return');
  // Below the foot of the plunge pool, still, facing up the river; no bears or lures about.
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    const mouth = (w.stage as unknown as { homeMouth: number }).homeMouth;
    // Held before and after every sim step (a timer let a slow browser step the fish away between holds; it needed
    // its retry in Firefox on CI).
    const hold = () => {
      for (const e of w.entities) if (e.kind === 'bear' || e.kind === 'lure') e.alive = false;
      w.body.pos = { x: 146.5, y: w.arena.surfaceY - 1, z: mouth };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0;
    };
    hold();
    const step = w.step.bind(w);
    w.step = (i) => {
      hold();
      step(i);
      hold();
    };
  });
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken.filter((t) => t.startsWith('The place to run from'))), { timeout: 45_000 })
    .not.toEqual([]);
  // No spoken line points at a ring or a mark nobody can see.
  const spoken = await page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);
  for (const t of spoken) expect(t).not.toMatch(/"run from here"|"leap here"|\(marked\)/);
  expect(errors).toEqual([]);
});
