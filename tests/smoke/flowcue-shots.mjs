// The flow cue beside the yolk ring (fresh look 2, item 3): shots in a later life (no Field guide steps), with the
// alevin facing away, facing into a shifting flow, in Documentary view (no cue), on a touch screen, and in a guided
// life where the guide's own facing line shows instead. Not part of the smoke suite.
// Usage: `npm run build`, start `npx vite preview --port 4290`, then
//   node tests/smoke/flowcue-shots.mjs [outDir]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/flowcue';
const Q = process.env.Q ?? 'medium';
const BASE = process.env.SHOTS_URL ?? `http://localhost:${process.env.PW_PORT ?? 4290}/?quality=${Q}`;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function boot({ guidance = false, doc = false, touch = false } = {}) {
  const ctx = touch ? await browser.newContext({ ...devices['Pixel 7 landscape'] }) : await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(
    ([g, d, t]) => {
      localStorage.setItem('homewater.settings', JSON.stringify({ gore: 'unflinching', volume: 0, muted: true, contentSeen: true }));
      localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: g, documentaryView: d, touchControls: t ? 'on' : 'off' }));
    },
    [guidance, doc, touch],
  );
  await page.goto(BASE);
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.click('#btn-play');
  // Hatch, then hold the sim still while the HUD keeps drawing.
  await page.waitForFunction(() => window.__hw.app.world?.stageId === 'egg');
  await page.evaluate(() => {
    const app = window.__hw.app;
    const w = app.world;
    for (let i = 0; i < 60 * 20 && w.stage.phase !== 'alevin'; i++) app.stepSim(1);
  });
  return page;
}

/** Face the alevin `off` rad from upstream; `shift` starts a surge warning (the flow swinging round). */
async function pose(page, off, shift) {
  await page.evaluate(
    ([o, sh]) => {
      const app = window.__hw.app;
      const w = app.world;
      const s = w.stage;
      if (sh) {
        s.targetAngle = s.currentAngle;
        s.warnLeft = 6;
      }
      w.body.yaw = Math.atan2(Math.sin(s.currentAngle + Math.PI + o), Math.cos(s.currentAngle + Math.PI + o));
      app.stepSim(1);
    },
    [off, shift],
  );
  await page.waitForTimeout(700);
}

async function grab(page, name) {
  const cue = await page.evaluate(() => {
    const el = document.getElementById('hud-flow');
    return { hidden: el?.hidden, text: el?.textContent, guide: document.getElementById('guide')?.textContent ?? null };
  });
  writeFileSync(`${OUT}/${name}.png`, await page.screenshot());
  console.log(name, JSON.stringify(cue));
}

{
  const page = await boot();
  await pose(page, 1.6, false);
  await grab(page, 'flowcue-turn');
  await pose(page, 0.1, true);
  await grab(page, 'flowcue-into');
  await pose(page, 0.1, false);
  await page.evaluate(() => (window.__hw.app.world.stage.warnLeft = 0));
  await page.waitForTimeout(2000);
  await grab(page, 'flowcue-quiet');
  await page.context().close();
}
{
  const page = await boot({ doc: true });
  await pose(page, 1.6, true);
  await grab(page, 'flowcue-documentary');
  await page.context().close();
}
{
  const page = await boot({ touch: true });
  await pose(page, 1.6, true);
  await grab(page, 'flowcue-touch');
  await page.context().close();
}
{
  const page = await boot({ guidance: true });
  await pose(page, 1.6, true);
  await grab(page, 'flowcue-guided');
  await page.context().close();
}

await browser.close();
console.log('done');
