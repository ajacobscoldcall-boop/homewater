import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { layoutMarkers, markerRects, type Box, type Placed } from '../../src/ui/markerLayout';
import { MarkWords, placeOnScreen } from '../../src/ui/vitals';
import type { ThreatMarker } from '../../src/ui/hudView';
import { fishFrameShift, framesFish } from '../../src/ui/fishFrame';
import { FISH_FRAME, EGG_WAY } from '../../src/ui/hudConfig';
import { readStick } from '../../src/input/touchPad';
import { TOUCH } from '../../src/input/touchConfig';
import { alevinView } from '../../src/sim/stages/egg';
import { fallsView } from '../../src/sim/stages/falls';
import { eggWayChipId, eggWayMark, pocketWayOut } from '../../src/ui/eggWay';
import { hideMark, hidePoint, sculpinChipId, SCULPIN_LABEL, SCULPIN_WAY } from '../../src/ui/sculpinWay';
import { FALLS_LABELS, fallsMark, fallsWayPoint } from '../../src/ui/fallsWay';
import { SceneryProbe } from '../../src/render/sceneryProbe';
import { caption } from '../../src/ui/text';
import { NO_INTENT } from '../../src/sim/types';
import { breathe, newWorld } from './helpers';

/**
 * AI phone playtest 4 (docs/aiplay/fixes-phone4.md): the fish framed clear of the HUD on a short touch screen, marks
 * that keep their turn words and keep off the name line and each other's labels, the falls' mark, the egg's pocket and
 * sculpin by sight, the alevin turned by the stick, and the camera never resting inside a boulder.
 */

const VW = 863;
const VH = 360;
type R = { l: number; t: number; r: number; b: number };
const overlap = (a: R, b: R) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const box = (l: number, t: number, r: number, b: number): Box => ({ x0: l / VW, y0: t / VH, x1: r / VW, y1: b / VH });
// The phone's touch HUD on a Pixel 7 held sideways, with the Field guide's box up (the playtest's build).
const PHONE: Box[] = [
  box(667, 204, 731, 268), // Rise
  box(667, 278, 731, 342), // Dive
  box(745, 238, 841, 334), // Burst
  box(751, 8, 799, 56), // Details
  box(807, 10, 855, 58), // Pause
  box(30, 210, 154, 334), // the stick
  box(0, 0, VW, 42), // the name line's row
  box(16, 46, 145, 96), // rings and chip
  box(212, 282, 652, 346), // caption
  box(16, 96, 344, 193), // Field guide
];

describe('1. the fish framed clear of the HUD on a short touch screen', () => {
  const ringR = FISH_FRAME.radius * VH;
  const clear = (fx: number, fy: number) => PHONE.every((b) => {
    const nx = Math.max(b.x0 * VW, Math.min(fx, b.x1 * VW));
    const ny = Math.max(b.y0 * VH, Math.min(fy, b.y1 * VH));
    return Math.hypot(fx - nx, fy - ny) >= ringR;
  });

  it('a fish under the Field guide box (the night smolt run, T605) is shifted clear of it', () => {
    const fish = { x: 295 / VW, y: 125 / VH };
    expect(clear(295, 125)).toBe(false);
    const s = fishFrameShift(fish, PHONE, VW, VH);
    expect(clear(295 + s.x * VW, 125 + s.y * VH)).toBe(true);
    expect(Math.abs(s.x)).toBeLessThanOrEqual(FISH_FRAME.maxX);
  });

  it('a fish at the top edge under the name line (the estuary, T687) comes down', () => {
    const s = fishFrameShift({ x: 430 / VW, y: 55 / VH }, PHONE, VW, VH);
    expect(s.y).toBeGreaterThan(0);
    expect(clear(430 + s.x * VW, 55 + s.y * VH)).toBe(true);
  });

  it('a fish already clear is not moved, and a shift once chosen is kept while it still works', () => {
    expect(fishFrameShift({ x: 0.5, y: 0.42 }, PHONE, VW, VH)).toEqual({ x: 0, y: 0 });
    const a = fishFrameShift({ x: 300 / VW, y: 130 / VH }, PHONE, VW, VH);
    // The fish creeps a few pixels: the shift moves by about as much, not across to another clear spot.
    const b = fishFrameShift({ x: 304 / VW, y: 132 / VH }, PHONE, VW, VH, a);
    expect(Math.hypot((b.x - a.x) * VW, (b.y - a.y) * VH)).toBeLessThan(20);
  });

  it('only on a short touch screen', () => {
    expect(framesFish(true, 360)).toBe(true);
    expect(framesFish(true, 768)).toBe(false);
    expect(framesFish(false, 360)).toBe(false);
  });
});

