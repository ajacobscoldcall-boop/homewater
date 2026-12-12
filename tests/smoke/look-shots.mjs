// Before-and-after pictures of the photoreal look test (render/look/). Not part of the smoke suite. The same seeded
// lineage, sim steps and camera positions are drawn twice: plain (?quality=high) and with the look
// (?quality=high&look=real). Also logs every texture the page fetched, so the plain run can be seen to load none.
// Usage: start `npx vite preview --port 4361 --strictPort` after a build, then
//   node tests/smoke/look-shots.mjs [outDir]
// By default one pair per place: look-<scene>-before.png / -after.png for the scenes in SCENES below (egg, fry, ice,
// smolt, estuary, ocean, coast, falls, lake, creek, river, beach, dry). ONLY=egg,fry,… runs just those; the first
// test's creek pairs are ONLY=wide,close,bank,bear (look-creek-*). LOOK=plain|real runs one look; Q=high (default) or
// low|medium to check those presets draw as before. AIDS=1 draws the game's aids (the player's glow and ring, threat
// and food marks, the HUD) and names the files look-aids-<scene>-…, to check they read as well with the look on.
// SHEET=1 then builds look-all-compare.png from the pairs in outDir (needs python3 with Pillow).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { SCENES, dryScene, stageScene } from './lookScenes.mjs';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/look';
const PORT = process.env.PW_PORT ?? 4361;
const Q = process.env.Q ?? 'high';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !ONLY || ONLY.includes(k);
const LOOKS = process.env.LOOK ? [process.env.LOOK] : ['plain', 'real'];
const AIDS = process.env.AIDS === '1';
const CREEK = ['wide', 'close', 'bank', 'bear'];
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function boot(look, title = false) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console', m.text()));
  const fetched = [];
  page.on('request', (r) => r.url().includes('/textures/') && fetched.push(r.url().split('/').pop()));
  page.fetched = fetched;
  await page.addInitScript(() => {
    // Seeded, and re-seeded just before the lineage is founded: three.js draws from Math.random for every object's
    // id, and the real look makes a few more objects at load, so the two looks would otherwise found different lines.
    let seed = 20261211;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    window.__seedRandom = (n) => (seed = n);
    localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true }));
    // Documentary view: no "this is you" glow or site rings over the pictures (they are game aids, not the look).
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, documentaryView: !window.__aids }));
    Element.prototype.requestPointerLock = function () {};
  });
  if (AIDS) await page.addInitScript(() => (window.__aids = true));
  await page.goto(`http://localhost:${PORT}/?quality=${Q}&look=${look === 'real' ? 'real' : 'plain'}`);
  // Hold the picture still (as photo mode does): no render time passes, so caustics, ripples and drifting specks sit
  // the same in every run and the two looks can be compared pixel for pixel with the plain look of another build.
  await page.waitForFunction(() => window.__hw?.app?.renderer);
  await page.evaluate(() => {
    const r = window.__hw.app.renderer;
    const draw = r.render.bind(r);
    r.render = (w) => draw(w, 0);
  });
  if (title) return page;
  await page.evaluate(() => window.__seedRandom(4242));
  await page.click('#btn-new');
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

/** The creek grounds in a typical run, a female; only our steps move the sim. */
async function grounds(page) {
  await page.evaluate(() => {
    const app = window.__hw.app;
    const w = app.world;
    w.conditions.runSize = 1;
    delete w.conditions.harvestRate;
    w.fish.habitat = 'creek';
    app.debugJump(5);
  });
  // Play and freeze in one task, so no real-time frame steps the sim (the two looks draw at different speeds).
  await page.evaluate(() => {
    document.getElementById('btn-play').click();
    window.__hw.app.mode = 'menu';
  });
  await page.evaluate(() => {
    const app = window.__hw.app;
    app.world.stage.bearTimer = 1e9;
    for (const b of app.world.live('bear')) {
      b.state = 'patrol';
      b.timer = 99;
    }
    app.mode = 'menu';
  });
  await steps(page, 600);
}

async function steps(page, n) {
  for (let i = 0; i < n; i += 6) {
    await page.evaluate(() => window.__hw.step(6));
    await page.waitForTimeout(8);
  }
}

/** Hold the camera at a point, looking at another. */
async function camera(page, pos, at) {
  await page.evaluate(
    ([p, a]) => {
      const app = window.__hw.app;
      app.mode = 'menu';
      const r = app.renderer;
      r.updateCamera = () => {
        r.camera.position.set(p[0], p[1], p[2]);
        r.camera.lookAt(a[0], a[1], a[2]);
      };
    },
    [pos, at],
  );
}

async function snap(page, name) {
  await page.evaluate(() => {
    // The water's clock is shared by every water shader; the title screen leaves it at its own (wall-clock) time.
    const u = window.__hw.app.renderer.surfaceMat?.uniforms?.uTime;
    if (u) u.value = 40;
    if (!window.__aids) document.getElementById('hud').style.visibility = 'hidden';
    for (const el of document.querySelectorAll('#captions, .caption, #guide, #hud-captions, #toast, #journal-chip')) el.style.visibility = 'hidden';
  });
  // Textures load asynchronously: let them arrive and a few frames draw.
  await page.waitForTimeout(1800);
  writeFileSync(`${OUT}/${name}.png`, await page.screenshot());
  console.log('shot', name);
}

