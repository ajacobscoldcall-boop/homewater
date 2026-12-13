/**
 * The touch controls' state, without the DOM: which finger holds which
 * control, the virtual stick's deflection, and the actions held. Pure and
 * unit tested (tests/unit/touch.test.ts); src/ui/touchControls.ts feeds it
 * pointer events and Input (input.ts) reads it into the same Intent the
 * keyboard and gamepad make.
 *
 * Several fingers at once: one on the stick, any number on buttons, so the
 * player can steer and burst together.
 */
import type { Action } from './bindings';
import { stickCurve } from './feel';
import { TOUCH } from './touchConfig';

/** The on-screen controls. The stick steers and swims; each button is one action. */
export type TouchControl = 'stick' | 'rise' | 'dive' | 'burst' | 'act' | 'pass' | 'pause' | 'details';
export const TOUCH_BUTTONS = ['rise', 'dive', 'burst', 'act', 'pass', 'pause', 'details'] as const;
export type TouchButton = (typeof TOUCH_BUTTONS)[number];

/** The action each button drives (the keyboard's actions, so toggles and captions follow). */
export const BUTTON_ACTION: Record<TouchButton, Action> = { rise: 'rise', dive: 'dive', burst: 'burst', act: 'act', pass: 'pass', pause: 'pause', details: 'details' };

export interface StickRead {
  /** -1..1, right positive, after the dead zone and the stick curve (feel.ts). */
  turn: number;
  /** 0..1 forward swimming. */
  forward: number;
  /** Pulled back: ease off and hold against the current. */
  easeOff: boolean;
  /** The knob's offset from the centre, in units of the radius (length at most 1), screen axes (y down). */
  x: number;
  y: number;
}

export const STICK_REST: Readonly<StickRead> = Object.freeze({ turn: 0, forward: 0, easeOff: false, x: 0, y: 0 });

/**
 * The stick's reading for a finger `dx`, `dy` pixels from its centre (screen
 * axes: y grows downward). Pushing up swims; the angle steers, like the
 * gamepad's left stick through feel.ts; pulling straight back eases off.
 */
export function readStick(dx: number, dy: number, radius: number = TOUCH.stickRadius, cfg = TOUCH, egg = false): StickRead {
  const len = Math.hypot(dx, dy);
  if (!(len > 0) || !(radius > 0)) return { ...STICK_REST };
  const m = Math.min(1, len / radius);
  const x = (dx / len) * m;
  const y = (dy / len) * m;
  if (m <= cfg.deadzone) return { ...STICK_REST, x, y };
  const live = (m - cfg.deadzone) / (1 - cfg.deadzone);
  // Angle from straight up, 0..180 degrees.
  const angle = (Math.acos(Math.max(-1, Math.min(1, -dy / len))) * 180) / Math.PI;
  const easeOff = angle >= 180 - cfg.easeOffArc && m >= cfg.easeOffMin;
  // Steering follows the sideways share of the push, rescaled past the dead zone.
  const side = dx / len;
  if (egg) {
    // The alevin turns on the spot (AI phone playtest 4: 90 degrees took three or four nudges, a part push turning at
    // half speed through the curve, and a push to the side crawled it forward too). Its turn is linear and full by
    // `eggTurnFull` of a push to the side, as fast as a held key; it crawls only for a push within `eggForwardArc` of up.
    const forward = angle <= cfg.eggForwardArc ? live : 0;
    const turn = easeOff ? 0 : Math.max(-1, Math.min(1, (side * live) / cfg.eggTurnFull));
    return { turn, forward, easeOff, x, y };
  }
  const forward = angle <= cfg.forwardArc ? live : 0;
  const turn = easeOff ? 0 : stickCurve(Math.max(-1, Math.min(1, side * live)));
  return { turn, forward, easeOff, x, y };
}

interface Finger {
  control: TouchControl;
  /** Stick centre (the stick floats to where the finger first lands). */
  cx: number;
  cy: number;
  x: number;
  y: number;
}

export class TouchPad {
  private readonly fingers = new Map<number, Finger>();
  private lastEaseOff = false;

  /** The alevin in the gravel: the stick turns it on the spot (readStick's `egg`); App sets it each frame. */
  egg = false;

  constructor(private readonly radius: number = TOUCH.stickRadius) {}

  /**
   * A finger landed on a control at x, y (the stick's centre for the stick).
   * Returns the action that was pressed, if any, for edge flags and toggles.
   * A second finger on the stick while one holds it is ignored.
   */
  down(id: number, control: TouchControl, x: number, y: number): Action | null {
    if (this.fingers.has(id)) this.up(id);
    if (control === 'stick' && this.stickFinger()) return null;
    const pressedBefore = control === 'stick' ? false : this.buttonHeld(control);
    this.fingers.set(id, { control, cx: x, cy: y, x, y });
    if (control === 'stick') return null;
    return pressedBefore ? null : BUTTON_ACTION[control];
  }

  /** A finger moved. Returns 'easeOff' when the stick has just been pulled back into ease off. */
  move(id: number, x: number, y: number): Action | null {
    const f = this.fingers.get(id);
    if (!f) return null;
    f.x = x;
    f.y = y;
    if (f.control !== 'stick') return null;
    const ease = this.stick().easeOff;
    const edge = ease && !this.lastEaseOff;
    this.lastEaseOff = ease;
    return edge ? 'easeOff' : null;
  }

  /** A finger lifted (or the browser cancelled it). */
  up(id: number): void {
    const f = this.fingers.get(id);
    this.fingers.delete(id);
    if (f?.control === 'stick') this.lastEaseOff = false;
  }

  /** Every finger off: the controls hid, the page lost focus, or a menu opened. */
  clear(): void {
    this.fingers.clear();
    this.lastEaseOff = false;
  }

  /** The stick's reading (at rest when no finger is on it). */
  stick(): StickRead {
    const f = this.stickFinger();
    return f ? readStick(f.x - f.cx, f.y - f.cy, this.radius, TOUCH, this.egg) : { ...STICK_REST };
  }

  /** The stick's centre while a finger holds it (for drawing). */
  stickCentre(): { x: number; y: number } | null {
    const f = this.stickFinger();
    return f ? { x: f.cx, y: f.cy } : null;
  }

  /** Whether a finger is on this button. */
  buttonHeld(b: TouchButton): boolean {
    for (const f of this.fingers.values()) if (f.control === b) return true;
    return false;
  }

  /** Actions held by touch: buttons pressed, and forward or ease off from the stick. */
  held(): Set<Action> {
    const out = new Set<Action>();
    for (const f of this.fingers.values()) if (f.control !== 'stick') out.add(BUTTON_ACTION[f.control]);
    const s = this.stick();
    if (s.forward > 0) out.add('forward');
    if (s.easeOff) out.add('easeOff');
    return out;
  }

  /** Fingers down (any control). */
  get count(): number {
    return this.fingers.size;
  }

  private stickFinger(): Finger | null {
    for (const f of this.fingers.values()) if (f.control === 'stick') return f;
    return null;
  }
}
