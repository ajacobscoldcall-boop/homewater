// Fresh look 2: the pure pieces of the presentation fixes (docs/freshlook2.md).
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../../src/sim/types';
import { LAKE, layoutLifeMap, type MapInput } from '../../src/ui/lifeMap';
import { capMarkers, dryPlace } from '../../src/ui/vitals';
import { DRY_GRAVEL, DRY_REACHES } from '../../src/sim/challenges/dryRun';
import { siblingCarriesOn } from '../../src/ui/text';
import { ringTexel } from '../../src/render/youGlow';
import { YOU_GLOW } from '../../src/render/youGlowConfig';
import { FLECK_LOOK, fleckNearFade } from '../../src/render/reddThreatsConfig';
import { advanceGuide, countGuideEvents, facingLine, freshGuideState, guideKey, guidePrompt, guideSteps, type GuideSnapshot } from '../../src/ui/tutorial';

const snap = (over: Partial<GuideSnapshot> = {}): GuideSnapshot => ({
  fishId: 'f1',
  stage: 'egg',
  role: null,
  alevin: null,
  yolk: 1,
  thrust: 0,
  depth: 1,
  x: 0,
  fryGrowth: 0,
  fryPhase: null,
  smoltSection: null,
  salt: null,
  schoolNear: 0,
  coast: null,
  spawn: null,
  yaw: 0,
  burst: false,
  ...over,
});
const ev = (type: SimEvent['type'], key?: string): SimEvent => ({ t: 0, type, ...(key ? { key } : {}) });
const alevin = (aligned: boolean) => ({ hatched: true, aligned, turning: false, ready: false, flowing: true, pocketSet: false });

describe('the fry card puts the fish in the lake', () => {
  const life = (stage: MapInput['stage']): MapInput => ({ habitat: 'creek', sex: 'F', isJack: null, oceanYears: null, lakeYears: null, stage, state: 'playing', deaths: [], name: 'Moss' });
  it('not back at the nest where the fry stretch of route begins', () => {
    for (const habitat of ['creek', 'river', 'beach'] as const) {
      const m = layoutLifeMap({ ...life('fry'), habitat });
      // At the lake (on or inside its shore), and the trail runs down to it from the nest.
      expect(((m.fish.x - LAKE.cx) / LAKE.rx) ** 2 + ((m.fish.y - LAKE.cy) / LAKE.ry) ** 2, habitat).toBeLessThanOrEqual(1.02);
      expect(m.reached).toBeGreaterThan(m.spans.fry[0]);
      expect(m.reached).toBeLessThanOrEqual(m.spans.fry[1]);
    }
  });
  it('the egg card still shows the nest', () => {
    const m = layoutLifeMap(life('egg'));
    expect(m.reached).toBe(0);
  });
});

describe('the egg guide says whether the alevin faces upstream', () => {
  it('a line for each, and nothing before hatching', () => {
    expect(facingLine(snap({ alevin: alevin(true) }))).toBe('facing upstream');
    expect(facingLine(snap({ alevin: alevin(false) }))).toMatch(/not facing upstream yet/);
    expect(facingLine(snap({ alevin: { ...alevin(true), hatched: false } }))).toBe('');
  });
  it('the facing, flood and waiting steps show it', () => {
    const steps = guideSteps('egg', null);
    const s = snap({ alevin: alevin(false), yolk: 0.4 });
    const shown = steps.map((st) => st.progress?.(s, {}) ?? '');
    expect(shown.filter((p) => /not facing upstream/.test(p)).length).toBe(3);
    expect(shown.find((p) => p.startsWith('yolk'))).toMatch(/^yolk 40% · not facing upstream/);
  });
});

describe('the silt step waits for the silt', () => {
  it('after the flood the guide is hidden until the silt warning, so it never sends the alevin up early', () => {
    const steps = guideSteps('egg', null);
    const silt = steps.findIndex((st) => st.text.startsWith('As silt clouds'));
    expect(silt).toBeGreaterThan(0);
    const s = snap({ alevin: alevin(true) });
    let st = { ...freshGuideState(guideKey(s)), index: silt };
    st = advanceGuide(st, s, 0.1);
    expect(st.index).toBe(silt);
    // Until then the box says what to do meanwhile (AI first-timer 7: it had vanished for about 20 s), not the silt step.
    expect(guidePrompt(st, s)?.waiting).toBe(true);
    expect(guidePrompt(st, s)?.text).not.toMatch(/silt/);
    st = countGuideEvents(st, [ev('warning', 'silt')]);
    expect(guidePrompt(st, s)?.text).toMatch(/^As silt clouds/);
  });
});

