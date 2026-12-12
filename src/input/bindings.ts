/**
 * Key bindings: which keyboard keys drive each action, the player's own
 * rebinding, and the key names shown in on-screen hints and captions.
 *
 * The binding logic is pure (maps in, maps out) so it can be tested without a
 * browser. A small store at the bottom keeps the player's bindings in
 * localStorage under `homewater.controls` (per browser, not in the save).
 */
import { touchActive } from './touchMode';

export const ACTIONS = ['steerLeft', 'steerRight', 'forward', 'easeOff', 'rise', 'dive', 'burst', 'act', 'pass', 'view', 'details', 'sound', 'journal', 'guide', 'photo', 'pause'] as const;
export type Action = (typeof ACTIONS)[number];

/** Each action has up to two keys (KeyboardEvent.code values). */
export type Bindings = Record<Action, string[]>;
export const SLOTS = 2;

export const ACTION_LABELS: Record<Action, string> = {
  steerLeft: 'Steer left',
  steerRight: 'Steer right',
  forward: 'Swim forward',
  easeOff: 'Ease off (hold against the current)',
  rise: 'Rise',
  dive: 'Dive',
  burst: 'Burst',
  act: 'Act (dig, dart in)',
  pass: 'Let the season pass (spawning)',
  view: 'Switch view',
  details: 'Detailed HUD',
  sound: 'Sound on/off',
  journal: 'Field journal',
  guide: 'Skip guidance',
  photo: 'Photo mode',
  pause: 'Pause',
};

/** Actions that steer the fish, as opposed to menu and view keys. */
export const SWIM_ACTIONS: readonly Action[] = ['steerLeft', 'steerRight', 'forward', 'easeOff', 'rise', 'dive', 'burst', 'act', 'pass'];

/** Escape always pauses and closes menus, whatever else is bound. */
export const FIXED_PAUSE = 'Escape';

export const DEFAULT_BINDINGS: Readonly<Bindings> = Object.freeze({
  steerLeft: ['KeyA', 'ArrowLeft'],
  steerRight: ['KeyD', 'ArrowRight'],
  forward: ['KeyW', 'ArrowUp'],
  easeOff: ['KeyS', 'ArrowDown'],
  rise: ['Space'],
  dive: ['KeyC', 'ControlLeft'],
  burst: ['ShiftLeft', 'ShiftRight'],
  act: ['KeyE'],
  pass: ['KeyR'],
  view: ['KeyV'],
  details: ['KeyH'],
  sound: ['KeyM'],
  journal: ['KeyJ'],
  guide: ['KeyG'],
  photo: ['KeyP'],
  pause: ['Escape'],
});

export function defaultBindings(): Bindings {
  return Object.fromEntries(ACTIONS.map((a) => [a, [...DEFAULT_BINDINGS[a]]])) as Bindings;
}

/** The action a key is bound to, if any. */
export function actionFor(b: Bindings, code: string): Action | null {
  for (const a of ACTIONS) if (b[a].includes(code)) return a;
  return null;
}

/**
 * The action a key press drives, with the modifiers held. A browser shortcut never lets the season pass: Ctrl+R or
 * Cmd+R (reload) is a letter with a modifier, and "let the season pass" can't be undone (review 8: it ended the
 * season and blocked the reload). Every other action is as `actionFor` (Ctrl itself is a dive key).
 */
export function actionForKey(b: Bindings, code: string, mods: { ctrl?: boolean; meta?: boolean; alt?: boolean } = {}): Action | null {
  const a = actionFor(b, code);
  return a === 'pass' && (mods.ctrl || mods.meta || mods.alt) ? null : a;
}

/** Keys that can't be bound: they belong to the browser or to the pause key. */
export function isReserved(code: string): boolean {
  return code === FIXED_PAUSE || /^(Meta|OS|Tab|F\d+|ContextMenu)/.test(code);
}

export interface RebindResult {
  bindings: Bindings;
  /** The action that lost this key, if it was bound elsewhere. */
  displaced: Action | null;
}

/**
 * Bind `code` to `action` in `slot`. A key drives only one action, so it is
 * taken from any action that had it (that action is reported as displaced).
 * Returns a new map; the input is not changed.
 */
