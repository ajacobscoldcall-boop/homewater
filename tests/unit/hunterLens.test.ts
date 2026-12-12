// Hunters at the lens and the flow cue (fresh look 2, "For the owner" items 2 and 3). Render and UI only: the sim, its
// warnings and its timing are untouched.
import { describe, expect, it } from 'vitest';
import { LENS } from '../../src/render/cameraConfig';
import { CameraRig, type CameraProbe, type FishPose } from '../../src/render/cameraRig';
import { beatWideSpot, capsuleGap, LensEase, lensFadeAt, lensPress, NO_PRESS, type Capsule, type P3 } from '../../src/render/hunterLens';
import { FLOW_CUE_IDS, FlowCueWatch, type FlowRead } from '../../src/ui/vitals';
import { VITALS } from '../../src/ui/hudConfig';
import { facingLine, guideSteps } from '../../src/ui/tutorial';
import { caption } from '../../src/ui/text';
import claims from '../../src/data/claims.json';

const flat = (ground = -20, surfaceY = 20): CameraProbe => ({ surfaceY, ground: () => ground });
const fish = (over: Partial<FishPose> = {}): FishPose => ({ pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, scale: 1, ...over });
const dist = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** A body beside the lens: along the line from the fish out to the camera, `off` to one side of the camera, `r` thick. */
const beside = (cam: P3, fish: P3, off = 0.55, r = 0.3): Capsule => {
  const dx = cam.x - fish.x;
  const dz = cam.z - fish.z;
  const l = Math.hypot(dx, dz);
  const [ux, uz] = [dx / l, dz / l];
  const [sx, sz] = [-uz * off, ux * off];
  return { a: { x: cam.x - ux * 1.2 + sx, y: cam.y, z: cam.z - uz * 1.2 + sz }, b: { x: cam.x + ux * 1.2 + sx, y: cam.y, z: cam.z + uz * 1.2 + sz }, r };
};
/** A body lying across the line at point p, `len` long along z, `r` thick. */
const across = (p: P3, len = 3, r = 0.3): Capsule => ({ a: { x: p.x, y: p.y, z: p.z - len / 2 }, b: { x: p.x, y: p.y, z: p.z + len / 2 }, r });

describe('hunters at the lens: the press', () => {
  it('measures the gap to a body', () => {
    const c: Capsule = { a: { x: 0, y: 0, z: -1 }, b: { x: 0, y: 0, z: 1 }, r: 0.5 };
    expect(capsuleGap({ x: 2, y: 0, z: 0 }, c)).toBeCloseTo(1.5);
    expect(capsuleGap({ x: 0, y: 0, z: 3 }, c)).toBeCloseTo(1.5);
    expect(capsuleGap({ x: 0, y: 0, z: 0 }, c)).toBeLessThan(0);
  });

  it('presses only when a body comes close to the lens, fully right by it', () => {
    const f = { x: 0, y: 0, z: 0 };
    const cam = { x: -3, y: 0, z: 0 };
    expect(lensPress(cam, f, [], 3)).toEqual(NO_PRESS);
    // Beyond the fish, or well to the side: no press.
    expect(lensPress(cam, f, [across({ x: 3, y: 0, z: 0 })], 3).weight).toBe(0);
    expect(lensPress(cam, f, [across({ x: -3, y: 4, z: 0 }, 1)], 3).weight).toBe(0);
    // Across the lens: full press.
    expect(lensPress(cam, f, [across({ x: -3, y: 0, z: 0 })], 3).weight).toBe(1);
    // Halfway between outer and inner: partway.
    const mid = ((LENS.outer + LENS.inner) / 2) * 3 + 0.3;
    const w = lensPress(cam, f, [across({ x: -3, y: mid, z: 0 }, 0.01)], 3).weight;
    expect(w).toBeGreaterThan(0.2);
    expect(w).toBeLessThan(0.8);
  });

  it('swings away from the body, and backs off only from a body short of the camera', () => {
    const f = { x: 0, y: 0, z: 0 };
    const cam = { x: -3, y: 0, z: 0 }; // bearing π from the fish
    // A body on the camera's +z side, between the camera and the fish.
    const p = lensPress(cam, f, [{ a: { x: -2.2, y: 0, z: 0.3 }, b: { x: -2.2, y: 0, z: 2 }, r: 0.3 }], 3);
    expect(p.weight).toBeGreaterThan(0.5);
    expect(p.ahead).toBe(1);
    // Turning the camera's bearing by `side` moves it away from the body: compare distances.
    const turned = (s: number) => ({ x: 3 * Math.cos(Math.PI + s * 0.3), y: 0, z: 3 * Math.sin(Math.PI + s * 0.3) });
    expect(dist(turned(p.side), { x: -2.2, y: 0, z: 1 })).toBeGreaterThan(dist(turned(-p.side), { x: -2.2, y: 0, z: 1 }));
    // A body across the line of sight to the fish: backing off would only show it whole in front of the fish.
    expect(lensPress(cam, f, [across({ x: -2.5, y: 0, z: 0 })], 3).ahead).toBe(0);
    // A body behind the camera: no backing into it.
    expect(lensPress(cam, f, [across({ x: -3.5, y: 0, z: 0 })], 3).ahead).toBe(0);
  });
});