describe('the fry onboarding never holds the guide all summer', () => {
  it('a burst never pressed is passed over once the summer days begin', () => {
    const s = snap({ stage: 'fry' });
    let st = { ...freshGuideState(guideKey(s)), index: 2 };
    st = advanceGuide(st, s, 0.1);
    expect(guidePrompt(st, s)?.text).toMatch(/^Now a burst/);
    st = countGuideEvents(st, [ev('caption', 'fry.summer')]);
    st = advanceGuide(st, s, 0.1);
    expect(st.index).toBeGreaterThan(2);
    expect(guidePrompt(st, s)?.text).not.toMatch(/^Now a burst|^Change depth|^Swim/);
  });
});

describe('a crowd of rival markers on the spawning bed', () => {
  it('only the nearest two rivals keep a marker; a hot one and other threats always do', () => {
    const t = (id: number, label: string, x: number, hot = false) => ({ id, kind: label, marker: { x, y: 0, z: 0 }, at: { x, y: 0, z: 0 }, label, hot });
    const list = [t(1, 'rival', 9), t(2, 'rival', 2), t(3, 'bear', 30), t(4, 'rival', 5), t(5, 'rival', 20, true), t(6, 'rival', 14)];
    expect(capMarkers(list, { x: 0, y: 0, z: 0 }).map((m) => m.id)).toEqual([2, 3, 4, 5]);
    expect(capMarkers(list).length).toBe(list.length);
  });
});

describe('the death screen counts the siblings left after the one carrying on', () => {
  it('says what is left once this sibling takes over, and on Wild that the line ends with the last', () => {
    expect(siblingCarriesOn(5, false)).toMatch(/After this one, four siblings left\.$/);
    expect(siblingCarriesOn(2, true)).toMatch(/After this one, one sibling left\.$/);
    expect(siblingCarriesOn(1, true)).toMatch(/the last of the brood\. If it dies too, the line ends here\.$/);
    expect(siblingCarriesOn(1, false)).toMatch(/the last of the brood\.$/);
  });
});

describe('Running dry: the chip says pool or riffle while the pumps draw', () => {
  it('names a riffle, a pool and nothing on the gravel', () => {
    const riffle = DRY_REACHES.find((r) => r.kind === 'riffle')!;
    const pool = DRY_REACHES.find((r) => r.kind === 'pool')!;
    expect(dryPlace((riffle.x0 + riffle.x1) / 2)).toMatch(/riffle/);
    expect(dryPlace((pool.x0 + pool.x1) / 2)).toBe('in a deep pool');
    expect(dryPlace(DRY_GRAVEL + 2)).toBe('');
  });
});

describe('"this is you" in lit water', () => {
  it('a ring circles the fish: clear over it, a pale band, a dark edge outside, clear at the sprite edge', () => {
    // The fish reaches about 2 / size of the sprite's half-width: the ring stays clear of it.
    const fishEdge = 2 / YOU_GLOW.size;
    const [l0, l1] = YOU_GLOW.ring.light;
    expect(ringTexel(0).alpha).toBe(0);
    expect(ringTexel(fishEdge - 0.01).alpha).toBe(0);
    expect(l0).toBeGreaterThanOrEqual(fishEdge - 0.01);
    const pale = ringTexel((l0 + l1) / 2);
    expect(pale.pale).toBe(true);
    expect(pale.alpha).toBeGreaterThan(0.5);
    const dark = ringTexel(l1 + 0.03);
    expect(dark.pale).toBe(false);
    expect(dark.alpha).toBeGreaterThan(0.4);
    expect(ringTexel(YOU_GLOW.ring.dark).alpha).toBe(0);
    expect(ringTexel(1).alpha).toBe(0);
  });
});

describe('egg flow flecks at the lens', () => {
  it('shrink to nothing right at the camera and are whole by the alevin', () => {
    expect(fleckNearFade(0)).toBe(0);
    expect(fleckNearFade(FLECK_LOOK.nearFade[0])).toBe(0);
    expect(fleckNearFade(FLECK_LOOK.nearFade[1])).toBe(1);
    expect(fleckNearFade(1.3)).toBe(1);
  });
});