const pictures = ONLY && CREEK.some(want);
for (const look of pictures ? LOOKS : []) {
  const suffix = look === 'real' ? 'after' : 'before';
  const page = await boot(look);
  await grounds(page);
  // Freeze the water's clock, so caustics and ripples sit the same in both looks.
  const info = await page.evaluate(() => {
    const w = window.__hw.app.world;
    const patches = w.live('gravelPatch').map((p) => [p.pos.x, p.pos.z, p.radius]);
    const cover = w.live('cover').map((c) => [c.pos.x, c.pos.y, c.pos.z, c.size?.x ?? 0, c.size?.z ?? 0]);
    return { patches, cover, quality: window.__hw.app.graphics.describe() };
  });
  console.log(look, JSON.stringify(info));
  const g = info.patches.sort((a, b) => a[0] - b[0])[Math.floor(info.patches.length / 2)] ?? [20, 0, 1.5];

  if (want('wide')) {
    await camera(page, [-3, -0.9, -2], [22, -2.2, 0.5]);
    await snap(page, `look-creek-wide-${suffix}`);
  }
  if (want('close')) {
    // The player's female over a gravel patch, seen side-on and a little above.
    await page.evaluate(([x, z]) => {
      const w = window.__hw.app.world;
      w.body.pos = { x, y: w.arena.floor(x, z) + 0.45, z };
      w.body.vel = { x: 0, y: 0, z: 0 };
      w.body.yaw = 0;
      w.body.pitch = 0;
    }, [g[0], g[1]]);
    await steps(page, 6);
    await camera(page, [g[0] + 0.35, -1.3, g[1] - 1.85], [g[0] + 0.05, -1.9, g[1]]);
    await snap(page, `look-creek-close-${suffix}`);
  }
  if (want('bank')) {
    // The undercut bank: roots and turf over the jacks' hiding spots.
    const c = info.cover[0] ?? [22, -0.6, 7, 10, 2.6];
    await camera(page, [c[0] - 4.5, -1.5, c[2] - 6.5], [c[0] - 0.5, -1.0, c[2] - 0.5]);
    await snap(page, `look-creek-bank-${suffix}`);
  }
  if (want('bear')) {
    // The bear on the gravel bar lunging into the shallows (held mid-strike: no sim steps), seen from under the water.
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      const b = w.live('bear')[0];
      w.stage.bearSide = -1;
      b.pos = { x: 18, y: 0.8, z: -8.6 };
      b.home = { x: 18, y: 0, z: -7.2 };
      b.state = 'strike';
      b.timer = 0.15;
      b.vel = { x: 0, y: 0, z: 0 };
    });
    await camera(page, [15.2, -0.7, -6.9], [18, 0.1, -8.4]);
    await snap(page, `look-creek-bear-${suffix}`);
  }
  console.log(look, 'textures fetched:', page.fetched.length ? page.fetched.join(', ') : 'none');
  await page.close();
}
const sceneNames = [...SCENES.map((s) => s.name), 'dry'];
const wanted = sceneNames.filter((n) => (ONLY ? ONLY.includes(n) : true));
if (wanted.length) {
  for (const look of LOOKS) {
    const suffix = look === 'real' ? 'after' : 'before';
    const prefix = AIDS ? 'look-aids-' : 'look-';
    const stages = SCENES.filter((s) => wanted.includes(s.name));
    if (stages.length) {
      const page = await boot(look);
      for (const sc of stages) {
        await stageScene(page, sc);
        await snap(page, `${prefix}${sc.name}-${suffix}`);
        await page.evaluate(() => (window.__hw.app.mode = 'menu'));
      }
      console.log(look, 'textures fetched:', page.fetched.length ? [...new Set(page.fetched)].join(', ') : 'none');
      await page.close();
    }
    if (wanted.includes('dry')) {
      const page = await boot(look, true);
      await dryScene(page);
      await snap(page, `${prefix}dry-${suffix}`);
      console.log(look, 'dry textures fetched:', page.fetched.length ? [...new Set(page.fetched)].join(', ') : 'none');
      await page.close();
    }
  }
}
await browser.close();

// The overview sheet: every pair, before on the left and after on the right, one row per place.
if (process.env.SHEET === '1') {
  const { execFileSync } = await import('node:child_process');
  const py = `
import sys, os
from PIL import Image, ImageDraw
out, names = sys.argv[1], sys.argv[2].split(',')
W, H = 640, 360
rows = [n for n in names if os.path.exists(f'{out}/look-{n}-before.png') and os.path.exists(f'{out}/look-{n}-after.png')]
sheet = Image.new('RGB', (W * 2 + 24, len(rows) * (H + 8) + 8), (16, 18, 20))
d = ImageDraw.Draw(sheet)
for i, n in enumerate(rows):
    for j, k in enumerate(['before', 'after']):
        im = Image.open(f'{out}/look-{n}-{k}.png').convert('RGB').resize((W, H), Image.LANCZOS)
        sheet.paste(im, (8 + j * (W + 8), 8 + i * (H + 8)))
        d.text((16 + j * (W + 8), 14 + i * (H + 8)), f'{n} {k}', fill=(255, 255, 255))
sheet.save(f'{out}/look-all-compare.png', optimize=True)
print('sheet', len(rows), 'rows')
`;
  console.log(execFileSync('python3', ['-I', '-c', py, OUT, sceneNames.join(',')]).toString());
}
