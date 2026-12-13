import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import { agreeArrow, arrowTagAt, MarkWords, placeOnScreen } from '../../src/ui/vitals';
import type { ThreatMarker } from '../../src/ui/hudView';
import { layoutMarkers, markerRects, MARK_FONT, MARK_FONT_SHORT, wrapLabel, type Box } from '../../src/ui/markerLayout';
import { MARK_WORDS, MARKER_EDGE } from '../../src/ui/hudConfig';
import { ACROSS_WORDS, activeThreats, fryEscapes, fryTwoHunters, SEAL_WORDS, TWO_HUNTERS, TWO_HUNTERS_ON, FRY_ESCAPE } from '../../src/render/threats';
import { fryBirdChip } from '../../src/ui/vitals';
import { fryView } from '../../src/sim/stages/fry';
import { smoltView } from '../../src/sim/stages/smolt';
import { guideSteps } from '../../src/ui/tutorial';
import { caption } from '../../src/ui/text';
import type { Difficulty } from '../../src/sim/params';
import { breathe, newWorld } from './helpers';
import { Player, SEC, type Key } from './player';

/**
 * AI phone playtest 6 (docs/aiplay/fixes-phone6.md): marks and their words on a phone held sideways and everywhere they
 * apply. Edge arrows point the way their words say; labels take one or two lines on a short touch screen and keep off
 * the thumb buttons; a Dolly Varden and a merganser at once give one order; seals say which way to turn; the orca's
 * words fit.
 */

const CAPTIONS = captionsFile.captions as Record<string, string>;
const VW = 863;
const VH = 360;
/** A screen-reading player acts this long after a warning (s), as in the earlier playtest fixes. */
const SCREEN = 0.8;

