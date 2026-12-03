import { describe, expect, it } from 'vitest';
import { newWorld } from '../helpers';
import { Player } from '../player';

/**
 * Instructions that hold everywhere (docs/instructions.md, "Everywhere"):
 * the controls named in How to play, the HUD hint, help.mouseLock and the
 * Field guide's onboarding. The screen side (which way is left on screen)
 * is in tests/smoke/instructions.spec.ts.
 */

const depth = (p: Player) => p.w.arena.surfaceY - p.w.body.pos.y;

describe('controls do what How to play says', () => {
  it('forward swims, ease off holds against the current', () => {
    const { w } = newWorld({ startStage: 2 });
    const p = new Player(w);
    const x0 = w.body.pos.x;
    p.hold('forward').for(2);
    expect(Math.hypot(w.body.pos.x - x0, w.body.vel.z)).toBeGreaterThan(2);
    // Holding ease off in a current drifts less than letting go.
    const drift = (keys: ('easeOff' | 'forward')[]) => {
      const { w: ww } = newWorld({ startStage: 2 });
      const q = new Player(ww);
      const a = { ...ww.body.pos };
      q.hold(...keys).for(3);
      return Math.hypot(ww.body.pos.x - a.x, ww.body.pos.z - a.z);
    };
    expect(drift(['easeOff'])).toBeLessThan(drift([]));
  });

  it('the steer keys and the mouse turn the same way: right is right', () => {
    const { w } = newWorld({ startStage: 1 });
    const p = new Player(w);
    const y0 = w.body.yaw;
    p.hold('forward', 'right').for(0.5);
    const byKey = w.body.yaw - y0;
    const { w: w2 } = newWorld({ startStage: 1 });
    const y1 = w2.body.yaw;
    w2.step({ ...new Player(w2).intent(), forward: 1, mouseX: 40 });
    expect(byKey).toBeGreaterThan(0);
    expect(w2.body.yaw - y1).toBeGreaterThan(0);
  });

  it('help.mouseLock: moving the mouse up tilts the fish up, as rise does', () => {
    const { w } = newWorld({ startStage: 1 });
    const p = new Player(w);
    p.mouseY = -30;
    p.hold('forward').for(0.3);
    expect(w.body.pitch).toBeGreaterThan(0);
  });

  it('rise rises soon after a dive: within about half a second of holding it, the fish is going up', () => {
    const { w } = newWorld({ startStage: 1 });
    const p = new Player(w);
    p.hold('forward').for(1);
    p.hold('forward', 'dive').for(0.8);
    const deepest = { d: depth(p) };
    p.hold('forward', 'rise').for(0.6, () => {
      deepest.d = Math.max(deepest.d, depth(p));
    });
    expect(w.body.vel.y).toBeGreaterThan(0);
    p.for(0.6);
    expect(depth(p)).toBeLessThan(deepest.d - 0.3);
  });

  it('burst is faster than swimming and costs energy, and dashes on its own without the forward key', () => {
    const { w } = newWorld({ startStage: 1 });
    const p = new Player(w);
    p.hold('forward').for(1.5);
    const cruise = Math.hypot(w.body.vel.x, w.body.vel.z);
    const e0 = w.body.energy;
    p.hold('forward', 'burst').for(0.6);
    expect(Math.hypot(w.body.vel.x, w.body.vel.z)).toBeGreaterThan(cruise * 1.3);
    expect(w.body.energy).toBeLessThan(e0);
    // Burst alone dashes too: How to play and the guide's "Now a burst" name only the burst key.
    const { w: w2 } = newWorld({ startStage: 1 });
    const q = new Player(w2);
    q.hold('burst').for(0.3);
    expect(w2.body.burst).toBe(true);
    expect(Math.hypot(w2.body.vel.x, w2.body.vel.z)).toBeGreaterThan(1);
  });
});
