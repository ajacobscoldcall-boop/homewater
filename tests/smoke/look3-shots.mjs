// Before-and-after pictures of the photographic look's third round (docs/look3.md): the salmon's skin, the hunters'
// coats and the crowd's and schools' sheen. Not part of the smoke suite. The same seeded lineage, sim steps and camera
// are drawn by two builds: the build before (BEFORE port) and this one (AFTER port), both with
// ?quality=high&look=real, so the pair shows only this round's change. LOOK=plain draws both with the natural look
// and compares them byte for byte (they must be identical); Q=medium|low draws another preset (natural there).
// Usage: build the commit before into another folder and preview each build, e.g.
//   npx vite preview --port 4641 --strictPort --outDir <old>/dist & npx vite preview --port 4640 --strictPort &
//   BEFORE=4641 AFTER=4640 SHEET=1 node tests/smoke/look3-shots.mjs docs/gallery
// SIDES=after draws only one side; ONLY=fry,sea,… runs just those scenes. Files: look3-<scene>-before.png / -after.png,
// and with SHEET=1 look3-compare.png.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { LOOK3_SCENES as SCENES, stageScene } from './lookScenes.mjs';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/look3';
const BEFORE = process.env.BEFORE ?? 4641;
const AFTER = process.env.AFTER ?? 4640;
const Q = process.env.Q ?? 'high';
const LOOK = process.env.LOOK === 'plain' ? 'plain' : 'real';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
mkdirSync(OUT, { recursive: true });

const names = SCENES.map((s) => s.name).filter((n) => !ONLY || ONLY.includes(n));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function boot(port) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console', m.text()));
  const fetched = [];
  page.on('request', (r) => r.url().includes('/textures/') && fetched.push(r.url().split('/').pop()));
  page.fetched = fetched;
  await page.addInitScript(() => {
    let seed = 20261216;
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
    for (const el of document.querySelectorAll('#captions, .caption, #guide, #hud-captions, #toast, #journal-chip, #vignette, #edge-shadow, #edge-pull, #way-glow')) el.style.visibility = 'hidden';
  });
  await page.waitForTimeout(2500);
  writeFileSync(`${OUT}/${file}`, await page.screenshot());
  console.log('shot', file);
}

const tag = (LOOK === 'plain' ? 'plain-' : '') + (Q !== 'high' ? `${Q}-` : '');
const SIDES = (process.env.SIDES ?? 'before,after').split(',');
for (const [port, suffix] of [
  [BEFORE, 'before'],
  [AFTER, 'after'],
].filter(([, s]) => SIDES.includes(s))) {
  // A fresh page per scene: a scene that freezes the sim (the bear) must not hold the next.
  for (const sc of SCENES.filter((s) => names.includes(s.name))) {
    const page = await boot(port);
    await stageScene(page, sc);
    await snap(page, `look3-${tag}${sc.name}-${suffix}.png`);
    console.log(suffix, sc.name, 'textures:', [...new Set(page.fetched)].join(', ') || 'none');
    await page.close();
  }
}
await browser.close();

if (LOOK === 'plain' || Q !== 'high') {
  // The natural look (and Low and Medium) must not change at all: compare each pair byte for byte.
  let same = 0;
  for (const n of names) {
    const a = readFileSync(`${OUT}/look3-${tag}${n}-before.png`);
    const b = readFileSync(`${OUT}/look3-${tag}${n}-after.png`);
    const eq = a.equals(b);
    if (eq) same++;
    console.log(n, eq ? 'identical' : 'DIFFERENT');
  }
  console.log(`${tag || 'high-'}: ${same}/${names.length} identical`);
}

if (process.env.SHEET === '1' && LOOK === 'real' && Q === 'high') {
  const { execFileSync } = await import('node:child_process');
  const py = `
import sys, os
from PIL import Image, ImageDraw
out, names = sys.argv[1], sys.argv[2].split(',')
W, H = 640, 360
rows = [n for n in names if os.path.exists(f'{out}/look3-{n}-before.png') and os.path.exists(f'{out}/look3-{n}-after.png')]
sheet = Image.new('RGB', (W * 2 + 24, len(rows) * (H + 8) + 8), (16, 18, 20))
d = ImageDraw.Draw(sheet)
for i, n in enumerate(rows):
    for j, k in enumerate(['before', 'after']):
        im = Image.open(f'{out}/look3-{n}-{k}.png').convert('RGB').resize((W, H), Image.LANCZOS)
        sheet.paste(im, (8 + j * (W + 8), 8 + i * (H + 8)))
        d.text((16 + j * (W + 8), 14 + i * (H + 8)), f'{n} {k}', fill=(255, 255, 255))
sheet.save(f'{out}/look3-compare.png', optimize=True)
print('sheet', len(rows), 'rows')
`;
  console.log(execFileSync('python3', ['-I', '-c', py, OUT, names.join(',')]).toString());
}
