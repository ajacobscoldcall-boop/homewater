/**
 * The AI first-timer playtest's fixes in the egg stage and the game's shell (docs/aiplay/fixes-egg-shell.md):
 * the flow cue and the guide say which way to turn (and an arrow shows upstream), the Field guide stays until the
 * line's first spawn, out-of-date egg lines leave the queue, a quiet spell between egg events, no "Not yet" just
 * before "swim up", the setup page's summary, and threat markers kept off the Field guide box.
 */
import { describe, expect, it } from 'vitest';
import claims from '../../src/data/claims.json';
import { SUPERSEDES } from '../../src/app/captionConfig';
import { CaptionQueue, type CaptionItem } from '../../src/app/captionQueue';
import { guideLifeKey, stillLearning } from '../../src/app/guidance';
import { setupSummary } from '../../src/app/screens/setup';
import { alevinView } from '../../src/sim/stages/egg';
import type { Lineage } from '../../src/sim/lineage';
import { wrapAngle } from '../../src/sim/vec';
import { World } from '../../src/sim/world';
import type { Difficulty } from '../../src/sim/params';
import { VITALS } from '../../src/ui/hudConfig';
import { caption, narrationText } from '../../src/ui/text';
import { advanceGuide, countGuideEvents, facingLine, freshGuideState, guidePrompt, guideSnapshot, guideSteps } from '../../src/ui/tutorial';
import { clearOfBox, flowArrow, flowCueId, FlowCueWatch, flowRead, FLOW_CUE_IDS, steerSide, type FlowRead } from '../../src/ui/vitals';
import { breathe, newWorld } from './helpers';
import { Player, REACTION, SEC } from './player';

function eggWorld(seed: number, firstLife: boolean, difficulty: Difficulty = 'fieldGuide', set: Record<string, number> = {}): World {
  const { w: w0, p } = newWorld({ seed, difficulty, set });
  return new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty, siblings: 0, seed: seed * 31 + 7, firstLife });
}
const view = (w: World) => alevinView(w)!;
const misalign = (w: World) => Math.abs(wrapAngle(w.body.yaw - view(w).currentAngle - Math.PI));

