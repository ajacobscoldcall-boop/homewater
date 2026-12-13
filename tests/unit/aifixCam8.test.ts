/**
 * Camera round 8 (docs/aiplay/fixes-camera8.md): in the home river the play camera never swings ahead of the fish,
 * never looks straight down at the pool, and keeps the fish in the picture. Render only.
 */
import { describe, expect, it } from 'vitest';
import { CameraRig, type CameraProbe } from '../../src/render/cameraRig';
import { CAMERA } from '../../src/render/cameraConfig';
import { climbFalls, emptyTally, hugRapids, playlogPaths, replayPath, turnInPool } from './cameraScenes';
import { breathe } from './helpers';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

describe('camera round 8: the swing aside stops beside the fish', () => {
  it('boxed in behind and at both sides, with open water only ahead, the camera stays behind or beside the fish', () => {
    // A fish heading +x in a narrow slot: rock right behind and close on both sides, open water ahead.
    const probe: CameraProbe = {
      surfaceY: 0,
      ground: () => -6,
      walls: [
        { min: { x: -4, y: -10, z: -4 }, max: { x: -0.7, y: 2, z: 4 } },
        { min: { x: -0.7, y: -10, z: 0.9 }, max: { x: 1.5, y: 2, z: 4 } },
        { min: { x: -0.7, y: -10, z: -4 }, max: { x: 1.5, y: 2, z: -0.9 } },
      ],
    };
    for (const view of ['chase', 'high'] as const) {
      const rig = new CameraRig();
      rig.view = view;
      const f = { pos: { x: 0, y: -3, z: 0 }, vel: { x: 0.5, y: 0, z: 0 }, yaw: 0, pitch: 0, scale: 1 };
      let worst = Math.PI;
      for (let i = 0; i < 120; i++) {
        rig.update(f, 1 / 30, probe, false, {});
        const a = Math.abs(wrap(Math.atan2(rig.pos.z - f.pos.z, rig.pos.x - f.pos.x) - f.yaw));
        if (Math.hypot(rig.pos.x - f.pos.x, rig.pos.z - f.pos.z) > 0.3) worst = Math.min(worst, a);
      }
      // Never further round than maxOff off the tail: at least pi - maxOff from the heading.
      expect(worst).toBeGreaterThanOrEqual(Math.PI - CAMERA.dodge.maxOff - 0.02);
    }
  });

  it('turning circles, the boom with its lag on the turn stays within maxOff of the tail', () => {
    const probe: CameraProbe = { surfaceY: 0, ground: () => -6, walls: [{ min: { x: -40, y: -10, z: 1.6 }, max: { x: 40, y: 2, z: 9 } }] };
    const rig = new CameraRig();
    const f = { pos: { x: 0, y: -3, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, scale: 1 };
    let worst = Math.PI;
    for (let i = 0; i < 300; i++) {
      f.yaw += 2.4 / 30;
      f.vel = { x: Math.cos(f.yaw), y: 0, z: Math.sin(f.yaw) };
      rig.update(f, 1 / 30, probe, false, {});
      if (i > 20) worst = Math.min(worst, Math.abs(wrap(Math.atan2(rig.pos.z - f.pos.z, rig.pos.x - f.pos.x) - f.yaw)));
    }
    expect(worst).toBeGreaterThanOrEqual(Math.PI - CAMERA.dodge.maxOff - 0.05);
  });
});

describe('camera round 8: the home river, measured (cameraScenes.ts)', () => {
  it('in the rapids, the plunge pool and over the falls, both views: never ahead of the fish, never straight down', async () => {
    const t = emptyTally();
    for (const view of ['chase', 'high'] as const) {
      hugRapids({ view, seed: 7 }, t, -2, 0.8);
      await breathe();
      hugRapids({ view, seed: 7 }, t, 5, 1.6);
      await breathe();
      turnInPool({ view, seed: 7 }, t, 1, 0);
      await breathe();
      climbFalls({ view, seed: 7, seconds: 30 }, t, 0);
      await breathe();
    }
    expect(t.frames).toBeGreaterThan(4000);
    expect(t.counts.front).toBe(0);
    expect(t.counts.down).toBe(0);
    // The fish stays in the picture in nearly every frame (before: 2,034 of 176,578 frames over the full harness).
    expect(t.counts.out / t.frames).toBeLessThan(0.01);
  }, 120_000);

  it("following a playtest's own path up the home river, the camera is never ahead of the fish", async () => {
    const t = emptyTally();
    const path = playlogPaths().find((p) => p.name === 'wg7-Cobble')!;
    for (const view of ['chase', 'high'] as const) {
      replayPath(path, { view, seed: 7, seconds: 80 }, t);
      await breathe();
    }
    expect(t.frames).toBeGreaterThan(2000);
    expect(t.counts.front).toBe(0);
    expect(t.counts.down).toBe(0);
  }, 120_000);
});