export function rebind(b: Bindings, action: Action, slot: number, code: string): RebindResult {
  const next = Object.fromEntries(ACTIONS.map((a) => [a, [...b[a]]])) as Bindings;
  if (isReserved(code)) return { bindings: next, displaced: null };
  let displaced: Action | null = null;
  for (const a of ACTIONS) {
    const i = next[a].indexOf(code);
    if (i < 0) continue;
    if (a !== action) displaced = a;
    next[a].splice(i, 1);
  }
  const keys = next[action];
  const s = Math.max(0, Math.min(SLOTS - 1, slot));
  if (s < keys.length) keys[s] = code;
  else keys.push(code);
  next[action] = keys.slice(0, SLOTS);
  return { bindings: next, displaced };
}

/** Remove the key in one slot of an action. */
export function unbind(b: Bindings, action: Action, slot: number): Bindings {
  const next = Object.fromEntries(ACTIONS.map((a) => [a, [...b[a]]])) as Bindings;
  next[action].splice(slot, 1);
  return next;
}

/** Actions left with no key at all (shown as a warning on the Controls page). */
export function unboundActions(b: Bindings): Action[] {
  return ACTIONS.filter((a) => b[a].length === 0 && a !== 'pause');
}

// ---------- Persistence ----------

export const STORAGE_KEY = 'homewater.controls';
export const CONTROLS_VERSION = 1;

/** What is kept in localStorage: only the actions that differ from the defaults. */
export interface StoredControls {
  v: number;
  keys: Partial<Record<Action, string[]>>;
}

export function serialize(b: Bindings): StoredControls {
  const keys: Partial<Record<Action, string[]>> = {};
  for (const a of ACTIONS) if (b[a].join(',') !== DEFAULT_BINDINGS[a].join(',')) keys[a] = [...b[a]];
  return { v: CONTROLS_VERSION, keys };
}

/** Rebuild bindings from stored data. Anything malformed falls back to the defaults; a key bound twice keeps its first action. */
export function parse(raw: unknown): Bindings {
  let b = defaultBindings();
  if (!raw || typeof raw !== 'object') return b;
  const keys = (raw as Partial<StoredControls>).keys;
  if (!keys || typeof keys !== 'object') return b;
  for (const a of ACTIONS) {
    const list = (keys as Record<string, unknown>)[a];
    if (!Array.isArray(list)) continue;
    const codes = list.filter((c): c is string => typeof c === 'string' && c.length > 0 && c.length < 40 && !isReserved(c)).slice(0, SLOTS);
    // Clear the action, then bind each stored key through rebind so conflicts resolve the same way as in the UI.
    b = { ...b, [a]: [] };
    for (const [i, c] of codes.entries()) b = rebind(b, a, i, c).bindings;
  }
  return b;
}

// ---------- Key names ----------

const NAMED: Record<string, string> = {
  Space: 'Space',
  ShiftLeft: 'Shift',
  ShiftRight: 'R Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'R Ctrl',
  AltLeft: 'Alt',
  AltRight: 'R Alt',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Escape: 'Esc',
  Enter: 'Enter',
  Backspace: 'Backspace',
  CapsLock: 'Caps Lock',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  BracketLeft: '[',
  BracketRight: ']',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
};

/** A short, readable name for a key code: KeyW → W, Digit1 → 1, ShiftLeft → Shift. */
export function keyName(code: string): string {
  if (NAMED[code]) return NAMED[code];
  const m = /^(?:Key|Digit)(.)$/.exec(code);
  if (m) return m[1] as string;
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return code;
}

/** The first key of an action, by name ('—' when nothing is bound). */
export function primaryKey(b: Bindings, a: Action): string {
  const c = b[a][0];
  return c ? keyName(c) : '—';
}

/** Name used in hints. 'steer' is the pair of steering keys, e.g. A/D. */
export function hintFor(b: Bindings, a: Action | 'steer'): string {
  if (a === 'steer') return `${primaryKey(b, 'steerLeft')}/${primaryKey(b, 'steerRight')}`;
  return primaryKey(b, a);
}

/**
 * Fill key placeholders in player-facing text with the current keys.
 * `{key:burst}` becomes "(Shift)" and `{hold:rise}` becomes "(hold Space)".
 * `steer` names both steering keys and the mouse.
 * Narration strips these placeholders (see scripts/recording-script.mjs), so a
 * recorded line never names a key.
 */
