/**
 * Keyboard, mouse and gamepad to Intent. Keys go through the player's
 * bindings (bindings.ts); mouse steering uses pointer lock on the canvas;
 * a standard-mapping gamepad is polled every animation frame (gamepad.ts);
 * on a touch screen the on-screen controls hold a TouchPad (touchPad.ts).
 */
import { NO_INTENT, type Intent } from '../sim/types';
import { access } from '../ui/accessibility';
import { actionForKey, bindings, FIXED_PAUSE, SWIM_ACTIONS, type Action } from './bindings';
import { pollPad, readPad, type PadState } from './gamepad';
// Feel pass: keyboard turn ramp and stick curve (feel.ts); mouse sensitivity and invert from the Controls page.
import { rampTurn, stickCurve, TAP_DASH_STEPS } from './feel';
// Touch: the on-screen stick and buttons (touchPad.ts, drawn by src/ui/touchControls.ts) feed the same Intent.
import { TouchPad, type TouchControl } from './touchPad';
import { touchActive } from './touchMode';

/** Intent is consumed once per fixed 60 Hz sim step. */
const STEP = 1 / 60;

/**
 * App's one-shot UI handlers are written in terms of the default keys.
 * Input sends that default code for whichever key the player bound, so a
 * rebound key and a gamepad button both reach the same handler.
 */
const UI_CODE: Partial<Record<Action, string>> = { view: 'KeyV', details: 'KeyH', sound: 'KeyM', journal: 'KeyJ', guide: 'KeyG', photo: 'KeyP', pause: FIXED_PAUSE };

