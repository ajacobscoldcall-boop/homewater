/**
 * Review 6 (everything merged since 45d5767, read by someone who did not write it). Findings in docs/review6.md.
 */
import { describe, expect, it } from 'vitest';
import { buildSave } from '../../src/app/saving';
import { readScene, emptyScene } from '../../src/audio/scene';
import { skiffSpots } from '../../src/audio/mood';
import { skiffLayout } from '../../src/render/skiffLayout';
import { BOATS } from '../../src/render/weatherConfig';
import { migrate } from '../../src/save/save';
import { STAGE_IDS } from '../../src/sim/types';
import { newWorld } from './helpers';

const OI = STAGE_IDS.indexOf('ocean' as never);
const RI = STAGE_IDS.indexOf('return' as never);

describe('review 6, finding 2: a damaged kept sea-year list is dropped on restore', () => {
  // A save edited by hand or damaged on disk can hold anything in `life.seaWarmth`. A resume past the ocean never
  // re-rolls it, so the value stayed on the World and every later save of that life spread it: a number or an
  // object threw in buildSave, so nothing was saved again until the life ended.
  for (const kept of [5, { warm: true }, 'warm', ['hot', 'cool'], ['warm', 'warm', 'warm']]) {
    it(`a restore at the return with ${JSON.stringify(kept)} keeps no sea years and still saves`, () => {
      const { w, lineage } = newWorld({ seed: 4, sex: 'F', startStage: RI });
      const cp = { ...w.checkpoint, progress: { ...w.progress } };
      const { w: again } = newWorld({ seed: 4, sex: 'F' });
      again.drainEvents();
      again.restore(cp, kept as never);
      expect(again.stageId).toBe('return');
      // The life's next save must not throw (it did for a number or an object).
      let file: ReturnType<typeof buildSave> = null;
      expect(() => (file = buildSave({ lineage, world: again, lifeSeed: 4, deaths: [], pendingKids: null, archive: [] }))).not.toThrow();
      expect(again.seaWarmth).toBeNull();
      expect((file as ReturnType<typeof buildSave>)?.life?.seaWarmth).toBeNull();
      expect(migrate(JSON.parse(JSON.stringify(file))).life?.seaWarmth).toBeNull();
    });
  }

  it('a valid list is kept on a restore past the sea, and a restore at sea still keeps it', () => {
    const { w } = newWorld({ seed: 6, sex: 'F', startStage: OI });
    const rolled = [...w.seaWarmth!];
    const { w: ret } = newWorld({ seed: 6, sex: 'F', startStage: RI });
    const { w: again } = newWorld({ seed: 6, sex: 'F' });
    again.restore({ ...ret.checkpoint, progress: { ...ret.progress } }, rolled);
    expect(again.seaWarmth).toEqual(rolled);
    // A copy: changing the caller's list later does not change the World's.
    rolled[0] = rolled[0] === 'warm' ? 'cool' : 'warm';
    expect(again.seaWarmth).not.toEqual(rolled);
  });
});

describe('review 6, finding 3: the outboard hum comes from the skiff as drawn', () => {
  it('the audio reads the skiffs where boats.ts puts them, not at the line ends', () => {
    const { w } = newWorld({ seed: 3, startStage: RI });
    const lines = w.live('netLine').map((e) => ({ x: e.pos.x, halfWidth: (e.size?.z ?? 0) / 2 }));
    expect(lines.length).toBeGreaterThan(0);
    const drawn = skiffLayout(lines, (x, z) => w.arena.floor(x, z), w.arena.surfaceY);
    // boats.ts: past the line's end by `offset`, the hull's middle half its length in, and a little downstream.
    const half = lines[0]!.halfWidth;
    expect(drawn[0]).toMatchObject({ x: lines[0]!.x + BOATS.beam * 0.9, z: half - BOATS.offset - BOATS.length / 2 });
    expect(skiffSpots(lines, (x, z) => w.arena.floor(x, z), w.arena.surfaceY)).toEqual(drawn.map((s) => ({ x: s.x, z: s.z })));
    // Loudest at the hull, not some 6 units off at the line's end.
    w.body.pos.x = drawn[0]!.x;
    w.body.pos.z = drawn[0]!.z;
    expect(readScene(w, emptyScene()).place.outboard).toBeCloseTo(1, 6);
  });

  it('no hum from a line whose skiff is not drawn (water too shallow to float it)', () => {
    const lines = [{ x: 52, halfWidth: 40 }, { x: 63, halfWidth: 40 }];
    // The first line's end is shallow, the second's deep.
    const floor = (_x: number, z: number) => (z > 0 ? -0.2 : -5);
    const spots = skiffLayout(lines, floor, 0);
    expect(spots).toHaveLength(1);
    expect(spots[0]!.end).toBe(-1);
    expect(skiffSpots(lines, floor, 0)).toHaveLength(1);
  });
});
