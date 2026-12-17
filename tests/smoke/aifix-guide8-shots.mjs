// Screenshots for the fixes after the AI first-timer's eighth round (docs/aiplay/fixes-guide8.md): the guide box's
// count and header, the nest's "this is you" ring, the setup page's pinned row, a lake night, the smolt run's split
// step, the home river's guide box for a sibling resumed at the river mouth, the lake day's dusk readout, the return
// card in a warm river, a river bear on the bank and the post-spawn cards at their real pace.
// Not part of the smoke suite. Usage: start `npx vite preview --port 4691` after a build, then
//   PW_PORT=4691 PREFIX=aifix-guide8 node tests/smoke/aifix-guide8-shots.mjs [outDir]
// ONLY=setup,egg,night,bear,split,river,dusk,card,end (default all). Q=low|medium|high (default low, as the harness).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/guide8';
const PREFIX = process.env.PREFIX ?? 'aifix-guide8';
const BASE = `http://localhost:${process.env.PW_PORT ?? 4691}/?quality=${process.env.Q ?? 'low'}`;
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);
const want = (k) => !ONLY.length || ONLY.includes(k);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open({ guided = true, realTime = false } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(
    ({ guided, realTime }) => {
      localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
      localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: guided }));
      Element.prototype.requestPointerLock = function () {};
      if (realTime) window.__hwRealTime = true;
      let s = 12345;
      Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    },
    { guided, realTime },
  );
  await page.goto(BASE);
  return page;
}

async function startLife(page) {
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForFunction(() => window.__hw.app.world, null, { timeout: 60000 });
}

const hudText = (page) =>
  page.evaluate(() =>
    ['guide', 'threats', 'hud-captions', 'hud-objective', 'hud-vitals']
      .map((id) => {
        const el = document.getElementById(id);
        return el && !el.hidden && el.innerText ? `${id}: ${el.innerText.replace(/\s+/g, ' ').slice(0, 240)}` : '';
      })
      .filter(Boolean)
      .join(' | '),
  );

async function snap(page, name, info = '') {
  await page.waitForTimeout(250);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  console.log('shot', `${PREFIX}-${name}`, info, '|', await hudText(page));
}

async function jump(page, i) {
  await page.evaluate((i) => {
    clearInterval(window.__hold);
    window.__hw.app.debugJump(i);
  }, i);
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(500);
}

// ---------- the setup page: the pinned row over the cards ----------
if (want('setup')) {
  const page = await open();
  await page.click('#btn-new');
  await page.waitForTimeout(400);
  const cover = await page.evaluate(() => {
    const row = document.querySelector('.sticky-actions')?.getBoundingClientRect();
    const hit = [...document.querySelectorAll('#screen button')].filter((b) => !b.closest('.sticky-actions')).map((b) => ({ t: b.textContent.trim().slice(0, 24), r: b.getBoundingClientRect() }));
    return hit.filter((b) => row && b.r.bottom > row.top && b.r.top < row.bottom).map((b) => b.t);
  });
  await snap(page, 'setup', `buttons under the pinned row: ${JSON.stringify(cover)}`);
  await page.close();
}

// ---------- the nest: the ring round the hatched alevin, and the guide's header ----------
if (want('egg')) {
  const page = await open();
  await startLife(page);
  await page.waitForFunction(() => window.__hw.app.world.progress && window.__hw.app.world.stage?.phase === 'alevin', null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await snap(page, 'egg-ring', 'hatched: the ring and the box header');
  await page.close();
}

// ---------- a lake night ----------
if (want('night') || want('dusk')) {
  const page = await open();
  await startLife(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.debugJumpTo(1);
    w.restore({ stageIndex: 1, marker: 2, progress: { ...w.progress, fryBites: 12, fryRichBites: 5 } });
  });
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(500);
  // The summer's feeding done, so the box shows the lake days' step (as after the first summer's lessons).
  await page.evaluate(() => {
    const g = window.__hw.app.messages.guide;
    g.state = { ...g.state, counts: { ...g.state.counts, eat: 5, 'fry.safeWeeds': 1 } };
  });
  async function at(clock, pos) {
    await page.evaluate(
      ([clock, pos]) => {
        const w = window.__hw.app.world;
        clearInterval(window.__hold);
        window.__hold = setInterval(() => {
          const s = w.stage;
          s.clock = Math.floor(s.clock) + clock;
          s.clockEnd = 99;
          s.mergTimer = 99;
          for (const e of w.entities) if (e.kind === 'trout' && Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < 9) e.pos.x += 12;
          Object.assign(w.body.pos, pos);
          w.body.yaw = 0.3;
          w.body.pitch = 0;
          w.body.energy = 1;
        }, 4);
      },
      [clock, pos],
    );
    await page.waitForTimeout(2500);
  }
  if (want('night')) {
    await at(0.9, { x: 2, y: -2.5, z: 2 });
    await snap(page, 'lake-night', 'the lake at full night');
  }
  if (want('dusk')) {
    await at(0.74, { x: 2, y: -2.5, z: 2 });
    await snap(page, 'lake-dusk', 'dusk: the guide readout and the pulse');
  }
  await page.close();
}