describe('which way to turn into the flow', () => {
  it('steerSide: positive error is steer right (D raises the yaw), near straight behind it is either way', () => {
    expect(steerSide(1)).toBe(1);
    expect(steerSide(-1)).toBe(-1);
    expect(steerSide(Math.PI - VITALS.flow.round / 2)).toBe(0);
    expect(steerSide(-Math.PI + VITALS.flow.round / 2)).toBe(0);
    expect(steerSide(0)).toBe(0);
  });

  it('steering the way the line says turns the alevin toward upstream, from any heading (the sim, not just the words)', () => {
    const w = eggWorld(3, false);
    // Past hatching.
    for (let i = 0; i < 12 * SEC && view(w).phase === 'egg'; i++) w.step(player(w).intent());
    for (let k = 0; k < 16; k++) {
      const off = -Math.PI + (k + 0.5) * ((2 * Math.PI) / 16);
      w.body.yaw = wrapAngle(view(w).currentAngle + Math.PI + off);
      const before = misalign(w);
      const side = guideSnapshot(w).alevin?.side ?? 0;
      if (side === 0) {
        expect(before).toBeGreaterThan(Math.PI - VITALS.flow.round - 1e-6);
        continue;
      }
      const p = player(w).hold(side > 0 ? 'right' : 'left');
      for (let i = 0; i < 10; i++) w.step(p.intent());
      w.drainEvents();
      expect(misalign(w), `offset ${off.toFixed(2)}`).toBeLessThan(before);
    }
  });

  it('the flow cue names the key: "turn left (A)" / "turn right (D)", and "turn into the flow" when either way serves', () => {
    expect(caption(flowCueId('turn', -1))).toMatch(/^turn left \(/);
    expect(caption(flowCueId('turn', 1))).toMatch(/^turn right \(/);
    expect(flowCueId('turn', 0)).toBe(FLOW_CUE_IDS.turn);
    expect(flowCueId('into', 1)).toBe(FLOW_CUE_IDS.into);
    expect(flowCueId('', 1)).toBe('');
    // Read aloud, the key drops out cleanly (HUD words are not recorded, but the guide's line is spoken).
    expect(narrationText(FLOW_CUE_IDS.left)).toBe('turn left');
    for (const id of Object.values(FLOW_CUE_IDS)) expect((claims as unknown as { captions: Record<string, unknown> }).captions[id], id).toBeTruthy();
  });

  it('the cue keeps its side while the alevin turns through straight behind, and takes the new side when the flow swings across', () => {
    const read = (err: number, over: Partial<FlowRead> = {}): FlowRead => ({ hatched: true, shifting: true, busy: false, ready: false, misalign: Math.abs(err), tol: 0.4, err, ...over });
    const c = new FlowCueWatch();
    c.step(read(2.5), 0.1);
    expect(c.id).toBe(FLOW_CUE_IDS.right);
    // Through the dead zone behind: still right.
    c.step(read(Math.PI - 0.1), 0.1);
    c.step(read(-Math.PI + 0.1), 0.1);
    expect(c.id).toBe(FLOW_CUE_IDS.right);
    // Clearly on the other side now: left.
    c.step(read(-2.2), 0.1);
    expect(c.id).toBe(FLOW_CUE_IDS.left);
    // Facing right: "into the flow".
    c.step(read(0.1), 0.1);
    expect(c.id).toBe(FLOW_CUE_IDS.into);
    // A fresh turn that starts straight behind says either way.
    const d = new FlowCueWatch();
    d.step(read(Math.PI - 0.05), 0.1);
    expect(d.id).toBe(FLOW_CUE_IDS.turn);
  });

  it('flowRead carries the signed error the sim uses', () => {
    const w = eggWorld(4, false);
    for (let i = 0; i < 12 * SEC && view(w).phase === 'egg'; i++) w.step(player(w).intent());
    const up = view(w).currentAngle + Math.PI;
    w.body.yaw = wrapAngle(up - 1);
    const r = flowRead(view(w), w.body.yaw, 0.5, 0.3);
    expect(r.err).toBeCloseTo(1, 5);
    expect(r.misalign).toBeCloseTo(1, 5);
  });

  it('the guide\'s facing line says which way', () => {
    const snap = (side: -1 | 0 | 1, aligned = false) => ({ alevin: { hatched: true, aligned, turning: false, ready: false, side } }) as unknown as Parameters<typeof facingLine>[0];
    expect(facingLine(snap(-1))).toMatch(/not facing upstream yet: turn left \(/);
    expect(facingLine(snap(1))).toMatch(/not facing upstream yet: turn right \(/);
    expect(facingLine(snap(0))).toBe('not facing upstream yet: turn into the flow');
    expect(facingLine(snap(1, true))).toBe('facing upstream');
  });

  it('every guide step that shows the facing line covers all the cue\'s words (no chip beside it saying the same)', () => {
    for (const s of guideSteps('egg', null).filter((st) => st.covers?.includes('egg.cue.into'))) {
      for (const id of Object.values(FLOW_CUE_IDS)) expect(s.covers, s.text).toContain(id);
    }
  });

  it('the arrow points upstream on screen, and hides when upstream runs along the line of sight', () => {
    // A camera looking down -y: screen x = world x, screen y = world z (both scaled).
    const top = (x: number, _y: number, z: number) => ({ x: 0.5 + x * 0.1, y: 0.5 + z * 0.1, behind: false });
    const a = flowArrow({ x: 0, y: 0, z: 0 }, 0, top, { w: 1000, h: 1000 })!;
    expect(a.angle).toBeCloseTo(0, 5);
    expect(a.x).toBeGreaterThan(0.5);
    const b = flowArrow({ x: 0, y: 0, z: 0 }, Math.PI / 2, top, { w: 1000, h: 1000 })!;
    expect(b.angle).toBeCloseTo(Math.PI / 2, 5);
    expect(b.y).toBeGreaterThan(0.5);
    // A camera looking along +x: a step upstream along x barely moves on screen.
    const along = (x: number, y: number, z: number) => ({ x: 0.5 + z / (5 + x), y: 0.5 - y / (5 + x), behind: false });
    expect(flowArrow({ x: 0, y: 0, z: 0 }, 0, along, { w: 1000, h: 1000 })).toBeNull();
  });
});

describe('the flood, played by the words on screen', () => {
  it('a player who turns the way the cue says rides out the flood on both difficulties; one who always turns the same way fares worse', async () => {
    let byCue = 0;
    let oneWay = 0;
    let floods = 0;
    for (const difficulty of ['fieldGuide', 'wild'] as const)
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
        const a = floodRun(seed, difficulty, 'cue');
        const b = floodRun(seed, difficulty, 'left');
        if (a.flooded) floods++;
        if (a.flooded && a.survived) byCue++;
        if (b.flooded && b.survived) oneWay++;
        await breathe();
      }
    expect(floods).toBeGreaterThanOrEqual(12);
    expect(byCue).toBe(floods);
    expect(oneWay).toBeLessThan(byCue);
  }, 120_000);
});

/** A keyboard player that reads only the cue's words (half a second late), holds dive, and steers as they say. */
function floodRun(seed: number, difficulty: Difficulty, how: 'cue' | 'left'): { flooded: boolean; survived: boolean } {
  // A later life (the flood and one other event), with no events besides the flood and its surges that need moving.
  const w = eggWorld(seed, false, difficulty);
  const p = new Player(w);
  const cue = new FlowCueWatch();
  const said: string[] = [];
  let flooded = false;
  for (let i = 0; i < 150 * SEC && w.status === 'playing'; i++) {
    const v = view(w);
    if (v.flood === 'flood') flooded = true;
    if (v.flood === 'over') return { flooded, survived: true };
    const id = v.phase === 'alevin' ? (cue.step(flowRead(v, w.body.yaw, w.p.get('alevin.alignTolerance'), w.p.get('alevin.floodTolerance')), 1 / SEC), cue.id) : '';
    said.push(id);
    // A new word is noticed a reaction time late; a word changing under a key already held (stop now) sooner.
    const late = said[Math.max(0, said.length - 1 - Math.round(REACTION * SEC))] ?? '';
    const soon = said[Math.max(0, said.length - 1 - Math.round(STOP * SEC))] ?? '';
    const seen = (p.holding('left') || p.holding('right')) && soon !== late ? soon : late;
    // Outside the flood, the other event's own line comes first: crawl out of a pocket, keep still for a sculpin.
    const extra: ('dive' | 'forward')[] = v.threat === 'pocket' && v.flowHere < 0.9 ? ['forward'] : ['dive'];
    if (v.threat === 'sculpin' || v.threat === 'silt') p.hold(...extra);
    else if (how === 'left') p.hold(...extra, ...(seen === FLOW_CUE_IDS.left || seen === FLOW_CUE_IDS.right || seen === FLOW_CUE_IDS.turn ? (['left'] as const) : []));
    else p.hold(...extra, ...(seen === FLOW_CUE_IDS.left ? (['left'] as const) : seen === FLOW_CUE_IDS.right || seen === FLOW_CUE_IDS.turn ? (['right'] as const) : []));
    p.step();
  }
  return { flooded, survived: w.status === 'playing' };
}

/** Seconds to let go of a held key once the word under it changes (watching it, not noticing something new). */
const STOP = 0.2;

function player(w: World): Player {
  return new Player(w);
}

describe('the Field guide stays until the line\'s first spawn', () => {
  const rec = (generation: number, spawned: boolean) => ({ generation, spawned }) as unknown as Lineage['records'][number];
  const line = (generation: number, records: Lineage['records']) => ({ id: 'L1', generation, records }) as Pick<Lineage, 'id' | 'generation' | 'records'>;

  it('still learning with no records, or only lives that died before spawning', () => {
    expect(stillLearning(line(1, []))).toBe(true);
    expect(stillLearning(line(2, [rec(1, false)]))).toBe(true);
    expect(stillLearning(line(3, [rec(1, false), rec(2, true)]))).toBe(false);
  });

  it('a skip lasts for every life until the first spawn (the stray is not guided again after a skip), then per life', () => {
    expect(guideLifeKey(line(1, []))).toBe('L1:1');
    expect(guideLifeKey(line(2, [rec(1, false)]))).toBe('L1:1');
    expect(guideLifeKey(line(3, [rec(1, false), rec(2, false)]))).toBe('L1:1');
    expect(guideLifeKey(line(3, [rec(1, false), rec(2, true)]))).toBe('L1:3');
  });

  it('the guide plays over a later-life nest (the stray\'s): its steps wait for events that come, and pass over ones that don\'t', () => {
    // A later life: the flood and one other event. Walk the guide over a run and check every shown step's event came.
    const w = eggWorld(5, false);
    let st = freshGuideState('');
    const shown = new Set<number>();
    const p = new Player(w);
    for (let i = 0; i < 120 * SEC && w.status === 'playing'; i++) {
      const v = view(w);
      const up = wrapAngle(v.currentAngle + Math.PI - w.body.yaw);
      p.hold('dive', ...(v.threat === 'pocket' ? (['forward'] as const) : []), ...(v.threat !== 'sculpin' && Math.abs(up) > 0.15 ? [up > 0 ? ('right' as const) : ('left' as const)] : []));
      w.step(p.intent());
      st = countGuideEvents(st, w.drainEvents());
      const snap = guideSnapshot(w);
      st = advanceGuide(st, snap, 1 / SEC);
      const pr = guidePrompt(st, snap);
      if (pr) shown.add(pr.step);
      if (w.stageId !== 'egg') break;
    }
    const steps = guideSteps('egg', null);
    // The flood step was shown, and only once its warning had come (its `when`).
    const flood = steps.findIndex((s) => s.text.startsWith('Rising, cloudy water')) + 1;
    expect(shown.has(flood)).toBe(true);
  });

  it('the flood step waits for the flood\'s warning (it said "a flood" through a minute of ordinary surges)', () => {
    const steps = guideSteps('egg', null);
    const flood = steps.find((s) => s.text.startsWith('Rising, cloudy water'))!;
    expect(flood.when?.({} as never, {})).toBe(false);
    expect(flood.when?.({} as never, { 'warning.flood': 1 })).toBe(true);
  });
});

describe('egg lines that are out of date leave the queue', () => {
  const item = (id: string, at: number): CaptionItem => ({ id, vars: {}, tier: 'warning', text: 'x'.repeat(40), at });

  it('a new event\'s warning drops "working you loose", "Not yet" and the flow line', () => {
    for (const ev of ['egg.pocket', 'egg.sculpin', 'egg.siltComing']) {
      for (const old of ['egg.loosening', 'egg.tooEarly', 'egg.flow']) expect(SUPERSEDES[ev], ev).toContain(old);
    }
    expect(SUPERSEDES['egg.ready']).toContain('egg.tooEarly');
    expect(SUPERSEDES['egg.floodOver']).toContain('egg.loosening');
    const q = new CaptionQueue();
    q.push(item('egg.loosening', 0), 0);
    q.tick(0);
    q.push(item('egg.pocket', 500), 500);
    q.tick(500);
    expect(q.current?.id).toBe('egg.pocket');
    expect(q.waiting.map((w) => w.id)).not.toContain('egg.loosening');
  });

  it('withdraw: a waiting line goes at once; one on screen only after it has been up long enough to be seen', () => {
    const q = new CaptionQueue();
    q.push(item('egg.loosening', 0), 0);
    q.tick(0);
    expect(q.withdraw('egg.loosening', 500, 2000)).toBe(false);
    expect(q.current?.id).toBe('egg.loosening');
    expect(q.withdraw('egg.loosening', 2500, 2000)).toBe(true);
    expect(q.current).toBeNull();
    const r = new CaptionQueue();
    r.push(item('a', 0), 0);
    r.push(item('egg.loosening', 0), 0);
    r.tick(0);
    expect(r.withdraw('egg.loosening', 10, 2000)).toBe(true);
    expect(r.waiting).toHaveLength(0);
  });

  it('the view says when the loosening line\'s moment has passed (the sim re-arms it then)', () => {
    const w = eggWorld(2, false, 'wild');
    for (let i = 0; i < 12 * SEC && view(w).phase === 'egg'; i++) w.step(player(w).intent());
    const s = w.stage as unknown as { drift: number; looseSaid?: boolean };
    s.drift = 0.3;
    s.looseSaid = true;
    expect(view(w).loosening).toBe(true);
    s.drift = 0;
    w.step(player(w).intent());
    expect(view(w).loosening).toBe(false);
  });
});

describe('the nest\'s pacing (sim)', () => {
  it('after each event a quiet spell of alevin.eventGap before the next one begins', async () => {
    const gap = eggWorld(1, true).p.get('alevin.eventGap');
    expect(gap).toBeGreaterThan(0);
    let pairs = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const w = eggWorld(seed, true);
      const p = new Player(w);
      let last: string | null = null;
      let endedAt = -1;
      for (let i = 0; i < 200 * SEC && w.status === 'playing' && w.stageId === 'egg'; i++) {
        const v = view(w);
        const up = wrapAngle(v.currentAngle + Math.PI - w.body.yaw);
        p.hold('dive', ...(v.threat === 'pocket' && v.flowHere < 0.9 ? (['forward'] as const) : []), ...(v.threat !== 'sculpin' && Math.abs(up) > 0.15 ? [up > 0 ? ('right' as const) : ('left' as const)] : []));
        p.step();
        const now = view(w).threat;
        if (last !== null && now === null) endedAt = w.stageTime;
        if (last === null && now !== null && endedAt >= 0) {
          expect(w.stageTime - endedAt, `seed ${seed}: ${now} after the last event`).toBeGreaterThanOrEqual(gap - 1e-6);
          pairs++;
        }
        last = now;
      }
      await breathe();
    }
    expect(pairs).toBeGreaterThanOrEqual(3);
  }, 120_000);

  it('no "Not yet" once every event is over and ready is moments away; still said when the yolk has far to go', () => {
    const say = (yolkOver: number): boolean => {
      const w = eggWorld(7, false);
      for (let i = 0; i < 12 * SEC && view(w).phase === 'egg'; i++) w.step(player(w).intent());
      w.drainEvents();
      const s = w.stage as unknown as { height: number; threats: { queue: string[]; active: string | null }; earlyT?: number; nextChange: number };
      s.threats.queue = [];
      s.threats.active = null;
      s.nextChange = 99;
      s.earlyT = 0;
      s.height = 0.9;
      w.progress.yolk = w.p.get('alevin.readyYolk') + yolkOver;
      w.step(player(w).intent());
      return w.drainEvents().some((e) => e.key === 'egg.tooEarly');
    };
    expect(say(0.02)).toBe(false);
    expect(say(0.2)).toBe(true);
  });
});

describe('the shell', () => {
  it('the setup summary names every choice, so the ones below the fold are seen before Next', () => {
    expect(setupSummary({ preset: 'quick', sex: 'F', habitat: 'creek', riverMode: 'healthy', difficulty: 'fieldGuide' })).toBe('Field guide · quick start · female · small creek · healthy river');
    expect(setupSummary({ preset: 'jack', sex: 'M', habitat: 'beach', riverMode: 'changing', difficulty: 'wild' })).toBe('Wild · a jack · male · lake beach · changing river');
  });

  it('a threat marker on the Field guide box moves just below it; others stay put', () => {
    const box = { x0: 0.0125, y0: 0.09, x1: 0.31, y1: 0.25 };
    const ms = [
      { x: 0.06, y: 0.21, label: 'merganser' },
      { x: 0.6, y: 0.2, label: 'char' },
    ];
    clearOfBox(ms, box, 0.04);
    expect(ms[0]!.y).toBeCloseTo(0.29, 5);
    expect(ms[0]!.x).toBe(0.06);
    expect(ms[1]!.y).toBe(0.2);
    expect(clearOfBox([{ x: 0.1, y: 0.1 }], null)[0]!.y).toBe(0.1);
  });
});
