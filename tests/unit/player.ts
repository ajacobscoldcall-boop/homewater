/**
 * A literal player for the instruction tests (docs/instructions.md).
 *
 * Holds keys by action name, the way a person does, and turns them into
 * Intent exactly as src/input/input.ts does for the keyboard: the steer keys
 * ramp (rampTurn), forward is 0 or 1, ease off is `hold`, and the press edges
 * (burstPressed, risePressed, actionPressed, passPressed) are set only on the step a key
 * goes down, and a burst press dashes at least INPUT_FEEL.tapDash however soon it is let go. No mouse unless a test asks for it.
 *
 * A person also needs time to read a line and react: `react` waits that long
 * after the moment a caption or warning appears before the test's keys start.
 */
import { rampTurn, TAP_DASH_STEPS } from '../../src/input/feel';
import { NO_INTENT, type Intent, type SimEvent } from '../../src/sim/types';
import type { World } from '../../src/sim/world';
import { wrapAngle } from '../../src/sim/vec';

export type Key = 'left' | 'right' | 'forward' | 'easeOff' | 'rise' | 'dive' | 'burst' | 'act' | 'pass';

export const SEC = 60;
/** A typical time to notice a warning and press a key (s). */
export const REACTION = 0.5;
/** Time to read a short instruction before acting on it (s). */
export const READ = 1.5;

export class Player {
  private keys = new Set<Key>();
  private fresh = new Set<Key>();
  private turn = 0;
  /** Steps of burst a quick press still gives (Input's tap dash, INPUT_FEEL.tapDash). */
  private tapLeft = 0;
  /** Mouse pitch to send each step, in pixels (only if a test uses the mouse). */
  mouseY = 0;
  /** Every event the world has emitted since the player started. */
  readonly seen: SimEvent[] = [];

  constructor(readonly w: World) {}

  /** Hold exactly these keys from now on (a key newly in the set is a fresh press). */
  hold(...keys: Key[]): this {
    const next = new Set(keys);
    for (const k of next) if (!this.keys.has(k)) this.fresh.add(k);
    this.keys = next;
    return this;
  }

  /** Let go of every key. */
  letGo(): this {
    return this.hold();
  }

  /** Let go of a key and press it again on the next step (a tap). */
  tap(k: Key): this {
    this.keys.delete(k);
    this.fresh.add(k);
    this.keys.add(k);
    return this;
  }

  holding(k: Key): boolean {
    return this.keys.has(k);
  }

  intent(): Intent {
    // As Input does: a burst press dashes at least INPUT_FEEL.tapDash, however soon it is let go.
    if (this.fresh.has('burst')) this.tapLeft = TAP_DASH_STEPS;
    const want = (this.keys.has('right') ? 1 : 0) - (this.keys.has('left') ? 1 : 0);
    this.turn = rampTurn(this.turn, want, 1 / SEC);
    const i: Intent = {
      ...NO_INTENT,
      forward: this.keys.has('forward') ? 1 : 0,
      hold: this.keys.has('easeOff'),
      turn: this.turn,
      mouseY: this.mouseY,
      rise: this.keys.has('rise'),
      dive: this.keys.has('dive'),
      burst: this.keys.has('burst') || this.tapLeft > 0,
      action: this.keys.has('act'),
      actionPressed: this.fresh.has('act'),
      risePressed: this.fresh.has('rise'),
      burstPressed: this.fresh.has('burst'),
      passPressed: this.fresh.has('pass'),
    };
    this.fresh.clear();
    this.tapLeft = Math.max(0, this.tapLeft - 1);
    return i;
  }

  /** One sim step with the keys held now. */
  step(): void {
    if (this.w.status !== 'playing') return;
    this.w.step(this.intent());
    this.seen.push(...this.w.drainEvents());
  }

  /**
   * Run for up to `seconds`. `each` runs before every step and may change the
   * keys; returning true stops early. Returns true if it stopped early.
   */
  for(seconds: number, each?: (p: Player) => boolean | void): boolean {
    const n = Math.round(seconds * SEC);
    for (let i = 0; i < n && this.w.status === 'playing'; i++) {
      if (each?.(this)) return true;
      this.step();
    }
    return false;
  }

  /** Run until `until` holds (true) or the time runs out (false). */
  until(until: (p: Player) => boolean, seconds: number, each?: (p: Player) => void): boolean {
    return this.for(seconds, (p) => {
      if (until(p)) return true;
      each?.(p);
    });
  }

  /** Wait (keys as they are) for an event with this key, then a reaction time. Returns whether it came. */
  waitFor(key: string, seconds: number, each?: (p: Player) => void): boolean {
    const from = this.seen.length;
    const came = this.until((p) => p.seen.slice(from).some((e) => e.key === key), seconds, each);
    if (came) this.for(REACTION, each);
    return came;
  }

  saw(key: string): boolean {
    return this.seen.some((e) => e.key === key);
  }

  count(key: string): number {
    return this.seen.filter((e) => e.key === key).length;
  }

  /**
   * Turn with the steer keys, as a person does with a keyboard: hold left or
   * right until the heading is within `tol` of `want`, then let go of the
   * steer keys (other keys stay as they are).
   */
  faceKeys(want: number, tol = 0.2): void {
    const d = wrapAngle(want - this.w.body.yaw);
    const keep = [...this.keys].filter((k) => k !== 'left' && k !== 'right');
    // In the sim a positive turn raises yaw: that is the 'right' key.
    if (Math.abs(d) <= tol) this.hold(...keep);
    else this.hold(...keep, d > 0 ? 'right' : 'left');
  }

  /** Steer toward a point in the horizontal plane with the keys, holding the other keys given. */
  toward(x: number, z: number, keys: Key[] = ['forward'], tol = 0.2): void {
    const b = this.w.body.pos;
    this.hold(...keys.filter((k) => k !== 'left' && k !== 'right'));
    this.faceKeys(Math.atan2(z - b.z, x - b.x), tol);
  }
}