describe('hunters at the lens: easing', () => {
  const full = { weight: 1, side: 1, ahead: 1 };

  it('eases in and out, never snapping, and holds a moment before letting go', () => {
    const e = new LensEase();
    e.step(full, 1 / 60, false);
    expect(e.longer).toBeGreaterThan(0);
    expect(e.longer).toBeLessThan(0.15);
    for (let i = 0; i < 60; i++) e.step(full, 1 / 60, false);
    expect(e.longer).toBeGreaterThan(0.95);
    expect(e.swing).toBeGreaterThan(0.95);
    // Clear again: held for LENS.hold, then out slowly.
    for (let i = 0; i < Math.floor(LENS.hold * 60) - 2; i++) e.step(NO_PRESS, 1 / 60, false);
    expect(e.longer).toBeGreaterThan(0.95);
    let last = e.longer;
    for (let i = 0; i < 300; i++) {
      e.step(NO_PRESS, 1 / 60, false);
      expect(last - e.longer).toBeLessThan(0.05);
      last = e.longer;
    }
    expect(e.longer).toBeLessThan(0.05);
  });

  it('keeps its side while swung, so a body crossing the line does not swing the camera through it', () => {
    const e = new LensEase();
    for (let i = 0; i < 60; i++) e.step(full, 1 / 60, false);
    for (let i = 0; i < 20; i++) e.step({ weight: 1, side: -1, ahead: 1 }, 1 / 60, false);
    expect(e.swing).toBeGreaterThan(0.9);
  });

  it('with reduced motion: no swing, a cut out and a cut back', () => {
    const e = new LensEase();
    e.step(full, 1 / 60, true);
    expect(e.swing).toBe(0);
    expect(e.longer).toBe(1);
    for (let i = 0; i < Math.floor(LENS.hold * 60) + Math.floor(LENS.cutHold * 60) - 4; i++) e.step(NO_PRESS, 1 / 60, true);
    expect(e.longer).toBe(1);
    for (let i = 0; i < 10; i++) e.step(NO_PRESS, 1 / 60, true);
    expect(e.longer).toBe(0);
  });
});

