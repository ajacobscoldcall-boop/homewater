// Before-and-after shots for the phone playtest's layout, menu and marker fixes (docs/aiplay/fixes-phone.md):
// menus at 844x390, 915x412 and 1024x768 with touch, and the play HUD on a phone held sideways (the guide box over
// the fish, markers by the buttons, the ocean map, the nets' gap ring, photo mode's capture, the pause menu after
// Settings). Not part of the smoke suite. Usage: start `npx vite preview --port 4402` after a build, then
//   PORT=4402 node tests/smoke/aifix-phone-shots.mjs [outDir] [prefix]
// ONLY=menus,play,photo,pause  VIEW=844x390,915x412,1024x768 (menus)  Q=low|medium|high (default low)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-phone';
const PREFIX = process.argv[3] ?? 'aifix-phone';
const Q = process.env.Q ?? 'low';
const BASE = `http://localhost:${process.env.PORT ?? 4402}/?quality=${Q}`;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !ONLY || ONLY.includes(k);
const VIEWS = (process.env.VIEW ?? '844x390,915x412,1024x768').split(',').map((v) => {
  const [width, height] = v.split('x').map(Number);
  return { width, height };
});
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const log = [];

async function open(viewport, extra = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript((extra) => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, ...extra }));
    let s = 4242;
    Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  }, extra);
  await page.goto(BASE);
  await page.locator('#btn-new').waitFor();
  return { ctx, page };
}

async function snap(page, name) {
  await page.waitForTimeout(250);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
}

/** Where things sit, for the report: the screen's scroll and each named element's box. */
async function boxes(page, name, sels) {
  const r = await page.evaluate((sels) => {
    const out = { scroll: document.getElementById('screen')?.scrollTop ?? 0 };
    for (const s of sels) {
      const e = document.querySelector(s);
      if (!e) continue;
      const b = e.getBoundingClientRect();
      out[s] = [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)];
    }
    return out;
  }, sels);
  log.push(`${name} ${JSON.stringify(r)}`);
}

const tap = (page, sel) => page.locator(sel).first().tap();

if (want('menus')) {
  for (const vp of VIEWS) {
    const tag = `${vp.width}x${vp.height}`;
    const { ctx, page } = await open(vp);
    await snap(page, `menu-${tag}-title`);
    await boxes(page, `title ${tag}`, ['#screen .panel', '#btn-new', '#btn-settings', '.title-more']);
    await tap(page, '#btn-new');
    await snap(page, `menu-${tag}-setup`);
    await boxes(page, `setup ${tag}`, ['.sticky-actions', '#btn-setup-next']);
    // Scroll to the difficulty cards, as a player choosing them would.
    await page.evaluate(() => (document.getElementById('screen').scrollTop += 260));
    await snap(page, `menu-${tag}-setup-scrolled`);
    // Choosing a card redraws the page: it keeps its place.
    await page.locator('[data-preset]').nth(1).tap();
    await snap(page, `menu-${tag}-setup-chosen`);
    await boxes(page, `setup after a choice ${tag}`, ['.sticky-actions']);
    await page.locator('[data-preset]').nth(0).tap();
    await tap(page, '#btn-setup-next');
    await snap(page, `menu-${tag}-naming`);
    await tap(page, '#btn-accept-name');
    await page.locator('#btn-play').waitFor();
    await tap(page, '#btn-play');
    await page.evaluate(() => window.__hw.step(30));
    await page.evaluate(() => window.__hw.app.world.die('exhaustion'));
    await page.evaluate(() => window.__hw.step(0));
    await page.locator('#btn-accept-name').waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    await snap(page, `menu-${tag}-death`);
    await boxes(page, `death ${tag}`, ['input[type=text]', '.sticky-actions', '#btn-accept-name']);
    await tap(page, '#btn-accept-name');
    await page.locator('#btn-play').waitFor();
    await tap(page, '#btn-play');
    await page.evaluate(() => window.__hw.step(10));
    await tap(page, '#touch .t-pause');
    await page.waitForTimeout(200);
    await tap(page, '#btn-pause-journal');
    await page.waitForTimeout(300);
    await snap(page, `menu-${tag}-journal`);
    await boxes(page, `journal ${tag}`, ['#screen .panel', '#screen h2']);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    await tap(page, '#btn-pause-settings');
    await page.waitForTimeout(200);
    await page.evaluate(() => (document.getElementById('screen').scrollTop = 9999));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await snap(page, `menu-${tag}-pause-after-settings`);
    await boxes(page, `pause after settings ${tag}`, ['#btn-resume']);
    // The journal from there (the playtest opened it after Settings).
    await tap(page, '#btn-pause-journal').catch(() => {});
    await page.waitForTimeout(300);
    await snap(page, `menu-${tag}-journal-after-settings`);
    await boxes(page, `journal after settings ${tag}`, ['#screen h2']);
    // The title again, now with a saved line to continue.
    await page.goto(BASE);
    await page.locator('#btn-continue').waitFor();
    await snap(page, `menu-${tag}-title-continue`);
    await boxes(page, `title with a save ${tag}`, ['#screen .panel', '#btn-continue', '#btn-howto']);
    await ctx.close();
  }
}

