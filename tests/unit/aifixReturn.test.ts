/**
 * The return's coast after the AI first-timer playtest (docs/aiplay/firsttimer.md, docs/aiplay/fixes-return.md):
 * five fish in a row died in the return's first two minutes, four of them in the gillnets, one lost off the track.
 * - The magnetic track: a run of glows ahead that lasts, the lost line as soon as it is lost and again while it
 *   stays lost, and a pull toward it for the HUD (trackView).
 * - The gillnets: one gap of every line near the track, "nets ahead" and a mark where the heading meets the line
 *   (netAhead), Field guide's free touch of the mesh, and the drawn mesh and gaps exactly the sim's.
 */
import { describe, expect, it } from 'vitest';
import { netAhead, returnLayout, trackView, trackZ } from '../../src/sim/stages/return';
import type { World } from '../../src/sim/world';
import { netSpans } from '../../src/render/gillnet';
import { glowFade } from '../../src/render/trackGlow';
import { TRACK_LOOK } from '../../src/render/trackConfig';
import { returnMarkers, trackEdgeCue } from '../../src/ui/vitals';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { breathe, newWorld, params } from './helpers';
import { Player } from './player';

const SEEDS = [1, 7, 21, 99, 314, 2024];

/** The return at sea, the fish placed on the track, heading along it. */
function atSea(seed: number, difficulty: 'fieldGuide' | 'wild' = 'fieldGuide') {
  const { w, p } = newWorld({ startStage: 4, seed, difficulty });
  return { w, p };
}

const glowsAhead = (w: World, from: number, to: number) => w.live('track').filter((t) => t.pos.x - w.body.pos.x >= from && t.pos.x - w.body.pos.x <= to);

/** Swim along the track (aim at it a little ahead), never at a net gap: the test is the track alone. */
function followTrack(p: Player, w: World, seconds: number, each?: () => void) {
  p.for(seconds, (pp) => {
    each?.();
    const b = pp.w.body.pos;
    const tx = b.x + 8;
    pp.toward(tx, trackZ(w, tx), ['forward'], 0.1);
  });
}

function clearNets(w: World) {
  for (const n of w.live('netLine')) n.alive = false;
  (w.stage as { netXs: number[] }).netXs = [];
}

