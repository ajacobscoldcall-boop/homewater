// Rapids camera check (AI first-timer round 2, docs/aiplay/fixes-firsttimer2.md): runs the play camera rig with the
// real scenery probe for a fish moving and turning along the rapids by both banks (824 runs of 6 s), and prints how
// often and how close the camera came to the fish. Not part of the smoke suite. Usage: after a build, start
// `npx vite preview --port 4480`, then PW_PORT=4480 node tests/smoke/aifix-ft2-camera.mjs
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => { localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true })); localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false })); HTMLElement.prototype.requestPointerLock = function () {}; });
await page.goto(`http://localhost:${process.env.PW_PORT ?? 4480}/?quality=low`);
await page.click('#btn-new'); await page.click('[data-preset="quick"]'); await page.click('#btn-setup-next'); await page.click('#btn-accept-name');
await page.evaluate(() => window.__hw.app.debugJump(4)); await page.click('#btn-play'); await page.waitForTimeout(800);
const out = await page.evaluate(() => {
  const w = window.__hw.app.world; const R = window.__hw.app.renderer;
  const Rig = R.rig.constructor;
  const hm = w.stage.homeMouth; const probe = R.cameraProbe(w);
  const ds = []; let jumps = 0; let badAll = 0; let openBad = 0; let framesAll = 0;
  for (let x = 134; x <= 156; x += 1.5) for (const zr of [-6.6, -5.5, -3, 0, 3, 5.5, 6.6]) for (let k = 0; k < 8; k++) {
    const yaw = (k / 8) * Math.PI * 2;
    const z = hm + zr; const floor = w.arena.floor(x, z);
    if (floor > -1.2) continue;
    const y = Math.max(floor + 0.5, Math.min(-0.6, (floor) / 2));
    const rig = new Rig();
    const f = { pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 }, yaw, pitch: 0, scale: 1 };
    let min = Infinity; let bad = 0; let frames = 0; let last = null;
    const turn = (k % 2 ? 1 : -1) * 0.9;
    for (let i = 0; i < 180; i++) {
      f.yaw += turn / 60;
      const nx = f.pos.x + Math.cos(f.yaw) * 1.2 / 60 - 0.6 / 60; const nz = f.pos.z + Math.sin(f.yaw) * 1.2 / 60;
      if (w.arena.floor(nx, nz) < -1.2 && Math.abs(nz - hm) < 6.7) { f.pos.x = nx; f.pos.z = nz; }
      f.vel = { x: Math.cos(f.yaw) * 1.2 - 0.6, y: 0, z: Math.sin(f.yaw) * 1.2 };
      rig.update(f, 1 / 30, probe, false, {});
      if (last && Math.hypot(rig.pos.x - last.x, rig.pos.y - last.y, rig.pos.z - last.z) > 0.6) jumps++; last = { ...rig.pos };
      if (i > 20) { const d = Math.hypot(rig.pos.x - f.pos.x, rig.pos.y - f.pos.y, rig.pos.z - f.pos.z); min = Math.min(min, d); frames++; if (d < 0.9) { bad++; let bestAny = 0; for (let a = 0; a < 12; a++) { const r = a * Math.PI / 6; const e = { x: f.pos.x + Math.cos(r) * 2.4, y: Math.min(-0.2, f.pos.y + 0.4), z: f.pos.z + Math.sin(r) * 2.4 }; bestAny = Math.max(bestAny, rig.march(f.pos, e, probe).clear); } if (bestAny > 1.5) openBad++; } }
    }
    ds.push(min); badAll += bad; framesAll += frames;
  }
  ds.sort((a, b) => a - b);
  const n = ds.length;
  return { jumps, openBad, badShare: badAll / framesAll, n, under09: ds.filter((d) => d < 0.9).length, under12: ds.filter((d) => d < 1.2).length, p05: ds[Math.floor(n * 0.05)], p10: ds[Math.floor(n * 0.1)], min: ds[0] };
});
console.log(JSON.stringify(out));
await browser.close();
