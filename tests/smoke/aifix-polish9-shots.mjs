// Screenshots for the polish after the ninth AI playtests (docs/aiplay/fixes-polish9.md): the egg's pocket caption and
// chip, the sculpin beside the alevin, the lake wait's rest chip, the lake's "this is you" ring with a Dolly Varden
// about, the warm weed shelf's way out, the smolt school round a fish holding W, the grounds' thieves' line once the
// eggs are covered and the season pass held by a bear, and the death card.
// Not part of the smoke suite. Usage: start `npx vite preview --port 4740` (after) and, for before shots, a build of the
// commit before on 4741, then
//   PW_PORT=4740 PREFIX=aifix-polish9 node tests/smoke/aifix-polish9-shots.mjs [outDir]
//   PW_PORT=4741 PREFIX=aifix-polish9-before node tests/smoke/aifix-polish9-shots.mjs [outDir]
// ONLY=pocket,sculpin,lake,ring,cool,school,grounds,death (default all). Q=low|medium|high (default low).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/polish9';
const PREFIX = process.env.PREFIX ?? 'aifix-polish9';
const BASE = `http://localhost:${process.env.PW_PORT ?? 4740}/?quality=${process.env.Q ?? 'low'}`;
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);
const want = (k) => !ONLY.length || ONLY.includes(k);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open({ guided = true } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(
    ({ guided }) => {
      localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
      localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, guidance: guided }));
      Element.prototype.requestPointerLock = function () {};
      let s = 12345;
      Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    },
    { guided },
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
    ['guide', 'threats', 'hud-captions', 'hud-water', 'hud-flow']
      .map((id) => {
        const el = document.getElementById(id);
        return el && !el.hidden && el.innerText ? `${id}: ${el.innerText.replace(/\s+/g, ' ').slice(0, 200)}` : '';
      })
      .filter(Boolean)
      .join(' | '),
  );

async function snap(page, name, info = '') {
  await page.waitForTimeout(300);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  console.log('shot', `${PREFIX}-${name}`, info, '|', await hudText(page));
}

async function jump(page, i) {
  await page.evaluate((i) => window.__hw.app.debugJump(i), i);
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForTimeout(600);
}

/** Replace the keys with a function of the world (run in the page each sim step). */
async function drive(page, src) {
  await page.evaluate((src) => {
    const app = window.__hw.app;
    // eslint-disable-next-line no-new-func
    const f = new Function('w', src);
    app.input.consume = () => ({ forward: 0, hold: false, turn: 0, rise: false, dive: false, burst: false, action: false, actionPressed: false, risePressed: false, mouseX: 0, mouseY: 0, ...f(app.world) });
  }, src);
}

const captionHas = (page, text, ms = 90000) => page.waitForFunction((t) => (document.getElementById('hud-captions')?.innerText ?? '').includes(t), text, { timeout: ms });

// ---------- the egg's pocket and the sculpin ----------
if (want('pocket') || want('sculpin')) {
  // Unguided, as the playtest's second life (T799): the guide's pocket step covers the chip.
  const page = await open({ guided: false });
  await startLife(page);
  await drive(page, 'return {}');
  // Fast-forward to the pocket's caption.
  for (let i = 0; i < 400; i++) {
    const has = await page.evaluate(() => {
      window.__hw.step(30);
      return (document.getElementById('hud-captions')?.innerText ?? '').includes('water here has stopped') || window.__hw.app.world.stage?.threats?.pocket?.phase === 'forming';
    });
    if (has) break;
  }
  await page.waitForTimeout(500);
  if (want('pocket')) await snap(page, 'pocket', 'the pocket forming round the alevin: caption and chip');
  if (want('sculpin')) {
    for (let i = 0; i < 600; i++) {
      const near = await page.evaluate(() => {
        window.__hw.step(20);
        const w = window.__hw.app.world;
        return w.live('sculpin').some((s) => s.state === 'probe' && Math.hypot(s.pos.x - w.body.pos.x, s.pos.z - w.body.pos.z) < 1.6);
      });
      if (near) break;
    }
    // Its body across the line to the alevin, as at T24: its head just past the fish, swimming away from the camera.
    await page.evaluate(() => {
      const app = window.__hw.app;
      const w = app.world;
      clearInterval(window.__hold);
      window.__hold = setInterval(() => {
        const sc = w.live('sculpin')[0];
        if (!sc) return;
        const cam = app.renderer.camera.position;
        const b = w.body.pos;
        const dx = b.x - cam.x;
        const dz = b.z - cam.z;
        const d = Math.hypot(dx, dz) || 1;
        sc.pos.x = b.x + (dx / d) * 0.6;
        sc.pos.z = b.z + (dz / d) * 0.6;
        sc.yaw = Math.atan2(dz, dx);
        sc.state = 'probe';
        sc.timer = 5;
      }, 16);
    });
    await page.waitForTimeout(2500);
    await snap(page, 'sculpin', 'the sculpin probing over the alevin, its body toward the camera');
    await page.evaluate(() => clearInterval(window.__hold));
  }
  await page.close();
}