describe('the magnetic track (AI first-timer fixes)', () => {
  it('swimming along it, glows run out ahead to about trackReach and never all go at once', async () => {
    for (const seed of SEEDS) {
      const { w, p } = atSea(seed);
      clearNets(w);
      const player = new Player(w);
      followTrack(player, w, 1.5);
      const reach = p.get('return.trackReach');
      let gapless = 0;
      let longest = 0;
      let run = 0;
      followTrack(player, w, 8, () => {
        if (w.body.pos.x > returnLayout(w)!.coast - reach - 4) return;
        const ahead = glowsAhead(w, 4, reach);
        if (ahead.length) {
          gapless++;
          run = 0;
        } else longest = Math.max(longest, ++run);
        // The run reaches well out ahead.
        expect(Math.max(...w.live('track').map((t) => t.pos.x - w.body.pos.x)), `seed ${seed}`).toBeGreaterThan(reach * 0.7);
      });
      expect(gapless, `seed ${seed}`).toBeGreaterThan(60);
      // Never a moment with nothing lit between 4 u and the end of the run.
      expect(longest, `seed ${seed}`).toBe(0);
      await breathe();
    }
  });

  it('a glow lasts about trackLife (was 1.4 s), and fades in and out without blinking', () => {
    const { w, p } = atSea(1);
    clearNets(w);
    const player = new Player(w);
    const born = new Map<number, number>();
    const lived: number[] = [];
    followTrack(player, w, 8, () => {
      const live = new Set(w.live('track').map((t) => t.id));
      for (const t of w.live('track')) if (!born.has(t.id)) born.set(t.id, w.stageTime);
      for (const [id, t] of born) if (!live.has(id)) {
        lived.push(w.stageTime - t);
        born.delete(id);
      }
    });
    const mean = lived.reduce((a, b) => a + b, 0) / lived.length;
    expect(mean).toBeGreaterThan(p.get('return.trackLife') * 0.85);
    expect(Math.min(...lived)).toBeGreaterThan(p.get('return.trackLife') * 0.75);
    // The drawn fade: in over fadeIn, steady, out over fadeOut.
    expect(glowFade(0, 2)).toBe(0);
    expect(glowFade(TRACK_LOOK.fadeIn, 2)).toBe(1);
    expect(glowFade(1, TRACK_LOOK.fadeOut / 2)).toBeCloseTo(0.5);
    expect(glowFade(1, 0)).toBe(0);
  });

  it('return.lostTrack comes once the glows are gone (off by trackSense) for return.lostTrackGrace (AI Wild playtest 2), and again while the fish stays off', () => {
    for (const seed of SEEDS) {
      const { w, p } = atSea(seed);
      clearNets(w);
      const player = new Player(w);
      // Straight across the track.
      w.body.yaw = (Math.PI / 2) * (w.body.pos.z > trackZ(w, w.body.pos.x) ? 1 : -1);
      const sense = p.get('return.trackSense');
      let saidAt: number | null = null;
      let offAt: number | null = null;
      player.for(12 + p.get('return.lostTrackGrace'), (pp) => {
        pp.hold('forward');
        const v = trackView(w);
        if (v && v.off >= sense && offAt === null) offAt = w.stageTime;
        if (saidAt === null && pp.saw('return.lostTrack')) saidAt = w.stageTime;
        // Keep it at sea, swimming to and fro across the open water off the track.
        if (Math.abs(pp.w.body.pos.z) > 36) pp.w.body.yaw += Math.PI;
      });
      expect(offAt, `seed ${seed}`).not.toBeNull();
      expect(saidAt, `seed ${seed}`).not.toBeNull();
      // After a moment off it, not at the first step off (one short turn had brought it).
      const grace = p.get('return.lostTrackGrace');
      expect(saidAt! - offAt!, `seed ${seed}: said a moment after it was lost`).toBeGreaterThanOrEqual(grace - 0.15);
      expect(saidAt! - offAt!, `seed ${seed}: said a moment after it was lost`).toBeLessThan(grace + 0.3);
      // At least once more while still lost (every lostTrackRepeat).
      expect(player.count('return.lostTrack'), `seed ${seed}`).toBeGreaterThanOrEqual(2);
      // No glows once lost.
      if (trackView(w)!.lost) {
        player.for(p.get('return.trackLife') * 1.3, (pp) => void pp.hold('forward'));
        if (trackView(w)!.lost) expect(glowsAhead(w, -50, 50).length).toBe(0);
      }
    }
  });

  it('trackView: the pull lies on the track ahead; lost past trackSense; nothing at the coast or in other stages', () => {
    const { w, p } = atSea(7);
    // With a net line within reach the pull leads to the track's gap in it.
    const x0 = Math.min(...w.live('netLine').map((n) => n.pos.x));
    w.body.pos.x = x0 - 3;
    const g = trackView(w)!.pull;
    expect(g.x).toBe(x0);
    const gap = w.live('netGap').filter((e) => Math.abs(e.pos.x - x0) < 0.5).sort((a, b) => Math.abs(a.pos.z - trackZ(w, x0)) - Math.abs(b.pos.z - trackZ(w, x0)))[0]!;
    expect(g.z).toBe(gap.pos.z);
    expect(Math.abs(gap.pos.z - trackZ(w, x0))).toBeLessThanOrEqual(p.get('return.netTrackOffset'));
    w.body.pos.x = 3;
    const v = trackView(w)!;
    expect(v.lost).toBe(false);
    expect(v.pull.x).toBeCloseTo(w.body.pos.x + p.get('return.trackPullAhead'));
    expect(v.pull.z).toBeCloseTo(trackZ(w, v.pull.x));
    w.body.pos.z = trackZ(w, w.body.pos.x) + p.get('return.trackSense') + 1;
    expect(trackView(w)!.lost).toBe(true);
    expect(trackView(w)!.sense).toBe(0);
    w.body.pos.x = returnLayout(w)!.coast + 1;
    expect(trackView(w)).toBeNull();
    const { w: egg } = newWorld({ seed: 7 });
    expect(trackView(egg)).toBeNull();
  });
});

