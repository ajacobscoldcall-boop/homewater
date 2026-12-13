// Before-and-after shots for the nets and the coast after AI Wild playtest 5 (docs/aiplay/fixes-nets-coast5.md).
// Not part of the smoke suite. Usage: start a preview of each build (`npx vite preview --port 4381`), then
//   PORT=4381 node tests/smoke/aifix-nc5-shots.mjs [outDir] [prefix]
// Q=low|medium|high (default low), ONLY=tap,oncourse,shore,wrong.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-nc5';
const PREFIX = process.argv[3] ?? 'aifix-nc5';
const Q = process.env.Q ?? 'low';
const BASE = `http://localhost:${process.env.PORT ?? 4381}/?quality=${Q}`;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !ONLY || ONLY.includes(k);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

/** A new Wild lineage at the return, the same one every run; `nets` true for a big run fished hard (three lines). */
async function open(nets) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: false }));
    Element.prototype.requestPointerLock = function () { return Promise.resolve(); };
    let s = 5150;
    Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  });
  await page.goto(BASE);
  await page.click('#btn-new');
  await page.click('button.choice:has-text("Wild")');
  await page.click('[data-preset="quick"]');
  await page.click('[data-habitat="creek"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate((nets) => {
    const c = window.__hw.app.world.conditions;
    if (nets) {
      c.runSize = 1.6;
      c.harvestRate = 0.65;
    }
    window.__hw.app.debugJump(4);
  }, nets);
  await page.click('#btn-play');
  await page.evaluate(() => {
    for (const b of window.__hw.app.world.live('bear')) b.alive = false;
    window.__hw.step(5);
  });
  await page.waitForTimeout(1200);
  return page;
}

const info = (page) =>
  page.evaluate(() => {
    const w = window.__hw.app.world;
    return {
      coast: 90,
      home: w.stage.homeMouth,
      nets: w.live('netLine').map((n) => n.pos.x).sort((a, b) => a - b),
      gaps: w.live('netGap').map((g) => ({ x: g.pos.x, z: +g.pos.z.toFixed(1), r: g.radius })),
    };
  });

async function place(page, o) {
  await page.evaluate((o) => {
    const w = window.__hw.app.world;
    w.body.pos = { x: o.x, y: o.y, z: o.z };
    w.body.vel = { x: Math.cos(o.yaw) * 4, y: 0, z: Math.sin(o.yaw) * 4 };
    w.body.yaw = o.yaw;
    w.body.pitch = 0;
    w.stage.prevX = o.x;
    w.progress.fat = 0.9;
    if (o.imprint !== undefined) w.progress.imprint = o.imprint;
  }, o);
}

/** Hold keys for `steps` sim steps, drawing as it goes. */
async function hold(page, keys, steps) {
  for (const k of keys) await page.keyboard.down(k);
  for (let i = 0; i < steps; i += 3) {
    await page.evaluate(() => window.__hw.step(3));
    await page.waitForTimeout(30);
  }
  for (const k of keys) await page.keyboard.up(k);
}

const marks = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('#threats .threat')]
      .filter((e) => getComputedStyle(e).display !== 'none')
      .map((e) => {
        const r = e.getBoundingClientRect();
        return `${e.textContent?.trim()} @${Math.round(r.x + r.width / 2)}`;
      }),
  );

/** Hold keys for exactly `n` sim steps in one go (no real-time frames between them). */
async function steps(page, keys, n) {
  for (const k of keys) await page.keyboard.down(k);
  await page.evaluate((n) => window.__hw.step(n), n);
  for (const k of keys) await page.keyboard.up(k);
}

async function snap(page, name, wait = 400) {
  await page.waitForTimeout(wait);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  const s = await page.evaluate(() => {
    const w = window.__hw.app.world;
    const r = window.__hw.app.renderer;
    const first = Math.min(...w.live('netLine').map((n) => n.pos.x));
    const gapsOnScreen = w.live('netGap').filter((g) => Math.abs(g.pos.x - first) < 0.5).map((g) => {
      const q = r.project(g.pos.x, w.body.pos.y, g.pos.z);
      return `z ${g.pos.z.toFixed(1)} @${Math.round(((q.x + 1) / 2) * innerWidth)}${q.behind ? ' behind' : ''}`;
    });
    return { gapsOnScreen, x: +w.body.pos.x.toFixed(1), z: +w.body.pos.z.toFixed(1), yaw: +w.body.yaw.toFixed(2), status: w.status, caption: document.querySelector('#hud-captions')?.textContent?.trim().slice(0, 90) };
  });
  console.log('shot', name, JSON.stringify({ ...s, marks: await marks(page) }));
}

