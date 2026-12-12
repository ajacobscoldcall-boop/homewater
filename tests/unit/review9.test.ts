/**
 * Review 9 (docs/review9.md): the fixes merged after the four AI screen-only playtests, read by someone who did not
 * write them. One block per finding.
 */
import { describe, expect, it } from 'vitest';
import { DirectionVoice, type DirCue } from '../../src/app/directionVoice';
import { layoutMarkers, layoutOffTouch, markerRects, type Placed } from '../../src/ui/markerLayout';
import { clearOfCaptions, clearOfGuide } from '../../src/ui/vitals';
import { STAGE_IDS } from '../../src/sim/types';
import { oceanView } from '../../src/sim/stages/ocean';
import { intent, newWorld, run } from './helpers';
import { countGuideEvents, guideCovers, guideKey, guideSnapshot, guideSteps, passSkipped, type GuideState } from '../../src/ui/tutorial';
import type { SimEvent } from '../../src/sim/types';

describe('spoken directions: the egg turn cue follows the flood when it swings across (finding 1)', () => {
  const cfg = { changeGapMs: 4000, repeatMs: 12000, foodChangeGapMs: 9000, foodRepeatMs: 20000, holdMs: 3000 };
  const flow = (id: string): DirCue[] => [{ key: 'flow', id, where: null, rank: 1.2, cutAfterMs: 1500, leadInMs: 700 }];

  it('"turn left" then, two seconds later as the flood swings, "turn right" is said at once, not 12 s on', () => {
    const v = new DirectionVoice(cfg);
    expect(v.update(flow('egg.cue.left'), 0).map((d) => d.id)).toEqual(['egg.cue.left']);
    for (let t = 16; t < 2000; t += 16) expect(v.update(flow('egg.cue.left'), t)).toEqual([]);
    expect(v.update(flow('egg.cue.right'), 2000).map((d) => d.id)).toEqual(['egg.cue.right']);
    // And back again (the flood swings every couple of seconds).
    expect(v.update(flow('egg.cue.right'), 3000)).toEqual([]);
    expect(v.update(flow('egg.cue.left'), 4000).map((d) => d.id)).toEqual(['egg.cue.left']);
  });

  it('a "turn left" still waiting to be read is dropped once the cue says turn right', () => {
    const v = new DirectionVoice(cfg);
    v.update(flow('egg.cue.left'), 0);
    expect(v.holds('flow', null, 0, 'egg.cue.left')).toBe(true);
    v.update(flow('egg.cue.right'), 500);
    expect(v.holds('flow', null, 500, 'egg.cue.left')).toBe(false);
    expect(v.holds('flow', null, 500, 'egg.cue.right')).toBe(true);
  });

  it('a cue whose words stay the same still waits out the change gap (a hunter moving across the screen)', () => {
    const v = new DirectionVoice(cfg);
    const bear = (where: DirCue['where']): DirCue[] => [{ key: 'threat:bear:1', id: 'hud.cue.threat', what: 'Bear', where, rank: 0.5 }];
    v.update(bear('left'), 0);
    expect(v.update(bear('right'), 1000)).toEqual([]);
    expect(v.update(bear('right'), 4000).length).toBe(1);
  });
});

describe('markers off a touch screen keep off the Field guide box after labels are spread (finding 3)', () => {
  const VW = 1280;
  const VH = 720;
  // The guide box top left (styles.css #guide: 16 px in, 64 px down, 380 px wide) and three arrows at the left edge
  // under it, all toward the same place off screen.
  const guide = { left: 16 / VW, top: 64 / VH, right: 396 / VW, bottom: 216 / VH };
  const arrows = (): (Placed & { hot: boolean })[] => [0, 1, 2].map(() => ({ x: 0.06, y: 0.25, off: true, angle: Math.PI, label: 'char', hot: true }));
  const px = (b: { left: number; top: number; right: number; bottom: number }) => ({ l: b.left * VW, t: b.top * VH, r: b.right * VW, b: b.bottom * VH });
  const onGuide = (ms: Placed[]) => ms.some((m) => markerRects(m, VW, VH).some((r) => r.l < px(guide).r && px(guide).l < r.r && r.t < px(guide).b && px(guide).t < r.b));

  it('before: clearing the box, then spreading labels with no boxes, puts one back on the guide', () => {
    expect(onGuide(layoutMarkers(clearOfCaptions(clearOfGuide(arrows(), guide), null), [], VW, VH))).toBe(true);
  });

  it('now: none is left on the guide box', () => {
    const ms = layoutOffTouch(arrows(), guide, null, VW, VH);
    expect(onGuide(ms)).toBe(false);
    // Still at the left edge, pointing the same way.
    for (const m of ms) expect(m.off).toBe(true);
  });

  it('with no guide and no caption box it is the plain label layout', () => {
    const a = layoutOffTouch(arrows(), null, null, VW, VH).map((m) => [m.x, m.y]);
    const b = layoutMarkers(arrows(), [], VW, VH).map((m) => [m.x, m.y]);
    expect(a).toEqual(b);
  });
});