describe('the gillnets (AI first-timer fixes)', () => {
  it('every net line has a gap within netTrackOffset of the track (Field guide: a fifth of it, so the track runs inside the gap)', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const)
      for (const seed of SEEDS) {
        const { w, p } = atSea(seed, difficulty);
        const off = p.get('return.netTrackOffset');
        for (const net of w.live('netLine')) {
          const x = net.pos.x;
          const near = w.live('netGap').filter((g) => Math.abs(g.pos.x - x) < 0.5).map((g) => Math.abs(g.pos.z - trackZ(w, x)));
          expect(Math.min(...near), `${difficulty} seed ${seed} line ${x}`).toBeLessThanOrEqual(off + 1e-9);
        }
      }
    expect(params('fieldGuide').get('return.netTrackOffset')).toBeLessThan(params('wild').get('return.netTrackOffset'));
  });

  it('on Field guide, a fish that keeps to the middle of the track glows passes every net line', async () => {
    let lines = 0;
    for (const seed of SEEDS) {
      const { w } = atSea(seed);
      const L = returnLayout(w)!;
      const player = new Player(w);
      let z = trackZ(w, w.body.pos.x);
      player.until(
        () => w.body.pos.x > L.coast - 8,
        60,
        (pp) => {
          const ahead = glowsAhead(w, 3, 12);
          if (ahead.length) z = ahead.reduce((a, t) => a + t.pos.z, 0) / ahead.length;
          pp.toward(pp.w.body.pos.x + 6, z, ['forward'], 0.08);
        },
      );
      expect(w.status, `seed ${seed}`).toBe('playing');
      expect(player.count('return.netGrace'), `seed ${seed}: never touched the mesh`).toBe(0);
      lines += w.live('netLine').length;
      await breathe();
    }
    expect(lines).toBeGreaterThan(0);
  });

  it('netAhead: the mesh where the heading meets the next line, a gap when lined up with one, nothing heading away or out of range', () => {
    const { w, p } = atSea(21);
    const x0 = Math.min(...w.live('netLine').map((n) => n.pos.x));
    const gap = w.live('netGap').find((g) => Math.abs(g.pos.x - x0) < 0.5)!;
    const range = p.get('return.netWarnDistance');
    w.body.yaw = 0;
    w.body.pos = { x: x0 - 6, y: -3, z: gap.pos.z };
    expect(netAhead(w)).toMatchObject({ gap: true });
    expect(netAhead(w)!.dist).toBeCloseTo(6);
    // A mesh point: far from every gap on this line.
    let zMesh = -36;
    while (w.live('netGap').some((g) => Math.abs(g.pos.x - x0) < 0.5 && Math.abs(g.pos.z - zMesh) < g.radius + 1)) zMesh += 0.5;
    w.body.pos = { x: x0 - 6, y: -3, z: zMesh };
    expect(netAhead(w)).toMatchObject({ gap: false });
    w.body.yaw = Math.PI;
    expect(netAhead(w)).toBeNull();
    w.body.yaw = 0;
    w.body.pos = { x: x0 - range - 1, y: -3, z: zMesh };
    expect(netAhead(w)).toBeNull();
  });

  it('"Nets ahead" is said as the first line comes within netWarnDistance', () => {
    const { w, p } = atSea(99);
    const x0 = Math.min(...w.live('netLine').map((n) => n.pos.x));
    const player = new Player(w);
    w.body.yaw = 0;
    w.body.pos = { x: x0 - p.get('return.netWarnDistance') - 4, y: -3, z: w.body.pos.z };
    (w.stage as { prevX: number }).prevX = w.body.pos.x;
    player.until((pp) => pp.saw('return.netsAhead'), 3, (pp) => void pp.hold('forward'));
    expect(player.saw('return.netsAhead')).toBe(true);
    expect(x0 - w.body.pos.x).toBeGreaterThan(p.get('return.netWarnDistance') - 2);
  });

  /** Into the mesh of the first line, square on, away from every gap. */
  function intoMesh(w: World): { x0: number; player: Player } {
    const x0 = Math.min(...w.live('netLine').map((n) => n.pos.x));
    let z = -36;
    while (w.live('netGap').some((g) => Math.abs(g.pos.x - x0) < 0.5 && Math.abs(g.pos.z - z) < g.radius + 1)) z += 0.5;
    w.body.yaw = 0;
    w.body.pos = { x: x0 - 3, y: -3, z };
    w.body.vel = { x: 0, y: 0, z: 0 };
    (w.stage as { prevX: number }).prevX = w.body.pos.x;
    const player = new Player(w);
    player.until(() => w.status !== 'playing' || player.saw('return.netGrace'), 3, (pp) => void pp.hold('forward'));
    return { x0, player };
  }

  it('Field guide: the first touch of a line throws the fish back, scraped and facing away; the second catches it', () => {
    for (const seed of SEEDS) {
      const { w, p } = atSea(seed);
      w.progress.adultSize = 1;
      const energy = w.body.energy;
      const { x0, player } = intoMesh(w);
      expect(w.status, `seed ${seed}`).toBe('playing');
      expect(player.saw('return.netGrace')).toBe(true);
      expect(player.seen.some((e) => e.type === 'graze' && e.key === 'net')).toBe(true);
      expect(w.body.pos.x).toBeLessThan(x0);
      expect(w.body.energy).toBeLessThan(energy);
      expect(Math.cos(w.body.yaw)).toBeLessThan(0);
      expect(Math.abs(Math.sin(w.body.yaw))).toBeGreaterThan(0.9);
      // Turned to run along the mesh toward a gap: swimming on does not meet the mesh again.
      player.for(1.5, (pp) => void pp.hold('forward'));
      expect(w.status, `seed ${seed}: turned away`).toBe('playing');
      intoMesh(w);
      expect(w.status, `seed ${seed}: second touch`).toBe('dead');
      expect(w.deathCause).toBe('gillnet');
    }
  });

  it('Wild: no free touch', () => {
    for (const seed of SEEDS) {
      const { w } = atSea(seed, 'wild');
      w.progress.adultSize = 1;
      const { player } = intoMesh(w);
      expect(player.saw('return.netGrace')).toBe(false);
      expect(w.status, `seed ${seed}`).toBe('dead');
    }
  });

  it('a fish meeting the mesh at a slant (turning away, sliding along it) glances off on its own side, on Wild too', () => {
    for (const seed of SEEDS) {
      const { w, p } = atSea(seed, 'wild');
      w.progress.adultSize = 1;
      const x0 = Math.min(...w.live('netLine').map((n) => n.pos.x));
      // Steeper than the glance limit off head-on, drifting in toward the line.
      const slant = Math.acos(p.get('return.netGlance')) + 0.12;
      let z = -30;
      while (w.live('netGap').some((g) => Math.abs(g.pos.x - x0) < 0.5 && Math.abs(g.pos.z - z) < g.radius + 12)) z += 1;
      w.body.yaw = slant;
      w.body.pos = { x: x0 - 0.6, y: -3, z };
      (w.stage as { prevX: number }).prevX = w.body.pos.x;
      const player = new Player(w);
      player.for(2, (pp) => {
        pp.hold('forward');
        // Keep the slant: a fish turning along the net.
        pp.w.body.yaw = slant;
      });
      expect(w.status, `seed ${seed}`).toBe('playing');
      expect(w.body.pos.x, `seed ${seed}: still on its own side`).toBeLessThan(x0);
      expect(player.saw('return.netGlance'), `seed ${seed}`).toBe(true);
      // Head-on, the same line catches it (Wild: no free touch).
      intoMesh(w);
      expect(w.status, `seed ${seed}: head-on`).toBe('dead');
    }
  });

  it('the drawn mesh spans are the sim\'s line less its gaps, exactly', () => {
    for (const seed of SEEDS) {
      const { w } = atSea(seed);
      for (const net of w.live('netLine')) {
        const half = net.size!.z / 2;
        const gaps = w.live('netGap').filter((g) => Math.abs(g.pos.x - net.pos.x) < 0.5).map((g) => [g.pos.z - g.radius, g.pos.z + g.radius] as [number, number]);
        const spans = netSpans(half, gaps);
        // Every z along the line is in a drawn span or in a sim gap, never both.
        for (let z = -half + 0.013; z < half; z += 0.21) {
          const inSpan = spans.some(([a, b]) => z > a && z < b);
          const inGap = gaps.some(([a, b]) => z > a && z < b);
          expect(inSpan !== inGap, `seed ${seed} z ${z.toFixed(2)}`).toBe(true);
        }
      }
    }
  });
});

