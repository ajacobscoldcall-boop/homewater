// Shots for the third Wild playtest's fixes (docs/aiplay/fixes-wild3.md). Not part of the smoke suite.
// Usage: after a build, `PW_PORT=4310 node tests/smoke/aifix-wild3-shots.mjs [outDir]` (starts its own preview).
// Each scene sets its moment up through window.__hw under Playwright's fake clock, as the aiplay harness plays.
// ONLY=mate,bear,... runs some; Q=low|medium|high sets the graphics (default medium).
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'docs/gallery';
const PORT = Number(process.env.PW_PORT ?? 4310);
const ONLY = process.env.ONLY?.split(',');
mkdirSync(OUT, { recursive: true });
const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function page0(wild = true, sex = 'F', habitat = 'creek') {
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
  await page.screenshot({ path: `${OUT}/aifix-wild3-${name}.png` });
  const marks = await page.evaluate(() => [...document.querySelectorAll('#threats .threat span')].map((s) => s.textContent).join(' | '));
  const chip = await page.evaluate(() => document.getElementById('hud-water')?.textContent ?? '');
  const cap = await page.evaluate(() => document.querySelector('#hud-captions .caption')?.textContent ?? '');
  console.log('shot', name, '| marks:', marks, '| chip:', chip, '| caption:', cap);
};
const want = (n) => !ONLY || ONLY.includes(n);

// 1. A large male: his female marked, then ready and waiting for him with her clock; lost, the next one marked.
if (want('mate')) {
  const page = await page0(true, 'M');
  await page.evaluate(() => window.__hw.app.debugJump(5));
  await play(page);
  // Beside her through most of her dig, the bear kept away; then off chasing something just as she is ready.
  for (let i = 0; i < 120; i++) {
    const t = await page.evaluate(() => {
      const w = window.__hw.app.world;
      w.stage.bearTimer = 1e9;
      for (const b of w.live('bear')) b.alive = false;
      const her = w.live('female').find((f) => f.id === w.stage.mateId);
      w.body.pos = { x: her.pos.x - 2.5, y: her.pos.y + 0.3, z: her.pos.z - 2 };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0;
      return her.timer;
    });
    if (t > 26) break;
    if (i === 3) await shot(page, 'mate-beside');
    await page.clock.runFor(500);
  }
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const her = w.live('female').find((f) => f.id === w.stage.mateId);
    w.body.pos = { x: her.pos.x - 10, y: her.pos.y + 0.6, z: her.pos.z - 1 };
    w.body.yaw = 0;
  });
  for (let i = 0; i < 40; i++) {
    await page.clock.runFor(250);
    if (await page.evaluate(() => [...document.querySelectorAll('#threats .threat span')].some((s) => /ready/.test(s.textContent)))) break;
  }
  await page.clock.runFor(1500);
  await shot(page, 'mate-ready');
  for (let i = 0; i < 40; i++) {
    await page.clock.runFor(250);
    if (await page.evaluate(() => (document.querySelector('#hud-captions .caption')?.textContent ?? '').includes('another male'))) break;
  }
  await page.clock.runFor(600);
  await shot(page, 'mate-taken');
  await page.close();
}

// 1b. No other female left: the death screen says she spawned with another male.
if (want('mate-death')) {
  const page = await page0(true, 'M');
  await page.evaluate(() => window.__hw.app.debugJump(5));
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.stage.retries = 9;
    w.stage.bearTimer = 1e9;
    w.siblingsLeft = 0;
  });
  for (let i = 0; i < 45; i++) {
    const done = await page.evaluate(() => {
      const w = window.__hw.app.world;
      for (const b of w.live('bear')) b.alive = false;
      w.body.pos = { x: 4, y: -1.5, z: -3 };
      return w.status !== 'playing';
    });
    if (done) break;
    await page.clock.runFor(1000);
  }
  await page.clock.runFor(6000);
  await shot(page, 'mate-death');
  await page.close();
}

// 2. A river bear by the bank: its mark with a clock, and the out-of-reach mark ahead or to one side.
if (want('bear')) {
  const page = await page0(true, 'M');
  await page.evaluate(() => window.__hw.app.debugJump(4));
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const lay = window.__hw.returnLayout ? window.__hw.returnLayout() : null;
    for (const l of w.live('lure')) l.alive = false;
    for (const m of w.live('migrant')) m.alive = false;
    const bear = w.live('bear').filter((b) => b.pos.x < 130).sort((a, b) => a.pos.x - b.pos.x)[0];
    const hm = w.stage.homeMouth;
    const side = Math.sign(bear.pos.z - hm) || 1;
    w.body.pos = { x: bear.pos.x - 12, y: -0.9, z: hm + side * 5.2 };
    w.body.yaw = 0;
    void lay;
  });
  await page.keyboard.down('w');
  for (let i = 0; i < 40; i++) {
    await page.clock.runFor(100);
    if (await page.evaluate(() => window.__hw.app.world.live('bear').some((b) => b.state === 'warn'))) break;
  }
  await page.clock.runFor(400);
  await page.keyboard.up('w');
  await shot(page, 'bear-bank');
  await page.close();
}

// 3. Stuck against the bank: the chip, and the upstream mark.
if (want('stuck')) {
  const page = await page0(true, 'M');
  await page.evaluate(() => window.__hw.app.debugJump(4));
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    const hm = w.stage.homeMouth;
    w.body.pos = { x: 112, y: -1, z: hm + 6.2 };
    w.body.yaw = Math.PI / 2;
  });
  await page.keyboard.down('w');
  await page.clock.runFor(3500);
  await shot(page, 'stuck-bank');
  await page.keyboard.up('w');
  await page.close();
}

