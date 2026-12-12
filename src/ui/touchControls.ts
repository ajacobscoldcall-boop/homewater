/**
 * The on-screen touch controls: a floating stick on the left (swim and steer),
 * Rise, Dive, Burst and Act on the right, and Pause and Details at the top.
 * Pointer events go to Input (src/input/input.ts), which keeps them in a
 * TouchPad and makes the same Intent as the keyboard and gamepad.
 *
 * Shown only while a stage is being played and touch controls are on
 * (src/input/touchMode.ts); hidden in photo mode, on cards and in menus.
 * Each element is written only when what it shows changes, so the controls
 * cost nothing per frame while nobody touches them.
 */
import type { Input } from '../input/input';
import { TOUCH } from '../input/touchConfig';
import { TOUCH_BUTTONS, type TouchButton, type TouchControl } from '../input/touchPad';
import type { StageId } from '../sim/types';
import { h } from './dom';
import { ACT_STAGES, TOUCH_LABELS } from './touchConfig';
import './touch.css';

const ICONS: Partial<Record<TouchButton, string>> = { pause: '❚❚', details: 'i' };

export class TouchControls {
  readonly root: HTMLElement;
  private readonly zone: HTMLElement;
  private readonly base: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly buttons = new Map<TouchButton, HTMLElement>();
  private shown = false;
  /** The stage the Act button was last set for; undefined until the first frame, so a first frame with no stage
   * (a challenge played straight from the title) still hides Act (Running dry bug hunt). */
  private stage: StageId | null | undefined = undefined;
  private drawn = { knob: '', base: '', held: '', details: false, pass: true };

  constructor(private readonly input: Input, parent: HTMLElement) {
    this.knob = h('div', { class: 't-knob' });
    this.base = h('div', { class: 't-stick', 'aria-hidden': 'true' }, this.knob, h('span', { class: 't-stick-label' }, 'swim · steer'));
    this.zone = h('div', { class: 't-zone', 'data-control': 'stick', role: 'application', 'aria-label': 'Stick: push up to swim, left or right to steer, pull back to hold against the current' }, this.base);
    const btn = (b: TouchButton) => {
      const el = h('div', { class: `t-btn t-${b}`, 'data-control': b, role: 'button', 'aria-label': TOUCH_LABELS[b] }, ICONS[b] ?? TOUCH_LABELS[b]);
      this.buttons.set(b, el);
      return el;
    };
    this.root = h(
      'div',
      { id: 'touch', hidden: true },
      this.zone,
      h('div', { class: 't-right' }, ...(['rise', 'dive', 'act', 'pass', 'burst'] as const).map(btn)),
      h('div', { class: 't-top' }, btn('details'), btn('pause')),
    );
    for (const b of TOUCH_BUTTONS) this.listen(this.buttons.get(b)!, b);
    this.listen(this.zone, 'stick');
    parent.insertBefore(this.root, parent.querySelector('#screen')); // under menus and cards
  }

  private listen(el: HTMLElement, control: TouchControl): void {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Capture is optional; moves still arrive while the finger stays on the control.
      }
      let x = e.clientX;
      let y = e.clientY;
      if (control === 'stick') ({ x, y } = this.stickCentre(x, y));
      this.input.touchDown(e.pointerId, control, x, y);
      this.draw();
    });
    el.addEventListener('pointermove', (e) => {
      this.input.touchMove(e.pointerId, e.clientX, e.clientY);
      if (control === 'stick') this.draw();
    });
    const up = (e: PointerEvent) => {
      this.input.touchUp(e.pointerId);
      this.draw();
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** The floating stick's centre: where the finger landed, kept inside the zone so the whole stick shows. */
  private stickCentre(x: number, y: number): { x: number; y: number } {
    const r = this.zone.getBoundingClientRect();
    const inset = TOUCH.stickInset;
    const cx = Math.min(Math.max(x, r.left + inset), Math.max(r.left + inset, r.right - inset));
    const cy = Math.min(Math.max(y, r.top + inset), Math.max(r.top + inset, r.bottom - inset));
    return { x: cx, y: cy };
  }

  /**
   * Each frame: shown while a stage is played with touch on. Hiding lets go of every finger.
   * `details` lights the Details button while the detailed HUD is open. `pass` shows the Pass button beside Act
   * while "Let the season pass" is offered (a female guarding covered eggs; src/sim/stages/spawn/seasonPass.ts).
   */
  frame(visible: boolean, stage: StageId | null, details: boolean, pass = false): void {
    if (visible !== this.shown) {
      this.shown = visible;
      this.root.hidden = !visible;
      if (!visible) this.input.touch.clear();
      this.draw();
    }
    if (stage !== this.stage) {
      this.stage = stage;
      this.button('act').hidden = !stage || !ACT_STAGES.includes(stage);
    }
    if (pass !== this.drawn.pass) {
      this.drawn.pass = pass;
      this.button('pass').hidden = !pass;
    }
    if (details !== this.drawn.details) {
      this.drawn.details = details;
      this.button('details').setAttribute('aria-pressed', String(details));
    }
  }

  private button(b: TouchButton): HTMLElement {
    return this.buttons.get(b)!;
  }

  /** Knob, stick position and held buttons, from the TouchPad. */
  private draw(): void {
    const pad = this.input.touch;
    const s = pad.stick();
    const r = TOUCH.stickRadius;
    const knob = `translate(${(s.x * r).toFixed(1)}px, ${(s.y * r).toFixed(1)}px)`;
    if (knob !== this.drawn.knob) {
      this.knob.style.transform = knob;
      this.drawn.knob = knob;
    }
    const c = pad.stickCentre();
    const zr = c ? this.zone.getBoundingClientRect() : null;
    const base = c && zr ? `${(c.x - zr.left).toFixed(0)},${(c.y - zr.top).toFixed(0)}` : '';
    if (base !== this.drawn.base) {
      this.drawn.base = base;
      this.base.classList.toggle('active', !!c);
      if (c && zr) {
        this.base.style.left = `${c.x - zr.left}px`;
        this.base.style.top = `${c.y - zr.top}px`;
      } else {
        this.base.style.left = this.base.style.top = '';
      }
    }
    const held = TOUCH_BUTTONS.filter((b) => pad.buttonHeld(b)).join(',') + (s.forward > 0 ? ',fwd' : '') + (s.easeOff ? ',ease' : '');
    if (held !== this.drawn.held) {
      this.drawn.held = held;
      for (const b of TOUCH_BUTTONS) this.buttons.get(b)!.classList.toggle('down', pad.buttonHeld(b));
      this.base.classList.toggle('swim', s.forward > 0);
      this.base.classList.toggle('ease', s.easeOff);
    }
  }
}