// ---------- the lake wait: resting 3.5 u down in the warm top layer ----------
if (want('lake')) {
  const page = await open();
  await startLife(page);
  await jump(page, 4);
  await drive(page, 'return {}');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    for (const e of w.entities) if (e.kind === 'bear' || e.kind === 'lure' || e.kind === 'migrant') e.alive = false;
    w.stage.falls.passed = true;
    const L = w.stage.lake.layout;
    w.body.pos = { x: L.start + 3, y: -2, z: (L.inletZ0 + L.inletZ1) / 2 };
    w.body.yaw = 0;
  });
  await drive(page, 'return { forward: 1 }');
  await page.evaluate(() => {
    for (let i = 0; i < 40 && !window.__hw.app.world.stage.lake.entered; i++) window.__hw.step(15);
  });
  await drive(page, 'return {}');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    const L = w.stage.lake.layout;
    w.progress.fat = 0.25;
    w.body.pos = { x: L.start + 40, y: w.arena.surfaceY - 3.5, z: 0 };
    w.body.vel = { x: 0, y: 0, z: 0 };
    for (const e of w.entities) if (e.kind === 'bear' || e.kind === 'migrant') e.alive = false;
  });
  await page.waitForTimeout(2500);
  await snap(page, 'lake-shallow', 'waiting 3.5 u down, still, 25% fat');
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.body.pos.y = w.arena.surfaceY - 6;
    w.body.vel = { x: 0, y: 0, z: 0 };
  });
  await page.waitForTimeout(3500);
  await snap(page, 'lake-resting', 'down to 6 u, still');
  await page.close();
}

// ---------- the fry: the ring with a Dolly Varden about, and the warm weeds' way out ----------
if (want('ring') || want('cool')) {
  const page = await open({ guided: false });
  await startLife(page);
  await jump(page, 1);
  await drive(page, 'return {}');
  // Into the lived summer, hunters cleared, past the stage's opening pulse.
  for (let i = 0; i < 400; i++) {
    const ok = await page.evaluate(() => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (e.kind === 'trout' || e.kind === 'merganser') e.alive = false;
      window.__hw.step(30);
      return w.stage.phase === 'summer' && w.stageTime > 8;
    });
    if (ok) break;
  }
  if (want('ring')) {
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      const b = w.body.pos;
      w.spawn('trout', { x: b.x + 2.5, y: b.y - 0.3, z: b.z + 1.5 }, { radius: 0.5, state: 'patrol', timer: 99 });
    });
    await page.waitForTimeout(700);
    await snap(page, 'fry-ring', 'a Dolly Varden patrolling 3 u from the fry, past the stage start');
    await page.evaluate(() => {
      for (const e of window.__hw.app.world.entities) if (e.kind === 'trout') e.alive = false;
    });
  }
  if (want('cool')) {
    // Over the weeds by day, in warm water, a while without a bite.
    for (let i = 0; i < 400; i++) {
      const ok = await page.evaluate(() => {
        const w = window.__hw.app.world;
        for (const e of w.entities) if (e.kind === 'trout' || e.kind === 'merganser') e.alive = false;
        window.__hw.step(30);
        const c = w.stage.clock % 1;
        return w.stage.phase === 'summer' && c > 0.3 && c < 0.5;
      });
      if (ok) break;
    }
    await page.evaluate(() => {
      const w = window.__hw.app.world;
      for (const e of w.entities) if (e.kind === 'trout' || e.kind === 'merganser') e.alive = false;
      // Over the weed shelf (fry.ts WEED_EDGE -19), a little off the bed.
      const x = -24;
      w.body.pos = { x, y: w.arena.floor(x, 0) + 1.2, z: 0 };
      w.body.yaw = Math.PI;
    });
    await page.waitForFunction(() => document.getElementById('threats')?.innerText.toLowerCase().includes('cool water'), null, { timeout: 30000 }).catch(() => {});
    await snap(page, 'fry-cool', 'over the weed shelf by day, warm, no bite for a while');
  }
  await page.close();
}