describe('hunters at the lens: the camera rig', () => {
  it('backs away from a hunter passing the lens, smoothly, and comes back after', () => {
    const f = fish();
    const plain = new CameraRig();
    for (let i = 0; i < 180; i++) plain.update(f, 1 / 60, flat(), false);
    const home = { ...plain.pos };
    // A body sweeping past beside the lens.
    const body = beside(home, f.pos);
    const rig = new CameraRig();
    for (let i = 0; i < 180; i++) rig.update(f, 1 / 60, flat(), false);
    let last = { ...rig.pos };
    let maxStep = 0;
    for (let i = 0; i < 90; i++) {
      rig.update(f, 1 / 60, flat(), false, { hunters: [body] });
      maxStep = Math.max(maxStep, dist(rig.pos, last));
      last = { ...rig.pos };
    }
    expect(capsuleGap(rig.pos, body)).toBeGreaterThan(capsuleGap(home, body) + 0.3);
    expect(rig.lensShare.longer).toBeGreaterThan(0.5);
    expect(Math.abs(rig.lensShare.swing)).toBeGreaterThan(0.5);
    // No snapping: under 0.12 units a frame for a boom of about 2.5.
    expect(maxStep).toBeLessThan(0.12);
    for (let i = 0; i < 400; i++) rig.update(f, 1 / 60, flat(), false, { hunters: [] });
    expect(dist(rig.pos, home)).toBeLessThan(0.05);
  });

  it('with reduced motion it cuts back once, without swinging round', () => {
    const f = fish();
    const rig = new CameraRig();
    for (let i = 0; i < 180; i++) rig.update(f, 1 / 60, flat(), true);
    const home = { ...rig.pos };
    const body = beside(home, f.pos);
    rig.update(f, 1 / 60, flat(), true, { hunters: [body] });
    expect(rig.lensShare.swing).toBe(0);
    // The cut: in one frame the camera is well back along its own line.
    const bearing = (p: P3) => Math.atan2(p.z, p.x);
    expect(dist(rig.pos, f.pos)).toBeGreaterThan(dist(home, f.pos) * (1 + LENS.longer * 0.8));
    expect(Math.abs(bearing(rig.pos) - bearing(home))).toBeLessThan(0.02);
  });

  it('leaves the camera alone with no hunters about', () => {
    const f = fish();
    const a = new CameraRig();
    const b = new CameraRig();
    for (let i = 0; i < 120; i++) {
      a.update(f, 1 / 60, flat(), false);
      b.update(f, 1 / 60, flat(), false, { hunters: [] });
    }
    expect(dist(a.pos, b.pos)).toBe(0);
  });
});

describe('hunters at the lens: fade and the death beat', () => {
  it('fades the parts right by the lens, whole from a share of the way to the fish', () => {
    expect(lensFadeAt(0.1, 2)).toBe(0);
    expect(lensFadeAt(LENS.fade.gone * 2, 2)).toBe(0);
    expect(lensFadeAt(LENS.fade.full * 2, 2)).toBe(1);
    expect(lensFadeAt(2, 2)).toBe(1);
  });

  const open = (_o: P3, _d: P3, len: number) => len;

  it('frames a big killer wider, side-on to the way it swims off', () => {
    const centre = { x: 0, y: 0, z: 0 };
    const cam = { x: -2, y: 0, z: 0.5 };
    const size = 4.5; // an orca: half its length plus its thickness
    const spot = beatWideSpot(centre, { x: 1, z: 0 }, cam, size, open)!;
    expect(spot).not.toBeNull();
    expect(dist(spot, centre)).toBeCloseTo(Math.min(LENS.beat.maxDist, size * LENS.beat.fit), 5);
    // Mostly to the side of its way (z), a little behind (x < 0), on the camera's side, a little raised.
    expect(Math.abs(spot.z)).toBeGreaterThan(Math.abs(spot.x));
    expect(spot.x).toBeLessThan(0);
    expect(spot.z).toBeGreaterThan(0);
    expect(spot.y).toBeGreaterThan(0);
  });

  it('leaves a killer that already fits, never comes nearer, and takes the side with room', () => {
    expect(beatWideSpot({ x: 0, y: 0, z: 0 }, { x: 1, z: 0 }, { x: -10, y: 0, z: 0 }, 1, open)).toBeNull();
    // Blocked on the camera's side: the other side.
    const blocked = (_o: P3, d: P3, len: number) => (d.z > 0 ? 0.5 : len);
    const spot = beatWideSpot({ x: 0, y: 0, z: 0 }, { x: 1, z: 0 }, { x: -1, y: 0, z: 0.5 }, 4, blocked)!;
    expect(spot.z).toBeLessThan(0);
    // Blocked both ways nearer than the camera is: stay.
    expect(beatWideSpot({ x: 0, y: 0, z: 0 }, { x: 1, z: 0 }, { x: -1, y: 0, z: 0.5 }, 4, () => 0.5)).toBeNull();
  });
});

