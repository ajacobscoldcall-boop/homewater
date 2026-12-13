import { expect, test } from '@playwright/test';

/**
 * Review 13 (docs/review13.md), in the real build: on a phone held sideways the picture is shifted to keep the fish
 * clear of the HUD (ui/fishFrame.ts, Renderer.setFrameTarget). Markers are projected through the shifted camera, so they
 * land on their targets; the framing search and the spoken directions take the shift back off to read where a thing
 * lies round the fish. Both rest on one identity: a point's projection with the shift on, less the shift, is where it
 * lies with no shift. This checks it on a shifted picture.
 */
test.use({ viewport: { width: 863, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });

test('with the picture shifted on a short touch screen, a projection less the shift is the unshifted one', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, touchControls: 'on' }));
  });
  await page.goto('./?quality=low');
  await page.locator('#btn-new').tap();
  await page.locator('#btn-setup-next').tap();
  await page.locator('#btn-accept-name').tap();
  await page.locator('#btn-play').waitFor();
  await page.evaluate(() => window.__hw!.app.debugJump(2));
  await page.locator('#btn-play').tap();
  await page.waitForFunction(() => window.__hw?.app.world?.status === 'playing' && window.__hw.app.world.stageId === 'smolt');
  // Hold the fish high on the screen's left, under the Field guide's box, until the picture has moved it clear.
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    (window as unknown as { __hold: number }).__hold = window.setInterval(() => {
      w.body.pos = { x: 40, y: -0.4, z: 0 };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0.9;
      w.body.pitch = 0.5;
    }, 4);
  });
  type R = { shift: { x: number; y: number }; on: { x: number; y: number }; off: { x: number; y: number } };
  const read = (): Promise<R> =>
    page.evaluate(() => {
      const r = window.__hw!.app.renderer as unknown as {
        frameShift: { x: number; y: number };
        camera: import('three').PerspectiveCamera;
        project: (x: number, y: number, z: number) => { x: number; y: number };
      };
      const shift = { ...r.frameShift };
      // A point a little ahead of the fish and to one side, as a marker's target would be.
      const w = window.__hw!.app.world!;
      const at = [w.body.pos.x + 6, w.body.pos.y - 1, w.body.pos.z + 2] as const;
      const on = r.project(...at);
      const view = r.camera.view ? { ...r.camera.view } : null;
      r.camera.clearViewOffset();
      const off = r.project(...at);
      if (view?.enabled) r.camera.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height);
      return { shift, on: { x: on.x, y: on.y }, off: { x: off.x, y: off.y } };
    });
  let r = await read();
  for (let i = 0; i < 60 && Math.hypot(r.shift.x, r.shift.y) < 0.02; i++) {
    await page.waitForTimeout(100);
    r = await read();
  }
  expect(Math.hypot(r.shift.x, r.shift.y), 'the picture is shifted').toBeGreaterThan(0.02);
  expect(r.on.x - r.shift.x).toBeCloseTo(r.off.x, 3);
  expect(r.on.y - r.shift.y).toBeCloseTo(r.off.y, 3);
  expect(errors).toEqual([]);
});