describe('the sea: the hunted patch and the "thick food" mark (finding 2, left for the owner)', () => {
  // DESIGN, the ocean journey and the Field guide all say the season's hunter comes where the food is thickest. In the
  // second autumn at sea the hunter is a salmon shark (deep), but autumn puts 60% of the food in the shallow patch
  // (ocean.shallowShare.autumn), so the HUD's "thick food" mark and the brighter glow sit on the patch with less food.
  // Resolved by the coordinator: the hunted patch holds the larger share in every season (foodShallowShare).
  it('in every season the patch the hunter comes to has the most food', () => {
    const oi = STAGE_IDS.indexOf('ocean' as never);
    const { w } = newWorld({ seed: 3, sex: 'F' });
    w.debugJumpTo(oi);
    w.restore({ stageIndex: oi, marker: 5, progress: { ...w.progress, isJack: false, oceanYears: 2, adultSize: 1, growthPerf: 0.5 } });
    for (let i = 0; i < 600 && oceanView(w)?.phase !== 'season'; i++) run(w, 0.1, () => intent({}));
    const v = oceanView(w)!;
    const live = (y: number) => w.live('herring').filter((h) => h.home && Math.abs(h.home.y - y) < 0.01).length;
    const rich = v.patches.find((p) => p.rich)!;
    const other = v.patches.find((p) => !p.rich)!;
    expect(live(rich.y)).toBeGreaterThan(live(other.y));
  });
});

describe("the Field guide in a stray's shorter nest: a warning that skips a waiting step is not shown twice (finding 4)", () => {
  // Since the AI first-timer fixes a Field guide line is guided until its first spawn, so a stray after a lost brood
  // plays the later-life nest (the flood and one other event) with the guide. With the pocket and then the flood, the
  // guide waits (hidden) on the sculpin's step when the flood's warning comes. The captions of that batch were weighed
  // against the sculpin's step, so the flood's warning showed as a caption, and the next frame the flood's step said
  // the same thing beside it.
  const { w } = newWorld({ seed: 5 });
  const snap = guideSnapshot(w);
  const steps = guideSteps('egg', null, snap.flags);
  const sculpinStep = steps.findIndex((s) => s.covers?.includes('egg.sculpin'));
  const floodStep = steps.findIndex((s) => s.covers?.includes('egg.floodComing'));
  const waiting: GuideState = { key: guideKey(snap), index: sculpinStep, held: 0, counts: { 'warning.pocket': 1, 'egg.breathing': 1 }, obs: { left: 0, right: 0, down: 0, up: 0, bursts: 0, last: null } };
  const batch = [
    { type: 'warning', key: 'flood' },
    { type: 'caption', key: 'egg.floodComing' },
  ] as SimEvent[];

  it('before: the waiting step does not cover the flood warning, which then shows beside the flood step', () => {
    const st = countGuideEvents(waiting, batch);
    expect(guideCovers('egg', null, st.index, 'egg.floodComing', true, snap.flags)).toBe(false);
    expect(floodStep).toBe(sculpinStep + 1);
  });

  it('now: the step the warning passes over is passed at once, and the flood step covers its warning', () => {
    const st = passSkipped(countGuideEvents(waiting, batch), snap);
    expect(st.index).toBe(floodStep);
    expect(guideCovers('egg', null, st.index, 'egg.floodComing', true, snap.flags)).toBe(true);
  });

  it('a step that is only done (not skipped) still waits for the frame', () => {
    const st = passSkipped({ ...waiting, index: sculpinStep, counts: { 'warning.sculpin': 1, 'egg.sculpinGone': 1 } }, snap);
    expect(st.index).toBe(sculpinStep);
  });

  it('a warning of a step not yet due is not hidden by a later step (the waiting step covers no loosening line)', () => {
    const st = passSkipped(countGuideEvents(waiting, [{ type: 'caption', key: 'egg.loosening' }] as SimEvent[]), snap);
    expect(st.index).toBe(sculpinStep);
    expect(guideCovers('egg', null, st.index, 'egg.loosening', true, snap.flags)).toBe(false);
  });
});

describe('the caption tables agree with each other (checked, review 9)', () => {
  it('no line must come before a line it also leads (LEADS has no cycle) and none is both led and dropped by the same line', async () => {
    const { LEADS, SUPERSEDES } = await import('../../src/app/captionConfig');
    const keys = new Set(Object.keys(LEADS));
    for (const [id, before] of Object.entries(LEADS)) {
      for (const b of before) {
        expect(keys.has(b) && (LEADS[b] ?? []).includes(id), `${id} <-> ${b}`).toBe(false);
        expect(SUPERSEDES[id] ?? [], `${id} both leads and drops ${b}`).not.toContain(b);
      }
    }
  });
});
