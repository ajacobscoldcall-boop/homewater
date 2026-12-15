// Before-and-after pictures of the photographic look's second round (docs/look2.md): photo plant cutouts, patches over
// the beds and algae on stones. Not part of the smoke suite. The same seeded lineage, sim steps and camera are drawn by
// two builds: the build before (BEFORE port) and this one (AFTER port), both with ?quality=high&look=real, so the pair
// shows only this round's change. LOOK=plain draws both with the natural look instead and compares them pixel for pixel
// (they must be identical). Also logs every texture each page fetched.
// Usage: build the commit before into another folder and preview each build, e.g.
//   (cd <old> && npx vite preview --port 4621 --strictPort) & npx vite preview --port 4620 --strictPort &
//   BEFORE=4621 AFTER=4620 node tests/smoke/look2-shots.mjs [outDir]
// SIDES=after draws only one side. Files: look2-<scene>-before.png / -after.png, and with SHEET=1 look2-all-compare.png. ONLY=fry,weeds,… runs just those.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { SCENES, dryScene, stageScene, steps } from './lookScenes.mjs';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/look2';
const BEFORE = process.env.BEFORE ?? 4621;
const AFTER = process.env.AFTER ?? 4620;
const Q = process.env.Q ?? 'high';
const LOOK = process.env.LOOK === 'plain' ? 'plain' : 'real';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
mkdirSync(OUT, { recursive: true });

/** Close-ups where the plants and the bed's patches show best (each as lookScenes.mjs's SCENES). */
const EXTRA = [
  {
    name: 'weeds',
    stage: 1,
    // Low among the fry's weed bed on the lake's shelf.
    setup: () => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (['trout', 'merganser'].includes(e.kind)) e.alive = false;
      w.stage.lessonTimer = 1e9;
      const wd = w.live('weed').sort((a, b) => a.pos.x - b.pos.x)[Math.floor(w.live('weed').length / 2)];
      if (wd) {
        w.body.pos = { x: wd.pos.x + 1.2, y: w.arena.floor(wd.pos.x, wd.pos.z) + 0.7, z: wd.pos.z - 1.5 };
        w.body.yaw = Math.PI * 0.75;
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.body.pitch = 0;
      }
    },
    steps: 6,
    cam: { back: 1.8, side: -0.9, up: 0.25, ahead: 1.2, dy: -0.1 },
  },
  {
    name: 'riverbank',
    stage: 2,
    // The smolt run's bank by night: grass trailing from the lip, the bed's patches below.
    setup: () => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (['birdShadow', 'seal', 'merganser', 'trout', 'gull'].includes(e.kind)) e.alive = false;
      const x = w.body.pos.x + 20;
      let z = 0;
      for (; z > w.arena.min.z + 1; z -= 0.2) if (w.arena.floor(x, z) > -0.9) break;
      const shift = x - w.body.pos.x;
      for (const e of w.live('smolt')) e.pos.x += shift;
      w.body.pos = { x, y: -0.7, z: z + 1.0 };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0;
      w.body.pitch = 0;
    },
    steps: 6,
    cam: { back: 2.5, side: -0.9, up: 0.1, ahead: 4, dy: 0.1 },
  },
  {
    name: 'homeriver',
    stage: 4,
    // Along the home river's bank below the rapids: grass trailing from the lip, roots, the bed's patches.
    setup: () => {
      const w = window.__hw.app.world;
      for (const b of w.live('bear')) b.alive = false;
      for (const l of w.live('lure')) l.alive = false;
      for (const m of w.live('migrant')) m.alive = false;
      const hm = w.stage.homeMouth;
      const x = 118;
      let z = hm;
      for (; z > hm - 14; z -= 0.2) if (w.arena.floor(x, z) > -0.9) break;
      w.body.pos = { x, y: -0.9, z: z + 1.6 };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0;
      w.body.pitch = 0;
      w.stage.upstream = 1;
    },
    steps: 6,
    cam: { back: 4, side: -1.4, up: 0.2, ahead: 5, dy: 0 },
  },
  {
    name: 'shallows',
    stage: 5,
    habitat: 'creek',
    // Looking down on the creek grounds' shallows by a bank: the bed's patches (pebbles, leaves) and stones' algae.
    setup: () => {
      const w = window.__hw.app.world;
      w.stage.bearTimer = 1e9;
      for (const b of w.live('bear')) {
        b.state = 'patrol';
        b.timer = 99;
      }
    },
    after: () => {
      const w = window.__hw.app.world;
      const x = 12;
      let z = 0;
      for (; z > w.arena.min.z + 0.5; z -= 0.1) if (w.arena.floor(x, z) > -1.75) break;
      w.body.pos = { x, y: w.arena.floor(x, z + 1.5) + 0.5, z: z + 1.5 };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0;
      w.body.pitch = 0;
    },
    steps: 600,
    cam: { back: 1.5, side: -1.2, up: 1.4, ahead: 1.5, dy: -0.7 },
  },
  {
    name: 'creekbank',
    stage: 5,
    habitat: 'creek',
    // The creek grounds' undercut bank with its trailing grass, and the bed below it.
    setup: () => {
      const w = window.__hw.app.world;
      w.stage.bearTimer = 1e9;
      for (const b of w.live('bear')) {
        b.state = 'patrol';
        b.timer = 99;
      }
    },
    after: () => {
      const w = window.__hw.app.world;
      const c = w.live('cover')[0];
      const x = c ? c.pos.x - 2 : 20;
      const z = c ? c.pos.z - 4 : 3;
      w.body.pos = { x, y: w.arena.floor(x, z) + 0.6, z };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0.9;
      w.body.pitch = 0;
    },
    steps: 600,
    cam: { back: 3.0, side: 1.2, up: 0.3, ahead: 2.5, dy: 0.1 },
  },
];

