/**
 * Finding the way on the return and the play camera after the AI playtests of round 9 (docs/aiplay/fixes-nav9.md):
 * the bank cue and the upstream mark against a bank, the current chip for a fish the current holds, the coast's mark
 * for a fish nosed into the coastline, and the camera never ahead of the fish's beam. UI and camera only: nothing in
 * src/sim changed, no determinism hash moved.
 */
import { describe, expect, it } from 'vitest';
import { CameraRig, type CameraProbe } from '../../src/render/cameraRig';
import { CAMERA } from '../../src/render/cameraConfig';
import { returnLayout } from '../../src/sim/stages/return';
import { StuckWatch, STUCK } from '../../src/ui/wayCues';
import { Vitals } from '../../src/ui/vitals';
import type { HudView } from '../../src/ui/hudView';
import captions from '../../src/data/captions.json';
import { emptyTally } from './cameraScenes';
import { breathe } from './helpers';
import { Player, SEC } from './player';
import { aboveFallsWorld, BEFORE_NAV9, bumpUpRiver, coastPress, pinnedByCurrent, riverBearsCamera, riverScreen } from './nav9Play';

const all = ((captions as unknown as { captions?: Record<string, string> }).captions ?? captions) as unknown as Record<string, string>;

/** A HudView that keeps what each text element was last given. */
function fakeHud(): { hud: HudView; text: Map<string, string> } {
  const text = new Map<string, string>();
  const hud = new Proxy(
    {},
    {
      get: (_t, prop) => {
        if (prop === 'text') return (id: string, v: string) => void text.set(id, v);
        return () => undefined;
      },
    },
  ) as unknown as HudView;
  return { hud, text };
}

describe('above the falls, a fish nosed into the banks is told which way (AI first-timer 9, turns 663-700)', () => {
  it('sliding up along a bank it was never "stuck": now the bank chip and the upstream mark show within a second', () => {
    const w = aboveFallsWorld(3, 0.7, 0, 0.1, 'fieldGuide', 160);
    const lay = returnLayout(w)!;
    const p = new Player(w);
    const sw = new StuckWatch();
    const before = new StuckWatch(BEFORE_NAV9);
    let bankAt = -1;
    let stuckAt = -1;
    let oldShown = 0;
    let up: { x: number; z: number } | null = null;
    let fishAt = { x: 0, z: 0 };
    const x0 = w.body.pos.x;
    for (let i = 0; i < 6 * SEC; i++) {
      p.hold('forward').step();
      sw.step(w, 1 / SEC, true);
      before.step(w, 1 / SEC, true);
      if (sw.bank && bankAt < 0) {
        bankAt = i / SEC;
        // The way-on mark: the upstream mark, or by the fork its HOME mark (one mark per place).
        up = riverScreen(w, sw, false).mark;
        fishAt = { x: w.body.pos.x, z: w.body.pos.z };
      }
      if (sw.stuck && stuckAt < 0) stuckAt = i / SEC;
      if (before.point(w) || before.stuck) oldShown++;
    }
    // It made its way up the river along the bank (not stuck), so the build before showed nothing at all...
    expect(w.body.pos.x - x0).toBeGreaterThan(15);
    expect(stuckAt).toBe(-1);
    expect(oldShown).toBe(0);
    // ...and now the bank cue comes within STUCK.bankAfter of touching it, with the way-on mark up the river.
    expect(bankAt).toBeGreaterThan(0);
    expect(bankAt).toBeLessThan(3);
    expect(up).not.toBeNull();
    expect(up!.x).toBeGreaterThan(fishAt.x);
    expect(Math.abs(up!.z - lay.homeMouth)).toBeLessThanOrEqual(lay.riverHalf);
  });

  it('the chip on screen says "against the bank" and names the turn toward the upstream mark', () => {
    const w = aboveFallsWorld(3, 0.7, 0, 0.1, 'fieldGuide', 160);
    const v = new Vitals();
    const { hud, text } = fakeHud();
    const p = new Player(w);
    for (let i = 0; i < 4 * SEC; i++) {
      p.hold('forward').step();
      v.update(hud, w, 1 / SEC, true, { documentary: false });
    }
    // Swimming at +0.7 rad (to the right of upstream) into the right-hand bank: the way on (the upstream mark) is to
    // the left.
    expect(text.get('hud-water')).toMatch(/^against the bank: turn left/);
    expect(all['return.cue.bankLeft']).toMatch(/^against the bank: turn left \{key:steerLeft\}$/);
  });

  it('a literal player reading the screen: seconds nosed into a bank with nothing on screen, before -> after', async () => {
    const sum = async (cues?: typeof BEFORE_NAV9) => {
      const s = { n: 0, lake: 0, secs: 0, blind: 0, longest: 0, fat: 0, disagree: 0 };
      for (const imp of [0.1, 0.9]) for (let seed = 1; seed <= 8; seed++) for (const yaw of [-0.9, 0.5]) {
        if (s.n % 4 === 0) await breathe();
        const r = bumpUpRiver(aboveFallsWorld(seed, yaw, (seed % 3) - 1, imp), cues, 90, seed);
        s.n++;
        if (r.outcome === 'lake') s.lake++;
        s.secs += r.seconds;
        s.blind += r.blind;
        s.longest = Math.max(s.longest, r.blindRun);
        s.fat += r.fat;
        s.disagree += r.disagree;
      }
      return s;
    };
    const before = await sum(BEFORE_NAV9);
    const after = await sum();
    // 32 fish each, faint and clear scents, from above the falls to the lake. Before (the write-up's 48): about 9.6 s
    // each nosed into a bank with nothing on screen (longest 12.9 s), 37 s to the lake, 20% fat; after about 1.3 s
    // (longest under a second), 24 s, 13.5% fat.
    expect(after.lake).toBe(after.n);
    expect(before.blind / before.n).toBeGreaterThan(6);
    expect(after.blind / after.n).toBeLessThan(2);
    expect(after.longest).toBeLessThanOrEqual(STUCK.bankAfter + 0.05);
    expect(after.secs).toBeLessThan(before.secs * 0.8);
    expect(after.fat).toBeLessThan(before.fat * 0.8);
    // The chip's turn and the mark's never name opposite keys.
    expect(after.disagree).toBe(0);
  }, 120_000);
});