// ---------- the smolt run: holding W ----------
if (want('school')) {
  const page = await open({ guided: false });
  await startLife(page);
  await jump(page, 2);
  await drive(page, 'for (const e of w.entities) if (["trout","birdShadow","seal","gull","merganser"].includes(e.kind)) e.alive = false; const b = w.body; let d = Math.atan2(-b.pos.z * 0.15, 1) - b.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return { forward: 1, turn: Math.max(-1, Math.min(1, d * 3)) };');
  await page.waitForFunction(() => window.__hw.app.world.stageTime > 20, null, { timeout: 120000 });
  const near = await page.evaluate(() => {
    const w = window.__hw.app.world;
    return w.live('smolt').filter((f) => Math.hypot(f.pos.x - w.body.pos.x, f.pos.z - w.body.pos.z) < 6).length;
  });
  await snap(page, 'school', `20 s holding W: school-mates within 6 u ${near} of 40`);
  await page.close();
}

// ---------- the grounds: covering the eggs, then guarding with a bear about ----------
if (want('grounds')) {
  const page = await open();
  await startLife(page);
  await jump(page, 5);
  await drive(
    page,
    `const s = w.stage; const b = w.body;
     const redd = w.live('redd')[0];
     const best = w.live('gravelPatch').sort((a, c) => (c.value ?? 0) - (a.value ?? 0))[0];
     const t = redd ? redd.pos : best.pos;
     const far = Math.hypot(t.x - b.pos.x, t.z - b.pos.z);
     for (const e of w.entities) if (e.kind === 'bear') e.alive = false;
     if (far > 1) { let d = Math.atan2(t.z - b.pos.z, t.x - b.pos.x) - b.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return { forward: far > 2 ? 1 : 0.5, turn: Math.max(-1, Math.min(1, d * 3)) }; }
     if (s.dig < 1 || (s.spawned && s.burial < 1)) return { action: true };
     return {};`,
  );
  await page.waitForFunction(() => (window.__hw.app.world.stage.burial ?? 0) >= 0.84, null, { timeout: 180000 });
  await page.waitForFunction(() => (window.__hw.app.world.stage.burial ?? 0) >= 1, null, { timeout: 20000 });
  await page.waitForTimeout(600);
  await snap(page, 'covered', 'the eggs just covered (the char came as the last gravel went on)');
  await drive(page, 'return {}');
  await page.waitForFunction(() => {
    const w = window.__hw.app.world;
    return w.stageTime - (w.stage.buriedAt ?? 1e9) >= w.p.get('spawn.seasonPass.after') + 0.5;
  }, null, { timeout: 60000 });
  await page.evaluate(() => {
    const w = window.__hw.app.world;
    w.spawn('bear', { x: 20, y: 0, z: 8 }, { radius: 1, state: 'stalk', timer: 30 });
  });
  await page.waitForTimeout(800);
  await snap(page, 'pass-bear', 'guarding past the pass time with a bear stalking');
  await page.close();
}

// ---------- the death card ----------
if (want('death')) {
  const page = await open({ guided: false });
  await startLife(page);
  await jump(page, 3);
  await page.evaluate(() => { window.__hw.app.world.die('orca'); window.__hw.step(1); });
  for (let i = 0; i < 40 && !(await page.evaluate(() => !!document.getElementById('death-sibling'))); i++) {
    if (await page.evaluate(() => (window.__hw.screenText() ?? '').includes('to skip'))) await page.keyboard.press('Space');
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(800);
  console.log('death screen:', JSON.stringify(await page.evaluate(() => window.__hw.screenText())));
  await snap(page, 'death', 'taken by an orca');
  await page.close();
}

await browser.close();
