// Before-and-after shots for the return's coast after the AI first-timer playtest (docs/aiplay/fixes-return.md):
// the magnetic track ahead, the track lost (the edge hint), the gillnets face-on and edge-on, and a gillnet death beat.
// Not part of the smoke suite. Usage: start `npx vite preview --port 4352` after a build, then
//   PORT=4352 node tests/smoke/aifix-return-shots.mjs [outDir] [prefix]
// Q=low|medium|high (default low, as the playtest), ONLY=track,lost,netFace,netEdge,death,doc.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-return';
const PREFIX = process.argv[3] ?? 'aifix-return';
const Q = process.env.Q ?? 'low';
const BASE = process.env.SHOTS_URL ?? `http://localhost:${process.env.PORT ?? 4352}/?quality=${Q}`;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !ONLY || ONLY.includes(k);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open(doc = false, view = 'chase') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(([doc, view]) => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false, documentaryView: doc, cameraView: view }));
    Element.prototype.requestPointerLock = function () { return Promise.resolve(); };
    // The same lineage every run, so before and after show the same coast.
    let s = 12345;
    Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  }, [doc, view]);
  await page.goto(BASE);
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.click('[data-habitat="creek"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await page.evaluate(() => window.__hw.app.debugJump(4));
  await page.click('#btn-play');
  await page.evaluate(() => window.__hw.step(5));
  await page.waitForTimeout(1200);
  return page;
}

async function place(page, o) {
  await page.evaluate((o) => {
    const w = window.__hw.app.world;
    w.body.pos = { x: o.x, y: o.y, z: o.z };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = o.yaw ?? 0;
    w.body.pitch = 0;
    w.stage.prevX = o.x;
    w.progress.fat = 0.9;
  }, o);
}

/** Hold keys for a number of sim steps, one frame at a time (the camera follows as in play). */
async function hold(page, keys, steps) {
  for (const k of keys) await page.keyboard.down(k);
  for (let i = 0; i < steps; i += 6) {
    await page.evaluate(() => window.__hw.step(6));
    await page.waitForTimeout(40);
  }
  for (const k of keys) await page.keyboard.up(k);
}

async function snap(page, name) {
  await page.waitForTimeout(500);
  writeFileSync(`${OUT}/${PREFIX}-${name}.png`, await page.screenshot());
  const s = await page.evaluate(() => {
    const w = window.__hw.app.world;
    return { x: +w.body.pos.x.toFixed(1), y: +w.body.pos.y.toFixed(1), z: +w.body.pos.z.toFixed(1), status: w.status, mode: window.__hw.app.mode };
  });
  console.log('shot', name, JSON.stringify(s));
}

const info = async (page) =>
  page.evaluate(() => {
    const w = window.__hw.app.world;
    return {
      nets: w.live('netLine').map((n) => n.pos.x),
      gaps: w.live('netGap').map((g) => ({ x: g.pos.x, z: +g.pos.z.toFixed(1), r: g.radius })),
      start: { x: w.body.pos.x, z: +w.body.pos.z.toFixed(1) },
    };
  });

if (want('track') || want('lost')) {
  const page = await open();
  console.log(JSON.stringify(await info(page)));
  if (want('track')) {
    await hold(page, ['w'], 150);
    await snap(page, 'track');
  }
  if (want('lost')) {
    // Turn well off the track and swim on: the glows are gone.
    await hold(page, ['w', 'a'], 70);
    await hold(page, ['w'], 260);
    await snap(page, 'lost');
  }
  await page.close();
}