export class Input {
  private down = new Set<string>();
  /** Actions whose key or button went down since the last step. */
  private pressed = new Set<Action>();
  private mouseX = 0;
  private mouseY = 0;
  /** Latched state for toggle mode (forward swim and burst). */
  private latched = { forward: false, burst: false };
  private pad: PadState | null = null;
  private padPrev = new Set<Action>();
  /** Keyboard turn, ramped toward the held steer keys. */
  private keyTurn = 0;
  /** Steps of burst still owed to a quick press (INPUT_FEEL.tapDash), in hold mode. */
  private tapLeft = 0;
  /** The on-screen touch controls' fingers and stick. */
  readonly touch = new TouchPad();
  locked = false;
  /** Called for one-shot UI keys, with the default code of the action (KeyV, KeyH, Escape...). */
  onKey: (code: string) => void = () => undefined;

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
      const action = e.code === FIXED_PAUSE ? 'pause' : actionForKey(bindings(), e.code, { ctrl: e.ctrlKey, meta: e.metaKey, alt: e.altKey });
      if (!this.down.has(e.code) && action) this.press(action);
      this.down.add(e.code);
      if (action && (SWIM_ACTIONS as readonly string[]).includes(action)) e.preventDefault();
      const ui = action ? UI_CODE[action] : undefined;
      // The view key acts on its press and its hold (viewKey.ts): a key repeat is neither.
      if (ui && !(e.repeat && action === 'view')) this.onKey(ui);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => {
      // A window that loses focus never sees the keyup or touchend: nothing stays held.
      this.down.clear();
      this.touch.clear();
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      const o = access();
      this.mouseX += e.movementX * o.mouseSensitivity;
      this.mouseY += e.movementY * o.mouseSensitivity * (o.invertY ? -1 : 1);
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
    });
    const poll = () => {
      this.pollGamepad();
      requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  }

  /** A key or button went down: edge flags, and the toggle latches. */
  private press(a: Action): void {
    this.pressed.add(a);
    const o = access();
    if (a === 'forward' && o.forwardMode === 'toggle') {
      this.latched.forward = !this.latched.forward;
      if (!this.latched.forward) this.latched.burst = false;
    } else if (a === 'burst' && o.burstMode === 'toggle') {
      this.latched.burst = !this.latched.burst;
    } else if (a === 'easeOff') {
      this.latched.forward = false;
      this.latched.burst = false;
    }
  }

  private pollGamepad(): void {
    const p = pollPad();
    this.pad = p ? readPad(p.snap) : null;
    const held = this.pad?.held ?? new Set<Action>();
    for (const a of held) {
      if (this.padPrev.has(a)) continue;
      this.press(a);
      const ui = UI_CODE[a];
      if (ui) this.onKey(ui);
    }
    this.padPrev = held;
  }

  // ---------- Touch (src/ui/touchControls.ts calls these) ----------

  /** A finger landed on an on-screen control. Buttons press their action like a key; pause and details reach App's handlers. */
  touchDown(id: number, control: TouchControl, x: number, y: number): void {
    const a = this.touch.down(id, control, x, y);
    if (!a) return;
    this.press(a);
    const ui = UI_CODE[a];
    if (ui) this.onKey(ui);
  }

  touchMove(id: number, x: number, y: number): void {
    const a = this.touch.move(id, x, y);
    if (a) this.press(a);
  }

  touchUp(id: number): void {
    this.touch.up(id);
  }

  /** True while any bound key, the gamepad or a touch control holds this action (the view key's hold, viewKey.ts). */
  isHeld(a: Action): boolean {
    return this.held(a);
  }

  /** True while any bound key, the gamepad or a touch control holds this action. */
  private held(a: Action): boolean {
    if (this.pad?.held.has(a)) return true;
    if (this.touch.count > 0 && this.touch.held().has(a)) return true;
    for (const c of bindings()[a]) if (this.down.has(c)) return true;
    return false;
  }

  /** Held on the keyboard only (the stick is analog already). */
  private keyHeld(a: Action): boolean {
    for (const c of bindings()[a]) if (this.down.has(c)) return true;
    return false;
  }

  requestLock(): void {
    if (touchActive()) return; // fingers steer with the stick; there is no mouse to capture
    try {
      const r = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      r?.catch?.(() => undefined);
    } catch {
      // Pointer lock is optional; keyboard steering still works.
    }
  }

  releaseLock(): void {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** Whether an action's key or button went down since the last step (not consumed: the next step still sees it). */
  pressedSince(a: Action): boolean {
    return this.pressed.has(a);
  }

  /** Intent for one simulation step. Edge flags and mouse deltas are consumed. */
  consume(): Intent {
    const o = access();
    const keyWant = (this.keyHeld('steerRight') ? 1 : 0) - (this.keyHeld('steerLeft') ? 1 : 0);
    this.keyTurn = rampTurn(this.keyTurn, keyWant, STEP);
    const stick = this.touch.stick();
    const turn = Math.max(-1, Math.min(1, this.keyTurn + stickCurve(this.pad?.turn ?? 0) + stick.turn));
    const heldForward = this.held('forward') ? Math.max(this.pad?.forward ?? 0, this.forwardKeyDown() ? 1 : 0, stick.forward) : 0;
    // The touch stick is analog like the trigger: it swims while pushed, in either forward mode.
    const forward = o.forwardMode === 'toggle' ? Math.max(this.latched.forward ? 1 : 0, stick.forward) : heldForward;
    // A press always gives at least a short dash, however soon it is let go (hold mode; toggle latches already).
    if (this.pressed.has('burst') && o.burstMode !== 'toggle') this.tapLeft = TAP_DASH_STEPS;
    const burst = o.burstMode === 'toggle' ? this.latched.burst : this.held('burst') || this.tapLeft > 0;
    this.tapLeft = Math.max(0, this.tapLeft - 1);
    const i: Intent = {
      ...NO_INTENT,
      forward,
      hold: this.held('easeOff'),
      turn,
      mouseX: this.mouseX,
      mouseY: this.mouseY,
      rise: this.held('rise'),
      dive: this.held('dive'),
      burst,
      action: this.held('act'),
      actionPressed: this.pressed.has('act'),
      risePressed: this.pressed.has('rise'),
      burstPressed: this.pressed.has('burst'),
      passPressed: this.pressed.has('pass'),
    };
    this.mouseX = 0;
    this.mouseY = 0;
    this.pressed.clear();
    return i;
  }

  private forwardKeyDown(): boolean {
    return bindings().forward.some((c) => this.down.has(c));
  }

  clear(): void {
    this.down.clear();
    this.pressed.clear();
    this.latched.forward = this.latched.burst = false;
    this.mouseX = this.mouseY = 0;
    this.keyTurn = 0;
    this.tapLeft = 0;
    this.touch.clear();
  }
}
