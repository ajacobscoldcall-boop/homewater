/**
 * Review 18 (docs/review18.md): the river camera, the stray's sex and setup memory, the phone's reduced-motion cut and
 * the falls' side-channel mark, and the lake's merganser cues and food marks, read by someone who did not write them.
 */
import { describe, expect, it } from 'vitest';
import { fryBirdRead, type ActiveThreat } from '../../src/render/threats';
import { directionCues } from '../../src/app/screens/play';
import { wordsPoint } from '../../src/ui/vitals';
import { fryView } from '../../src/sim/stages/fry';
import { parseSetup, SETUP_DEFAULTS } from '../../src/app/setupMemory';
import { foundFromStray, foundLineage, markExtinct } from '../../src/sim/lineage';
import { newWorld } from './helpers';
import { Player } from './player';
import { fryWorld, toSummer } from './lake8Play';

describe('1. the lake\'s merganser read and the Dolly Varden\'s way never meet', () => {
  // fryBirdRead now runs through the bird's dive and chase too, ahead of the two-hunter words in actionFor; it is
  // "shallow" only over the weed shelf, which is the weed bed itself, where a fry is hidden and the char has no way
  // (fryCharWay null), so "out to deep water" can never stand beside "into the weeds" (checked, not changed).
  it('wherever the read is shallow the fry is in the weeds, on both difficulties', () => {
    for (const d of ['fieldGuide', 'wild'] as const) {
      const w = fryWorld(41, d);
      toSummer(w, new Player(w));
      const v = fryView(w)!;
      let shallow = 0;
      for (let x = v.weedEdge - 8; x <= v.weedEdge + 8; x += 0.25)
        for (let z = -10; z <= 10; z += 2)
          for (const above of [0.3, 1.5, 3]) {
            w.body.pos = { x, y: Math.min(w.arena.surfaceY - 0.2, w.arena.floor(x, z) + above), z };
            if (fryBirdRead(w) === 'shallow') {
              shallow++;
              expect(fryView(w)!.inWeeds, `${d} ${x},${z}`).toBe(true);
            }
          }
      expect(shallow).toBeGreaterThan(20);
    }
  });
});

describe('2. setup memory: damaged and old values', () => {
  it('reads defaults for anything damaged, partial, or of another shape', () => {
    for (const text of [null, '', 'not json', '[]', '"wild"', '42', 'null', '{"difficulty":"hard","sex":"X"}']) expect(parseSetup(text), String(text)).toEqual(SETUP_DEFAULTS);
    expect(parseSetup('{"difficulty":"wild","straySex":"M","habitat":"lake"}')).toEqual({ ...SETUP_DEFAULTS, difficulty: 'wild', straySex: 'M' });
  });
});

describe('3. the stray founding keeps the chosen sex and everything else', () => {
  it('a chosen sex changes only the sex: traits, year and run are as drawn', () => {
    const { p } = newWorld({ seed: 5, difficulty: 'wild' });
    const l = foundLineage(p, { preset: 'quick', sex: 'F', name: 'Alder', difficulty: 'wild', seed: 9, habitat: 'river' });
    markExtinct(l);
    const f = foundFromStray(p, l, 1234, 'Sedge', 'F');
    const m = foundFromStray(p, l, 1234, 'Sedge', 'M');
    expect(f.current.sex).toBe('F');
    expect(m.current.sex).toBe('M');
    expect(m.current.bv).toEqual(f.current.bv);
    expect(m.conditions).toEqual(f.conditions);
    expect(m.rngState).toBe(f.rngState);
    expect(m.strayAdult).toBe(true);
  });
});

describe('4. read aloud, the lake\'s deep water mark is said where its way out is, not where its lowered ring is drawn', () => {
  it('a ring drawn below the fry is not said to be "below" when the way out lies level with it', () => {
    const w = fryWorld(41, 'wild');
    toSummer(w, new Player(w));
    const fish = w.body.pos;
    // The ring as fryEscapes draws it over the shelf: 3 u below the fry; its way out 0.3 u below.
    const deep: ActiveThreat = { id: -4, kind: 'deep', marker: { x: fish.x + 8, y: fish.y - 3, z: fish.z }, at: { x: fish.x + 8, y: fish.y - 0.3, z: fish.z }, label: 'deep water · swim out', hot: false, opening: true };
    expect(wordsPoint(deep)).toBe(deep.at);
    // A camera looking down: anything more than 1 u below the fry is low on the screen.
    const project = (_x: number, y: number) => ({ x: 0.5, y: y < fish.y - 1 ? 0.9 : 0.5, behind: false });
    const cue = directionCues(w, [deep], [], null, '', project).find((c) => c.key === 'open:deep:-4');
    expect(cue?.where).toBe('ahead');
    // Any other opening is still said where its mark is drawn.
    const outlet: ActiveThreat = { ...deep, id: -7, kind: 'outlet', label: 'outlet' };
    expect(directionCues(w, [outlet], [], null, '', project).find((c) => c.key === 'open:outlet:-7')?.where).toBe('below');
  });
});
