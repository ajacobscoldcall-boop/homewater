/**
 * Review 10 (docs/review10.md): what merged after review 9, read by someone who did not write it. One block per
 * finding; each test failed before its fix.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { surfaceUniforms } from '../../src/render/look/surfaces';
import { SURFACES } from '../../src/render/look/lookConfig';
import { seasonCoverGoes } from '../../src/ui/seasonCover';
import { activeThreats } from '../../src/render/threats';
import { markKeys } from '../../src/audio/moments';
import { fryView } from '../../src/sim/stages/fry';
import { World } from '../../src/sim/world';
import { newWorld } from './helpers';
import { Player } from './player';
import { ReddSiteRings } from '../../src/render/reddSites';

describe('finding 2: the photographic look before its scans have arrived', () => {
  it('a scanned material samples a stand-in of the scan, not an empty (black) texture, until the file comes', () => {
    const u = surfaceUniforms('gravel') as Record<string, THREE.IUniform<THREE.Texture>>;
    const col = u.tColA!.value;
    const nrm = u.tNrmA!.value;
    // An empty texture (no image) samples black on the GPU: the bed drew black on a slow connection, and for good offline.
    expect(col.image).toBeTruthy();
    const data = (col.image as { data: Float32Array }).data;
    const mean = SURFACES.gravel.mean;
    // The scan's own mean: the shader divides the scan by it, so the art's colour shows as in the natural look.
    expect([data[0], data[1], data[2]].map((v) => +v!.toFixed(4))).toEqual(mean.map((v) => +v.toFixed(4)));
    // A flat normal (x, y at the middle): no made-up bumps.
    const n = (nrm.image as { data: Float32Array }).data;
    expect([n[0], n[1]]).toEqual([0.5, 0.5]);
  });

  it('every material asking for a surface shares its uniform, so the arriving scan reaches all of them', () => {
    const a = surfaceUniforms('rock');
    const b = surfaceUniforms('rock');
    expect(a.tColA).toBe(b.tColA);
    expect(a.tNrmA).toBe(b.tNrmA);
    const bed = surfaceUniforms({ bed: 'river' });
    expect(bed.tColB).toBeDefined();
  });
});

/**
 * App.frame's season cover as it runs (a model of its frame loop: the press waits in Input until a sim step consumes
 * it; the 60 Hz sim steps only on frames whose accumulated time reaches a step). Returns the cover's state per frame
 * until the pass has run.
 */
function coverFrames(hz: number, speed: number, goes: (shown: boolean, first: boolean, pending: boolean) => boolean): boolean[] {
  const dt = 1 / 60;
  let acc = 0;
  let pressed = true;
  let shown = false;
  const out: boolean[] = [];
  for (let f = 0; f < 200 && pressed; f++) {
    const first = pressed && !shown;
    if (first) shown = true;
    if (!first) {
      acc += speed / hz;
      while (acc >= dt && pressed) {
        pressed = false; // the step runs the pass
        acc -= dt;
      }
    }
    if (goes(shown, first, pressed)) shown = false;
    out.push(shown || !pressed);
  }
  return out;
}

describe('finding 3: the season cover blinked on a fast display or at a slow game speed', () => {
  const before = (shown: boolean, first: boolean) => shown && !first; // the rule as merged

  it('the cover stays up from the press until the pass has run, at 144 Hz and at half speed', () => {
    for (const [hz, speed] of [[60, 1], [144, 1], [144, 0.5], [60, 0.5], [120, 0.75]] as const) {
      const frames = coverFrames(hz, speed, seasonCoverGoes);
      expect(frames.every(Boolean), `${hz} Hz × ${speed}`).toBe(true);
    }
    // As merged it went off and on again while the press waited for a step.
    expect(coverFrames(144, 1, before).some((s) => !s)).toBe(true);
    expect(coverFrames(144, 0.5, before).filter((s) => !s).length).toBeGreaterThan(2);
    // At 60 Hz and full speed a step comes every frame: no difference.
    expect(coverFrames(60, 1, before).every(Boolean)).toBe(true);
  });

  it('a press that no longer waits (paused, run, or not ready) takes the cover away', () => {
    expect(seasonCoverGoes(true, false, false)).toBe(true);
    expect(seasonCoverGoes(true, true, true)).toBe(false);
    expect(seasonCoverGoes(false, false, false)).toBe(false);
  });
});

describe('finding 5: spring in the lake sounded the hunters\' "way out" bell', () => {
  it('the spring choice\'s "weeds · stay" mark is not heard as a way out from a hunter', () => {
    const { w: w0, p } = newWorld({ seed: 4 });
    const w = new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty: 'fieldGuide', siblings: 0, seed: 4 * 31 + 7 });
    w.debugJumpTo(1);
    Object.assign(w.stage as Record<string, unknown>, { phase: 'skip', next: 'decide', skipLeft: 0.01 });
    const pl = new Player(w);
    pl.step();
    pl.step();
    expect(fryView(w)!.phase).toBe('decide');
    const threats = activeThreats(w);
    expect(threats.map((t) => t.label)).toContain('weeds · stay');
    // No hunter about: the sound's marks (audio/moments.ts) must not play the "way out" figure for it.
    expect(w.live('trout').some((t) => t.state === 'warn' || t.state === 'chase')).toBe(false);
    expect(markKeys(threats, [])).toEqual([]);
  });
});

describe('finding 4: her own redd\'s ring went through the photographic finish', () => {
  it('the "your redd" ring is a game aid like the site rings, drawn after the finish as the natural look draws it', () => {
    const scene = new THREE.Scene();
    new ReddSiteRings(scene);
    const rings = scene.children.filter((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh);
    expect(rings.length).toBe(3);
    for (const r of rings) expect((r.material as THREE.Material).userData.aid, r.name).toBe(true);
  });
});
