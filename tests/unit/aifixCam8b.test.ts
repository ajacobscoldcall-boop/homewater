/**
 * Camera round 8b (docs/aiplay/fixes-camera8b.md): the play camera after the AI playtests of 15 Dec. Nosed into a bank
 * the view runs along it; the fish stays in the picture climbing and diving; a time skip snaps; the chase view's middle
 * is ahead of the fish; fellow migrants across the line of sight are not drawn; V taps between the two views that show
 * the fish and is held for first person. Render, input and HUD words only.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CameraRig, keepInFrame, noseIn, type CameraProbe } from '../../src/render/cameraRig';
import { CAMERA } from '../../src/render/cameraConfig';
import { migrantVeil } from '../../src/render/lensVeil';
import { ViewKey, VIEW_HOLD_MS } from '../../src/input/viewKey';
import { coastBank, emptyTally, estuarySeal, forkBank, fryClimb, lakeEntrance } from './cameraScenes';
import { breathe } from './helpers';
import captions from '../../src/data/captions.json';

const cam = new THREE.PerspectiveCamera(65, 16 / 9, 0.05, 400);
const onScreen = (rig: CameraRig, p: { x: number; y: number; z: number }) => {
  cam.position.set(rig.pos.x, rig.pos.y, rig.pos.z);
  cam.lookAt(rig.look.x, rig.look.y, rig.look.z);
  cam.updateMatrixWorld();
  return new THREE.Vector3(p.x, p.y, p.z).project(cam);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const open: CameraProbe = { surfaceY: 0, ground: () => -12 };

describe('nosed into a bank, the view runs along it (CAMERA.nose)', () => {
  // A long straight bank across the fish's way at x 1 (a wall from the bed to above the surface), open water behind.
  const bank: CameraProbe = { surfaceY: 0, ground: () => -8, walls: [{ min: { x: 1, y: -10, z: -40 }, max: { x: 6, y: 2, z: 40 } }] };

  it('tells a fish pushing into the bank from one swimming on or one in open water', () => {
    const f = { pos: { x: 0, y: -4, z: 0 }, vel: { x: 0.1, y: 0, z: 0 }, yaw: 0, pitch: 0, scale: 1 };
    expect(noseIn(f, bank)).toBe(true);
    expect(noseIn({ ...f, vel: { x: 3, y: 0, z: 0 } }, bank)).toBe(false);
    expect(noseIn({ ...f, yaw: Math.PI }, bank)).toBe(false);
    expect(noseIn(f, open)).toBe(false);
  });

  it('pushing into it, the camera swings round beside the fish so its line of sight runs on along the bank', () => {
    for (const view of ['chase', 'high'] as const) {
      const rig = new CameraRig();
      rig.view = view;
      const f = { pos: { x: 0, y: -4, z: 0 }, vel: { x: 0.05, y: 0, z: 0 }, yaw: 0, pitch: 0, scale: 1 };
      for (let i = 0; i < 90; i++) rig.update(f, 1 / 30, bank, false, {});
      // The camera's bearing from the fish, off its tail: well round to the side (the bank lies straight ahead).
      const off = Math.abs(wrap(Math.atan2(rig.pos.z - f.pos.z, rig.pos.x - f.pos.x) - Math.PI));
      expect(off).toBeGreaterThan(0.9);
      // Never ahead of the fish (camera round 8's rule holds).
      expect(off).toBeLessThanOrEqual(CAMERA.dodge.maxOff + 0.05);
      // The middle of the picture is open water, not the bank: the look runs more along the bank than into it.
      const lx = rig.look.x - rig.pos.x;
      const lz = rig.look.z - rig.pos.z;
      expect(Math.abs(lz)).toBeGreaterThan(Math.abs(lx) * 0.6);
    }
  });

  it('turning away from the bank, the view comes back behind the fish', () => {
    const rig = new CameraRig();
    const f = { pos: { x: 0, y: -4, z: 0 }, vel: { x: 0.05, y: 0, z: 0 }, yaw: 0, pitch: 0, scale: 1 };
    for (let i = 0; i < 60; i++) rig.update(f, 1 / 30, bank, false, {});
    f.yaw = Math.PI;
    for (let i = 0; i < 150; i++) {
      f.vel = { x: -1.5, y: 0, z: 0 };
      f.pos.x -= 1.5 / 30;
      rig.update(f, 1 / 30, bank, false, {});
    }
    const off = Math.abs(wrap(Math.atan2(rig.pos.z - f.pos.z, rig.pos.x - f.pos.x) - (f.yaw + Math.PI)));
    expect(off).toBeLessThan(CAMERA.views.chase.side + 0.15);
  });
});

describe('the fish stays in the picture (CAMERA.keep)', () => {
  it('keepInFrame turns the gaze just far enough to hold the fish within its limits', () => {
    const camAt = { x: 0, y: 0, z: 0 };
    const look = { x: 4, y: -4, z: 0 }; // 45 degrees down
    const fish = { x: 2, y: 1, z: 0 }; // above the level
    keepInFrame(camAt, look, fish, CAMERA.keep);
    const pitch = Math.atan2(look.y, Math.hypot(look.x, look.z));
    const fishPitch = Math.atan2(fish.y, Math.hypot(fish.x, fish.z));
    expect(fishPitch - pitch).toBeCloseTo(CAMERA.keep.pitch, 5);
    // Distance kept.
    expect(Math.hypot(look.x, look.y, look.z)).toBeCloseTo(Math.hypot(4, 4), 5);
    // Already inside: unchanged.
    const l2 = { x: 4, y: 0.5, z: 0.3 };
    keepInFrame(camAt, l2, { x: 3, y: 0.4, z: 0.2 }, CAMERA.keep);
    expect(l2).toEqual({ x: 4, y: 0.5, z: 0.3 });
  });

  it('a fry bursting steeply up off the bed stays inside the top of the picture', () => {
    const rig = new CameraRig();
    const bed: CameraProbe = { surfaceY: 0, ground: () => -8 };
    const f = { pos: { x: 0, y: -7.6, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, scale: 0.4 };
    for (let i = 0; i < 30; i++) rig.update(f, 1 / 30, bed, false, {});
    let worst = 0;
    for (let i = 0; i < 60; i++) {
      f.pitch = 1.2;
      f.vel = { x: Math.cos(f.pitch) * 6, y: Math.sin(f.pitch) * 6, z: 0 };
      f.pos.x += f.vel.x / 30;
      f.pos.y = Math.min(-0.3, f.pos.y + f.vel.y / 30);
      rig.update(f, 1 / 30, bed, false, {});
      worst = Math.max(worst, Math.abs(onScreen(rig, f.pos).y));
    }
    // Within `keep.pitch` of the middle (as a share of the half-height at the game's 65 degree field of view); the rig
    // before round 8b let it reach 0.68.
    expect(worst).toBeLessThan(Math.tan(CAMERA.keep.pitch) / Math.tan((65 / 2) * (Math.PI / 180)) + 0.02);
  });

  it('a time skip that moves the fish far in one frame snaps the camera to it', () => {
    const rig = new CameraRig();
    const f = { pos: { x: 0, y: -5, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, scale: 0.4 };
    for (let i = 0; i < 30; i++) rig.update(f, 1 / 30, open, false, {});
    f.pos = { x: -20, y: -3, z: 8 };
    rig.update(f, 1 / 30, open, false, {});
    expect(Math.hypot(rig.pos.x - f.pos.x, rig.pos.y - f.pos.y, rig.pos.z - f.pos.z)).toBeLessThan(4);
  });
});

describe('the chase view looks ahead of the fish (CAMERA.aimAhead)', () => {
  it('a point 12 u straight ahead of a fish swimming on is near the middle of the picture, the fish a little aside', () => {
    const rig = new CameraRig();
    const f = { pos: { x: 0, y: -5, z: 0 }, vel: { x: 2, y: 0, z: 0 }, yaw: 0, pitch: 0, scale: 1 };
    let ahead = 0;
    let fish = 0;
    let n = 0;
    for (let i = 0; i < 200; i++) {
      f.pos.x += 2 / 30;
      rig.update(f, 1 / 30, open, false, {});
      if (i < 30) continue;
      ahead += Math.abs(onScreen(rig, { x: f.pos.x + 12, y: f.pos.y, z: f.pos.z }).x);
      fish += Math.abs(onScreen(rig, f.pos).x);
      n++;
    }
    // Before round 8b: ahead about 0.29 of the half-width from the middle, the fish 0.08.
    expect(ahead / n).toBeLessThan(0.15);
    expect(fish / n).toBeLessThan(0.4);
  });
});

describe('fellow migrants across the line of sight are not drawn (lensVeil.ts)', () => {
  const camAt = { x: 0, y: 0, z: 0 };
  const fish = { x: 4, y: 0, z: 0 };
  it('across the line between the camera and the fish: none; beside it or beyond the fish: whole', () => {
    expect(migrantVeil(camAt, fish, { x: 2, y: 0, z: -0.45 }, { x: 2, y: 0, z: 0.45 }, 1)).toBe(0);
    expect(migrantVeil(camAt, fish, { x: 2, y: 0, z: 1.2 }, { x: 2, y: 0, z: 2.1 }, 1)).toBe(1);
    expect(migrantVeil(camAt, fish, { x: 5.5, y: 0, z: -0.45 }, { x: 5.5, y: 0, z: 0.45 }, 1)).toBe(1);
    // Right at the lens: none.
    expect(migrantVeil(camAt, fish, { x: 0.5, y: 0.8, z: 0 }, { x: 0.5, y: 0.8, z: 0.9 }, 1)).toBe(0);
  });
});

describe('the view key: tap between the two views that show the fish, hold for first person (viewKey.ts)', () => {
  it('a tap acts when the key comes up; a hold goes to first person once and its release does nothing more', () => {
    const k = new ViewKey();
    expect(k.step(0, false)).toBe(null);
    k.press(0);
    expect(k.step(16, true)).toBe(null);
    expect(k.step(120, false)).toBe('toggle');
    expect(k.step(140, false)).toBe(null);
    k.press(1000);
    expect(k.step(1000 + VIEW_HOLD_MS - 10, true)).toBe(null);
    expect(k.step(1000 + VIEW_HOLD_MS + 10, true)).toBe('first');
    expect(k.step(1000 + VIEW_HOLD_MS + 200, true)).toBe(null);
    expect(k.step(1000 + VIEW_HOLD_MS + 400, false)).toBe(null);
  });

  it('the view note names the tap and the hold', () => {
    const c = captions as unknown as { captions?: Record<string, string> } & Record<string, unknown>;
    const all = (c.captions ?? c) as Record<string, string>;
    expect(all['hud.view.chase']).toMatch(/High view \{key:view\}; hold it for first person/);
    expect(all['hud.view.high']).toMatch(/Chase view \{key:view\}; hold it for first person/);
  });
});

describe('the playtests\' scenes (cameraScenes.ts): before -> after over the full count in the write-up', () => {
  it('nosed into the coast bank and the fork\'s banks, the middle of the picture is seldom all bank', async () => {
    const t = emptyTally();
    for (const view of ['chase', 'high'] as const) {
      for (const z of [-13, 37]) coastBank({ view, seed: 7 }, t, z, 0);
      await breathe();
      for (const wh of ['outer', 'divider'] as const) forkBank({ view, seed: 7 }, t, wh);
      await breathe();
    }
    expect(t.frames).toBeGreaterThan(1500);
    // Before: about 30% of these frames (the old rig, same scenes); after about 10%.
    expect(t.counts.walled / t.frames).toBeLessThan(0.18);
    expect(t.counts.front).toBe(0);
    expect(t.counts.out).toBe(0);
  }, 120_000);

  it('climbing and diving in the fry\'s lake and resting among the migrants at the lake\'s entrance, the fish stays in sight', async () => {
    const t = emptyTally();
    for (const view of ['chase', 'high'] as const) {
      fryClimb({ view, seed: 7 }, t, 0);
      await breathe();
      lakeEntrance({ view, seed: 7, seconds: 14 }, t, 4, 0);
      await breathe();
      estuarySeal({ view, seed: 7, seconds: 14 }, t, 1, true);
      await breathe();
    }
    expect(t.frames).toBeGreaterThan(2000);
    expect(t.counts.out).toBe(0);
    expect(t.counts.front).toBe(0);
    // A migrant across the line of sight (before: some 4% of the lake's frames) is not drawn.
    expect(t.counts.veiled / t.frames).toBeLessThan(0.005);
  }, 120_000);
});
