/**
 * Review 12 (docs/review12.md): the first-timer's third round and the third Wild playtest's fixes, read by someone who
 * did not write them. Each case failed before its fix.
 */
import { describe, expect, it } from 'vitest';
import { returnLayout } from '../../src/sim/stages/return';
import { fryView } from '../../src/sim/stages/fry';
import { StuckWatch, STUCK } from '../../src/ui/wayCues';
import { homeMouthEdgeCue, homeMouthPoint } from '../../src/ui/coastWay';
import { advanceGuide, countGuideEvents, freshGuideState, guidePrompt, guideSnapshot } from '../../src/ui/tutorial';
import { intent, newWorld } from './helpers';
import { Player } from './player';

/** A Wild return with no bears, lures or migrants about. */
function quietReturn(seed: number) {
  const { w } = newWorld({ startStage: 4, seed, difficulty: 'wild' });
  for (const b of w.live('bear')) b.alive = false;
  for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  return { w, lay: returnLayout(w)! };
}

describe('review 12: one "home river" mark at the coast', () => {
  it('back out at the coast after the home river, the stuck watch adds no second "home river" mark to coastWay\'s', () => {
    for (const seed of [5, 9, 21]) {
      const { w, lay } = quietReturn(seed);
      const p = new Player(w);
      w.body.pos = { x: lay.coast + 6, y: -1.5, z: lay.homeMouth };
      p.for(0.2);
      for (const dz of [3, 12, -20]) {
        w.body.pos = { x: lay.coast - 8, y: -1.5, z: lay.homeMouth + dz };
        const watch = new StuckWatch();
        watch.step(w, 1 / 60, true);
        expect(homeMouthPoint(w), `seed ${seed} dz ${dz}`).not.toBeNull();
        expect(watch.point(w), `seed ${seed} dz ${dz}`).toBeNull();
      }
    }
  });

  it('in Documentary view (no marks) the edge light leads back to the mouth its line says is marked', () => {
    const { w, lay } = quietReturn(5);
    const p = new Player(w);
    w.body.pos = { x: lay.coast + 6, y: -1.5, z: lay.homeMouth };
    p.for(0.2);
    w.body.pos = { x: lay.coast - 8, y: -1.5, z: lay.homeMouth + 20 };
    // A camera that puts the mouth off the left edge of the screen, and one that has it in view.
    const off = homeMouthEdgeCue(w, () => ({ x: -0.3, y: 0.5, behind: false }));
    expect(off).not.toBeNull();
    expect(Math.cos(off!.angle)).toBeLessThan(0);
    expect(homeMouthEdgeCue(w, () => ({ x: 0.5, y: 0.5, behind: false }))).toBeNull();
    // Not before the fish has been up the home river.
    const fresh = quietReturn(5);
    fresh.w.body.pos = { x: fresh.lay.coast - 8, y: -1.5, z: fresh.lay.homeMouth + 20 };
    expect(homeMouthEdgeCue(fresh.w, () => ({ x: -0.3, y: 0.5, behind: false }))).toBeNull();
  });
});

describe('review 12: "upstream" never points up the wrong branch', () => {
  it('backing out of the wrong branch as its line says shows no mark up it; below the fork the mark is the fork itself', () => {
    for (const seed of [5, 9]) {
      const { w, lay } = quietReturn(seed);
      const wrong = -lay.homeSide;
      w.body.pos = { x: 200, y: -1.5, z: lay.homeMouth + wrong * 4 };
      w.body.yaw = Math.PI;
      const watch = new StuckWatch();
      const p = new Player(w).hold('forward');
      let seen = 0;
      p.for(STUCK.downAfter + 2, () => {
        watch.step(w, 1 / 60, true);
        const m = watch.point(w);
        if (m && w.body.pos.x > lay.fork) {
          // Never a mark up the wrong branch while the fish is in it.
          seen++;
        }
      });
      expect(seen, `seed ${seed}`).toBe(0);
      // Carried on down below the fork with the way lost: "upstream" is the fork, not a branch.
      w.body.pos = { x: lay.fork - 4, y: -1.5, z: lay.homeMouth + wrong * 3 };
      w.body.yaw = Math.PI;
      p.for(STUCK.downAfter + 0.5, () => watch.step(w, 1 / 60, true));
      const m = watch.point(w)!;
      expect(m, `seed ${seed}`).not.toBeNull();
      expect(m.at.x).toBeLessThanOrEqual(lay.fork);
      expect(m.at.z).toBe(lay.homeMouth);
    }
  });

  it('pressed against the wrong branch\'s dead end: the stuck chip, but no "upstream" mark into the wall', () => {
    const { w, lay } = quietReturn(5);
    const wrong = -lay.homeSide;
    w.body.pos = { x: 203, y: -1.5, z: lay.homeMouth + wrong * 4 };
    w.body.yaw = 0;
    const watch = new StuckWatch();
    new Player(w).hold('forward').for(STUCK.after + 1, () => watch.step(w, 1 / 60, true));
    expect(watch.stuck).toBe(true);
    expect(watch.point(w)).toBeNull();
  });

  it('up the home branch past the fork the mark still leads on up it', () => {
    const { w, lay } = quietReturn(5);
    w.body.pos = { x: lay.fork + 6, y: -1.5, z: lay.homeMouth + lay.homeSide * 4 };
    w.body.yaw = Math.PI;
    const watch = new StuckWatch();
    new Player(w).hold('forward').for(STUCK.downAfter + 0.5, () => watch.step(w, 1 / 60, true));
    const m = watch.point(w);
    if (w.body.pos.x > lay.fork) {
      expect(m).not.toBeNull();
      expect(Math.sign(m!.at.z - lay.homeMouth)).toBe(lay.homeSide);
      expect(m!.at.x).toBeGreaterThan(w.body.pos.x);
    } else expect(m!.at.x).toBeLessThanOrEqual(lay.fork);
  });
});

describe('review 12: the Field guide\'s lake summer', () => {
  it('a first-life fry far out while the lesson runs (so its char never comes) gets "Live the lake days" in the summer', () => {
    const { w } = newWorld({ firstLife: true, startStage: 1, seed: 7 });
    let st = freshGuideState('');
    const texts = new Set<string>();
    for (let i = 0; i < 60 * 120 && w.status === 'playing'; i++) {
      // Out in the lake, 25 u past the weed edge, while the lesson runs; nothing hunts it after.
      if (fryView(w)?.phase === 'lesson') {
        w.body.pos.x = -19 + 25;
        w.body.vel.x = 0;
      } else for (const t of w.live('trout')) t.alive = false;
      for (const m of w.live('merganser')) m.alive = false;
      w.step(intent({}));
      st = countGuideEvents(st, w.drainEvents());
      // It feeds in the summer (the feeding step is done by eating).
      if (fryView(w)?.phase === 'summer') st.counts.eat = Math.max(st.counts.eat ?? 0, 5);
      const snap = guideSnapshot(w);
      st = advanceGuide(st, snap, 1 / 60);
      if (fryView(w)?.phase === 'summer') texts.add(guidePrompt(st, snap)?.text ?? '');
    }
    expect([...texts].some((t) => t.startsWith('Live the lake days'))).toBe(true);
    expect([...texts].some((t) => t.startsWith('Keep cover close'))).toBe(false);
  });
});
