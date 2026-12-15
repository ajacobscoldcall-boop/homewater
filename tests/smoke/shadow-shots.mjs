// Before-and-after pictures of the fish shadows on the bed (src/render/fishShadows.ts). Not part of the smoke suite.
// Each scene is set up once through window.__hw (seeded lineage, sim steps, a held camera, the picture held still as
// photo mode holds it), then drawn twice in the same page: shadows off (window.__hw.fishShadows(false)) and as the
// preset has them (null), so before and after differ only by the shadows.
// Usage: npm run build, start `npx vite preview --port 4601 --strictPort`, then
//   PW_PORT=4601 node tests/smoke/shadow-shots.mjs [outDir]
// Files: shadows-<scene>-<variant>-before.png / -after.png, variant high (natural look), photo (photographic look,
// High) and medium; SHEET=1 also writes shadows-compare.png (needs python3 with Pillow). ONLY=grounds,river and
// VARIANTS=high,photo narrow the run. AIDS=1 leaves the game's aids (the "this is you" glow and ring, marks) on.
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from '@playwright/test';
import { SCENES, bootLineage, setScene } from './shadowScenes.mjs';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/shadows';
const PORT = process.env.PW_PORT ?? 4601;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const VARIANTS = (process.env.VARIANTS ?? 'high,photo,medium').split(',');
const AIDS = process.env.AIDS === '1';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function boot(variant) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console', m.text()));
  const q = variant === 'medium' ? 'medium' : variant === 'low' ? 'low' : 'high';
  await bootLineage(page, `http://localhost:${PORT}/?quality=${q}&look=${variant === 'photo' ? 'real' : 'plain'}`, { photo: variant === 'photo', aids: AIDS });
  return page;
}

async function settle(page) {
  await page.evaluate((aids) => {
    const u = window.__hw.app.renderer.surfaceMat?.uniforms?.uTime;
    if (u) u.value = 40;
    if (!aids) document.getElementById('hud').style.visibility = 'hidden';
    for (const el of document.querySelectorAll('#captions, .caption, #guide, #hud-captions, #toast, #journal-chip')) el.style.visibility = 'hidden';
  }, AIDS);
  // The stage is made behind its card and its shaders warmed before it is drawn (stagePrep.ts): wait for that.
  await page.waitForFunction(() => !window.__hw.app.stagePrep.holding && !window.__hw.app.renderer.needsBuild(window.__hw.app.world), null, { timeout: 60000 });
  await page.waitForTimeout(2500);
}

/** Shadows off or as the preset has them, a few frames to draw, then the picture. */
async function snap(page, name, on) {
  await page.evaluate((v) => window.__hw.fishShadows(v ? null : false), on);
  await page.waitForTimeout(400);
  writeFileSync(`${OUT}/${name}.png`, await page.screenshot());
  const n = await page.evaluate(() => window.__hw.app.renderer.scene.getObjectByName('fishShadows')?.count ?? -1);
  console.log('shot', name, 'shadows drawn:', n);
}

const done = [];
for (const variant of VARIANTS) {
  for (const sc of SCENES) {
    if (ONLY && !ONLY.includes(sc.name)) continue;
    const page = await boot(variant);
    try {
      await setScene(page, sc);
      await settle(page);
      await snap(page, `shadows-${sc.name}-${variant}-before`, false);
      await snap(page, `shadows-${sc.name}-${variant}-after`, true);
      done.push(`shadows-${sc.name}-${variant}`);
    } catch (e) {
      console.error(sc.name, variant, e.message);
    }
    await page.close();
  }
}
await browser.close();

if (process.env.SHEET === '1' && done.length) {
  // Before (left) and after (right), half size, one row per scene and variant.
  const py = `
import sys
from PIL import Image, ImageDraw
out, names = sys.argv[1], sys.argv[2:]
w, h = 640, 360
sheet = Image.new('RGB', (w * 2, (h + 22) * len(names)), (16, 20, 22))
d = ImageDraw.Draw(sheet)
for i, n in enumerate(names):
    y = i * (h + 22)
    d.text((6, y + 4), n.replace('shadows-', '') + '   before | after', fill=(230, 230, 230))
    for j, s in enumerate(('before', 'after')):
        im = Image.open(f'{out}/{n}-{s}.png').convert('RGB').resize((w, h), Image.LANCZOS)
        sheet.paste(im, (j * w, y + 22))
sheet.save(f'{out}/shadows-compare.png', optimize=True)
`;
  execFileSync('python3', ['-c', py, OUT, ...done], { stdio: 'inherit' });
  console.log('sheet', `${OUT}/shadows-compare.png`);
}
