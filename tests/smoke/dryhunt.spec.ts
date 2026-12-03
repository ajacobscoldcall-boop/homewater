import { devices, expect, test, type Page } from '@playwright/test';

/**
 * "Running dry" bug hunt (docs/dryhunt.md): what playing the challenge whole in the built game found, checked in
 * the real build. The camera stays out of the intake's bay behind the screen; the vignette of a weak fish does not
 * stay over the title; the winning line is read aloud once; the pause menu names no Act key; on a phone the Act
 * button is hidden and the stranded line names the touch control.
 */

const SHOTS = 'tests/smoke/screenshots';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function begin(page: Page, tap = false): Promise<void> {
  if (tap) {
    await page.locator('#btn-challenge').tap();
    await page.locator('#btn-dry-begin').tap();
  } else {
    await page.click('#btn-challenge');
    await page.click('#btn-dry-begin');
  }
  await page.waitForFunction(() => window.__hw?.app.world?.challenge === 'dryRun' && window.__hw.app.mode === 'playing');
}

/** Jump to the first draw's hold (the pumps at full), stepping the sim through time. */
async function toHold(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    for (let t = 0; t < 300; t += 0.1) {
      w.stageTime = t;
      window.__hw!.step(1);
      if (window.__hw!.dry()!.phase === 'hold') break;
    }
    window.__hw!.app.messages.clearCaptions();
  });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // Pointer lock swallows Playwright's mouse; the cinematic shots are not wanted here.
    Element.prototype.requestPointerLock = async () => {};
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0.8, muted: false, contentSeen: true }));
  });
});

test('Running dry: the camera stays out of the intake bay, and a weak fish’s vignette does not stay over the title', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?quality=low');
  await begin(page);
  await toHold(page);
  // Pressed against the middle of the screen while the pumps draw, facing upstream along it, into it and downstream,
  // as a fish swept there would be. The bay behind the screen is deep, so the chase camera took it for open water.
  for (const [i, yaw] of [0, Math.PI / 2, Math.PI].entries()) {
    await page.evaluate((yaw) => {
      const w = window.__hw!.app.world!;
      w.body.pos = { x: 187, y: -1.4, z: 3.9 };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = yaw;
      w.body.energy = 1;
    }, yaw);
    // Let the play camera settle in real time (the sim runs too: the pull holds the fish at the screen).
    await page.waitForTimeout(2500);
    type Obj = { name: string; position: { z: number }; traverse(f: (o: Obj) => void): void; parent: Obj | null; geometry: { computeBoundingBox(): void; boundingBox: { clone(): { applyMatrix4(m: unknown): { max: { z: number } } } } }; matrixWorld: unknown };
    const cam = await page.evaluate(() => {
      const r = window.__hw!.app.renderer as unknown as { camera: { position: { x: number; z: number } }; player: Obj };
      let root = r.player;
      while (root.parent) root = root.parent;
      let screenZ = NaN;
      root.traverse((o) => {
        if (o.name === 'intakeScreen') {
          o.geometry.computeBoundingBox();
          screenZ = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).max.z;
        }
      });
      r.player.geometry.computeBoundingBox();
      const nose = r.player.geometry.boundingBox.clone().applyMatrix4(r.player.matrixWorld).max.z;
      return { z: r.camera.position.z, atScreen: window.__hw!.dry()!.atScreen, screenZ, nose };
    });
    await page.screenshot({ path: `${SHOTS}/dryhunt-intake-camera-${i}.png` });
    expect(cam.atScreen).toBe(true);
    // The camera stays on the creek's side of the screen; the bay is behind it.
    expect(cam.z, `camera, heading ${yaw.toFixed(2)}`).toBeLessThan(cam.screenZ - 0.02);
    // The drawn fish stays on the creek's side too (its head poked through the bars).
    expect(cam.nose, `fish, heading ${yaw.toFixed(2)}`).toBeLessThan(cam.screenZ);
  }

  // Weak: the vignette shows. Quit to the title: it goes.
  await page.evaluate(() => {
    window.__hw!.app.world!.body.energy = 0.02;
  });
  await page.waitForTimeout(400);
  await expect(page.locator('#vignette')).toHaveClass(/shown/);
  await page.keyboard.press('Escape');
  await page.click('#btn-quit');
  await expect(page.locator('#title')).toBeVisible();
  await expect(page.locator('#vignette')).not.toHaveClass(/shown/);
  // It fades out over 0.4 s; a slow runner's frames can stretch that, so wait for it rather than a fixed time.
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.getElementById('vignette')!).opacity)).toBe('0');
  expect(errors).toEqual([]);
});

