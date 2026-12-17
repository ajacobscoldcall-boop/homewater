// Before-and-after screenshots for the sea and the marks' words after the ninth AI playtests (docs/aiplay/fixes-sea9.md):
// the food mark at sea (where to meet a bite, and "stop and wait" once there) with a crop of the patch's rose glow (scene
// feed: feed, feed-wait, feed-ate, glow), edge arrows with the camera held looking down as it did in the playtests (scene
// down: down, pile), and a second orca's warning (orca). Not part of the smoke suite. Usage: after
// a build, serve this build and the build before the fixes (`npx vite preview --port 4731`, the old build's dist on
// 4730), then
//   BEFORE=4730 AFTER=4731 node tests/smoke/aifix-sea9-shots.mjs [outDir]
// Saved as <prefix>-<scene>-before.png and -after.png; what the marks said (words, place, the arrow's direction) is
// printed. ONLY=<comma list of scene names> runs some. Q=low|medium|high (default medium, as the first-timer played).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'tests/smoke/screenshots/aifix-sea9';
const Q = process.env.Q ?? 'medium';
const PREFIX = process.env.PREFIX ?? 'aifix-sea9';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const BUILDS = [
  ['before', process.env.BEFORE ?? '4730'],
  ['after', process.env.AFTER ?? '4731'],
];
mkdirSync(OUT, { recursive: true });
const want = (name) => !ONLY || ONLY.has(name);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

