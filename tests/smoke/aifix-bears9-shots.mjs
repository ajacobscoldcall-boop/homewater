// Screenshots for the bears on the return after the AI playtests of round nine (docs/aiplay/fixes-bears9.md): the go
// mark ahead after waiting out a bear (the fish holding S turns into the current), a bear that has missed the fish twice
// resting long ("It has swiped and missed you again"), the heat ring and the cool-water chip, mark and line where
// holding the place would cook the fish, the fish's first bear said as its first, and the lake's home bear warning a
// fish swimming at it in time. Scenes whose change is a sim rule take a "before" shot in the same build with the rule's
// param switched off. Not part of the smoke suite.
// Usage: after a build, `npx vite preview --port 4710 --strictPort`, then
//   PW_PORT=4710 node tests/smoke/aifix-bears9-shots.mjs docs/gallery
// ONLY=<comma list of scene names> runs some. Q=low|medium|high (default medium, the playtests' setting).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-bears9';
const Q = process.env.Q ?? 'medium';
const PREFIX = process.env.PREFIX ?? 'aifix-bears9';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BASE = `http://localhost:${process.env.PW_PORT ?? 4710}/?quality=${Q}`;
mkdirSync(OUT, { recursive: true });
const want = (name) => !ONLY || ONLY.has(name);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.addInitScript(() => {
  localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
  localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: false }));
  localStorage.setItem('homewater.setup', JSON.stringify({ difficulty: 'wild' }));
  Element.prototype.requestPointerLock = function () {};
  let s = 12345;
  Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
});
await page.goto(BASE);
await page.click('#btn-new');
await page.click('[data-preset="quick"]');
await page.click('#btn-setup-next');
await page.click('#btn-accept-name');
if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
await page.waitForFunction(() => window.__hw.app.world, null, { timeout: 60000 });

const hudText = () =>
  page.evaluate(() =>
    ['threats', 'hud-captions', 'hud-water', 'hud-vitals']
      .map((id) => {
        const el = document.getElementById(id);
        return el && !el.hidden && el.innerText ? `${id}: ${el.innerText.replace(/\s+/g, ' ').slice(0, 260)}` : '';
      })
      .filter(Boolean)
      .join(' | '),
  );

async function snap(name, info = '') {
  await page.waitForTimeout(250);
  const where = await page.evaluate(() => {
    const w = window.__hw.app.world;
    const b = window.__bear;
    return `fish ${w.body.pos.x.toFixed(1)},${w.body.pos.y.toFixed(1)},${w.body.pos.z.toFixed(1)} yaw ${w.body.yaw.toFixed(2)} bear ${b ? `${b.pos.x.toFixed(1)},${b.pos.z.toFixed(1)} ${b.state}` : '-'}`;
  });
  info = `${info} [${where}]`;
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  console.log('shot', `${PREFIX}-${name}`, info, '|', await hudText());
}

async function keysUp() {
  for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft']) await page.keyboard.up(k);
}

async function jump(i) {
  await keysUp();
  await page.evaluate((i) => {
    clearInterval(window.__hold);
    window.__hw.app.debugJump(i);
  }, i);
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(500);
}

/**
 * Param overrides for a "before" shot, on this round's own switches only; every other scene gets them back as they were
 * (the lineage's params live on across debug jumps).
 */
const SWITCHES = ['return.holdFaceUp', 'return.bearGoTurn', 'return.bearMisses', 'return.hotWaitReach', 'return.lake.bearNoticeLead'];
async function params(set) {
  await page.evaluate(
    ({ set, ids }) => {
      const p = window.__hw.app.world.p;
      window.__defaults ??= Object.fromEntries(ids.map((k) => [k, p.get(k)]));
      for (const k of ids) p.set(k, window.__defaults[k]);
      for (const [k, v] of Object.entries(set)) p.set(k, v);
    },
    { set, ids: SWITCHES },
  );
}

/** The return with only the first river bear (no migrants, no lures); `set` param overrides for a "before" shot. */
async function river(set = {}) {
  await jump(4);
  await params(set);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const m of w.live('migrant')) m.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    const bears = w.live('bear').filter((b) => b.pos.x > 90 && b.pos.x < 140).sort((a, b) => a.pos.x - b.pos.x);
    const bear = bears[0];
    for (const b of w.live('bear')) if (b !== bear) b.alive = false;
    window.__bear = bear;
  });
}

/**
 * Up the middle at the bear (W) until it warns, then, as the playtests' players did, the fish turned round to swim back
 * out of reach and holds there with S (`turned`: it waits facing downstream).
 */
async function warnAndHold(turned) {
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const b = window.__bear;
    w.body.pos = { x: b.pos.x - 15, y: -1.4, z: w.stage.homeMouth };
    w.body.yaw = 0;
    window.__hw.app.renderer.rig.reset();
  });
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 20000 });
  await page.keyboard.up('KeyW');
  if (turned) await page.evaluate(() => (window.__hw.app.world.body.yaw = Math.PI));
  await page.keyboard.down('KeyS');
}