// ---------- the smolt run's split: the guide's step, with the channel chosen at once ----------
if (want('split')) {
  const page = await open();
  await startLife(page);
  await jump(page, 2);
  const seen = await page.evaluate(async () => {
    const w = window.__hw.app.world;
    for (const e of w.entities) if (['trout', 'merganser', 'birdShadow', 'seal'].includes(e.kind)) e.alive = false;
    // Swim down to just above the split, then into the side channel at once.
    const out = [];
    const c0 = w.stage.channels?.geo ?? null;
    w.body.pos.x = 60;
    w.body.pos.z = 0;
    return { x0: c0?.x0 ?? null };
  });
  // Hold W and steer right into the side channel when the split is in view.
  await page.keyboard.down('w');
  let shown = '';
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(200);
    const g = await page.evaluate(() => document.getElementById('guide')?.innerText.replace(/\s+/g, ' ') ?? '');
    if (/river splits/.test(g)) {
      shown = g;
      break;
    }
  }
  await snap(page, 'split', `split step seen: ${!!shown} ${JSON.stringify(seen)}`);
  await page.keyboard.up('w');
  await page.close();
}

// ---------- the home river: a sibling resumed at the river mouth ----------
if (want('river')) {
  const page = await open();
  await startLife(page);
  await jump(page, 4);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.restore({ stageIndex: 4, marker: 1, progress: { ...w.progress } });
  });
  await page.waitForTimeout(400);
  // The fish dies there: its sibling carries on from the river mouth, with its card.
  await page.evaluate(() => {
    const app = window.__hw.app;
    app.world.die('exhaustion');
    app.afterStatus(app.world);
  });
  await page.waitForSelector('#btn-accept-name', { timeout: 15000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.getElementById('btn-accept-name').click());
  await page.waitForSelector('#btn-play', { timeout: 15000 });
  await page.waitForTimeout(400);
  await snap(page, 'river-card', 'the card from the river mouth: its objective');
  await page.evaluate(() => document.getElementById('btn-play').click());
  await page.waitForTimeout(1500);
  await snap(page, 'river-guide', 'the guide box in the home river');
  await page.close();
}

// ---------- a river bear on the bank ----------
if (want('bear')) {
  const page = await open({ guided: false });
  await startLife(page);
  await jump(page, 4);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const m of w.live('migrant')) m.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    const bears = w.live('bear').filter((b) => b.pos.x > 90 && b.pos.x < 150).sort((a, b) => a.pos.x - b.pos.x);
    const bear = bears[0];
    for (const b of w.live('bear')) if (b !== bear) b.alive = false;
    window.__bear = bear;
    // In the shallows by the bear's bank, facing upstream.
    const z = bear.pos.z > w.stage.homeMouth ? bear.pos.z - 2.5 : bear.pos.z + 2.5;
    const at = { x: bear.pos.x - 2.5, y: -0.9, z };
    w.body.pos = { ...at };
    w.body.yaw = 0;
    window.__hw.app.renderer.rig.reset();
    window.__hold = setInterval(() => {
      w.body.pos.x = at.x;
      w.body.pos.z = at.z;
      w.body.vel = { x: 0, y: 0, z: 0 };
    }, 20);
  });
  await page.waitForFunction(() => window.__bear.state === 'warn', null, { timeout: 20000 });
  await snap(page, 'bear-warn', 'a river bear warns, the fish in the shallows by its bank');
  await page.waitForFunction(() => window.__bear.state !== 'warn', null, { timeout: 8000 }).catch(() => {});
  await snap(page, 'bear-swipe', 'its swipe');
  await page.close();
}

// ---------- the return card in a warm river for this fish ----------
if (want('card')) {
  const page = await open();
  await startLife(page);
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    // A high-water year, a shade warmer than usual, and a late-run fish: the card's year line says high water only.
    Object.assign(w.conditions, { flow: 1.25, temperature: 1.08, runSize: 0.8 });
    w.fish.z.runTiming = 1.6;
    window.__hw.app.debugJump(4);
  });
  await page.waitForTimeout(500);
  await snap(page, 'return-card', 'the return card: high water, and the river runs warm');
  await page.close();
}

// ---------- the post-spawn cards at their real pace ----------
if (want('end')) {
  const page = await open({ guided: false, realTime: true });
  await startLife(page);
  await jump(page, 5);
  await page.evaluate(() => window.__hw.completeStage());
  const t0 = Date.now();
  const cards = [];
  for (let i = 0; i < 40; i++) {
    const line = await page.evaluate(() => document.querySelector('.end-card:last-child .fade-line')?.textContent ?? (document.querySelector('.recap, #recap-tab-next') ? 'recap' : ''));
    if (line && cards[cards.length - 1]?.line !== line) cards.push({ line: line.slice(0, 50), at: Date.now() - t0 });
    if (cards.length === 1 && i < 2) await snap(page, 'end-card', 'the first post-spawn card');
    if (line === 'recap') break;
    await page.waitForTimeout(300);
  }
  console.log('end cards (ms after the life ended):', JSON.stringify(cards));
  await page.close();
}

await browser.close();