describe('the coast hints on screen (vitals.ts)', () => {
  // A camera at the origin looking down +x: x ahead, z to the right, y up; a 90° view.
  const project = (x: number, y: number, z: number) => ({ x: 0.5 + (0.5 * z) / Math.max(1e-3, Math.abs(x)), y: 0.5 - (0.5 * y) / Math.max(1e-3, Math.abs(x)), behind: x < 0 });
  const view = (lost: boolean, z: number) => ({ off: lost ? 12 : 2, sense: lost ? 0 : 0.8, lost, pull: { x: 10, y: 0, z } });

  it('the track\'s pull: a ring on it while lost, an arrow at the edge whenever it is out of view, nothing while it is in view', () => {
    expect(returnMarkers(view(false, 1), null, project)).toEqual([]);
    const lostOn = returnMarkers(view(true, 1), null, project);
    expect(lostOn).toHaveLength(1);
    expect(lostOn[0]).toMatchObject({ label: 'track', pull: true, off: false, hot: false });
    const offScreen = returnMarkers(view(false, 40), null, project);
    expect(offScreen[0]).toMatchObject({ label: 'track', pull: true, off: true });
    // Documentary view: a blue light at the edge only while it is out of view.
    expect(trackEdgeCue(view(false, 1), project)).toBeNull();
    expect(trackEdgeCue(view(true, 40), project)!.strength).toBeGreaterThan(trackEdgeCue(view(false, 40), project)!.strength);
  });

  it('the nets: a steady "gap" ring on the gap, a hot "net" ring only on mesh right ahead (AI phone fixes)', () => {
    const gap = returnMarkers(null, { gap: { x: 10, y: 0, z: 2 }, mesh: null }, project);
    expect(gap).toHaveLength(1);
    expect(gap[0]).toMatchObject({ label: 'gap', opening: true, hot: false, off: false });
    const both = returnMarkers(null, { gap: { x: 10, y: 0, z: 2 }, mesh: { x: 3, y: 0, z: 0 } }, project);
    expect(both.map((m) => m.label)).toEqual(['net', 'gap']);
    expect(both[0]).toMatchObject({ hot: true });
    expect(returnMarkers(null, { gap: null, mesh: null }, project)).toEqual([]);
  });

  it('the new lines exist, with short lines and science tags', () => {
    const C = (captionsFile as unknown as { captions: Record<string, string> }).captions;
    const T = (claimsFile as unknown as { captions: Record<string, { tag: string }> }).captions;
    for (const id of ['return.netsAhead', 'return.netsAhead.short', 'return.netGrace']) {
      expect(C[id], id).toBeTruthy();
      expect(T[id]?.tag, id).toBe('device');
    }
  });
});
