import { expect, test } from '@playwright/test';

/**
 * AI Documentary view playtest 6 (docs/aiplay/fixes-documentary6.md), checked on the screen with Documentary view on:
 * a fish turned downstream in the home river gets the soft blue edge light toward upstream; a river bear's warning a
 * rust-red edge toward it and a green light toward out of reach, with the bear line naming them.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, documentaryView: true }));
    Element.prototype.requestPointerLock = function () {} as never;
  });
});

async function homeRiver(page: import('@playwright/test').Page, keepBear: boolean): Promise<void> {
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.waitForFunction(() => !!window.__hw?.app.world);
  await page.evaluate(() => window.__hw!.app.debugJump(4));
  await page.click('#btn-play');
  await page.evaluate((keepBear) => {
    const w = window.__hw!.app.world!;
    for (const m of w.live('migrant')) m.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    const bears = w.live('bear').filter((b) => b.pos.x > 90 && b.pos.x < 150).sort((a, b) => a.pos.x - b.pos.x);
    for (const b of w.live('bear')) if (!keepBear || b !== bears[0]) b.alive = false;
    (window as unknown as { __bear: unknown }).__bear = keepBear ? bears[0] : null;
  }, keepBear);
}

test('Documentary view: turned downstream in the home river, a soft blue light at the edge toward upstream', async ({ page }) => {
  await homeRiver(page, false);
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    const s = w.stage as unknown as { homeMouth: number };
    const at = { x: 112, y: -1.4, z: s.homeMouth };
    w.body.pos = { ...at };
    const hold = () => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.yaw = Math.PI;
      w.body.vel = { x: 0, y: 0, z: 0 };
    };
    hold();
    (window as unknown as { __hold: number }).__hold = window.setInterval(hold, 20);
  });
  const edge = page.locator('#edge-pull');
  await expect(edge).toHaveClass(/shown/);
  await expect(edge).toHaveAttribute('data-kind', 'way');
  // Upstream is behind a fish facing downstream: the light sits on an edge toward it, at the bottom or (since the phone
  // round put things behind the fish at the side edge of the turn toward them) at a side edge, never at the top.
  const at = await edge.evaluate((e) => ({ x: e.style.getPropertyValue('--ex'), y: e.style.getPropertyValue('--ey') }));
  console.log('upstream light at', at);
  expect(at.y === '100.0%' || at.x === '0.0%' || at.x === '100.0%').toBe(true);
  expect(parseFloat(at.y)).toBeGreaterThan(50);
  // No marks in this view.
  expect(await page.locator('#threats .threat').count()).toBe(0);
});

test('Documentary view: a river bear warns with a rust-red edge toward it and a green light out of its reach', async ({ page }) => {
  await homeRiver(page, true);
  await page.evaluate(() => {
    const w = window.__hw!.app.world!;
    const bear = (window as unknown as { __bear: { pos: { x: number } } }).__bear;
    const s = w.stage as unknown as { homeMouth: number };
    const at = { x: bear.pos.x - 3, y: -1, z: s.homeMouth + 2 };
    w.body.pos = { ...at };
    w.body.yaw = 0;
    // Held before every sim step, and the bear's warning held too, so a slow browser that draws few frames can't see
    // the swipe (and its "Go now" line, or the fish taken) before it reads the screen (owner, 13 Dec: this test needed
    // its retry in WebKit on CI).
    const b = bear as unknown as { state: string; timer: number };
    const hold = () => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.vel = { x: 0, y: 0, z: 0 };
      if (b.state === 'warn') b.timer = Math.max(b.timer, 2);
    };
    const step = w.step.bind(w);
    w.step = (i) => {
      hold();
      step(i);
      hold();
    };
  });
  await expect(page.locator('#edge-shadow')).toHaveAttribute('data-kind', 'bear');
  await expect(page.locator('#edge-shadow')).toHaveClass(/shown/);
  // Out of reach: the green light, at the edge or over the place.
  await expect
    .poll(async () => page.evaluate(() => ['edge-pull', 'way-glow'].some((id) => { const e = document.getElementById(id)!; return e.classList.contains('shown') && e.dataset.kind === 'safe'; })))
    .toBe(true);
  // The bear's line names the light. It is looked for among this life's lines (Messages.log: shown, or passed to the
  // journal), not only the one up now.
  await expect
    .poll(() => page.evaluate(() => {
      type Line = { id: string; text?: string };
      const m = window.__hw!.app.messages as unknown as { log: Line[]; queue: { current: Line | null; waiting: Line[] } };
      const lines = [...m.log, ...(m.queue.current ? [m.queue.current] : []), ...m.queue.waiting];
      return lines.some((l) => /^return\.bear/.test(l.id) && /soft green light/.test(l.text ?? document.querySelector(`[data-caption-id="${l.id}"]`)?.textContent ?? ''));
    }), { timeout: 30_000 })
    .toBe(true);
});
