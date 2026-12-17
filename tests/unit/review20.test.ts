/**
 * Review 20 (docs/review20.md): the round-8 streams (fish skin, guide and captions, home river, marks, camera) where they
 * meet, read by someone who did not write them. Each case fails against the merged build before the fixes.
 */
import { describe, expect, it } from 'vitest';
import { bearEscapeView, bearOutOfReach, returnLayout } from '../../src/sim/stages/return';
import { FACE, isLipBear } from '../../src/sim/stages/falls';
import { bearWay, bearWayLine, SUPERSEDES } from '../../src/app/captionConfig';
import { CaptionQueue } from '../../src/app/captionQueue';
import { holdChipId, escapeMark, goMark } from '../../src/ui/wayCues';
import { FishWhere, whereOnScreen } from '../../src/app/directionVoice';
import { directionCues } from '../../src/app/screens/play';
import { migrantVeilOn } from '../../src/render/lensVeil';
import { advanceGuide, freshGuideState, guideKey, guidePrompt, type GuideSnapshot } from '../../src/ui/tutorial';
import type { World } from '../../src/sim/world';
import { breathe, newWorld } from './helpers';
import { MarkScreen } from './marksScreen';
import { Player } from './player';

/** The lip bear warning, with the fish pressed at the falls' face in its reach (the case the probe found). */
function atTheFace(seed: number): World | null {
  const { w } = newWorld({ startStage: 4, seed, difficulty: 'wild' });
  for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  const lip = w.live('bear').find((b) => isLipBear(b));
  if (!lip) return null;
  for (const b of w.live('bear')) if (b !== lip) b.alive = false;
  lip.state = 'warn';
  lip.timer = 99;
  lip.home ??= { x: lip.pos.x, y: 0, z: lip.pos.z };
  const radius = w.p.get('return.bearStrikeRadius') * (0.75 + 0.35 * (w.progress.adultSize ?? 1));
  for (let dz = -2; dz <= 2; dz += 0.5) {
    const x = FACE - 0.2;
    const z = lip.home.z + dz;
    if (w.arena.surfaceY - w.arena.floor(x, z) < 1 || Math.hypot(x - lip.home.x, dz) > radius * 0.9) continue;
    w.body.pos = { x, y: w.arena.surfaceY - 0.5, z };
    w.body.vel = { x: 0, y: 0, z: 0 };
    w.body.yaw = 0;
    if (!bearEscapeView(w)) return w;
  }
  return null;
}

describe('1. "Out of its reach here" is never said of a fish the swipe can reach', () => {
  it('pressed at the falls\' face while the lip bear warns: no out-of-reach line or hold chip', () => {
    let found = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const w = atTheFace(seed);
      if (!w) continue;
      found++;
      // No spot out of the swipe is open water from the face (none across the step), so no mark; but the fish is in reach.
      expect(bearOutOfReach(w)).toBe(false);
      expect(bearWay(w)).not.toBe('clear');
      expect(holdChipId(w)).toBeNull();
      // Before: 'return.bearAgain.clear', "A bear again, but out of its reach here: hold your place".
      expect(bearWayLine('return.lipBear', bearWay(w), w.body.pos.x)).toBe('return.lipBear');
    }
    expect(found).toBeGreaterThan(0);
  });

  it('a lake bear warning at a fish in its reach with no way out found: not "out of reach" either', () => {
    const { w } = newWorld({ startStage: 4, seed: 3, difficulty: 'wild', set: { 'return.lake.bearGo': 0 } });
    const L = w.p.get('return.length');
    const bear = w.live('bear').find((b) => b.pos.x > L);
    expect(bear).toBeTruthy();
    bear!.state = 'warn';
    bear!.timer = 99;
    bear!.home ??= { x: bear!.pos.x, y: 0, z: bear!.pos.z };
    // In its swipe, just under the surface.
    w.body.pos = { x: bear!.home.x, y: w.arena.surfaceY - 0.3, z: bear!.home.z };
    w.body.vel = { x: 0, y: 0, z: 0 };
    expect(bearOutOfReach(w)).toBe(false);
    // Well out of its reach (12 u off, deep): it is.
    const dir = Math.atan2(w.body.pos.z - bear!.pos.z, w.body.pos.x - bear!.pos.x);
    const x = bear!.home.x + Math.cos(dir) * 12;
    const z = bear!.home.z + Math.sin(dir) * 12;
    w.body.pos = { x, y: w.arena.floor(x, z) + 0.6, z };
    if (Math.hypot(x - bear!.pos.x, z - bear!.pos.z) < 16) expect(bearOutOfReach(w)).toBe(true);
  });
});

