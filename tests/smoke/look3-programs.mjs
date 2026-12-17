// The natural look's shader programs, compared between two builds (docs/look3.md). Not part of the smoke suite.
// Some review scenes are never byte-identical between two runs of the same build (marine snow, bubbles and kelp move
// in real time), so for them a picture can't show that nothing changed. This loads each look3 scene in the natural look
// (or on Medium/Low) in both builds and compares the source of every shader program the renderer compiled: the same
// programs fed the same geometry and uniforms draw the same pixels. Which programs are compiled when the scene is read
// depends a little on timing (the title backdrop's warming, a seal's arriving), so each build's scene is loaded RUNS times (2) and
// the union compared: a program whose source changed shows on both sides.
//   BEFORE=4641 AFTER=4640 [Q=high|medium|low] [LOOK=plain|real] node tests/smoke/look3-programs.mjs
import { createHash } from 'node:crypto';
import { chromium } from '@playwright/test';
import { LOOK3_SCENES, stageScene } from './lookScenes.mjs';

const BEFORE = process.env.BEFORE ?? 4641;
const AFTER = process.env.AFTER ?? 4640;
const Q = process.env.Q ?? 'high';
const LOOK = process.env.LOOK === 'real' ? 'real' : 'plain';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const RUNS = Number(process.env.RUNS ?? 2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function programs(port, sc) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    let seed = 20261216;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'documentary', volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
    Element.prototype.requestPointerLock = function () {};
  });
  await page.goto(`http://localhost:${port}/?quality=${Q}&look=${LOOK}`);
  await page.waitForFunction(() => window.__hw?.app?.renderer);
  // The title backdrop warms its shaders a few a frame: let it finish, so both builds start play with the same programs.
  await page.waitForFunction(() => window.__hw.app.titleView.backdrop.active && window.__hw.app.titleView.backdrop.draws > 0, null, { timeout: 120_000 });
  await page.waitForTimeout(1500);
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.evaluate(() => document.getElementById('btn-setup-next').click());
  await page.waitForSelector('#btn-accept-name');
  await page.evaluate(() => document.getElementById('btn-accept-name').click());
  await stageScene(page, sc);
  await page.waitForTimeout(1500);
  const srcs = await page.evaluate(() => {
    const r = window.__hw.app.renderer.renderer;
    const gl = r.getContext();
    return r.info.programs.map((p) => gl.getAttachedShaders(p.program).map((s) => gl.getShaderSource(s)).join('\n----\n'));
  });
  await page.close();
  return new Set(srcs.map((s) => createHash('sha1').update(s).digest('hex')));
}

let same = 0;
const scenes = LOOK3_SCENES.filter((s) => !ONLY || ONLY.includes(s.name));
for (const sc of scenes) {
  const a = new Set();
  const b = new Set();
  for (let k = 0; k < RUNS; k++) {
    for (const h of await programs(BEFORE, sc)) a.add(h);
    for (const h of await programs(AFTER, sc)) b.add(h);
  }
  const onlyA = [...a].filter((h) => !b.has(h));
  const onlyB = [...b].filter((h) => !a.has(h));
  const eq = onlyA.length === 0 && onlyB.length === 0;
  if (eq) same++;
  console.log(sc.name, `${a.size} programs before, ${b.size} after:`, eq ? 'identical' : `DIFFERENT (${onlyA.length} only before, ${onlyB.length} only after)`);
}
console.log(`${LOOK} ${Q}: ${same}/${scenes.length} scenes with identical programs`);
await browser.close();