describe('2. marks: labels clear of each other with a warning clock, the name line kept clear, turn words held', () => {
  it('an edge arrow with a clock has its label below the pie, and two gull marks no longer stack their labels (T651)', () => {
    const arrow: Placed = { x: 243 / VW, y: 222 / VH, label: 'bird · dive, then up', off: true, angle: -2.6, left: 0.5 };
    const [icon, pie, label] = markerRects(arrow, VW, VH);
    expect(pie!.t).toBeGreaterThanOrEqual(icon!.b);
    expect(label!.t).toBeGreaterThanOrEqual(pie!.b);
    const ring: Placed = { x: 340 / VW, y: 228 / VH, label: 'bird · dive, then up', off: false, angle: 0, left: 0.5 };
    const out = layoutMarkers([ring, arrow], PHONE, VW, VH);
    const [a, b] = out.map((m) => markerRects(m, VW, VH));
    for (const ra of a!) for (const rb of b!) expect(overlap(ra, rb), JSON.stringify([ra, rb])).toBe(false);
  });

  it('an arrow pinned to the top edge keeps below the name line\'s row', () => {
    const m: Placed = { x: 0.5, y: 0.06, label: 'merganser · dive deep', off: true, angle: -Math.PI / 2 };
    layoutMarkers([m], PHONE, VW, VH);
    for (const r of markerRects(m, VW, VH)) expect(r.t).toBeGreaterThanOrEqual(42);
  });

  it('a mark behind the camera, nearly straight back, keeps its turn words while the fish turns (T1066-1070)', () => {
    const words = new MarkWords();
    const at = (sx: number, sy: number): ThreatMarker => ({ ...placeOnScreen({ x: sx, y: sy, behind: true }), label: 'deep food · behind', hot: false, kind: 'food' });
    // The projected point of a thing straight behind swings a little either side of the middle as the fish turns.
    const said = [0.49, 0.53, 0.46, 0.55, 0.47].map((sx) => words.apply([at(sx, 0.52)])[0]!.label);
    expect(new Set(said.map((l) => /turn left/.test(l))).size).toBe(1);
    // Clearly off to the other side: the words change.
    const first = /turn left/.test(said[0]!);
    const far = words.apply([at(first ? 0.1 : 0.9, 0.5)])[0]!.label;
    expect(/turn left/.test(far)).toBe(!first);
  });

  it('crossing from behind to beside the camera keeps the side it had', () => {
    const words = new MarkWords();
    const behind: ThreatMarker = { ...placeOnScreen({ x: 0.6, y: 0.5, behind: true }), label: 'deep water · swim out · behind', hot: false, opening: true };
    const l1 = words.apply([behind])[0]!.label;
    // The same mark a moment later just in front, pinned to the bottom edge (its arrow pointing down).
    const front: ThreatMarker = { ...placeOnScreen({ x: 0.45, y: 1.4, behind: false }), label: 'deep water · swim out', hot: false, opening: true };
    const l2 = words.apply([front])[0]!.label;
    expect(/turn left/.test(l1)).toBe(/turn left/.test(l2));
  });
});

describe('3. the egg on a phone', () => {
  it('a part push to the side turns the alevin at a held key\'s full rate, without crawling', () => {
    const r = TOUCH.stickRadius;
    const egg = readStick(r * 0.6, 0, r, TOUCH, true);
    expect(egg.turn).toBeCloseTo(1, 5);
    expect(egg.forward).toBe(0);
    // Swimming, the same push turns less (finer control) and swims on.
    const swim = readStick(r * 0.6, 0, r, TOUCH, false);
    expect(swim.turn).toBeLessThan(0.5);
    expect(swim.forward).toBeGreaterThan(0);
    // Up still crawls in the egg.
    expect(readStick(0, -r, r, TOUCH, true).forward).toBeGreaterThan(0.9);
  });

  /** A first life's nest stepped until an event is under way (the queue plans pocket, sculpin, flood, silt). */
  const until = (w: ReturnType<typeof newWorld>['w'], test: () => boolean, max = 60 * 240) => {
    for (let i = 0; i < max && w.status === 'playing' && !test(); i++) w.step({ ...NO_INTENT, dive: true });
    return test();
  };

  it('the pocket: a chip that says crawl out, and a "moving water" mark just outside it that crawling reaches', async () => {
    const { w } = newWorld({ startStage: 0, seed: 3, firstLife: true });
    expect(until(w, () => alevinView(w)?.pocket.phase === 'still')).toBe(true);
    expect(eggWayChipId(w)).toBe('egg.cue.pocketOut');
    expect(caption('egg.cue.pocketOut')).toMatch(/crawl out/);
    const out = pocketWayOut(w)!;
    const a = alevinView(w)!;
    expect(Math.hypot(out.x - a.pocket.x, out.z - a.pocket.z)).toBeGreaterThan(a.pocket.radius);
    const project = () => ({ x: 0.5, y: 0.5, behind: false });
    expect(eggWayMark(w, project)?.label).toBe(EGG_WAY.pocketLabel);
    // Turn to the mark and crawl: the water moves there.
    w.body.yaw = Math.atan2(out.z - w.body.pos.z, out.x - w.body.pos.x);
    for (let i = 0; i < 60 * 5 && alevinView(w)!.flowHere < EGG_WAY.stillBelow; i++) w.step({ ...NO_INTENT, forward: 1, dive: true });
    expect(alevinView(w)!.flowHere).toBeGreaterThanOrEqual(EGG_WAY.stillBelow);
    expect(['egg.cue.stream', '']).toContain(eggWayChipId(w));
    await breathe();
  });

  // Merged with the Wild fixes (13 Dec): one sculpin chip and one stone mark, sculpinWay.ts's; the pocket's stay here.
  it('the sculpin: "in the open" away from a stone, "against the stone" where the cover rule hides the alevin', async () => {
    const { w } = newWorld({ startStage: 0, seed: 3, firstLife: true });
    expect(until(w, () => alevinView(w)?.threat === 'sculpin')).toBe(true);
    const a = alevinView(w)!;
    // Out in the middle of the nest, as far from every stone as it can be.
    let best = { x: 0, z: 0, d: -1 };
    for (let x = -1.2; x <= 1.2; x += 0.1) for (let z = -1.2; z <= 1.2; z += 0.1) {
      if (Math.hypot(x, z) > 1.4) continue;
      const d = Math.min(...a.stones.map((s) => Math.hypot(x - s.x, z - s.z) - s.r));
      if (d > best.d) best = { x, z, d };
    }
    w.body.pos.x = best.x;
    w.body.pos.z = best.z;
    expect(eggWayChipId(w)).toBe('');
    expect(['egg.cue.open', 'egg.cue.freeze']).toContain(sculpinChipId(w));
    expect(caption('egg.cue.open')).toMatch(/crawl/);
    expect(hideMark(w, () => ({ x: 0.5, y: 0.5, behind: false }))?.label).toBe(SCULPIN_LABEL);
    const side = hidePoint(w)!;
    w.body.pos.x = side.x;
    w.body.pos.z = side.z;
    expect(alevinView(w)!.cover).toBeGreaterThanOrEqual(SCULPIN_WAY.hidden);
    expect(sculpinChipId(w)).toBe('egg.cue.hidden');
    expect(hideMark(w, () => ({ x: 0.5, y: 0.5, behind: false }))).toBeNull();
    expect(eggWayMark(w, () => ({ x: 0.5, y: 0.5, behind: false }))).toBeNull();
    await breathe();
  });
});