describe('2. one bear\'s lines replace each other at once', () => {
  it('"Swim out of its reach (marked)" cuts "Its swipe can\'t reach you here" instead of queueing behind it', () => {
    const q = new CaptionQueue();
    q.push({ id: 'return.bearAgain.clear', vars: {}, tier: 'warning', text: 'A bear again, but out of its reach here: hold your place until it swipes, then swim on past.', at: 0 }, 0);
    q.tick(0);
    expect(q.current?.id).toBe('return.bearAgain.clear');
    q.push({ id: 'return.bearAgain.swim', vars: {}, tier: 'warning', text: 'A bear again. Swim out of its reach (marked) and hold there until it swipes.', at: 500 }, 500);
    q.tick(500);
    // Before: the clear line stayed up for its whole time, the swim line waiting behind it past the swipe.
    expect(q.current?.id).toBe('return.bearAgain.swim');
  });

  it('every river bear line (and the lake bear\'s, and the lip bear\'s) supersedes its family\'s other ways out', () => {
    const families = [
      ['return.bear', 'return.bear.swim', 'return.bear.clear', 'return.bearAgain', 'return.bearAgain.swim', 'return.bearAgain.clear', 'return.bearLowFat', 'return.bearLowFat.swim', 'return.bearLowFat.clear'],
      ['return.lipBear', 'return.lipBear.swim', 'return.lipBear.drift'],
      ['return.lake.bear', 'return.lake.bear.clear'],
    ];
    for (const f of families) for (const a of f) for (const b of f) if (a !== b) expect(SUPERSEDES[a] ?? [], `${a} -> ${b}`).toContain(b);
  });
});