test('Running dry: the pause menu names no Act key, and the winning line is read aloud once', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    localStorage.setItem('homewater.speech', JSON.stringify({ on: true, voice: null, rate: 1 }));
    const w = window as unknown as { __said: { text: string; cut: boolean }[] };
    w.__said = [];
    let cur: { text: string; onend: (() => void) | null; onerror: ((e: unknown) => void) | null } | null = null;
    class U {
      text: string;
      voice = null;
      rate = 1;
      volume = 1;
      lang = '';
      onend: (() => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    }
    const synth = {
      speak(u: U) {
        w.__said.push({ text: u.text, cut: false });
        cur = u;
        const me = u;
        setTimeout(() => {
          if (cur === me) {
            cur = null;
            me.onend?.();
          }
        }, 300 + u.text.length * 40);
      },
      cancel() {
        if (cur) {
          const u = cur;
          cur = null;
          const last = [...w.__said].reverse().find((s) => s.text === u.text);
          if (last) last.cut = true;
          u.onerror?.({ error: 'interrupted' });
        }
      },
      getVoices: () => [{ name: 'Stub', lang: 'en-GB', voiceURI: 'stub', localService: true, default: true }],
      addEventListener() {},
      get speaking() {
        return !!cur;
      },
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: U, configurable: true });
  });
  await page.goto('./?quality=low');
  await begin(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  const line = await page.locator('#pause-controls').innerText();
  expect(line).toContain('burst');
  expect(line).not.toMatch(/\bact\b/);
  await page.click('#btn-resume');
  await page.waitForFunction(() => window.__hw?.app.mode === 'playing');

  // Win: the line is the result screen's, said once and not cut short and started again.
  await page.evaluate(() => window.__hw!.completeStage());
  await expect(page.locator('#dry-result')).toBeVisible();
  const wins = () => page.evaluate(() => (window as unknown as { __said: { text: string; cut: boolean }[] }).__said.filter((s) => s.text.includes('You made it up')));
  // Said at all (polled: a slow runner can take a while), then not again over the next few seconds.
  await expect.poll(async () => (await wins()).length).toBeGreaterThan(0);
  await page.waitForTimeout(4500);
  const said = await wins();
  expect(said.length).toBe(1);
  expect(said[0]!.cut).toBe(false);
  expect(errors).toEqual([]);
});

test.describe('on a phone held sideways', () => {
  const { defaultBrowserType: _browser, ...pixel } = devices['Pixel 7 landscape'];
  test.use(pixel);

  test('Running dry: no Act button, and the stranded line names the touch control', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('./?quality=low');
    await expect(page.locator('html')).toHaveAttribute('data-touch', 'on');
    await begin(page, true);
    await expect(page.locator('#touch')).toBeVisible();
    await expect(page.locator('#touch [data-control="burst"]')).toBeVisible();
    await expect(page.locator('#touch [data-control="act"]')).toBeHidden();
    await toHold(page);
    // On the first riffle's shallow shoulder: stranded.
    await page.evaluate(() => {
      window.__hw!.app.world!.body.pos = { x: 30, y: -0.3, z: 3.5 };
      window.__hw!.step(5);
    });
    await expect(page.locator('#hud-captions')).toContainText('Stranded');
    const text = await page.locator('#hud-captions').innerText();
    expect(text).toContain('Burst');
    expect(text).not.toMatch(/Shift|Press/);
    // Four rings and the pumps chip with the water's warmth make the widest rings row: a new journal entry's chip keeps
    // clear of it (it covered the pumps chip).
    await page.waitForFunction(() => (document.getElementById('hud-water')?.innerText ?? '').includes('water'));
    await page.evaluate(() => {
      const m = window.__hw!.app.messages as unknown as { toast(e: { id: string; title: string }[]): void };
      m.toast([{ id: 'dry.runningDry', title: 'Running dry' }]);
    });
    await expect(page.locator('#journal-chip')).toHaveClass(/show/);
    const boxes = await page.evaluate(() =>
      ['#journal-chip', '#hud-vitals', '#hud-water', '#touch .t-top'].map((sel) => {
        const r = document.querySelector(sel)!.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      }),
    );
    const [chip, ...row] = boxes;
    for (const b of row) expect(chip!.right <= b.left || b.right <= chip!.left || chip!.bottom <= b.top || b.bottom <= chip!.top, JSON.stringify(boxes)).toBe(true);
    await page.screenshot({ path: `${SHOTS}/dryhunt-phone-stranded.png` });
    expect(errors).toEqual([]);
  });
});
