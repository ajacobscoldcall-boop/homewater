// Before-and-after shots for crowded gillnets on the return (docs/aiplay/fixes-nets-crowded.md): a changing river's big
// run (five lines), seen coming in, and a fish turning between two lines toward the next gap.
// Not part of the smoke suite. Usage: start `npx vite preview --port 4546` after a build, then
//   PORT=4546 node tests/smoke/aifix-nets2-shots.mjs [outDir] [prefix]
// Q=low|medium|high (default low), ONLY=approach,turning,through.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-nets2';
const PREFIX = process.argv[3] ?? 'aifix-nets2';
const Q = process.env.Q ?? 'low';
const BASE = `http://localhost:${process.env.PORT ?? 4546}/?quality=${Q}`;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !ONLY || ONLY.includes(k);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: false }));
    Element.prototype.requestPointerLock = function () { return Promise.resolve(); };
    // The same lineage every run, so before and after show the same coast.
    let s = 4242;
    Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  });
  await page.goto(BASE);
  await page.click('#btn-new');
  await page.click('button.choice:has-text("Wild")');
  await page.click('[data-preset="quick"]');
  await page.click('[data-habitat="creek"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  // A big run fished hard, with a changing river's set nets on top: five lines on the approach.
  await page.evaluate(() => {
    const c = window.__hw.app.world.conditions;
    c.runSize = 1.6;
    c.harvestRate = 0.65;
    c.setNets = 2;
    window.__hw.app.debugJump(4);
  });
  await page.click('#btn-play');
  await page.evaluate(() => window.__hw.step(5));
  await page.waitForTimeout(1200);
  return page;
}

const info = (page) =>
  page.evaluate(() => {
    const w = window.__hw.app.world;
    return { nets: w.live('netLine').map((n) => n.pos.x).sort((a, b) => a - b), gaps: w.live('netGap').map((g) => ({ x: g.pos.x, z: +g.pos.z.toFixed(1), r: g.radius })) };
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
  }, o);
}

async function hold(page, keys, steps) {
  for (const k of keys) await page.keyboard.down(k);
  for (let i = 0; i < steps; i += 6) {
    await page.evaluate(() => window.__hw.step(6));
    await page.waitForTimeout(40);
  }
  for (const k of keys) await page.keyboard.up(k);
}

async function snap(page, name) {
  await page.waitForTimeout(500);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  const s = await page.evaluate(() => {
    const w = window.__hw.app.world;
    const marks = [...document.querySelectorAll('#threats .threat')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.textContent?.trim());
    return { x: +w.body.pos.x.toFixed(1), z: +w.body.pos.z.toFixed(1), yaw: +w.body.yaw.toFixed(2), status: w.status, marks };
  });
  console.log('shot', name, JSON.stringify(s));
}

const page = await open();
const i = await info(page);
console.log(JSON.stringify(i));
const [x1, x2] = i.nets;
const gapsAt = (x) => i.gaps.filter((g) => Math.abs(g.x - x) < 0.5).sort((a, b) => a.z - b.z);
if (want('approach')) {
  // Coming in to the first line, straight at its gap nearest the middle: how close the lines stand behind it.
  const g = gapsAt(x1).sort((a, b) => Math.abs(a.z) - Math.abs(b.z))[0];
  await place(page, { x: x1 - 14, y: -3, z: g.z, yaw: 0 });
  await hold(page, ['w'], 50);
  await snap(page, 'approach');
}
if (want('turning') || want('through')) {
  // Just through the first line's gap, turning toward the second line's gap off to one side, as the playtest did.
  const g1 = gapsAt(x1)[0];
  const g2 = gapsAt(x2).sort((a, b) => Math.abs(a.z - g1.z) - Math.abs(b.z - g1.z))[0];
  const side = Math.sign(g2.z - g1.z) || 1;
  await place(page, { x: x1 - 2.5, y: -3, z: g1.z, yaw: 0 });
  await hold(page, ['w'], 30);
  if (want('through')) await snap(page, 'through');
  await hold(page, ['w', side > 0 ? 'd' : 'a'], 14);
  await hold(page, ['w'], 10);
  await snap(page, 'turning');
}
await browser.close();