describe('4. the falls\' mark (merged with the Wild set\'s pool marks)', () => {
  const pool = (x?: number) => {
    const { w } = newWorld({ startStage: 4, seed: 5 });
    for (const b of w.live('bear')) b.alive = false;
    const f = fallsView(w)!;
    // At the foot of the pool, where the pool's mark is the launch spot.
    w.body.pos = { x: x ?? f.poolStart + 1, y: -1.5, z: f.notchZ };
    w.body.vel = { x: 0, y: 0, z: 0 };
    return { w, f };
  };

  it('names the falls on the launch spot while it is behind the camera or off screen', () => {
    const { w } = pool();
    const behind = fallsMark(w, () => ({ x: 0.5, y: 0.6, behind: true }));
    expect(behind?.label).toBe(FALLS_LABELS.unseen);
    expect(behind?.label).toBe('falls · leap');
    expect(behind?.off).toBe(true);
    expect(fallsMark(w, () => ({ x: 1.3, y: 0.4, behind: false }))?.off).toBe(true);
  });

  it('in plain sight it is the pool\'s own "leap here" ring (one mark, never two), and "falls · leap" under a control', () => {
    const { w } = pool();
    expect(fallsMark(w, () => ({ x: 0.5, y: 0.4, behind: false }))?.label).toBe(FALLS_LABELS.leap);
    expect(fallsMark(w, () => ({ x: 0.85, y: 0.75, behind: false }), (x, y) => x > 0.75 && y > 0.6)?.label).toBe(FALLS_LABELS.unseen);
  });

  it('up the pool after a miss, behind or not, it leads to the foot first', () => {
    const { w, f } = pool();
    w.body.pos.x = f.face - 1;
    expect(fallsMark(w, () => ({ x: 0.5, y: 0.6, behind: true }))?.label).toBe(FALLS_LABELS.run);
  });

  it('only near the pool, and not once over', () => {
    const { w, f } = pool();
    w.body.pos.x = f.poolStart - 20;
    expect(fallsWayPoint(w)).toBeNull();
  });
});

describe('5. the camera never rests inside a boulder it may pass through', () => {
  const probeWith = (flags: Record<string, boolean>) => {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshLambertMaterial());
    rock.position.set(5, 0, 0);
    Object.assign(rock.userData, flags);
    g.add(rock);
    const p = new SceneryProbe();
    p.build(g);
    return p;
  };
  const from = { x: 0, y: 0, z: 0 };
  const dir = { x: 1, y: 0, z: 0 };

  it('a boom ending inside it stops where it enters', () => {
    const p = probeWith({ cameraPass: true, cameraNoRest: true });
    expect(p.rayHit(from, dir, 5)).toBeCloseTo(4, 1);
  });

  it('a boom passing right through it is not stopped', () => {
    const p = probeWith({ cameraPass: true, cameraNoRest: true });
    expect(p.rayHit(from, dir, 8)).toBe(Infinity);
  });

  it('other pass-through scenery (set nets) is left as it was', () => {
    const p = probeWith({ cameraPass: true });
    expect(p.rayHit(from, dir, 5)).toBe(Infinity);
  });
});
