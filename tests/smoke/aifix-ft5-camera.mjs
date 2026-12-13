// Camera buried check (AI first-timer round 5 and Wild round 5, docs/aiplay/fixes-firsttimer5.md item 2g): the play camera rig with the real scenery probe, fish pressed against banks, boulders and the
// fork's divider from the rapids to the lake. Counts frames where the camera sits under the ground or within 0.35 u of
// solid scenery in most directions (a screen of mud or rock). After a build, `npx vite preview --port 4371`, then PW_PORT=4371 node tests/smoke/aifix-ft5-camera.mjs (AIM=1: a hot threat on the bank pulls the camera's look). Not part of the smoke suite.
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => { localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true })); localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false })); HTMLElement.prototype.requestPointerLock = function () {}; });
await page.goto(`http://localhost:${process.env.PW_PORT ?? 4371}/?quality=${process.env.Q ?? 'low'}`);
await page.click('#btn-new'); await page.click('[data-preset="quick"]'); await page.click('#btn-setup-next'); await page.click('#btn-accept-name');
await page.evaluate(() => window.__hw.app.debugJump(4)); await page.click('#btn-play'); await page.waitForTimeout(800);
const out = await page.evaluate((AIM) => {
  const w = window.__hw.app.world; const R = window.__hw.app.renderer;
  const Rig = R.rig.constructor;
  const hm = w.stage.homeMouth; const side = w.stage.homeSide; const probe = R.cameraProbe(w);
  const dirs = [];
  for (const [a, b] of [[0, 0], [0.5, 0], [1, 0], [1.5, 0], [0, 0.7], [0.5, 0.7], [1, 0.7], [1.5, 0.7], [0, -0.7], [0.5, -0.7], [1, -0.7], [1.5, -0.7], [0, 1.5], [0, -1.5]]) {
    const t = a * Math.PI; dirs.push({ x: Math.cos(t) * Math.cos(b), y: Math.sin(b), z: Math.sin(t) * Math.cos(b) });
  }
  for (const d of [...dirs]) dirs.push({ x: -d.x, y: d.y, z: -d.z });
  const NEAR = Number(0.9);
  const screenBlocked = (c, look) => {
    // A 5x5 grid of rays across the view (about 60 by 35 degrees) round the look direction.
    const yaw = Math.atan2(look.z - c.z, look.x - c.x);
    const pitch = Math.atan2(look.y - c.y, Math.hypot(look.x - c.x, look.z - c.z));
    let n = 0; let all = 0;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const a = yaw + i * 0.26; const b = pitch + j * 0.15;
      const d = { x: Math.cos(a) * Math.cos(b), y: Math.sin(b), z: Math.sin(a) * Math.cos(b) };
      all++;
      let hit = probe.rayHit ? probe.rayHit(c, d, NEAR) < NEAR : false;
      for (let k = 1; k <= 6 && !hit; k++) { const t = (k / 6) * NEAR; const px = c.x + d.x * t, py = c.y + d.y * t, pz = c.z + d.z * t; if (py < probe.ground(px, pz) || inWall(px, pz)) hit = true; }
      if (hit) n++;
    }
    return n / all;
  };
  const buried = (c) => {
    if (c.y < probe.ground(c.x, c.z) + 0.05) return 'ground';
    if (probe.walls?.some((q) => c.x >= q.min.x && c.x <= q.max.x && c.z >= q.min.z && c.z <= q.max.z && c.y <= q.max.y)) return 'wall';
    let n = 0;
    for (const d of dirs) if (probe.rayHit && probe.rayHit(c, d, 0.35) < 0.35) n++;
    return n >= 8 ? 'rock' : '';
  };
  const inWall = (x, z) => probe.walls?.some((q) => x >= q.min.x - 0.3 && x <= q.max.x + 0.3 && z >= q.min.z - 0.3 && z <= q.max.z + 0.3);
  const res = { gsample: [probe.ground(150, hm), w.arena.floor(150, hm), probe.ground(200, hm + side * 3.5), w.arena.floor(200, hm + side * 3.5)], frames: 0, ground: 0, wall: 0, rock: 0, runs: 0, runsBad: 0, where: {} };
  for (let x = 128; x <= 252; x += 2) for (const zr of [-6.4, -4, 0, 4, 6.4]) for (let k = 0; k < 6; k++) {
    const z = (x > 175 ? hm + side * 3.5 : hm) + (x > 175 ? zr * 0.45 : zr);
    const floor = w.arena.floor(x, z);
    if (inWall(x, z) || floor > -0.9 || probe.ground(x, z) > Math.max(floor + 0.5, -0.8) - 0.3) { res.skipped = (res.skipped ?? 0) + 1; continue; }
    const yaw = (k / 6) * Math.PI * 2;
    const rig = new Rig();
    const f = { pos: { x, y: Math.max(floor + 0.5, -0.8), z }, vel: { x: 0, y: 0, z: 0 }, yaw, pitch: 0, scale: 1 };
    const turn = (k % 2 ? 1 : -1) * 0.7;
    let bad = 0;
    for (let i = 0; i < 150; i++) {
      f.yaw += turn / 60;
      const nx = f.pos.x + Math.cos(f.yaw) * 1.4 / 30; const nz = f.pos.z + Math.sin(f.yaw) * 1.4 / 30;
      if (!inWall(nx, nz) && w.arena.floor(nx, nz) < -0.9 && probe.ground(nx, nz) < Math.max(w.arena.floor(nx, nz) + 0.5, Math.min(-0.8, f.pos.y)) - 0.3) { f.pos.x = nx; f.pos.z = nz; f.pos.y = Math.max(w.arena.floor(nx, nz) + 0.5, Math.min(-0.8, f.pos.y)); }
      f.vel = { x: Math.cos(f.yaw) * 1.4, y: 0, z: Math.sin(f.yaw) * 1.4 };
      const bankZ = (f.pos.x > 175 ? hm + side * 3.5 : hm) + (k % 3 === 0 ? 7.5 : k % 3 === 1 ? -7.5 : 0) * (f.pos.x > 175 ? 0.5 : 1);
      rig.update(f, 1 / 30, probe, false, AIM ? { threat: { x: f.pos.x + 4, y: 0.6, z: bankZ }, threatWeight: 1, side: AIM === "side" ? 0.6 : 0 } : {});
      if (i > 20) { res.frames++; const sb = screenBlocked(rig.pos, f.pos); if (sb >= 0.5) { res.half = (res.half ?? 0) + 1; const key = `${Math.round(f.pos.x / 10) * 10}`; res.halfWhere = res.halfWhere ?? {}; res.halfWhere[key] = (res.halfWhere[key] ?? 0) + 1; if ((res.hs ??= []).length < 10 && Math.random() < 0.02) res.hs.push({ sb, fish: [f.pos.x, f.pos.y, f.pos.z].map((v) => +v.toFixed(2)), cam: [rig.pos.x, rig.pos.y, rig.pos.z].map((v) => +v.toFixed(2)), d: +Math.hypot(rig.pos.x - f.pos.x, rig.pos.y - f.pos.y, rig.pos.z - f.pos.z).toFixed(2) }); } const b = buried(rig.pos); if (b) { res[b]++; bad++;  const key = `${Math.round(f.pos.x / 10) * 10}`; res.where[key] = (res.where[key] ?? 0) + 1; } }
    }
    res.runs++; if (bad) res.runsBad++;
  }
  return res;
}, process.env.AIM ?? "");
console.log(JSON.stringify(out));
await browser.close();