describe('the flow cue beside the yolk ring', () => {
  const read = (over: Partial<FlowRead> = {}): FlowRead => ({ hatched: true, shifting: false, busy: false, ready: false, misalign: 0, tol: 0.55, ...over });

  it('says nothing in the egg or in quiet water facing upstream', () => {
    const c = new FlowCueWatch();
    expect(c.step(read({ hatched: false, misalign: 3 }), 0.1)).toBe('');
    expect(c.step(read(), 0.1)).toBe('');
  });

  it('says to turn when facing away, and "into the flow" while the flow shifts and it faces right', () => {
    const c = new FlowCueWatch();
    expect(c.step(read({ misalign: 1.2 }), 0.1)).toBe('turn');
    expect(c.step(read({ shifting: true, misalign: 0.2 }), 0.1)).toBe('into');
    expect(c.step(read({ shifting: true, misalign: 1.2 }), 0.1)).toBe('turn');
  });

  it('holds "turn" at the tolerance edge, then lingers on "into the flow" before going', () => {
    const c = new FlowCueWatch();
    c.step(read({ misalign: 0.7 }), 0.1);
    expect(c.step(read({ misalign: 0.55 * VITALS.flow.backShare + 0.02 }), 0.1)).toBe('turn');
    expect(c.step(read({ misalign: 0.1 }), 0.1)).toBe('into');
    let t = 0;
    while (c.step(read({ misalign: 0.1 }), 0.1) === 'into') t += 0.1;
    expect(t).toBeGreaterThan(VITALS.flow.linger - 0.3);
    expect(t).toBeLessThan(VITALS.flow.linger + 0.1);
  });

  it('stays quiet while another event needs the alevin to move unless the flow shifts, and once the yolk is spent', () => {
    const c = new FlowCueWatch();
    expect(c.step(read({ busy: true, misalign: 2 }), 0.1)).toBe('');
    expect(c.step(read({ busy: true, shifting: true, misalign: 2 }), 0.1)).toBe('turn');
    c.reset();
    expect(c.step(read({ ready: true, misalign: 2 }), 0.1)).toBe('');
    // Spent: the guide says swim up; the chip no longer says turn, even in a surge (AI first-timer round 2b).
    expect(c.step(read({ ready: true, shifting: true, misalign: 2 }), 0.1)).toBe('');
  });

  it('has its words as captions with a tag, and every guide step that shows the facing line covers them', () => {
    for (const id of Object.values(FLOW_CUE_IDS)) {
      expect(caption(id), id).toBeTruthy();
      expect((claims as unknown as { captions: Record<string, unknown> }).captions[id], id).toBeTruthy();
    }
    const steps = guideSteps('egg', null);
    const facing = steps.filter((s) => s.progress === facingLine || (s.progress && /facing/.test(String(s.progress(guideSnap(false), {}) ?? ''))));
    expect(facing.length).toBeGreaterThanOrEqual(3);
    for (const s of facing) for (const id of Object.values(FLOW_CUE_IDS)) expect(s.covers, s.text).toContain(id);
  });
});

/** A guide snapshot of a hatched alevin, facing away or not. */
function guideSnap(aligned: boolean) {
  return { alevin: { hatched: true, aligned, turning: false, ready: false } } as unknown as Parameters<typeof facingLine>[0];
}