describe('3. read aloud, a mark is said where its words put it', () => {
  it('a place straight ahead of the fish but drawn in the screen\'s left third is said "ahead", as its ring says', () => {
    const fw = new FishWhere();
    const fish = { pos: { x: 0, y: 0, z: 0 }, yaw: 0, scale: 1 };
    // The chase camera beside the fish draws a near point ahead off to one side of the screen.
    const screen = whereOnScreen({ x: 0.2, y: 0.5, behind: false });
    expect(screen).toBe('left');
    expect(fw.where('way:go', { x: 6, y: 0, z: 0 }, fish, screen)).toBe('ahead');
    // To the fish's left (the marks' "turn left") and well behind its flank.
    expect(fw.where('way:escape', { x: 2, y: 0, z: -6 }, fish, 'ahead')).toBe('left');
    expect(fw.where('way:x', { x: -6, y: 0, z: 0.5 }, fish, 'ahead')).toBe('behind');
    // Right by the fish the marks have no turn words: the screen's side.
    expect(fw.where('way:near', { x: 0.5, y: 0, z: 0.2 }, fish, 'right')).toBe('right');
  });

  it('directionCues takes the fish\'s heading when given its reader (and the screen without it, as before)', () => {
    const { w } = newWorld({ startStage: 4, seed: 2 });
    w.body.yaw = 0;
    const at = { x: w.body.pos.x + 6, y: w.body.pos.y, z: w.body.pos.z };
    const left = () => ({ x: 0.1, y: 0.5, behind: false });
    const ways = [{ key: 'go', what: 'Go now', at, escape: true }];
    expect(directionCues(w, [], [], null, '', left, null, null, ways).find((c) => c.key === 'way:go')?.where).toBe('left');
    expect(directionCues(w, [], [], null, '', left, null, null, ways, { fish: new FishWhere() }).find((c) => c.key === 'way:go')?.where).toBe('ahead');
  });

  it('at every river bear, through the real chase camera, the spoken side never contradicts the out-of-reach and go marks\' words', async () => {
    let frames = 0;
    let against = 0;
    let screenAgainst = 0;
    const bad = (label: string, sp: string) => {
      const behind = /· behind/.test(label);
      if (behind !== (sp === 'behind')) return true;
      if (behind) return false;
      if (/turn left/.test(label)) return sp !== 'left';
      if (/turn right/.test(label)) return sp !== 'right';
      if (/· ahead/.test(label)) return sp === 'left' || sp === 'right';
      return false;
    };
    for (const difficulty of ['fieldGuide', 'wild'] as const) {
      for (let seed = 1; seed <= 3; seed++) {
        for (const lane of [-1, 1]) {
          const { w } = newWorld({ startStage: 4, seed, difficulty });
          for (const l of w.live('lure')) l.alive = false;
          for (const m of w.live('migrant')) m.alive = false;
          const lay = returnLayout(w)!;
          const bear = w.live('bear').filter((b) => b.pos.x > lay.coast && b.pos.x < lay.fork && !isLipBear(b)).sort((a, b) => a.pos.x - b.pos.x)[0];
          if (!bear) continue;
          for (const b of w.live('bear')) if (b !== bear) b.alive = false;
          const z = lay.homeMouth + lane * 4.5;
          w.body.pos = { x: bear.pos.x - 14, y: -1.2, z };
          w.body.vel = { x: 0, y: 0, z: 0 };
          w.body.yaw = 0;
          const p = new Player(w);
          const scr = new MarkScreen();
          const fw = new FishWhere();
          let steps = 0;
          p.until(() => w.body.pos.x > bear.pos.x + 6 || ++steps > 60 * 15, 20, () => {
            let said = '';
            let screen = '';
            const drawn = scr.frame(w, (ww, project) => {
              const e = scr.escHold.view(ww);
              const g = e ? null : scr.goHold.view(ww);
              const pt = e?.at ?? g?.at;
              if (pt) {
                screen = whereOnScreen(project(pt.x, pt.y, pt.z));
                said = fw.where(e ? 'way:escape' : 'way:go', pt, ww.body, screen as never);
              }
              const m = e ? escapeMark(ww, project, e) : goMark(ww, project, g);
              return m ? [m] : [];
            });
            fw.endFrame();
            const label = drawn[0]?.label;
            if (label && said) {
              frames++;
              if (bad(label, said)) against++;
              if (bad(label, screen)) screenAgainst++;
            }
            if (bear.state === 'warn' || bear.state === 'strike') return p.toward(w.body.pos.x - 5, w.body.pos.z, []);
            p.toward(bear.pos.x + 10, lay.homeMouth, ['forward']);
          });
          await breathe();
        }
      }
    }
    expect(frames).toBeGreaterThan(500);
    // Before: the screen's side was against the mark's words in about one frame in five.
    expect(screenAgainst).toBeGreaterThan(frames * 0.05);
    expect(against).toBe(0);
  }, 300_000);
});

describe('4. the Field guide\'s count goes on past a step that showed only its waiting words', () => {
  it('a sibling resumed at the river mouth: "1 of 5" (waiting), past the ledge untried, then "2 of 5", not "1 of 4"', () => {
    const snap = (over: Partial<GuideSnapshot>): GuideSnapshot => ({ fishId: 'f1', stage: 'return', role: null, alevin: null, yolk: 1, thrust: 0, depth: 1, x: 0, fryGrowth: 0, fryPhase: null, smoltSection: null, salt: null, schoolNear: 0, coast: 40, spawn: null, yaw: 0, burst: false, ...over });
    const count = (st: ReturnType<typeof advanceGuide>, s: GuideSnapshot) => {
      const p = guidePrompt(st, s);
      return p ? `${p.count.step} of ${p.count.total}` : null;
    };
    const mouth = snap({ x: 90 });
    let st = advanceGuide(freshGuideState(guideKey(mouth)), mouth, 0.1);
    expect(guidePrompt(st, mouth)?.waiting).toBe(true);
    expect(count(st, mouth)).toBe('1 of 5');
    // Swum on past the ledge without a try: the ledge's step is passed over.
    const past = snap({ x: 146, practiceX: [128, 134] });
    st = advanceGuide(st, past, 0.1);
    expect(guidePrompt(st, past)?.waiting).not.toBe(true);
    expect(count(st, past)).toBe('2 of 5');
  });
});

describe('5. photo mode keeps every fellow migrant in the picture', () => {
  it('the veil is the play camera\'s only', () => {
    expect(migrantVeilOn('third', false, 'return')).toBe(true);
    expect(migrantVeilOn('third', true, 'return')).toBe(false);
    expect(migrantVeilOn('first', false, 'return')).toBe(false);
    expect(migrantVeilOn('third', false, 'egg')).toBe(false);
  });
});