const ALL = [...SCENES, ...EXTRA];
const names = [...ALL.map((s) => s.name), 'dry'].filter((n) => !ONLY || ONLY.includes(n));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function boot(port, title = false) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console', m.text()));
  const fetched = [];
  page.on('request', (r) => r.url().includes('/textures/') && fetched.push(r.url().split('/').pop()));
  page.fetched = fetched;
  await page.addInitScript(() => {
    let seed = 20261211;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    window.__seedRandom = (n) => (seed = n);
    localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, documentaryView: true }));
    Element.prototype.requestPointerLock = function () {};
  });
  await page.goto(`http://localhost:${port}/?quality=${Q}&look=${LOOK}`);
  await page.waitForFunction(() => window.__hw?.app?.renderer);
  await page.evaluate(() => {
    const r = window.__hw.app.renderer;
    const draw = r.render.bind(r);
    r.render = (w) => draw(w, 0);
  });
  if (title) return page;
  await page.evaluate(() => window.__seedRandom(4242));
  await page.click('#btn-new');
  await page.waitForSelector('[data-preset="quick"]');
  await page.click('[data-preset="quick"]');
  await page.locator('.grid3 button.choice', { hasText: '♀' }).first().click().catch(() => {});
  await page.evaluate(() => {
    window.__seedRandom(4243);
    document.getElementById('btn-setup-next').click();
  });
  await page.waitForSelector('#btn-accept-name');
  await page.evaluate(() => {
    window.__seedRandom(4244);
    document.getElementById('btn-accept-name').click();
  });
  return page;
}

async function snap(page, file) {
  await page.evaluate(() => {
    const u = window.__hw.app.renderer.surfaceMat?.uniforms?.uTime;
    if (u) u.value = 40;
    document.getElementById('hud').style.visibility = 'hidden';
    for (const el of document.querySelectorAll('#captions, .caption, #guide, #hud-captions, #toast, #journal-chip')) el.style.visibility = 'hidden';
  });
  await page.waitForTimeout(2200);
  writeFileSync(`${OUT}/${file}`, await page.screenshot());
  console.log('shot', file);
}

const tag = LOOK === 'plain' ? 'plain-' : '';
const SIDES = (process.env.SIDES ?? 'before,after').split(',');
for (const [port, suffix] of [
  [BEFORE, 'before'],
  [AFTER, 'after'],
].filter(([, s]) => SIDES.includes(s))) {
  const stages = ALL.filter((s) => names.includes(s.name));
  if (stages.length) {
    const page = await boot(port);
    for (const sc of stages) {
      await stageScene(page, sc);
      await snap(page, `look2-${tag}${sc.name}-${suffix}.png`);
      await page.evaluate(() => (window.__hw.app.mode = 'menu'));
    }
    console.log(suffix, 'textures fetched:', [...new Set(page.fetched)].join(', ') || 'none');
    await page.close();
  }
  if (names.includes('dry')) {
    const page = await boot(port, true);
    await dryScene(page);
    await snap(page, `look2-${tag}dry-${suffix}.png`);
    await page.close();
  }
}
await browser.close();

if (LOOK === 'plain') {
  // The natural look must not change at all: compare each pair byte for byte (PNG of the same pixels).
  let same = 0;
  for (const n of names) {
    const a = readFileSync(`${OUT}/look2-plain-${n}-before.png`);
    const b = readFileSync(`${OUT}/look2-plain-${n}-after.png`);
    const eq = a.equals(b);
    if (eq) same++;
    console.log(n, eq ? 'identical' : 'DIFFERENT');
  }
  console.log(`natural look: ${same}/${names.length} identical`);
}

if (process.env.SHEET === '1' && LOOK === 'real') {
  const { execFileSync } = await import('node:child_process');
  const py = `
import sys, os
from PIL import Image, ImageDraw
out, names = sys.argv[1], sys.argv[2].split(',')
W, H = 640, 360
rows = [n for n in names if os.path.exists(f'{out}/look2-{n}-before.png') and os.path.exists(f'{out}/look2-{n}-after.png')]
sheet = Image.new('RGB', (W * 2 + 24, len(rows) * (H + 8) + 8), (16, 18, 20))
d = ImageDraw.Draw(sheet)
for i, n in enumerate(rows):
    for j, k in enumerate(['before', 'after']):
        im = Image.open(f'{out}/look2-{n}-{k}.png').convert('RGB').resize((W, H), Image.LANCZOS)
        sheet.paste(im, (8 + j * (W + 8), 8 + i * (H + 8)))
        d.text((16 + j * (W + 8), 14 + i * (H + 8)), f'{n} {k}', fill=(255, 255, 255))
sheet.save(f'{out}/look2-all-compare.png', optimize=True)
print('sheet', len(rows), 'rows')
`;
  console.log(execFileSync('python3', ['-I', '-c', py, OUT, names.join(',')]).toString());
}
