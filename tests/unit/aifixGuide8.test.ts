/**
 * The Field guide and the captions after the AI first-timer's eighth round (docs/aiplay/firsttimer8.md problems 5, 6,
 * 7 and 10; docs/aiplay/fixes-guide8.md): the box's count, the smolt run's split step, the home river's box for a
 * sibling resumed at the river mouth, the lake day's readout, lines that came back after they no longer applied, a
 * line held while gulls are overhead, the swim-up line, the return's objective from a checkpoint and the warm river's
 * card line, the flood for a person reading the screen 0.8 s late, the nest's ring and the lake's moonlit nights.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { alevinView } from '../../src/sim/stages/egg';
import { riverWarmth } from '../../src/sim/stages/returnWater';
import { yearFavours } from '../../src/sim/genetics';
import { wrapAngle } from '../../src/sim/vec';
import { World } from '../../src/sim/world';
import type { Difficulty } from '../../src/sim/params';
import type { SimEvent } from '../../src/sim/types';
import { CaptionQueue, type QueueEvent } from '../../src/app/captionQueue';
import { CAPTION_QUEUE, captionTier, heldNow, SUPERSEDES } from '../../src/app/captionConfig';
import { advanceGuide, countGuideEvents, freshGuideState, guideCount, guideCovers, guideKey, guidePrompt, guideSteps, type GuideSnapshot, type GuideState } from '../../src/ui/tutorial';
import { objectiveFor, caption } from '../../src/ui/text';
import { lakeNightLift } from '../../src/render/fryNight';
import { YouGlow } from '../../src/render/youGlow';
import { newWorld } from './helpers';
import { Player, SEC } from './player';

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
const start = (s: GuideSnapshot): GuideState => freshGuideState(guideKey(s));
const shownCount = (st: GuideState, s: GuideSnapshot) => {
  const p = guidePrompt(st, s);
  return p ? `${p.count.step} of ${p.count.total}` : null;
};

describe('the box counts the steps a player sees (problem 6: "4 to 6", "3 to 5", "2 to 4")', () => {
  it('the fry: feeding done as the summer begins, the passed-over lesson step is left out of the count', () => {
    // Onboarding done (three steps seen), then the feed step.
    let s = snap({ stage: 'fry', thrust: 1, fryPhase: 'lesson' });
    let st = start(s);
    st = { ...st, index: 3, unseen: 0, own: true };
    expect(shownCount(st, s)).toBe('4 of 9');
    // The fifth bite as the summer's days begin: the weed-edge lesson's step goes by unseen.
    s = snap({ stage: 'fry', thrust: 1, fryPhase: 'summer', fryTod: 'day' });
    st = advanceGuide(countGuideEvents(st, Array.from({ length: 5 }, () => ev('eat'))), s, 0.1);
    expect(guidePrompt(st, s)?.text).toMatch(/^Live the lake days/);
    // Before, "step 6 of 9": now the next number, and one fewer in all.
    expect(shownCount(st, s)).toBe('5 of 8');
  });

  it('the smolt run: the split in view and a channel taken at once, the split step still shows (and its line is not lost)', () => {
    const at = (channel: GuideSnapshot['channel'], x = 100) => snap({ stage: 'smolt', smoltSection: 'river', depth: 1, x, channel });
    let st = start(at(null));
    // The school step and the outlet step, each on screen a while.
    st = advanceGuide(st, snap({ stage: 'smolt', smoltSection: 'outlet', schoolNear: 0, thrust: 1 }), 0.1);
    st = advanceGuide(st, snap({ stage: 'smolt', smoltSection: 'outlet', schoolNear: 5, thrust: 1 }), 2);
    st = advanceGuide(st, snap({ stage: 'smolt', smoltSection: 'outlet', schoolNear: 5, thrust: 1 }), 2);
    st = advanceGuide(st, at({ ahead: false, at: 'main', chosen: null, x1: 185 }), 0.1);
    // The bird step, just shown (its minShow of 5 s holds it).
    st = advanceGuide(st, at({ ahead: false, at: 'main', chosen: null, x1: 185 }), 1);
    expect(guidePrompt(st, at({ ahead: false, at: 'main', chosen: null, x1: 185 }))?.text).toMatch(/^Birds next/);
    // The split comes into view, and the fish is in the side channel within the same second (the playtest's turns 432-436).
    const chosen = at({ ahead: true, at: 'side', chosen: 'side', x1: 185 }, 110);
    st = advanceGuide(st, at({ ahead: true, at: 'main', chosen: null, x1: 185 }, 95), 0.1);
    expect(guidePrompt(st, chosen)?.text).toMatch(/river splits/);
    st = advanceGuide(st, chosen, 0.5);
    // Before: the bird step held 5 s, then the split's step was done and passed in one frame, unseen.
    expect(guidePrompt(st, chosen)?.text).toMatch(/river splits/);
    expect(shownCount(st, chosen)).toBe('4 of 6');
    // It stays its minShow, then the next step follows as step 5.
    st = advanceGuide(st, chosen, 5);
    expect(guidePrompt(st, chosen)?.text).toMatch(/^On to the sea/);
    expect(shownCount(st, chosen)).toBe('5 of 6');
    // Its caption stays the guide's while the step is to come; once that step will be passed over, it is not.
    expect(guideCovers('smolt', null, 2, 'smolt.split', false)).toBe(true);
    const gone = (step: (typeof guideSteps extends (...a: never[]) => infer R ? R : never)[number]) => !!step.skipIf?.(at({ ahead: true, at: 'main', chosen: null, x1: 185 }, 190), {});
    expect(guideCovers('smolt', null, 2, 'smolt.split', false, undefined, gone)).toBe(false);
  });

  it('the return: a sibling resumed at the river mouth gets the box at once, counted from 1', () => {
    const s = snap({ stage: 'return', coast: 40, x: 90 });
    const st = advanceGuide(start(s), s, 0.1);
    const p = guidePrompt(st, s);
    // Before: the practice ledge's step waited for the ledge with no words, so the box was gone up the whole river.
    expect(p?.text).toMatch(/^Swim on up the home river/);
    expect(p?.waiting).toBe(true);
    expect(shownCount(st, s)).toBe('1 of 5');
    // Near the ledge its own step shows, as the next number.
    const near = snap({ stage: 'return', coast: 40, x: 125, practiceX: [128, 134] });
    const st2 = advanceGuide(st, near, 0.1);
    expect(guidePrompt(st2, near)?.text).toMatch(/practise a hop/);
    expect(shownCount(st2, near)).toBe('1 of 5');
  });

  it('guideCount: nothing unseen reads as before', () => {
    expect(guideCount({ index: 2 }, 8)).toEqual({ step: 3, total: 8 });
    expect(guideCount({ index: 5, unseen: 2 }, 8)).toEqual({ step: 4, total: 6 });
  });
});

describe('the lake day says what to do now, and the box pulses when it changes (problem 6: dusk came unannounced)', () => {
  it('each time of day has its move in the readout; a change of time of day is the step\'s attention', () => {
    const days = guideSteps('fry', null).find((s) => /^Live the lake days/.test(s.text))!;
    const line = (tod: GuideSnapshot['fryTod']) => days.progress!(snap({ stage: 'fry', fryPhase: 'summer', fryTod: tod, fryGrowth: 0.3 }), {});
    expect(line('dusk')).toMatch(/^dusk: rise \(Space\) to the gold swarms and feed now/);
    expect(line('dawn')).toMatch(/^dawn: feed at the gold swarms/);
    expect(line('day')).toMatch(/^day: stay deep \(C\)/);
    expect(line('night')).toMatch(/^night:/);
    const st = { ...start(snap({ stage: 'fry' })), index: 5 };
    expect(guidePrompt(st, snap({ stage: 'fry', fryPhase: 'summer', fryTod: 'day' }))?.attention).toBe('day');
    expect(guidePrompt(st, snap({ stage: 'fry', fryPhase: 'summer', fryTod: 'dusk' }))?.attention).toBe('dusk');
  });
});

describe('captions that no longer apply (problem 6)', () => {
  const item = (id: string, now: number) => ({ id, vars: {}, tier: captionTier(id), text: id, at: now });

  it('a line cut by a warning comes back only within requeueKeepMs ("Free. The hook tore loose…" came back 7 s later)', () => {
    const q = new CaptionQueue();
    const shown: string[] = [];
    const tick = (t: number) => q.tick(t).forEach((e: QueueEvent) => e.type === 'show' && shown.push(e.item.id));
    q.push(item('return.unhooked', 0), 0);
    tick(0);
    // A bear's warning 0.6 s later cuts it, and its "go now" follows; together they hold the box past 4 s.
    q.push(item('return.bearAgain', 600), 600);
    tick(600);
    q.push(item('return.bearGo', 3500), 3500);
    for (let t = 600; t <= 12000; t += 50) tick(t);
    expect(shown).toEqual(['return.unhooked', 'return.bearAgain', 'return.bearGo']);
    // Cut by a short warning, it still comes back (the requeue's purpose).
    const q2 = new CaptionQueue();
    const shown2: string[] = [];
    q2.push(item('return.migrants', 0), 0);
    q2.tick(0).forEach((e) => e.type === 'show' && shown2.push(e.item.id));
    q2.push(item('return.bear', 500), 500);
    for (let t = 500; t <= 8000; t += 50) q2.tick(t).forEach((e) => e.type === 'show' && shown2.push(e.item.id));
    expect(shown2).toEqual(['return.migrants', 'return.bear', 'return.migrants']);
    expect(CAPTION_QUEUE.requeueKeepMs).toBeLessThan(CAPTION_QUEUE.maxWaitMs.science);
  });

  it('"Ready for the sea" is held (not aged out) while gulls are overhead, cut if up, and shown once they go', () => {
    const q = new CaptionQueue();
    const shown: string[] = [];
    const tick = (t: number) => q.tick(t).forEach((e) => e.type === 'show' && shown.push(e.item.id));
    q.push(item('smolt.seal', 0), 0);
    tick(0);
    q.push(item('estuary.ready', 1000), 1000);
    // Gulls come over before the seal's line is done: the ready line waits, for longer than a do-line's 10 s.
    for (let t = 1000; t <= 15000; t += 50) {
      q.hold(new Set(['estuary.ready']), t);
      tick(t);
    }
    expect(shown).toEqual(['smolt.seal']);
    for (let t = 15000; t <= 16000; t += 50) {
      q.hold(new Set(), t);
      tick(t);
    }
    expect(shown).toEqual(['smolt.seal', 'estuary.ready']);
    // Up when the gulls come: it is cut and put back.
    q.hold(new Set(['estuary.ready']), 16500);
    expect(q.current).toBeNull();
    expect(q.waiting.map((w) => w.id)).toContain('estuary.ready');
  });

  it('heldNow holds the ready line in the smolt run while a bird shadow is up, and nothing else', () => {
    const { w } = newWorld({ seed: 3 });
    w.debugJumpTo(2);
    expect(heldNow(w).size).toBe(0);
    w.spawn('birdShadow', { x: w.body.pos.x, y: 0, z: w.body.pos.z }, { radius: 1 });
    expect([...heldNow(w)]).toEqual(['estuary.ready']);
  });

  it('the swim-up line is a warning: it cuts in over the silt\'s science line (it came at 1% yolk)', () => {
    expect(captionTier('egg.ready')).toBe('warning');
    const q = new CaptionQueue();
    const shown: { id: string; at: number }[] = [];
    q.push(item('egg.siltOver', 0), 0);
    q.tick(0).forEach((e) => e.type === 'show' && shown.push({ id: e.item.id, at: 0 }));
    q.push(item('egg.ready', 500), 500);
    for (let t = 500; t <= 2000; t += 50) q.tick(t).forEach((e) => e.type === 'show' && shown.push({ id: e.item.id, at: t }));
    expect(shown[1]).toEqual({ id: 'egg.ready', at: 500 });
    // In a guided nest the step on screen when the yolk runs low says it (the next step, "Now swim straight up").
    const steps = guideSteps('egg', null);
    const wait = steps.findIndex((s) => /Wait for the yolk to run low/.test(s.text));
    expect(guideCovers('egg', null, wait, 'egg.ready', true)).toBe(true);
  });

  it('over the falls, the rapids\' lines are past ("Slack water behind the boulder" stayed up through the leap)', () => {
    expect(SUPERSEDES['return.falls']).toEqual(expect.arrayContaining(['return.eddy', 'return.rapids']));
    expect(SUPERSEDES['return.firstLeap']).toEqual(expect.arrayContaining(['return.eddy', 'return.rapids']));
  });
});

describe('the return from a checkpoint, and a warm river the year line does not name', () => {
  it('a sibling resumed up the return is told what lies ahead, not the coast behind it', () => {
    expect(objectiveFor('return', 0)).toMatch(/^Follow the faint magnetic track/);
    for (const m of [1, 2, 3]) expect(objectiveFor('return', m)).not.toMatch(/magnetic track|nets/);
    expect(objectiveFor('return', 1)).toMatch(/falls/);
    expect(objectiveFor('return', 3)).toMatch(/^Wait in the lake/);
  });

  it('a late fish in a high-water year a shade warm: the river runs warm, the year line says only high water', () => {
    const { w } = newWorld({ seed: 4 });
    Object.assign(w.conditions, { flow: 1.25, temperature: 1.08, runSize: 0.8 });
    w.fish.z.runTiming = 1.6;
    w.debugJumpTo(4);
    expect(yearFavours(w.conditions)).not.toContain('year.warm');
    expect(riverWarmth(w)).toBeGreaterThanOrEqual(w.p.get('return.water.refugeWarmth'));
    expect(caption('card.warmRiver')).toMatch(/runs warm/);
  });
});

/** An egg-stage world, a later life (the flood and one other event). */
function eggWorld(seed: number, difficulty: Difficulty): World {
  const { w: w0, p } = newWorld({ seed, difficulty });
  return new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty, siblings: 0, seed: seed * 31 + 7, firstLife: false });
}