if (want('tap') || want('oncourse')) {
  const page = await open(true);
  const i = await info(page);
  console.log(JSON.stringify(i));
  const x1 = i.nets[0];
  const gs = i.gaps.filter((g) => Math.abs(g.x - x1) < 0.5).sort((a, b) => Math.abs(a.z) - Math.abs(b.z));
  const [a, b] = gs;
  if (want('oncourse')) {
    // Heading straight through the first line's gap.
    await place(page, { x: x1 - 13, y: -3, z: a.z, yaw: 0 });
    await hold(page, ['w'], 36);
    await snap(page, 'oncourse');
  }
  if (want('tap')) {
    // Coming in for one gap of the first line, a third-of-a-second tap of the steer key toward the line's other gap.
    // Before, the ring jumped there at once (and back as the fish turned back); now it stays. For the shot the line's
    // other gap is moved to 11 u from the first (Wild's two gaps per line are often much further apart).
    const ga = a;
    const gb = { ...a, z: a.z + (a.z > 0 ? -8 : 8) };
    await page.evaluate(({ x1, az, bz }) => {
      const other = window.__hw.app.world.live('netGap').find((g) => Math.abs(g.pos.x - x1) < 0.5 && Math.abs(g.pos.z - az) > 0.5);
      other.pos.z = bz;
    }, { x1, az: ga.z, bz: gb.z });
    await place(page, { x: x1 - 18, y: -3, z: ga.z, yaw: 0 });
    await hold(page, ['w'], 12);
    const chosen = () => page.evaluate(() => window.__hw.app.playHud.nets.chosen?.z ?? null);
    console.log('before the tap: ring on gap z', await chosen(), JSON.stringify(await marks(page)));
    writeFileSync(`${OUT}/${PREFIX}-tap0.png`, await page.screenshot());
    // The tap, in real time as a player presses it: about a third of a second.
    await page.keyboard.down('w');
    const key = gb.z > ga.z ? 'd' : 'a';
    await page.keyboard.down(key);
    await page.waitForTimeout(Number(process.env.TAP_MS ?? 330));
    await page.keyboard.up(key);
    const seen = [];
    for (let k = 0; k < 4; k++) {
      await page.waitForTimeout(60);
      seen.push(await chosen());
    }
    console.log('after the tap: ring on gap z', JSON.stringify(seen));
    await snap(page, 'tap', 0);
    await page.keyboard.up('w');
  }
}
if (want('shore') || want('wrong')) {
  const page = await open(false);
  const i = await info(page);
  console.log(JSON.stringify(i));
  const wrong = [-26, 0, 26].filter((m) => m !== i.home).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
  if (want('shore')) {
    // Lost at the coastline beside a wrong mouth with a faint sense of home, swimming along the shore away from home
    // (the playtest's shot 14).
    await place(page, { x: i.coast - 0.6, y: -1.8, z: wrong, yaw: Math.sign(wrong - i.home) * (Math.PI / 2 - 0.12), imprint: 0.05 });
    // (The stage's opening lines, queued by the jump to the return, were said long ago in a real life.)
    await page.evaluate(() => window.__hw.app.messages.clearCaptions());
    await hold(page, ['w'], 150);
    // Pressing on along the shore (as the playtest's loop did), its line comes up.
    await page.keyboard.down('w');
    await page.waitForTimeout(Number(process.env.SHORE_MS ?? 7000));
    await snap(page, 'shore', 0);
    await page.keyboard.up('w');
    console.log('captions', await page.evaluate(() => { const m = window.__hw.app.messages; return JSON.stringify({ now: m.queue.current?.id, waiting: m.queue.waiting.map((x) => x.id), log: m.log.slice(-6).map((l) => l.id + ':' + l.how) }); }));
  }
  if (want('wrong')) {
    await place(page, { x: i.coast + 10, y: -1.8, z: wrong, yaw: 0, imprint: 0.05 });
    await hold(page, ['w'], 200);
    await snap(page, 'wrong');
  }
}
await browser.close();
