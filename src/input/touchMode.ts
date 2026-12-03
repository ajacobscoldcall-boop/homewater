/**
 * Whether the on-screen touch controls are in use, and what kind of device
 * this is. The Controls page's Touch controls setting (access().touchControls,
 * kept in `homewater.access`) is Auto, On or Off. Auto turns them on when the
 * main pointer is coarse (a finger) or at the first touch on the page, and
 * keeps them on for the visit; a mouse or keyboard never turns them off, so a
 * tablet with a keyboard keeps both.
 *
 * `deviceClass` and `autoStartLevel` are pure (tests/unit/touch.test.ts).
 */
import { access, type TouchSetting } from '../ui/accessibility';
import type { QualityLevel } from '../render/autoQuality';
import { DEVICE, TOUCH } from './touchConfig';

export interface DeviceInfo {
  /** `(pointer: coarse)`: the main pointer is a finger. */
  coarse: boolean;
  /** navigator.maxTouchPoints. */
  touchPoints: number;
  /** Screen size in CSS pixels. */
  width: number;
  height: number;
  /** navigator.hardwareConcurrency (0 when unknown). */
  cores: number;
  /** navigator.deviceMemory in GB (0 when unknown). */
  memory: number;
}

export type DeviceClass = 'desktop' | 'tablet' | 'phone';

/** Phone: touch-first and a small screen, few cores or little memory. Tablet: touch-first otherwise. */
export function deviceClass(d: DeviceInfo, cfg = DEVICE): DeviceClass {
  const touchFirst = d.coarse && d.touchPoints > 0;
  if (!touchFirst) return 'desktop';
  const small = Math.min(d.width, d.height) <= cfg.phoneShortSide;
  const fewCores = d.cores > 0 && d.cores <= cfg.lowCores;
  const lowMemory = d.memory > 0 && d.memory <= cfg.lowMemory;
  return small || fewCores || lowMemory ? 'phone' : 'tablet';
}

/** Where Auto graphics starts with nothing remembered: Low under software GL or on a phone, Medium on a tablet, else High. */
export function autoStartLevel(d: DeviceInfo, softwareGL: boolean): QualityLevel {
  if (softwareGL) return 'low';
  const c = deviceClass(d);
  return c === 'phone' ? 'low' : c === 'tablet' ? 'medium' : 'high';
}

/** Whether touch controls show, given the setting and what the device has shown. */
export function touchOn(setting: TouchSetting, coarse: boolean, touchSeen: boolean): boolean {
  if (setting === 'on') return true;
  if (setting === 'off') return false;
  return coarse || touchSeen;
}

const queries = new Map<string, MediaQueryList | null>();
/** A media query, its list kept (touchActive runs every frame). */
function mq(q: string): boolean {
  if (!queries.has(q)) {
    try {
      queries.set(q, typeof matchMedia !== 'undefined' ? matchMedia(q) : null);
    } catch {
      queries.set(q, null);
    }
  }
  return queries.get(q)?.matches ?? false;
}

/** This device, read from the browser. */
export function readDevice(): DeviceInfo {
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as Navigator & { deviceMemory?: number };
  const scr = typeof screen !== 'undefined' ? screen : { width: 0, height: 0 };
  return {
    coarse: mq('(pointer: coarse)'),
    touchPoints: nav.maxTouchPoints ?? 0,
    width: scr.width || (typeof innerWidth !== 'undefined' ? innerWidth : 0),
    height: scr.height || (typeof innerHeight !== 'undefined' ? innerHeight : 0),
    cores: nav.hardwareConcurrency ?? 0,
    memory: nav.deviceMemory ?? 0,
  };
}

// ---------- Live state ----------

let touchSeen = false;
let lastOn: boolean | null = null;
const listeners = new Set<(on: boolean) => void>();

/** Whether the touch controls are in use now. */
export function touchActive(): boolean {
  return touchOn(access().touchControls, mq('(pointer: coarse)'), touchSeen);
}

/** Call when the setting may have changed: marks <html data-touch> and tells listeners. */
export function refreshTouchMode(): void {
  const on = touchActive();
  if (typeof document !== 'undefined') document.documentElement.dataset.touch = on ? 'on' : 'off';
  if (on === lastOn) return;
  lastOn = on;
  for (const l of listeners) l(on);
}

export function onTouchModeChange(cb: (on: boolean) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Listen for the first touch (Auto turns the controls on then). Call once at start-up. */
export function watchForTouch(): void {
  if (typeof window === 'undefined') return;
  const seen = (e: Event) => {
    if (e.type === 'pointerdown' && (e as PointerEvent).pointerType !== 'touch') return;
    if (touchSeen) return;
    touchSeen = true;
    refreshTouchMode();
  };
  window.addEventListener('touchstart', seen, { capture: true, passive: true });
  window.addEventListener('pointerdown', seen, { capture: true, passive: true });
  // A touchscreen laptop (fine pointer first): a tap turns the touch controls on, and going back
  // to the mouse or the keys turns them off again, so one tap never blocks mouse steering for the visit.
  const back = (e: Event) => {
    if (!touchSeen || mq('(pointer: coarse)')) return;
    if (e.type === 'pointermove') {
      const p = e as PointerEvent;
      if (p.pointerType !== 'mouse' || Math.hypot(p.movementX || 0, p.movementY || 0) < TOUCH.mouseBackPx) return;
    }
    touchSeen = false;
    refreshTouchMode();
  };
  window.addEventListener('pointermove', back, { capture: true, passive: true });
  window.addEventListener('keydown', back, { capture: true, passive: true });
  try {
    matchMedia('(pointer: coarse)').addEventListener('change', () => refreshTouchMode());
  } catch {
    // Older browsers: the first touch still turns the controls on.
  }
  refreshTouchMode();
}
