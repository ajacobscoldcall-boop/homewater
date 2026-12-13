/**
 * Review 16 (docs/review16.md): the river and bears round (docs/aiplay/fixes-wild6.md) and the phone marks round
 * (docs/aiplay/fixes-phone6.md) of 13 Dec, by a reader who did not write them.
 */
import { describe, expect, it } from 'vitest';
import { Vitals } from '../../src/ui/vitals';
import type { HudView } from '../../src/ui/hudView';
import { returnLayout } from '../../src/sim/stages/return';
import { inRapids } from '../../src/ui/wayCues';
import { newWorld } from './helpers';
import { addedWarningLines } from '../../src/app/captionConfig';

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

describe('review 16: the stuck chip keeps its side for a second, counted afresh each time it shows', () => {
  it('a chip gone and back does not change side at once on time the other side held before', () => {
    const { w } = newWorld({ startStage: 4, seed: 3, difficulty: 'wild' });
    const lay = returnLayout(w)!;
    // In the home river below the rapids (not in them: there the chip says bursts, not a turn).
    w.body.pos = { x: lay.coast + 20, y: -1, z: lay.homeMouth };
    expect(inRapids(w)).toBe(false);
    const v = new Vitals();
    let stuck = true;
    // The stuck watch's own reckoning is not what is checked here: say stuck or not, frame by frame.
    (v.stuck as unknown as { step: () => void }).step = () => void (v.stuck.stuck = stuck);
    const { hud, text } = fakeHud();
    const dt = 1 / 60;
    const frames = (s: number, turn: 1 | -1) => {
      for (let t = 0; t < s; t += dt) v.update(hud, w, dt, true, { documentary: false, wayTurn: turn });
    };
    frames(0.2, 1);
    expect(text.get('hud-water')).toMatch(/turn right/);
    // The marks name the other side for most of a second: the chip holds.
    frames(0.85, -1);
    expect(text.get('hud-water')).toMatch(/turn right/);
    // Unstuck a moment: the chip goes.
    stuck = false;
    frames(0.1, -1);
    expect(text.get('hud-water') ?? '').not.toMatch(/stuck/);
    // Stuck again, the marks saying right on its first frame and left from the next (they were mid-change). The chip
    // holds right for a whole second; the time left over from before (0.85 s) is not counted.
    stuck = true;
    frames(dt / 2, 1);
    frames(0.3, -1);
    expect(text.get('hud-water')).toMatch(/turn right/);
    frames(0.8, -1);
    expect(text.get('hud-water')).toMatch(/turn left/);
  });
});

describe('review 16: a Dolly Varden\'s added line does not argue with the two-hunter order (phone and Documentary rounds)', () => {
  const charWarns = [{ type: 'warning', key: 'trout' }];
  it('with a merganser hunting too near the weeds, the shell adds no "dart into the weeds" over the first hunter\'s order', () => {
    expect(addedWarningLines(charWarns, 'fry', null, false, { agree: false })).toEqual([]);
  });
  it('out in open water, where one order serves both, and with the char alone, the char line comes as before', () => {
    expect(addedWarningLines(charWarns, 'fry', null, false, { agree: true })).toEqual(['fry.trout']);
    expect(addedWarningLines(charWarns, 'fry', null, false, null)).toEqual(['fry.trout']);
    expect(addedWarningLines(charWarns, 'fry', null, true, null)).toEqual(['fry.lessonRings']);
  });
});
