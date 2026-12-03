// Bug hunt 5 (docs/bughunt5.md; not part of the smoke suite): for every mid-stage checkpoint, a sibling
// resumes there, then the game is saved, reloaded and continued there. Logs the stage card, the title's
// backdrop place, the first seconds of play (captions, status, position) and any blank frame on Continue.
// Usage: build, `npx vite preview --port 4227`, then node tests/smoke/bughunt5-resume.mjs <outDir> [stage:marker ...]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/bughunt5-resume';
const CASES = (process.argv.slice(3).length ? process.argv.slice(3) : ['1:1', '1:2', '2:1', '3:2', '3:3', '3:7', '4:1', '4:2', '4:3']).map((c) => c.split(':').map(Number));
const DIFF = process.env.DIFF ?? 'wild';
const BASE = `http://localhost:${process.env.PW_PORT ?? 4227}/?quality=${process.env.Q ?? 'low'}`;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const out = [];
const say = (s) => {
  out.push(s);
  console.log(s);
};

for (const [stage, marker] of CASES) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => say(`  PAGEERROR ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && say(`  CONSOLE ${m.text().slice(0, 200)}`));
  await page.addInitScript(() => {
    if (!localStorage.getItem('homewater.settings')) localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    // Sample the canvas after each frame the app draws (for blank frames on Continue).
    window.__frames = [];
    window.__sample = false;
    const raf = window.requestAnimationFrame.bind(window);
    const small = document.createElement('canvas');
    small.width = 16;
    small.height = 9;
    window.requestAnimationFrame = (cb) =>
      raf((t) => {
        cb(t);
        if (!window.__sample) return;
        const c = document.querySelector('canvas');
        if (!c) return;
        const g = small.getContext('2d', { willReadFrequently: true });
        g.clearRect(0, 0, 16, 9);
        g.drawImage(c, 0, 0, 16, 9);
        const d = g.getImageData(0, 0, 16, 9).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
        window.__frames.push({ t: Math.round(t), lum: Math.round(sum / (d.length / 4) / 3), mode: window.__hw?.app?.mode, world: !!window.__hw?.app?.world });
      });
  });
  await page.goto(BASE);
  await page.waitForSelector('#btn-new');
  const tap = (sel) => page.evaluate((s) => window.__hw.click(s), sel);
  await tap('#btn-new');
  await page.waitForTimeout(200);
  if (DIFF === 'wild') await page.locator('[aria-labelledby="setup-difficulty"] button.choice').nth(1).click();
  await tap('#btn-setup-next');
  await page.waitForTimeout(200);
  await tap('#btn-accept-name');
  await page.waitForTimeout(300);
  say(`== stage ${stage} marker ${marker}`);
  await page.evaluate((i) => window.__hw.app.debugJump(i), stage);
  await tap('#btn-play');
  await page.evaluate(() => window.__hw.step(30));
  await page.evaluate(
    ({ stage, marker }) => {
      const w = window.__hw.app.world;
      w.checkpoint = { stageIndex: stage, marker, progress: { ...w.progress } };
      w.die('exhaustion');
      window.__hw.step(0);
    },
    { stage, marker },
  );
  await page.waitForSelector('#btn-accept-name', { timeout: 20_000 });
  await tap('#btn-accept-name');
  await page.waitForTimeout(400);
  const card = async () => (await page.evaluate(() => document.getElementById('screen').innerText)).split('\n').filter(Boolean).slice(0, 6).join(' | ');
  say(`  sibling card: ${await card()}`);
  const play = async (label) => {
    await tap('#btn-play');
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const app = window.__hw.app;
      const w = app.world;
      const p0 = { x: w.body.pos.x, y: w.body.pos.y, z: w.body.pos.z };
      const n0 = app.messages.log.length;
      const evs = [];
      for (let i = 0; i < 6 * 60 && w.status === 'playing'; i++) {
        window.__hw.step(1);
        for (const e of w.events ?? []) evs.push(e.key);
      }
      return {
        p0,
        p1: { x: w.body.pos.x, y: w.body.pos.y, z: w.body.pos.z },
        status: w.status,
        death: w.deathCause ?? null,
        marker: w.checkpoint.marker,
        caps: app.messages.log.slice(n0).map((l) => l.id),
      };
    });
    const f = (p) => `(${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`;
    say(`  ${label}: ${f(r.p0)} -> ${f(r.p1)} status=${r.status} death=${r.death} cp=${r.marker} caps=${r.caps.join(',')}`);
    await page.screenshot({ path: `${OUT}/s${stage}m${marker}-${label}.png` });
  };
  await play('sibling');
  // Back to the stage's checkpoint state: the fish dies again so the sibling resumes, then save and reload at the card.
  await page.evaluate(
    ({ stage, marker }) => {
      const w = window.__hw.app.world;
      w.checkpoint = { stageIndex: stage, marker, progress: { ...w.progress } };
      w.die('exhaustion');
      window.__hw.step(0);
    },
    { stage, marker },
  );
  await page.waitForSelector('#btn-accept-name', { timeout: 20_000 });
  await tap('#btn-accept-name');
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForSelector('#btn-continue', { timeout: 20_000 });
  await page.waitForTimeout(1500);
  const place = await page.evaluate(() => window.__hw.app.titleView.backdrop?.place ?? null);
  say(`  title place after reload: ${place}`);
  await page.evaluate(() => {
    window.__frames = [];
    window.__sample = true;
  });
  await tap('#btn-continue');
  await page.waitForTimeout(1200);
  const frames = await page.evaluate(() => {
    window.__sample = false;
    return window.__frames;
  });
  // Several animation-frame callbacks run per frame (the app's, menu navigation's, input's); only the one after the
  // app's draw can read the canvas, so a frame is blank only if every read in it is (bug hunt 6).
  const byT = new Map();
  for (const f of frames) byT.set(f.t, Math.max(byT.get(f.t) ?? 0, f.lum));
  const dark = [...byT.values()].filter((l) => l < 3);
  say(`  continue frames: ${byT.size}, lum ${[...byT.values()].join(' ')}${dark.length ? '  !! BLANK FRAMES ' + dark.length : ''}`);
  say(`  continue card: ${await card()}`);
  await play('continued');
  await ctx.close();
}
writeFileSync(`${OUT}/log.txt`, out.join('\n'));
await browser.close();