/** A deterministic sequence in [0, 1). */
const rnd = (seed: number, k: number) => (((Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1) + 1) % 1;

describe('1. every edge arrow points the way its words say', () => {
  it('over many places in front of and behind the camera, held sides included, "left" words have a left-pointing arrow and "right" a right-pointing one', () => {
    for (const compact of [false, true]) {
      const words = new MarkWords();
      words.compact = compact;
      let checked = 0;
      for (let i = 0; i < 2000; i++) {
        // A mark wandering round the screen as the fish turns: in front and off an edge, or behind the camera.
        const behind = rnd(i, 1) < 0.5;
        const s = { x: -0.6 + rnd(i, 2) * 2.2, y: -0.6 + rnd(i, 3) * 2.2, behind };
        const p = placeOnScreen(s);
        const goal = rnd(i, 4) < 0.5;
        const m: ThreatMarker = { ...p, label: goal ? (behind ? 'weeds · behind' : 'weeds') : behind ? 'bear · behind' : 'bear', hot: false, ...(goal ? { opening: true } : {}) };
        const [out] = words.apply([m]);
        if (!out!.off) continue;
        const left = / (turn left|on your left)/.test(out!.label);
        const right = / (turn right|on your right)/.test(out!.label);
        expect(left !== right, out!.label).toBe(true);
        const cos = Math.cos(out!.angle);
        if (left) expect(cos, `${out!.label} ${out!.angle}`).toBeLessThanOrEqual(-MARK_WORDS.lean + 1e-9);
        else expect(cos, `${out!.label} ${out!.angle}`).toBeGreaterThanOrEqual(MARK_WORDS.lean - 1e-9);
        checked++;
      }
      expect(checked).toBeGreaterThan(800);
    }
  });

  it('a thing behind the camera is drawn at the side edge its words name, its arrow pointing straight out that way (the sculpin "behind · on your left" pointed up)', () => {
    const words = new MarkWords();
    // Behind and below: pinned to the top edge after the flip, near the middle.
    const m: ThreatMarker = { ...placeOnScreen({ x: 0.53, y: 1.3, behind: true }), label: 'sculpin · behind', hot: false };
    const before = { x: m.x, y: m.y, angle: m.angle };
    // As drawn before the fix: the top edge, pointing up.
    expect(Math.abs(Math.sin(before.angle))).toBeGreaterThan(0.9);
    const [out] = words.apply([m]);
    const left = /on your left/.test(out!.label);
    expect(Math.abs(Math.sin(out!.angle))).toBeLessThan(1e-9);
    expect(Math.cos(out!.angle) < 0).toBe(left);
    expect(Math.abs(out!.x - 0.5)).toBeCloseTo(MARKER_EDGE.side, 6);
    expect(out!.x < 0.5).toBe(left);
  });

  it('agreeArrow keeps an arrow already leaning the named way and only tilts one that leans the other way or not at all', () => {
    const a = { x: 0.9, y: 0.1, angle: -0.3 };
    agreeArrow(a, 1);
    expect(a.angle).toBe(-0.3);
    const b = { x: 0.6, y: 0.9, angle: Math.PI / 2 - 0.1 };
    agreeArrow(b, -1);
    expect(Math.cos(b.angle)).toBeCloseTo(-MARK_WORDS.lean, 6);
    expect(Math.sin(b.angle)).toBeGreaterThan(0); // still pointing down: the thing is below the view
  });

  it('on a short touch screen the turn words leave out the key and "behind" (the arrow already says it)', () => {
    const words = new MarkWords();
    words.compact = true;
    const [m] = words.apply([{ ...placeOnScreen({ x: 0.55, y: 0.6, behind: true }), label: 'weeds · behind', hot: false, opening: true, dy: -4 }]);
    expect(m!.label).toMatch(/^weeds · turn (left|right) · dive/);
    expect(m!.label).not.toMatch(/behind|\(/);
    // Off a phone, as before: the key and "behind".
    const [d] = new MarkWords().apply([{ ...placeOnScreen({ x: 0.55, y: 0.6, behind: true }), label: 'weeds · behind', hot: false, opening: true }]);
    expect(d!.label).toMatch(/behind · turn (left|right) \(/);
  });

  it('the smolt run\'s split: the guide names no fixed side, so it can\'t say "right" while the mark says "turn left"', () => {
    const split = guideSteps('smolt', null).find((s) => /splits/.test(s.text))!;
    expect(split.text).not.toMatch(/steer right|steer left/);
    expect(split.text).toMatch(/mark/);
    expect(CAPTIONS['smolt.split']).not.toMatch(/on your right/);
    expect(CAPTIONS['smolt.split.short']).not.toMatch(/on your right/);
  });

  it('the egg\'s flow arrow is labelled "upstream", just below it, so it reads as where upstream is, not "swim up"', () => {
    expect(caption('egg.cue.upstream')).toBe('upstream');
    const t = arrowTagAt({ x: 0.5, y: 0.5, angle: -Math.PI / 2 }, { w: VW, h: VH });
    expect(t.x).toBeCloseTo(0.5, 6);
    expect(t.y).toBeGreaterThan(0.5);
  });
});

// The phone's touch HUD on a Pixel 7 held sideways (the playtest's build), with where the thumbs rest.
const box = (l: number, t: number, r: number, b: number): Box => ({ x0: l / VW, y0: t / VH, x1: r / VW, y1: b / VH });
const PHONE: Box[] = [
  box(751, 8, 799, 56), // Details
  box(807, 10, 855, 58), // Pause
  box(0, 0, VW, 42), // the name line's row
  box(16, 46, 145, 96), // rings and chip
  box(212, 282, 652, 346), // caption
  box(16, 96, 344, 193), // Field guide
  box(0, 190, 328, 360), // the stick's zone (touchThumbBoxes)
  box(667, 204, 841, 342), // Rise, Dive and Burst (touchThumbBoxes)
];
type R = { l: number; t: number; r: number; b: number };
const hit = (a: R, b: Box) => a.l < b.x1 * VW && b.x0 * VW < a.r && a.t < b.y1 * VH && b.y0 * VH < a.b;

describe('2. labels on a short touch screen: one or two lines, never on a thumb button', () => {
  it('wrapLabel breaks at spaces as the browser does: the playtest\'s three-line label was counted as two before', () => {
    const l = 'WEEDS · BEHIND · TURN RIGHT (STICK RIGHT) · DIVE';
    expect(wrapLabel(l, MARK_FONT.wrap)).toHaveLength(3);
    // The old count: characters over 24.
    expect(Math.ceil(l.length / 24)).toBe(2);
  });

  it('the longest hunters\' and places\' words of this round take at most two lines on a phone', () => {
    const words = new MarkWords();
    words.compact = true;
    const labels = [
      `dolly varden · ${TWO_HUNTERS.charFirst}`,
      `orca · ${ACROSS_WORDS.left}`,
      `seal · ${SEAL_WORDS.smolt.left}`,
      `seal · ${SEAL_WORDS.ocean.right}`,
      'merganser · dive deep',
      'merganser · out to deep water',
      'out of reach',
      'deep water · swim out',
      'side channel · slow, roots',
    ];
    for (const label of labels) {
      for (const behind of [false, true]) {
        const [m] = words.apply([{ ...placeOnScreen({ x: 1.4, y: 0.5, behind }), label: behind ? `${label} · behind` : label, hot: false, dy: -4 }]);
        expect(wrapLabel(m!.label, MARK_FONT_SHORT.wrap).length, m!.label).toBeLessThanOrEqual(2);
      }
    }
  });

  it('marks dropped anywhere on a phone end up off every control and HUD box, the thumbs\' places included', () => {
    let tried = 0;
    for (let i = 0; i < 400; i++) {
      const n = 1 + Math.floor(rnd(i, 9) * 4);
      const ms = Array.from({ length: n }, (_, k) => {
        const off = rnd(i, 10 + k) < 0.5;
        const x = off ? (rnd(i, 20 + k) < 0.5 ? 0.06 : 0.94) : rnd(i, 30 + k);
        const y = rnd(i, 40 + k);
        const label = ['out of reach · turn left', 'merganser · dive deep · on your right', 'weeds · turn right · dive', 'seal · turn left, side-on, still', 'food'][Math.floor(rnd(i, 50 + k) * 5)]!;
        return { x, y, off, angle: off ? (x < 0.5 ? Math.PI : 0) : 0, label, hot: false };
      });
      layoutMarkers(ms, PHONE, VW, VH, undefined, MARK_FONT_SHORT);
      for (const m of ms) {
        const rs = markerRects(m, VW, VH, MARK_FONT_SHORT);
        expect(rs.some((r) => PHONE.some((b) => hit(r, b))), `${m.label} at ${(m.x * VW).toFixed(0)},${(m.y * VH).toFixed(0)}`).toBe(false);
        tried++;
      }
    }
    expect(tried).toBeGreaterThan(500);
  });
});

/** A fry by day in summer, its hunters cleared (helpers for the lake). */
function summerFry(seed: number, d: Difficulty) {
  const { w } = newWorld({ startStage: 1, seed, difficulty: d });
  const pl = new Player(w);
  pl.until(() => fryView(w)!.phase === 'summer', 300, (p) => {
    for (const e of w.entities) if (e.kind === 'trout' && e.state !== 'patrol') ((e.state = 'patrol'), (e.timer = 0));
    for (const e of w.live('merganser')) e.alive = false;
    p.hold(w.body.pos.x < -10 ? 'right' : 'forward');
  });
  for (const e of w.entities) if (e.kind === 'trout' || e.kind === 'merganser') e.alive = false;
  return { w, pl };
}

describe('3. a Dolly Varden and a merganser at once give one order', () => {
  it('near the weeds only the first hunter\'s way out is marked, the other\'s mark says "next"; out in open water both say away and deep', () => {
    const { w } = summerFry(300, 'fieldGuide');
    const v = fryView(w)!;
    w.body.pos = { x: v.weedEdge + 4, y: w.arena.surfaceY - 2, z: 0 };
    const m = w.spawn('merganser', { x: w.body.pos.x + 3, y: 0, z: 2 }, { radius: 0.6, state: 'warn', timer: 2 });
    const c = w.spawn('trout', { x: w.body.pos.x + 7, y: -3, z: -3 }, { radius: 0.5, state: 'warn', timer: 1 });
    expect(fryTwoHunters(w)).toEqual({ first: 'char', agree: false });
    const labels = () => activeThreats(w).map((t) => t.label);
    expect(labels()).toContain(`dolly varden · ${TWO_HUNTERS.charFirst}`);
    expect(labels()).toContain(`merganser · ${TWO_HUNTERS.next}`);
    expect(fryEscapes(w).map((e) => e.kind)).toEqual(['weeds']);
    expect(fryBirdChip(w)?.id).toBe('fry.cue.charFirst');
    // The bird's dive comes sooner: its way out alone.
    m.timer = 0.2;
    c.timer = 1.5;
    expect(fryTwoHunters(w)!.first).toBe('merganser');
    expect(labels()).toContain(`dolly varden · ${TWO_HUNTERS.next}`);
    expect(fryEscapes(w).map((e) => e.kind)).not.toContain('weeds');
    // Out in open water: one order for both.
    w.body.pos = { x: v.weedEdge + FRY_ESCAPE.weedsNear + 10, y: w.arena.surfaceY - 2, z: 0 };
    expect(fryTwoHunters(w)!.agree).toBe(true);
    expect(labels()).toContain(`dolly varden · ${TWO_HUNTERS.charAway}`);
    expect(fryBirdChip(w)?.id).toBe('fry.cue.bothAway');
    expect(caption('fry.cue.bothAway')).toMatch(/away .* deep/);
  });

  /**
   * The literal player near the weed edge with both hunting: it reads only the screen, 0.8 s late, and does what the
   * marks and the chip say (a "weeds" mark: in, bursting; a "deep water" mark: out to it; the chip: dive, or away and
   * deep). With the marks as they were (TWO_HUNTERS_ON off) both ways out were marked and both orders shown.
   */
  function bothHunt(seed: number, d: Difficulty): boolean {
    const { w, pl } = summerFry(seed, d);
    const v = fryView(w)!;
    w.body.pos = { x: v.weedEdge + 2 + rnd(seed, 1) * 6, y: w.arena.surfaceY - 2, z: (rnd(seed, 2) - 0.5) * 20 };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = rnd(seed, 3) * Math.PI * 2;
    const f = w.body.pos;
    w.spawn('merganser', { x: f.x + 3, y: 0, z: f.z + 2 }, { radius: 0.6, state: 'warn', timer: 1 + rnd(seed, 4) * 2 });
    const ca = rnd(seed, 5) * Math.PI * 2;
    const t = w.spawn('trout', { x: f.x + 4 + Math.abs(Math.cos(ca)) * 6, y: f.y - 1, z: f.z + Math.sin(ca) * 8 }, { radius: 0.5, state: 'warn', timer: w.p.get('fry.troutWarning') * (0.8 + rnd(seed, 6) * 0.6) });
    t.home = { ...t.pos };
    const t0 = w.stageTime;
    const vert = (dy: number): Key[] => (dy <= -MARK_WORDS.vertical ? ['dive'] : dy >= MARK_WORDS.vertical ? ['rise'] : []);
    pl.for(9, (p) => {
      if (w.status !== 'playing') return true;
      const fish = w.body.pos;
      if (w.stageTime - t0 < SCREEN) return void p.hold('forward');
      const esc = fryEscapes(w);
      const weeds = esc.find((m) => m.kind === 'weeds');
      const deep = esc.find((m) => m.kind === 'deep');
      const chip = fryBirdChip(w)?.id;
      const char = w.live('trout').find((c) => c.state === 'warn' || c.state === 'chase');
      const away = (keys: Key[]) => (char ? p.toward(fish.x + (fish.x - char.pos.x) * 5, fish.z + (fish.z - char.pos.z) * 5, keys, 0.3) : p.hold(...keys));
      if (weeds) return void p.toward(weeds.marker.x, weeds.marker.z, ['forward', 'burst', ...vert(weeds.marker.y - fish.y)], 0.3);
      if (deep) return void p.toward(deep.marker.x, deep.marker.z, ['forward', ...vert(deep.marker.y - fish.y)], 0.3);
      if (chip === 'fry.cue.bothAway') return void away(['forward', 'dive']);
      if (chip === 'fry.cue.shallow') return void p.toward(fish.x + 10, fish.z, ['forward'], 0.3);
      if (chip === 'fry.cue.dive') return void p.hold('forward', 'dive');
      if (char) return void away(['forward']);
      p.hold('forward');
    });
    return w.status === 'dead';
  }

  it('following the screen, fewer fry die with one order than with the two that were shown (Wild and Field guide, 60 each)', async () => {
    const tally = async (d: Difficulty, on: boolean) => {
      TWO_HUNTERS_ON.on = on;
      let dead = 0;
      for (let i = 0; i < 60; i++) {
        if (i % 10 === 0) await breathe();
        if (bothHunt(300 + i, d)) dead++;
      }
      TWO_HUNTERS_ON.on = true;
      return dead;
    };
    const wildNow = await tally('wild', true);
    const wildBefore = await tally('wild', false);
    const fgNow = await tally('fieldGuide', true);
    const fgBefore = await tally('fieldGuide', false);
    if (process.env.HW_DEBUG) console.log('two hunters', JSON.stringify({ wildNow, wildBefore, fgNow, fgBefore }));
    expect(wildNow).toBeLessThanOrEqual(wildBefore);
    expect(fgNow).toBeLessThanOrEqual(fgBefore);
  }, 300_000);
});

describe('4. seals say which way to turn', () => {
  it('the smolt run: turn to be side-on toward open water, then still, then "lunging: burst ahead"', () => {
    const { w } = newWorld({ startStage: 2, seed: 3 });
    w.body.pos = { x: 290, y: -2.5, z: 2 };
    w.body.yaw = 0;
    const sl = w.spawn('seal', { x: 312, y: -5.5, z: 3 }, { radius: 1.2, state: 'warn', timer: 1 });
    const label = () => activeThreats(w).find((t) => t.kind === 'seal')!.label;
    // On the +z half of the river, facing downstream with the seal ahead: side-on toward the middle is a left turn.
    expect(label()).toBe(`seal · ${SEAL_WORDS.smolt.left}`);
    w.body.yaw = -Math.PI / 2;
    expect(label()).toBe(`seal · ${SEAL_WORDS.smolt.on}`);
    sl.state = 'lunge';
    expect(label()).toBe(`seal · ${SEAL_WORDS.lunge}`);
  });

  it('at sea: turn to have it beside you, then burst ahead as it lunges; the caption says so', () => {
    const { w } = newWorld({ startStage: 3, seed: 3 });
    for (const e of w.entities) if (['orca', 'shark', 'seal'].includes(e.kind)) e.alive = false;
    const f = w.body.pos;
    w.body.yaw = 0;
    w.spawn('seal', { x: f.x + 8, y: f.y - 2, z: f.z + 5 }, { radius: 1.2, state: 'warn', timer: 1 });
    expect(activeThreats(w).find((t) => t.kind === 'seal')!.label).toMatch(/^seal · turn (left|right): put it beside you$/);
    expect(CAPTIONS['ocean.seal']).toMatch(/beside you/);
    expect(CAPTIONS['ocean.seal']).not.toMatch(/turn hard/);
    expect(CAPTIONS['smolt.seal']).toMatch(/which way/);
  });

  /** The estuary as aifixWild2.test.ts plays it, but reading only the seal mark's words. */
  function estuaryByMarks(seed: number, d: Difficulty): boolean {
    const { w } = newWorld({ startStage: 2, seed, difficulty: d });
    w.startStage(2, 1);
    const pl = new Player(w);
    let seen = 0;
    const queue: { at: number; key: string }[] = [];
    let sealSeen = false;
    let lungeSeen: number | undefined;
    let dive = 0;
    let ready = false;
    let label = '';
    let labelAt = -1;
    pl.for(120, () => {
      const t = w.stageTime;
      const fish = w.body.pos;
      for (const e of pl.seen.slice(seen)) if (e.type === 'warning') queue.push({ at: t + SCREEN, key: e.key! });
      seen = pl.seen.length;
      while (queue.length && queue[0]!.at <= t) {
        const q = queue.shift()!;
        if (q.key === 'seal') sealSeen = true;
        if (q.key === 'bird') dive = 2;
      }
      dive -= 1 / SEC;
      const v = smoltView(w)!;
      if (v.ready >= v.readyDone) ready = true;
      const seal = w.live('seal')[0];
      if (!seal) ((sealSeen = false), (lungeSeen = undefined));
      if (t - labelAt >= 0.4) ((label = activeThreats(w).find((m) => m.kind === 'seal')?.label ?? ''), (labelAt = t));
      if (seal && sealSeen && seal.state !== 'away') {
        const k: Key[] = [];
        if (/lunging/.test(label)) lungeSeen ??= t;
        if (lungeSeen !== undefined && t - lungeSeen >= SCREEN - 0.4 && t - lungeSeen < SCREEN + 0.8) k.push('forward', 'burst');
        else if (/turn left/.test(label)) k.push('left', 'easeOff');
        else if (/turn right/.test(label)) k.push('right', 'easeOff');
        else k.push('easeOff');
        if (dive > 0 && !k.includes('burst')) k.push('dive');
        pl.hold(...k);
      } else {
        const base: Key[] = ready ? ['forward'] : ['easeOff'];
        if (dive > 0) base.push('dive');
        pl.toward(fish.x + 6, 0, base, 0.15);
      }
    });
    return w.status === 'dead';
  }

  it('Wild: an estuary wait doing only what the seal\'s mark says lives through its seals (30 waits, 0.8 s late)', async () => {
    let alive = 0;
    for (let i = 0; i < 30; i++) {
      if (i % 10 === 0) await breathe();
      if (!estuaryByMarks(500 + i, 'wild')) alive++;
    }
    expect(alive / 30).toBeGreaterThanOrEqual(0.85);
  }, 240_000);

  /** At sea, a seal off to one side ahead; the player reads its mark `react` s late. */
  function seaSeal(seed: number, d: Difficulty, how: 'marks' | 'away'): boolean {
    const { w } = newWorld({ startStage: 3, seed, difficulty: d });
    const pl = new Player(w);
    pl.for(2, (p) => void p.hold('forward'));
    for (const e of w.entities) if (['orca', 'shark', 'seal'].includes(e.kind)) e.alive = false;
    const f = w.body.pos;
    const ang = w.body.yaw + (seed % 2 ? 1 : -1) * (1 + (seed % 5) * 0.1);
    const seal = w.spawn('seal', { x: f.x + Math.cos(ang) * 11, y: f.y - 2, z: f.z + Math.sin(ang) * 11 }, { radius: 1.2, state: 'warn', timer: w.p.get('ocean.sealWarning') });
    const hist: { t: number; label: string }[] = [];
    let lunge: number | undefined;
    let want: number | null = null;
    pl.for(6, (p) => {
      if (w.status !== 'playing') return true;
      const t = w.stageTime;
      hist.push({ t, label: activeThreats(w).find((m) => m.kind === 'seal')?.label ?? '' });
      let seen = '';
      for (const h of hist) if (h.t <= t - SCREEN) seen = h.label;
      if (/lunging/.test(seen)) lunge ??= t;
      if (how === 'away') {
        // As "turn hard and burst" could be read: away from it, as it comes.
        if (lunge !== undefined) {
          if (want === null) {
            const b = Math.atan2(seal.pos.z - w.body.pos.z, seal.pos.x - w.body.pos.x);
            const rel = Math.atan2(Math.sin(b - w.body.yaw), Math.cos(b - w.body.yaw));
            want = w.body.yaw + (rel > 0 ? -1.4 : 1.4);
          }
          p.hold('forward', 'burst');
          p.faceKeys(want, 0.2);
        } else p.hold('forward');
        return;
      }
      const k: Key[] = ['forward'];
      if (lunge !== undefined) k.push('burst');
      else if (/turn left/.test(seen)) k.push('left');
      else if (/turn right/.test(seen)) k.push('right');
      p.hold(...k);
    });
    return w.status === 'dead';
  }

  it('Wild at sea, 0.8 s late: following the seal\'s mark is taken less often than turning away from it as it comes', async () => {
    let marks = 0;
    let away = 0;
    for (let i = 0; i < 60; i++) {
      if (i % 10 === 0) await breathe();
      if (seaSeal(100 + i, 'wild', 'marks')) marks++;
      if (seaSeal(100 + i, 'wild', 'away')) away++;
    }
    if (process.env.HW_DEBUG) console.log('sea seal', marks, away);
    expect(marks).toBeLessThanOrEqual(3);
    expect(away).toBeGreaterThan(marks + 4);
  }, 240_000);
});

describe('5. the orca\'s words fit', () => {
  it('no words end mid-sentence, and each fits two lines on a phone with its name', () => {
    for (const words of [ACROSS_WORDS.left, ACROSS_WORDS.right, ACROSS_WORDS.on]) {
      expect(words).not.toMatch(/, swim$/);
      expect(wrapLabel(`orca · ${words}`.toUpperCase(), MARK_FONT_SHORT.wrap).length).toBeLessThanOrEqual(2);
    }
  });
});