for (const [which, port] of BUILDS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true, contentSeen: true }));
    localStorage.setItem('homewater.access', JSON.stringify({ cinematics: false }));
    Element.prototype.requestPointerLock = function () {};
    let s = 12345;
    Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  });
  await page.goto(`http://localhost:${port}/?quality=${Q}`);
  await page.click('#btn-new');
  await page.click('[data-preset="quick"]');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
  await page.waitForFunction(() => window.__hw.app.world, null, { timeout: 60000 });

  /** The marks as drawn: words, place and the way the arrow points (0° right, 90° down). */
  const marks = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('#threats .threat')].map((el) => {
        const a = el.querySelector('.arrow');
        const r = el.getBoundingClientRect();
        const t = a ? getComputedStyle(a).transform : '';
        const m = t.match(/matrix\(([^,]+), ([^,]+)/);
        const rot = m ? Math.round((Math.atan2(Number(m[2]), Number(m[1])) * 180) / Math.PI) : null;
        const off = el.classList.contains('off');
        return { label: el.querySelector('span')?.innerText.replace(/\s+/g, ' ') ?? '', x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), deg: off && rot !== null ? rot - 90 : null };
      }),
    );
  const say = (ms) => ms.map((m) => `"${m.label}" @${m.x},${m.y}${m.deg === null ? '' : ` arrow ${m.deg}°`}`).join('\n  ');
  const caption = () => page.evaluate(() => document.getElementById('hud-captions')?.innerText.replace(/\s+/g, ' ') ?? '');

  async function snap(name, info = '') {
    await page.waitForTimeout(250);
    writeFileSync(`${OUT}/${PREFIX}-${name}-${which}.png`, await page.screenshot());
    const ms = await marks();
    console.log(`${which} ${name}: ${info}\n  caption: ${await caption()}\n  ${say(ms)}`);
    return ms;
  }

  async function toSea() {
    await page.evaluate(() => {
      clearInterval(window.__hold);
      window.__hw.app.debugJump(3);
    });
    if (await page.locator('#btn-play').isVisible().catch(() => false)) await page.click('#btn-play');
    await page.waitForFunction(() => window.__hw.app.world?.stageId === 'ocean' && window.__hw.app.mode === 'playing', null, { timeout: 30000 });
    // The season's hunters held off, so the shots are of the food and the marks.
    await page.evaluate(() => {
      window.__hold = setInterval(() => {
        const w = window.__hw.app.world;
        if (!w || window.__huntersOn) return;
        for (const e of w.entities) if (['seal', 'orca', 'shark'].includes(e.kind) && e.state !== 'pass') e.alive = false;
      }, 30);
    });
    await page.waitForFunction(() => window.__hw.app.world.summary && document.querySelector('#hud-captions') !== null, null, { timeout: 30000 });
    await page.waitForTimeout(2500);
  }

  /** The fish placed beside the season's thick patch (or thin), facing it. */
  async function atPatch(rich, dist, dy = 0, yawOff = 0) {
    await page.evaluate(
      ([rich, dist, dy, yawOff]) => {
        const w = window.__hw.app.world;
        const ps = w.entities.filter((e) => e.alive && e.kind === 'herring' && e.home).map((e) => e.home);
        const uniq = [...new Set(ps)];
        uniq.sort((a, b) => ps.filter((p) => p === b).length - ps.filter((p) => p === a).length);
        const c = rich ? uniq[0] : (uniq[1] ?? uniq[0]);
        const b = w.body;
        b.pos = { x: c.x - dist, y: c.y + dy, z: c.z };
        b.vel = { x: 0, y: 0, z: 0 };
        b.yaw = yawOff;
        b.pitch = 0;
      },
      [rich, dist, dy, yawOff],
    );
  }

  // ---------------------------------------------------------------- the food mark at sea
  if (want('feed')) {
    await toSea();
    await atPatch(true, 7);
    await page.waitForTimeout(1600);
    await snap('feed', 'beside the thick patch, the guide asking to feed');
    // The patch's rose glow, cut off along a straight top edge before (the first-timer's turn 513).
    writeFileSync(`${OUT}/${PREFIX}-glow-${which}.png`, await page.screenshot({ clip: { x: 360, y: 150, width: 380, height: 300 } }));
    if (which === 'after') {
      // Swim to the place the mark gives, as a player would, and shoot "wait here".
      const ok = await page.evaluate(async () => {
        const hud = window.__hw.app.playHud;
        const w = window.__hw.app.world;
        for (let i = 0; i < 300; i++) {
          const m = hud.seaFood.find((f) => f.label === 'food');
          if (m?.wait) return true;
          if (m) {
            const b = w.body;
            const dx = m.x - b.pos.x;
            const dz = m.z - b.pos.z;
            b.yaw = Math.atan2(dz, dx);
            const d = Math.hypot(dx, dz, m.y - b.pos.y);
            const k = Math.min(1, 0.25 / Math.max(d, 1e-3));
            b.pos = { x: b.pos.x + dx * k, y: b.pos.y + (m.y - b.pos.y) * k, z: b.pos.z + dz * k };
            b.vel = { x: (dx / Math.max(d, 1e-3)) * 2, y: 0, z: (dz / Math.max(d, 1e-3)) * 2 };
          }
          await new Promise((r) => requestAnimationFrame(r));
        }
        return false;
      });
      await snap('feed-wait', `fish at the meeting place: ${ok}`);
      // Hold still: the bite comes to the fish.
      const ate = await page.evaluate(async () => {
        const w = window.__hw.app.world;
        const from = w.summary ? 0 : 0;
        for (let i = 0; i < 240; i++) {
          w.body.vel = { x: 0, y: 0, z: 0 };
          await new Promise((r) => requestAnimationFrame(r));
          const chip = document.getElementById('hud-water')?.innerText ?? '';
          if (/eaten this season: [1-9]/.test(chip)) return chip;
        }
        return from;
      });
      await snap('feed-ate', `held still: ${ate}`);
    }
  }

  // ---------------------------------------------------------------- the camera looking down (the first-timer's T465, the
  // Wild player's picture 11): the play camera held above the fish looking down, as it was in those turns (why it looked
  // down is the camera's own fix; here the marks' words and arrows).
  async function lookDown(back) {
    await page.evaluate((back) => {
      const r = window.__hw.app.renderer;
      if (!r.__orig) r.__orig = r.updateCamera;
      r.updateCamera = function (w, dt) {
        r.__orig.call(this, w, dt);
        const b = w.body;
        const fx = Math.cos(b.yaw);
        const fz = Math.sin(b.yaw);
        // Above the fish; `back`: a little ahead of it, the picture's top toward its tail (it faces the camera's bottom).
        const k = back ? 1.2 : -1.2;
        this.camera.position.set(b.pos.x + fx * k, b.pos.y + 6, b.pos.z + fz * k);
        this.camera.up.set(back ? -fx : fx, 0, back ? -fz : fz);
        this.camera.lookAt(b.pos.x, b.pos.y, b.pos.z);
        this.camera.updateMatrixWorld();
      };
    }, back);
  }
  if (want('down')) {
    await toSea();
    await atPatch(true, 3, -2.5, 0);
    await lookDown(true);
    await page.waitForTimeout(1200);
    await snap('down', 'the camera above and ahead of the fish, looking down and back (T465)');
    await atPatch(true, 13, 0, 0.3);
    await lookDown(false);
    await page.waitForTimeout(1200);
    await snap('pile', 'the camera above and behind the fish, looking straight down (Wild picture 11)');
    await page.evaluate(() => {
      const r = window.__hw.app.renderer;
      r.updateCamera = r.__orig;
    });
  }

  // ---------------------------------------------------------------- a second orca
  if (want('orca')) {
    await toSea();
    await page.evaluate(() => {
      window.__huntersOn = true;
      const w = window.__hw.app.world;
      const b = w.body;
      // The season's own orca line has been said once already this stage (as it was for the first-timer's first orca).
      w.emitOnce('caption', 'ocean.orca');
      w.drainEvents?.();
      const o = w.spawn('orca', { x: b.pos.x + Math.cos(b.yaw + 0.5) * 22, y: b.pos.y, z: b.pos.z + Math.sin(b.yaw + 0.5) * 22 }, { radius: 3, state: 'warn', timer: 6 });
      o.vel = { x: 0, y: 0, z: 0 };
      w.emit('warning', 'orca');
    });
    await page.waitForTimeout(900);
    await snap('orca', 'a second orca warns');
    await page.evaluate(() => {
      window.__huntersOn = false;
    });
  }

  await page.close();
}
await browser.close();