// 4. Lost below the falls: swimming down the home river, the upstream mark; back at the coast, "home river".
if (want('upstream')) {
  const page = await page0(true, 'M');
  await page.evaluate(() => window.__hw.app.debugJump(4));
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    w.body.pos = { x: 128, y: -1.5, z: w.stage.homeMouth };
    w.body.yaw = Math.PI;
  });
  await page.keyboard.down('w');
  await page.clock.runFor(4200);
  await shot(page, 'upstream');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    // Just out past the mouth, facing out to sea.
    w.body.pos = { x: 87, y: -2, z: w.stage.homeMouth + 1 };
    w.body.yaw = Math.PI;
  });
  await page.keyboard.up('w');
  await page.clock.runFor(800);
  await shot(page, 'home-river-mouth');
  await page.close();
}

// 5. The lake: lost off the home plume once ready, the HOME mark lies ahead along it.
if (want('lake')) {
  const page = await page0(true, 'M');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.debugJumpTo(4);
    w.startStage(4, 3);
  });
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const L = w.stage.lake;
    L.entered = true;
    L.ripe = 1;
    L.lost = 99;
    for (const b of w.live('bear')) b.alive = false;
    w.body.pos = { x: L.layout.start + 30, y: -4, z: 6 };
    w.body.yaw = 0.4;
  });
  await page.clock.runFor(1500);
  await shot(page, 'lake-home');
  await page.close();
}

// 6. The flood: the hold ring shows how far the current has worked the alevin loose.
if (want('flood')) {
  const page = await page0(true, 'F');
  await play(page);
  // Straight to the flood: the only event left in the nest.
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.stage.threats.queue = ['flood'];
    w.stage.threats.active = null;
    for (const e of w.live('sculpin')) e.alive = false;
    w.progress.yolk = Math.min(w.progress.yolk, w.p.get('alevin.floodYolk'));
  });
  for (let i = 0; i < 2400; i++) {
    await page.clock.runFor(50);
    const st = await page.evaluate(() => {
      const w = window.__hw.app.world;
      // Face the flood the wrong way once it comes (a slow turn), to show the ring.
      if (w.stage.flood === 'flood') w.body.yaw = w.stage.currentAngle + Math.PI - 1.1;
      // Kept breathing, so the flood is what this shot shows.
      w.body.energy = 1;
      return { flood: w.stage.flood, drift: w.stage.drift, status: w.status };
    });
    if (st.status !== 'playing' || (st.flood === 'flood' && st.drift > 0.3)) break;
  }
  await shot(page, 'flood-hold');
  await page.close();
}

// 7. The plunge pool with the lip bear reaching in: the leap ring says wait.
if (want('leap')) {
  const page = await page0(true, 'M');
  await page.evaluate(() => window.__hw.app.debugJump(4));
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const l of w.live('lure')) l.alive = false;
    w.body.pos = { x: 153, y: -1.2, z: w.stage.homeMouth };
    w.body.yaw = 0;
  });
  for (let i = 0; i < 40; i++) {
    await page.clock.runFor(150);
    if (await page.evaluate(() => window.__hw.app.world.live('bear').some((b) => b.pos.x > 155 && b.state === 'warn'))) break;
  }
  await page.clock.runFor(300);
  await shot(page, 'leap-wait');
  await page.close();
}

// 8. At sea: the food marks and a hunter passing, their labels apart.
if (want('sea')) {
  const page = await page0();
  await page.evaluate(() => window.__hw.app.debugJump(3));
  await play(page);
  for (let i = 0; i < 40; i++) {
    await page.clock.runFor(250);
    const pass = await page.evaluate(() => window.__hw.app.world.entities.some((e) => e.alive && e.state === 'pass'));
    if (pass) break;
  }
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.body.yaw += Math.PI;
  });
  await page.clock.runFor(600);
  await shot(page, 'sea-labels');
  await page.close();
}

// 9. A sibling resumed at the river mouth: the card says where its fat came from.
if (want('card')) {
  const page = await page0(true, 'M');
  await page.evaluate(() => window.__hw.app.debugJump(4));
  await play(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.progress.fat = 0.6;
    w.body.pos = { x: 96, y: -1.5, z: w.stage.homeMouth };
    w.setCheckpoint(1);
  });
  await page.clock.runFor(1500);
  await page.evaluate(() => {
    const app = window.__hw.app;
    const w = app.world;
    w.die('bear');
    // As the frame loop does after a step that ended the life.
    app.handleEvents(w.drainEvents());
    app.afterStatus(w);
  });
  for (let i = 0; i < 40; i++) {
    await page.clock.runFor(500);
    if (await page.locator('#btn-accept-name').isVisible().catch(() => false)) break;
  }
  await page.evaluate(() => document.getElementById('btn-accept-name')?.click());

  for (let i = 0; i < 20; i++) {
    await page.clock.runFor(300);
    if (await page.locator('#card-fat').isVisible().catch(() => false)) break;
  }
  console.log('card', await page.evaluate(() => document.getElementById('card-fat')?.textContent ?? 'none'));
  await shot(page, 'card-fat');
  await page.close();
}

await browser.close();
try {
  process.kill(-preview.pid);
} catch {}