export function fillKeys(text: string, b: Bindings, touch = false): string {
  return text.replace(/(\s*)\{(key|hold):(\w+)\}/g, (_, space: string, kind: string, a: string, at: number) => {
    const name = touch ? touchHint(kind, a) : keyHint(kind, a, b);
    // On touch the control's name is often the word just before it ("a burst (Burst)"): say it once.
    if (touch && name && echoes(text.slice(0, at), name)) return '';
    return name ? `${space}${name}` : ''; // a control touch doesn't have drops out with its space
  });
}

/** Whether the text before a placeholder already ends with the touch control's name, e.g. "burst" before "(Burst)". */
function echoes(before: string, hint: string): boolean {
  const name = hint.replace(/^\(|\)$/g, '').toLowerCase();
  const tail = before.trimEnd().toLowerCase();
  return tail.endsWith(name) && !/[a-z]/.test(tail.charAt(tail.length - name.length - 1));
}

function keyHint(kind: string, a: string, b: Bindings): string {
  // An action the player left with no key (e.g. their own R took it from `pass`): say where to set one, not "(—)"
  // (review 8, open item 11; bug hunt 8).
  if ((ACTIONS as readonly string[]).includes(a) && b[a as Action].length === 0) return NO_KEY_HINT;
  const name = a === 'steer' ? hintFor(b, 'steer') : (ACTIONS as readonly string[]).includes(a) ? hintFor(b, a as Action) : a;
  const mouse = a === 'steer' ? ' or the mouse' : '';
  if (kind === 'hold') return `(hold ${name}${mouse})`;
  return `(${name}${mouse})`;
}

/** What a key placeholder says for an action with no key bound. */
export const NO_KEY_HINT = '(no key set: choose one in Settings, Controls)';

function touchHint(kind: string, a: string): string {
  const t = TOUCH_NAMES[a as Action | 'steer'];
  return t ? `(${kind === 'hold' ? t.hold : t.key})` : '';
}

/**
 * What a key placeholder says on a touch screen: the on-screen control
 * (src/ui/touchControls.ts). Actions with no touch control are left out of the text.
 */
export const TOUCH_NAMES: Partial<Record<Action | 'steer', { key: string; hold: string }>> = {
  steer: { key: 'the stick', hold: 'hold the stick to one side' },
  steerLeft: { key: 'stick left', hold: 'hold the stick left' },
  steerRight: { key: 'stick right', hold: 'hold the stick right' },
  forward: { key: 'push the stick up', hold: 'hold the stick up' },
  easeOff: { key: 'pull the stick back', hold: 'pull the stick back' },
  rise: { key: 'Rise', hold: 'hold Rise' },
  dive: { key: 'Dive', hold: 'hold Dive' },
  burst: { key: 'Burst', hold: 'hold Burst' },
  act: { key: 'Act', hold: 'hold Act' },
  pass: { key: 'Pass', hold: 'Pass' },
  details: { key: 'Details', hold: 'Details' },
  pause: { key: 'Pause', hold: 'Pause' },
};

/** The same text with key placeholders removed, as narration speaks it. */
export function stripKeys(text: string): string {
  return text.replace(/\s*\{(key|hold):\w+\}/g, '');
}

// ---------- Store ----------

let current: Bindings = load();
const listeners = new Set<() => void>();

function load(): Bindings {
  try {
    if (typeof localStorage === 'undefined') return defaultBindings();
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parse(JSON.parse(raw)) : defaultBindings();
  } catch {
    return defaultBindings();
  }
}

/** The player's current bindings. */
export function bindings(): Bindings {
  return current;
}

export function setBindings(b: Bindings): void {
  current = b;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize(b)));
  } catch {
    // Storage is optional; the bindings still apply for this visit.
  }
  for (const l of listeners) l();
}

export function onBindingsChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Current key name for an action, for hints in code. */
export function k(a: Action | 'steer'): string {
  return hintFor(current, a);
}

/** fillKeys with the current bindings, or the touch controls' names while they are in use. */
export function withKeys(text: string): string {
  return fillKeys(text, current, touchActive());
}

/** A key hint for a button label, e.g. "Resume (Esc)": the key, the touch control's name, or '' when touch has none. */
export function keyLabel(a: Action | 'steer'): string {
  if (touchActive()) return TOUCH_NAMES[a]?.key ?? '';
  return hintFor(current, a);
}