if (want('netFace') || want('netEdge') || want('along') || want('death') || want('approach') || want('headon')) {
  const page = await open();
  const i = await info(page);
  const x0 = Math.min(...i.nets);
  const gaps = i.gaps.filter((g) => Math.abs(g.x - x0) < 0.5).sort((a, b) => a.z - b.z);
  // A z on the net well away from any gap.
  let zNet = 0;
  for (let z = -30; z <= 30; z += 1) if (gaps.every((g) => Math.abs(g.z - z) > g.r + 6)) { zNet = z; break; }
  if (want('approach')) {
    // Coming in along the track toward the first line, from far off to close: how the net and its gaps read.
    let k = 0;
    for (const d of [30, 20, 12]) {
      await page.evaluate(([x, x0]) => {
        const w = window.__hw.app.world;
        // On the track, heading along it (return.ts trackZ through the sim's own function is not reachable here: use
        // the gap nearest the track, which return.ts places there).
        const g = w.live('netGap').filter((g) => Math.abs(g.pos.x - x0) < 0.5)[0];
        w.body.pos = { x, y: -3, z: g.pos.z + 2.5 };
        w.body.vel = { x: 0, y: 0, z: 0 };
        w.body.yaw = 0;
        w.body.pitch = 0;
        w.stage.prevX = x;
      }, [x0 - d, x0]);
      await hold(page, ['w'], 30);
      await snap(page, `approach-${k++}`);
    }
  }
  if (want('netFace')) {
    await place(page, { x: x0 - 12, y: -3, z: gaps[0]?.z ?? 0, yaw: 0 });
    await hold(page, ['w'], 40);
    await snap(page, 'net-face');
  }
  if (want('netEdge')) {
    // Swimming along the net line a little seaward of it, as a fish turned away from the mesh would.
    await place(page, { x: x0 - 1.8, y: -2.5, z: zNet - 14, yaw: Math.PI / 2 - 0.12 });
    await hold(page, ['w'], 60);
    await snap(page, 'net-edge');
  }
  if (want('along')) {
    // Swimming right beside the net, along it, on either side and either way: the camera lies close to the net's plane.
    let k = 0;
    for (const dx of [-0.5, 0.5, -0.15]) for (const yaw of [Math.PI / 2, -Math.PI / 2]) {
      await place(page, { x: x0 + dx, y: -0.8, z: zNet - 8 * Math.sign(yaw), yaw });
      await hold(page, ['w'], 70);
      await snap(page, `along-${k++}`);
    }
  }
  if (want('headon')) {
    // Head-on into the mesh near the surface, twice (Field guide's first touch frees the fish): the death beat.
    for (let k = 0; k < 2; k++) {
      await place(page, { x: x0 - 2.5, y: -0.7, z: zNet, yaw: 0 });
      await hold(page, ['w'], 60);
    }
    for (let k = 0; k < 2; k++) await snap(page, `headon-${k}`);
  }
  if (want('death')) {
    // Swimming nearly along the net and drifting into it, near the surface: the camera behind lies almost in the
    // net's plane (the playtest's white wedge, aiplay-firsttimer-13).
    await place(page, { x: x0 - 0.7, y: -0.6, z: zNet - 6, yaw: Math.PI / 2 - 0.22 });
    await hold(page, ['w'], 150);
    for (let k = 0; k < 3; k++) await snap(page, `death-${k}`);
  }
  await page.close();
}

if (want('wedge')) {
  // The high view (V; it carries over from earlier stages) right behind a fish swimming along a net, in its plane: the
  // camera looks along the mesh edge-on (the playtest's white wedge, aiplay-firsttimer-13).
  const page = await open(false, 'high');
  const i = await info(page);
  const x0 = Math.min(...i.nets);
  const gaps = i.gaps.filter((g) => Math.abs(g.x - x0) < 0.5);
  let zNet = 0;
  for (let z = -30; z <= 30; z += 1) if (gaps.every((g) => Math.abs(g.z - z) > g.r + 12)) { zNet = z; break; }
  let k = 0;
  for (const dx of [-0.08, -0.3]) {
    await place(page, { x: x0 + dx, y: -0.5, z: zNet - 6, yaw: Math.PI / 2 });
    await hold(page, ['w'], 40);
    await snap(page, `wedge-${k++}`);
  }
  await page.close();
}

if (want('plane')) {
  // The camera put by hand almost in a net's plane, looking along it (the worst case for the playtest's white wedge).
  const page = await open();
  const i = await info(page);
  const x0 = Math.min(...i.nets);
  let k = 0;
  for (const [eps, dy] of [[0.03, 0.05], [0.12, -0.4], [0.4, 0.2]]) {
    await page.evaluate(([x0, eps, dy]) => {
      const r = window.__hw.app.renderer;
      const w = window.__hw.app.world;
      w.body.pos = { x: x0 - 3, y: -3, z: -30 };
      w.stage.prevX = x0 - 3;
      r.updateCamera = function () {
        this.camera.position.set(x0 + eps, -1.2 + dy, -4);
        this.camera.lookAt(x0 - 0.15, -1.4, 8);
      };
    }, [x0, eps, dy]);
    await page.waitForTimeout(600);
    await snap(page, `plane-${k++}`);
  }
  await page.close();
}

if (want('doc')) {
  const page = await open(true);
  await hold(page, ['w', 'a'], 70);
  await hold(page, ['w'], 260);
  await snap(page, 'lost-doc');
  await page.close();
}
await browser.close();