describe('held by the current mid-river, the chip says so instead of "away from the bank" (AI Wild playtest 9, turns 2105-2135)', () => {
  it('a weak, heat-stressed fish: before, "stuck: turn …, away from the bank" with no bank ahead; now the current chip', () => {
    for (const x0 of [110, 116, 120]) for (const seed of [1, 2]) {
      const old = pinnedByCurrent(seed, x0, 0.1, BEFORE_NAV9, 10);
      expect(old.chip).toBe('turn');
      expect(old.wrongTurn).toBeGreaterThan(5);
      const now = pinnedByCurrent(seed, x0, 0.1, undefined, 10);
      expect(now.chip).toBe('current');
      expect(now.firstChip).toBeLessThan(3);
      expect(now.wrongTurn).toBe(0);
    }
  });

  it('doing what the chip says (swim up near a bank) gets a weak fish further up the river than staying mid-river', () => {
    let stay = 0;
    let follow = 0;
    // Fat 10% and heat stress 0.2 (under the heat line's 0.25, so the chip says the bank, not rest), 20 s, in riffles
    // where these fish stall (the chip within 5 s).
    for (const x0 of [108, 110, 116]) for (const seed of [1, 4]) {
      stay += pinnedByCurrent(seed, x0, 0.1, undefined, 20, false, 0.2).gained;
      follow += pinnedByCurrent(seed, x0, 0.1, undefined, 20, true, 0.2).gained;
    }
    // Mean about 17 u staying mid-river, about 26 u near a bank.
    expect(follow / 6).toBeGreaterThan(stay / 6 + 5);
  });

  it('the chip names no turn: the current words, or, heat-stressed, rest in deep cool water first (as the heat line says)', () => {
    const w = aboveFallsWorld(1, 0, 0, 0.6, 'wild', 120);
    const v = new Vitals();
    const { hud, text } = fakeHud();
    // The watch's own reckoning is checked above: say held by the current, frame by frame.
    (v.stuck as unknown as { step: () => void }).step = () => {
      v.stuck.stuck = true;
      v.stuck.pinned = 'current';
    };
    const st = w.stage as unknown as { heatStress: number };
    st.heatStress = 0;
    for (let i = 0; i < 10; i++) v.update(hud, w, 1 / SEC, true, { documentary: false, wayTurn: 1 });
    expect(text.get('hud-water')).toBe(all['return.cue.current']);
    st.heatStress = 1;
    for (let i = 0; i < 10; i++) v.update(hud, w, 1 / SEC, true, { documentary: false, wayTurn: 1 });
    expect(text.get('hud-water')).toBe(all['return.cue.currentHot']);
    for (const id of ['return.cue.current', 'return.cue.currentHot']) expect(all[id]).not.toMatch(/turn|\{key/);
  });
});

describe('at the coast, nosed into the bank beside the mouths, a mark shows (AI first-timer 9, turn 610)', () => {
  it('a player who steers only by marks: seconds nosed in with nothing on screen, and reaching the home river, before -> after', () => {
    const run = (pressing: boolean) => {
      let blind = 0;
      let home = 0;
      let n = 0;
      for (const imp of [0.2, 0.9]) for (const [dz, yaw] of [[8.5, 0], [-8.5, 0], [6, 0.9], [-6, -0.9], [9.5, 0.3], [-10, -0.3]] as const) for (const seed of [1, 2]) {
        const r = coastPress(seed, 88.6, dz, yaw, imp, pressing);
        n++;
        blind += r.blind;
        if (r.home) home++;
      }
      return { blind: blind / n, home, n };
    };
    const before = run(false);
    const after = run(true);
    // Before: about 13.5 s each with nothing on screen, 11 of 24 into the home river within 30 s; after about 2.8 s, 24 of 24.
    expect(before.blind).toBeGreaterThan(10);
    expect(after.blind).toBeLessThan(4);
    expect(after.home).toBe(after.n);
    expect(before.home).toBeLessThan(before.n * 0.7);
  });
});

describe('the play camera never sees the fish from ahead of its beam (AI Wild playtest 9 item 6)', () => {
  /** Run `fn` with the camera's settings before round 9 (the swing aside allowed to 1.7 rad off the tail). */
  const d = CAMERA.dodge as unknown as { maxOff: number };
  const n = CAMERA.nose as unknown as { offsets: readonly number[] };
  const now = { maxOff: d.maxOff, offsets: n.offsets };
  const setBefore = (on: boolean) => {
    d.maxOff = on ? 1.7 : now.maxOff;
    n.offsets = on ? [-1.7, -1.3, -0.9, -0.5, 0, 0.5, 0.9, 1.3, 1.7] : now.offsets;
  };
  const withBefore = <T>(fn: () => T): T => {
    setBefore(true);
    try {
      return fn();
    } finally {
      setBefore(false);
    }
  };

  it('a river bear behind the fish: the camera swings toward the front no further than the beam allows', () => {
    const open: CameraProbe = { surfaceY: 0, ground: () => -12 };
    const run = () => {
      const rig = new CameraRig();
      const f = { pos: { x: 0, y: -4, z: 0 }, vel: { x: 0.1, y: 0, z: 0 }, yaw: 0, pitch: 0, scale: 1 };
      let worst = Math.PI;
      for (let i = 0; i < 120; i++) {
        // A bear warning with a clock on its mark (CAMERA.clockSwing), behind the fish and off to its left.
        rig.update(f, 1 / 30, open, false, { threat: { x: -6, y: 0, z: -3 }, threatWeight: CAMERA.clockLook, threatSwing: CAMERA.clockSwing });
        const bearing = Math.atan2(rig.pos.z - f.pos.z, rig.pos.x - f.pos.x);
        worst = Math.min(worst, Math.abs(Math.atan2(Math.sin(bearing - f.yaw), Math.cos(bearing - f.yaw))));
      }
      return worst;
    };
    // The camera's bearing from the fish, off its nose: before, 83 degrees (7 ahead of the beam); now at least 103.
    expect(withBefore(run)).toBeLessThan(Math.PI / 2);
    expect(run()).toBeGreaterThanOrEqual(Math.PI - CAMERA.dodge.maxOff - 0.02);
    expect(run()).toBeGreaterThan(Math.PI / 2 + 0.2);
  });

  it('up the home river with its bears, read as the screen says: frames with the fish facing the camera, before -> after', async () => {
    const measure = async () => {
      const t = emptyTally();
      for (const d of ['wild', 'fieldGuide'] as const) {
        for (let s = 1; s <= 2; s++) {
          riverBearsCamera(s, d, 'chase', t, 140);
          await breathe();
        }
      }
      return t;
    };
    setBefore(true);
    const before = await measure().finally(() => setBefore(false));
    const after = await measure();
    expect(before.frames).toBeGreaterThan(5000);
    // Before: about 1% of these frames (in the write-up's 8 runs and both views, 286 of 24,378); after none.
    expect(before.counts.faces).toBeGreaterThan(20);
    expect(after.counts.faces).toBe(0);
    // Nothing else got worse here.
    for (const f of ['front', 'out', 'inside', 'down'] as const) expect(after.counts[f]).toBeLessThanOrEqual(before.counts[f] + 2);
  }, 240_000);
});