/** A Field guide first life (the defaults) on a phone, jumped to a stage. */
async function phoneLife(stage, extra) {
  const { ctx, page } = await open({ width: 863, height: 360 }, extra);
  await tap(page, '#btn-new');
  await tap(page, '#btn-setup-next');
  await tap(page, '#btn-accept-name');
  await page.locator('#btn-play').waitFor();
  if (stage) {
    await page.evaluate((s) => window.__hw.app.debugJump(s), stage);
    await page.locator('#btn-play').waitFor();
  }
  await tap(page, '#btn-play');
  return { ctx, page };
}

const step = async (page, n) => {
  for (let i = 0; i < n; i += 10) {
    await page.evaluate(() => window.__hw.step(10));
    await page.waitForTimeout(20);
  }
};

if (want('play')) {
  // Egg: the guide box and the alevin.
  {
    const { ctx, page } = await phoneLife(0);
    await step(page, 400);
    await snap(page, 'play-egg-guide');
    await boxes(page, 'egg', ['#guide', '#touch .t-stick']);
    await ctx.close();
  }
  // Fry: the guide's longest step (the lake days) and the food marker.
  {
    const { ctx, page } = await phoneLife(1);
    await step(page, 120);
    await page.evaluate(() => {
      const g = window.__hw.app.messages.guide;
      g.state = { ...g.state, index: 5 };
    });
    await step(page, 30);
    await snap(page, 'play-fry-long-guide');
    await boxes(page, 'fry long guide', ['#guide', '#touch .t-stick', '#touch .t-zone']);
    await ctx.close();
  }
  // Fry with Large captions.
  {
    const { ctx, page } = await phoneLife(1, { captionSize: 'large' });
    await step(page, 120);
    await page.evaluate(() => window.__hw.app.messages.caption('fry.merganser'));
    await step(page, 20);
    await snap(page, 'play-fry-large-caption');
    await boxes(page, 'fry large caption', ['#hud-captions .caption']);
    await ctx.close();
  }
  // Ocean: the season markers and the map in a time skip.
  {
    const { ctx, page } = await phoneLife(3);
    await step(page, 200);
    await snap(page, 'play-ocean-markers');
    // A season's time skip shows the map (as bughunt4.spec.ts does).
    await page.evaluate(() => {
      Object.assign(window.__hw.app.world.stage, { phase: 'skip', skipLeft: 3, revealNext: false });
      window.__hw.step(10);
    });
    await step(page, 20);
    await snap(page, 'play-ocean-map');
    await boxes(page, 'ocean map', ['#hud-oceanmap', '#journal-chip', '#touch .t-rise', '#touch .t-burst', '#guide']);
    await ctx.close();
  }
  // Return: the nets ahead and the gap.
  {
    const { ctx, page } = await phoneLife(4);
    await step(page, 5);
    const nets = await page.evaluate(() => {
      const w = window.__hw.app.world;
      return { x0: Math.min(...w.live('netLine').map((n) => n.pos.x)), gaps: w.live('netGap').map((g) => ({ x: g.pos.x, z: g.pos.z })) };
    });
    const g = nets.gaps.filter((g) => Math.abs(g.x - nets.x0) < 0.5).sort((a, b) => a.z - b.z)[0];
    for (const [i, dz] of [[0, 6], [1, -5]]) {
      await page.evaluate(([x, z]) => {
        const w = window.__hw.app.world;
        w.body.pos = { x, y: -3, z };
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.body.yaw = 0;
        w.body.pitch = 0;
        w.stage.prevX = x;
      }, [nets.x0 - 14, g.z + dz]);
      await page.keyboard.down('w');
      await step(page, 50);
      await page.keyboard.up('w');
      await snap(page, `play-nets-${i}`);
    }
    await ctx.close();
  }
  // Smolt run: warnings at the edges.
  {
    const { ctx, page } = await phoneLife(2);
    for (let i = 0; i < 12; i++) {
      await step(page, 120);
      const n = await page.evaluate(() => document.querySelectorAll('#threats .threat').length);
      if (n >= 2) break;
    }
    await snap(page, 'play-smolt-markers');
    log.push('keep-out ' + JSON.stringify(await page.evaluate(() => ['#touch .t-btn', '#touch .t-stick', '#hud-who', '#hud-vitals-wrap', '#hud-captions .caption', '#hud-objective', '#hud-bars', '#hud-oceanmap', '#journal-chip.show', '#guide'].flatMap((s) => [...document.querySelectorAll(s)].filter((e) => !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden').map((e) => { const r = e.getBoundingClientRect(); return [s, Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; })))));
    log.push('smolt markers ' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('#threats .threat')].map((e) => [e.textContent, e.className, e.style.left, e.style.top]))));
    await ctx.close();
  }
}

if (want('photo')) {
  const { ctx, page } = await phoneLife(1);
  await step(page, 60);
  await tap(page, '#touch .t-pause');
  await tap(page, '#btn-photo');
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    // No real download in a shot run.
    HTMLAnchorElement.prototype.click = function () {};
  });
  await tap(page, '#photo-touch-capture');
  await page.locator('#photo-saved').waitFor({ state: 'visible', timeout: 10000 }).catch(() => console.log('no saved note'));
  await page.waitForTimeout(60);
  await snap(page, 'photo-taken');
  await ctx.close();
}

await browser.close();
writeFileSync(`${OUT}/${PREFIX}-boxes.txt`, log.join('\n') + '\n');
console.log(log.join('\n'));
