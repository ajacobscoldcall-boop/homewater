// Shots for the second Wild playtest's fixes (docs/aiplay/fixes-wild2.md). Not part of the smoke suite.
// Usage: after a build, `PW_PORT=4474 node tests/smoke/aifix-wild2-shots.mjs [outDir]` (starts its own preview).
// Each scene sets its moment up through window.__hw under Playwright's fake clock, as the aiplay harness plays.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'docs/gallery';
const PORT = Number(process.env.PW_PORT ?? 4474);
const ONLY = process.env.ONLY?.split(',');
mkdirSync(OUT, { recursive: true });
const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function page0(wild = true, sex = 'F', habitat = 'river') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: false }));
    HTMLElement.prototype.requestPointerLock = function () {};
  });
  await page.clock.install();
  await page.goto(`http://localhost:${PORT}/?quality=${process.env.Q ?? 'medium'}`);
  await page.clock.runFor(2000);
  await page.click('#btn-new');
  await page.clock.runFor(300);
  if (wild) await page.getByRole('button', { name: /^Wild/ }).click();
  await page.click('[data-preset="quick"]');
  await page.click(`[data-habitat="${habitat}"]`);
  await page.click(`[aria-labelledby="setup-sex"] button:nth-child(${sex === 'F' ? 1 : 2})`);
  await page.click('#btn-setup-next');
  await page.clock.runFor(300);
  await page.click('#btn-accept-name');
  await page.clock.runFor(500);
  return page;
}
async function play(page) {
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.clock.runFor(800);
}
const shot = async (page, name) => {
  await page.screenshot({ path: `${OUT}/aifix-wild2-${name}.png` });
  console.log('shot', name, (await page.evaluate(() => [...document.querySelectorAll('#threats .threat span')].map((s) => s.textContent).join(' | '))) || '');
};
const want = (n) => !ONLY || ONLY.includes(n);

// 1. The estuary: a seal warning while the fish holds side-on; its mark keeps its clock as an edge arrow.
if (want('estuary')) {
  const page = await page0();
  await page.evaluate(() => window.__hw.app.world.startStage(2, 1));
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.stage.sealTimer = 0.05;
    w.stage.birdTimer = 1e9;
    w.body.yaw = Math.PI / 2;
  });
  await page.keyboard.down('s');
  await page.clock.runFor(1100);
  await shot(page, 'estuary-seal-clock');
  await page.keyboard.up('s');
  await page.close();
}

// 2. The nets: beside the mesh after a glance, the gap off to one side: the ring says "to gap", out in open water.
if (want('nets')) {
  const page = await page0(true, 'M');
  await page.evaluate(() => window.__hw.app.debugJump(4));
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const line = w.live('netLine').map((n) => n.pos.x).sort((a, b) => a - b)[0];
    const gap = w.live('netGap').filter((g) => Math.abs(g.pos.x - line) < 0.5)[0];
    w.body.pos = { x: line - 1.2, y: -3, z: gap.pos.z + 7 };
    w.body.yaw = Math.PI / 2;
    w.body.vel = { x: 0, y: 0, z: 0 };
  });
  await page.clock.runFor(900);
  await shot(page, 'nets-to-gap');
  await page.close();
}

// 3. The grounds: a female off her finished redd with a male beside it: the ring on the bed and "your redd".
if (want('redd')) {
  const page = await page0(true, 'F');
  await page.evaluate(() => window.__hw.app.debugJump(5));
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.stage.bearTimer = 1e9;
    const site = w.live('gravelPatch').sort((a, b) => b.value - a.value)[0];
    w.body.pos = { x: site.pos.x, y: w.arena.floor(site.pos.x, site.pos.z) + 0.5, z: site.pos.z };
  });
  await page.keyboard.down('e');
  await page.clock.runFor(9000);
  await page.keyboard.up('e');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const r = w.live('redd')[0];
    if (r) {
      w.body.pos = { x: r.pos.x + 4.5, y: w.body.pos.y, z: r.pos.z + 1.5 };
      w.body.yaw = Math.PI;
    }
  });
  await page.clock.runFor(700);
  await shot(page, 'your-redd');
  await page.close();
}

// 4. The sea: the first seal shows ahead, where the camera looks.
if (want('sea')) {
  const page = await page0();
  await page.evaluate(() => window.__hw.app.debugJump(3));
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.stage.predatorSpawned = false;
  });
  for (let i = 0; i < 80; i++) {
    await page.clock.runFor(250);
    const seal = await page.evaluate(() => window.__hw.app.world.live('seal').some((e) => e.state === 'warn'));
    if (seal) break;
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      w.stage.exposure = 99;
    });
  }
  await page.clock.runFor(400);
  await shot(page, 'sea-seal-ahead');
  await page.close();
}

// 5. Spring in the lake: the way out and the weeds marked; waiting still in the weeds asks first.
if (want('spring')) {
  const page = await page0();
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.debugJumpTo(1);
    Object.assign(w.stage, { phase: 'skip', next: 'decide', skipLeft: 0.01 });
  });
  await play(page);
  await page.clock.runFor(2500);
  await shot(page, 'spring-marks');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.body.pos = { x: -24, y: -2, z: 0 };
    w.body.vel = { x: 0, y: 0, z: 0 };
  });
  await page.clock.runFor(5200);
  await shot(page, 'spring-staying');
  await page.close();
}

// 6. The smolt run's split at night: the side channel and the main channel marked while the line is up.
if (want('split')) {
  const page = await page0();
  await page.evaluate(() => window.__hw.app.debugJump(2));
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const t of w.live('trout')) if (t.pos.x < 80) t.alive = false;
    w.stage.birdTimer = w.stage.mergTimer = w.stage.sealTimer = 1e9;
    w.body.pos.x = 84;
    for (const s of w.live('smolt')) s.pos.x += 78;
  });
  await page.keyboard.down('w');
  await page.clock.runFor(2500);
  console.log(await page.evaluate(() => { const w = window.__hw.app.world; return JSON.stringify({ x: w.body.pos.x, z: w.body.pos.z, threats: (window.__hw.app.renderer.threats ?? []).map((t) => t.label + '@' + t.marker.x.toFixed(1)) }); }));
  await shot(page, 'split-marks');
  await page.keyboard.down('d');
  await page.clock.runFor(1400);
  await page.keyboard.up('d');
  await shot(page, 'split-turning');
  await page.keyboard.up('w');
  await page.close();
}

// 7. Settings on a Wild line: no Field guide switch, a plain note instead.
if (want('settings')) {
  const page = await page0();
  await play(page);
  await page.keyboard.press('Escape');
  await page.clock.runFor(400);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.clock.runFor(300);
  await page.getByRole('tab', { name: 'Gameplay' }).click().catch(() => page.click('text=Gameplay'));
  await page.clock.runFor(300);
  await shot(page, 'settings-wild');
  await page.close();
}

await browser.close();
try {
  process.kill(-preview.pid);
} catch {}
