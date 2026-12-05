/**
 * A distant outboard hum near the gillnet skiffs (design audit item G): its level follows the distance
 * to the nearest net line's end, none when no nets are out, and it stays quiet (on the drone layer).
 */
import { describe, expect, it } from 'vitest';
import { AUDIO, type AmbienceProfile } from '../../src/audio/config';
import { BOATS } from '../../src/render/weatherConfig';
import { ambienceFor, outboardNear, skiffSpots } from '../../src/audio/mood';
import { emptyScene, readScene } from '../../src/audio/scene';
import { newWorld } from './helpers';

const profile = (): AmbienceProfile => ({ ...AUDIO.ambience.egg });

describe('the outboard hum', () => {
  it('is loudest at the skiff and gone beyond its range', () => {
    expect(outboardNear(0)).toBe(1);
    expect(outboardNear(AUDIO.outboard.range)).toBe(0);
    expect(outboardNear(AUDIO.outboard.range * 2)).toBe(0);
    let last = 1;
    for (let d = 1; d < AUDIO.outboard.range; d += 3) {
      const v = outboardNear(d);
      expect(v).toBeLessThan(last);
      last = v;
    }
  });

  it('the skiffs sit at alternate ends of the net lines, as the renderer draws them', () => {
    // Just past each line's end, as boats.ts lays them out (skiffLayout.ts; review 6).
    const z = 40 - BOATS.offset - BOATS.length / 2;
    const dx = BOATS.beam * 0.9;
    expect(skiffSpots([{ x: 52, halfWidth: 40 }, { x: 63, halfWidth: 40 }, { x: 74, halfWidth: 40 }])).toEqual([
      { x: 52 + dx, z },
      { x: 63 + dx, z: -z },
      { x: 74 + dx, z },
    ]);
    expect(skiffSpots([])).toEqual([]);
  });

  it('is a quiet, low motor, on the return only, and changes nothing else', () => {
    const plain = ambienceFor({ stage: 'return', depth: 3 }, profile());
    const near = ambienceFor({ stage: 'return', depth: 3, outboard: 1 }, profile());
    expect(plain.motorLevel).toBe(0);
    expect(near.motorLevel).toBe(AUDIO.outboard.level);
    expect(near.motorFreq).toBeLessThan(150);
    expect(near.putterRate).toBeGreaterThan(3);
    // Never loud: far under the coast's own wash, the falls' roar and the pumps of "Running dry".
    expect(near.motorLevel).toBeLessThan(AUDIO.ambience.return.washLevel / 2);
    expect(near.motorLevel).toBeLessThan(AUDIO.falls.level / 4);
    expect(near.motorLevel).toBeLessThan(AUDIO.dryRun.humLevel);
    // The rest of the place is untouched.
    expect({ ...near, motorLevel: 0 }).toEqual(plain);
    // Half as near: half as loud.
    expect(ambienceFor({ stage: 'return', depth: 3, outboard: 0.5 }, profile()).motorLevel).toBeCloseTo(AUDIO.outboard.level / 2, 6);
    // Elsewhere silent, even in a profile reused after the nets.
    expect(ambienceFor({ stage: 'ocean', outboard: 1 }, near).motorLevel).toBe(0);
    expect(ambienceFor({ stage: 'return', inRiver: true }, near).motorLevel).toBe(0);
  });

  it('reads the nearest skiff from a return world, and nothing with no nets out', () => {
    const { w } = newWorld({ seed: 3, startStage: 4 });
    const lines = w.live('netLine');
    expect(lines.length).toBeGreaterThan(0);
    const [spot] = skiffSpots(lines.map((e) => ({ x: e.pos.x, halfWidth: (e.size?.z ?? 0) / 2 })), (x, z) => w.arena.floor(x, z), w.arena.surfaceY);
    w.body.pos.x = spot!.x;
    w.body.pos.z = spot!.z * 0.97;
    const at = readScene(w, emptyScene());
    expect(at.place.outboard).toBeGreaterThan(0.9);
    // Halfway across the bay, between the ends, it is fainter.
    w.body.pos.z = 0;
    const mid = readScene(w, emptyScene()).place.outboard ?? 0;
    expect(mid).toBeLessThan(at.place.outboard!);
    // Far up the home river: out of hearing.
    w.body.pos.x = 140;
    expect(readScene(w, emptyScene()).place.outboard).toBeUndefined();
    // A closed fishery: no net lines, no skiffs, no hum.
    w.body.pos.x = spot!.x;
    w.body.pos.z = spot!.z * 0.97;
    for (const e of lines) e.alive = false;
    expect(readScene(w, emptyScene()).place.outboard).toBeUndefined();
  });
});