// ---------- 1. After waiting out a bear: the go mark is ahead (it was behind the fish that waited facing downstream) ----------
for (const [name, set] of [
  ['go-before', { 'return.holdFaceUp': 0, 'return.bearGoTurn': 0 }],
  ['go', {}],
]) {
  if (!want(name)) continue;
  await river(set);
  await warnAndHold(true);
  await page.waitForFunction(() => window.__bear.state === 'rest', null, { timeout: 20000 });
  await page.waitForTimeout(500);
  await snap(name, name === 'go' ? 'held S facing downstream: turned into the current, the go mark ahead' : 'before: the fish still faces downstream, the go mark behind');
  await keysUp();
}

// ---------- 2. Its second miss: it rests long now ----------
if (want('rests')) {
  await river();
  await warnAndHold(false);
  // Its first go time passes without the fish going past; the bear fishes again and the fish waits again as told.
  await page.waitForFunction(() => window.__bear.state === 'rest', null, { timeout: 20000 });
  await page.waitForFunction(() => window.__bear.state === 'idle', null, { timeout: 30000 });
  await keysUp();
  await warnAndHold(false);
  await page.waitForFunction(() => !!window.__hw.app.world.stage.bearGo?.last || window.__hw.app.world.status !== 'playing', null, { timeout: 20000 });
  await page.waitForTimeout(600);
  await snap('rests', 'second missed swipe: "rests a while now", the go mark with a long clock');
  await keysUp();
}

// ---------- 2b. Past the bear: "It has swiped. Go now" leaves the screen (it stayed ten turns past) ----------
if (want('past')) {
  await river();
  await warnAndHold(false);
  await page.waitForFunction(() => window.__bear.state === 'rest', null, { timeout: 20000 });
  await page.waitForTimeout(800);
  await page.keyboard.up('KeyS');
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(900);
  await page.keyboard.up('ShiftLeft');
  await page.waitForFunction(() => window.__hw.app.world.body.pos.x > window.__bear.pos.x + 6, null, { timeout: 15000 });
  await page.waitForTimeout(1200);
  await snap('past', 'past the resting bear: the go line has gone');
  await keysUp();
}

// ---------- 3. Out of reach in near-lethal water: the heat ring, and wait in cooler water instead ----------
if (want('heat')) {
  await river();
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.conditions = { ...w.conditions, flow: 0.7, temperature: 1.25 };
    w.stageTime = 180;
    w.stage.heatStress = 0.55;
  });
  await warnAndHold(false);
  await page.waitForFunction(() => document.getElementById('hud-water')?.innerText.includes('too warm'), null, { timeout: 8000 }).catch(() => console.log('no hot chip'));
  await page.waitForTimeout(400);
  await snap('heat', 'hot year, afternoon: the heat ring, the chip and the cool-water mark');
  await keysUp();
}

// ---------- 4. The fish's first bear is said as its first (it was "A bear again") ----------
if (want('first')) {
  await river();
  await warnAndHold(false);
  await page.waitForTimeout(300);
  // Out of reach when it warned; now it swims on into the swipe (AI first-timer 9, T618).
  await page.keyboard.up('KeyS');
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => /bear/i.test(document.getElementById('hud-captions')?.innerText ?? '') && !/hold your place/.test(document.getElementById('hud-captions')?.innerText ?? ''), null, { timeout: 6000 }).catch(() => {});
  await page.keyboard.up('KeyW');
  await snap('first', 'first bear, swum on into its reach: its line is the first bear\'s');
  await keysUp();
}

// ---------- 5. The lake's home bear: a fish swimming at it is warned in time to stop short ----------
for (const [name, set] of [
  ['lake-before', { 'return.lake.bearNoticeLead': 0 }],
  ['lake', {}],
]) {
  if (!want(name)) continue;
  await jump(4);
  await params(set);
  const ok = await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.startStage(4, 3);
    const L = w.stage.lake;
    L.entered = true;
    L.ripe = 1;
    const lay = L.layout;
    const home = lay.sites[lay.home];
    if (home.kind !== 'inflow') return false;
    for (const m of w.live('migrant')) m.alive = false;
    const bear = w.live('bear').find((b) => b.pos.x > lay.start && Math.abs(b.pos.z - home.z) < 8);
    for (const b of w.live('bear')) if (b !== bear) b.alive = false;
    window.__bear = bear;
    w.body.pos = { x: lay.end - 22, y: -1.5, z: home.z };
    w.body.yaw = 0;
    w.progress.fat = 0.08;
    window.__hw.app.renderer.rig.reset();
    return true;
  });
  if (!ok) {
    console.log('lake: home is a beach in this lineage; skipped');
    continue;
  }
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 20000 });
  await page.keyboard.up('KeyW');
  const d = await page.evaluate(() => {
    const w = window.__hw.app.world;
    return Math.hypot(w.body.pos.x - window.__bear.pos.x, w.body.pos.z - window.__bear.pos.z).toFixed(1);
  });
  await snap(name, `fish ${d} u from the bear as it warns`);
  await keysUp();
}

await browser.close();