describe('the flood, for a person reading the screen 0.8 s late (problem 5)', () => {
  /**
   * Until the flood's warning the alevin is held facing upstream (the events before it are other tests'). From the
   * warning: right down in the gravel, steering by where the flecks and the upstream arrow showed upstream 0.8 s ago,
   * with its own heading seen at once, as a person watching the alevin turn does.
   */
  function flood(seed: number, difficulty: Difficulty): 'lived' | 'lost' | 'none' {
    const w = eggWorld(seed, difficulty);
    const a = new Player(w);
    const flows: number[] = [];
    let started = false;
    a.for(400, () => {
      const v = alevinView(w)!;
      flows.push(v.currentAngle);
      if (a.saw('egg.floodOver')) return true;
      if (!a.saw('egg.floodComing')) {
        w.body.yaw = wrapAngle(v.currentAngle + Math.PI);
        w.body.energy = 1;
        a.hold('dive');
        return;
      }
      started = true;
      const lag = Math.round(0.8 * SEC);
      const seen = flows.length > lag ? flows[flows.length - 1 - lag]! : v.currentAngle;
      a.hold('dive');
      a.faceKeys(wrapAngle(seen + Math.PI), 0.25);
    });
    if (!started) return 'none';
    return w.status === 'dead' ? 'lost' : 'lived';
  }

  it('Field guide: every flood ridden out; Wild: nearly every one', () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const) {
      let lost = 0;
      let floods = 0;
      for (let seed = 1; seed <= 24; seed++) {
        const r = flood(seed, difficulty);
        if (r === 'none') continue;
        floods++;
        if (r === 'lost') lost++;
      }
      expect(floods, difficulty).toBeGreaterThanOrEqual(12);
      expect(lost, difficulty).toBeLessThanOrEqual(difficulty === 'wild' ? Math.ceil(floods * 0.1) : 0);
    }
  }, 120000);
});

describe('small faults', () => {
  it('the nest\'s ring is drawn over the gravel (it was cut along the bed\'s surface), and only there', () => {
    const scene = new THREE.Scene();
    const glow = new YouGlow(scene);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.3), new THREE.MeshBasicMaterial());
    const { w } = newWorld({ seed: 2 });
    w.stageTime = 0.5;
    w.spawn('brood', { x: 1, y: -1.5, z: 0 }, { radius: 0.1, state: 'hidden' });
    glow.update(w, mesh, false);
    expect(glow.shade.visible).toBe(true);
    expect((glow.shade.material as THREE.SpriteMaterial).depthTest).toBe(false);
    w.debugJumpTo(2);
    w.stageTime = 0.5;
    glow.update(w, mesh, false);
    expect((glow.shade.material as THREE.SpriteMaterial).depthTest).toBe(true);
  });

  it('the lake at night: a moonlit floor and a blue tint at full night, none by day', () => {
    expect(lakeNightLift(1, 0.5, 0.14)).toEqual({ light: 0, tint: 0 });
    const night = lakeNightLift(0.14, 0.5, 0.14);
    expect(night.light).toBeGreaterThan(0.2);
    expect(night.tint).toBeGreaterThan(0.3);
  });
});
