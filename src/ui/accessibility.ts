/**
 * Readability and comfort options: caption size and background, threat
 * marker style and colours, reduced motion, game speed, hold or toggle
 * for swimming and bursting, and (on the Gameplay tab) Documentary view, guidance,
 * the camera view and cinematic camera moments. Kept per browser in localStorage under
 * `homewater.access` (not in the save), and applied to the page as data
 * attributes and CSS variables on <html> (see styles.css).
 */
import { h } from './dom';
import type { CameraView } from '../render/cameraConfig';

export type CaptionSize = 'normal' | 'large' | 'largest';
export type PressMode = 'hold' | 'toggle';
/** On-screen touch controls: shown on a touch device (Auto), always, or never (Controls page; src/input/touchMode.ts). */
export type TouchSetting = 'auto' | 'on' | 'off';

export interface AccessOptions {
  captionSize: CaptionSize;
  /** Caption background opacity, 0.4..1. */
  captionBg: number;
  /** Thicker, outlined threat markers with a solid label. */
  highContrast: boolean;
  /** Threat and flash colours from a colour-blind-safe palette, with shape cues. */
  colourBlind: boolean;
  reducedMotion: boolean;
  /** Simulation speed: the fixed 60 Hz step runs less often, nothing else changes. */
  gameSpeed: number;
  forwardMode: PressMode;
  burstMode: PressMode;
  /** Short framed camera shots at key moments (src/render/cinematics.ts). */
  cinematics: boolean;
  /** Mouse steering speed, a multiplier on the sim's swim.mouseSensitivity (Controls page). */
  mouseSensitivity: number;
  /** Mouse up steers down (Controls page). */
  invertY: boolean;
  /** The third-person view the game starts in: the low chase camera or the high view (V cycles them and first-person). */
  cameraView: CameraView;
  /**
   * Documentary view: no labels, rings, arrows, scent specks or track markers; a predator is told by its own
   * approach, its shadow, a shadow at the screen edge, the sound and the fish's startle (docs/feel.md). Off by default.
   */
  documentaryView: boolean;
  /** The Field guide's step-by-step guide on a first life (Settings, Gameplay). On by default. */
  guidance: boolean;
  /** On-screen touch controls (Controls page): Auto shows them once the device is known to be touch. */
  touchControls: TouchSetting;
}

/** Mouse sensitivity steps on the Controls page. */
export const MOUSE_SENSITIVITIES = [0.5, 0.75, 1, 1.5, 2, 3] as const;

export const CAPTION_SIZES: Record<CaptionSize, { px: number; label: string }> = {
  normal: { px: 16, label: 'Normal' },
  large: { px: 20, label: 'Large' },
  largest: { px: 25, label: 'Largest' },
};
export const GAME_SPEEDS = [1, 0.75, 0.5] as const;
export const CAPTION_BG = { min: 0.4, max: 1, default: 0.78 } as const;

export const ACCESS_KEY = 'homewater.access';

function systemReducedMotion(): boolean {
  try {
    return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function defaultAccess(): AccessOptions {
  return { captionSize: 'normal', captionBg: CAPTION_BG.default, highContrast: false, colourBlind: false, reducedMotion: systemReducedMotion(), gameSpeed: 1, forwardMode: 'hold', burstMode: 'hold', cinematics: true, mouseSensitivity: 1, invertY: false, cameraView: 'chase', documentaryView: false, guidance: true, touchControls: 'auto' };
}

/** Rebuild options from stored data; anything malformed falls back to the default. */
export function parseAccess(raw: unknown): AccessOptions {
  const d = defaultAccess();
  if (!raw || typeof raw !== 'object') return d;
  const s = raw as Partial<AccessOptions>;
  const mode = (m: unknown): PressMode => (m === 'toggle' ? 'toggle' : 'hold');
  return {
    captionSize: s.captionSize && s.captionSize in CAPTION_SIZES ? s.captionSize : d.captionSize,
    captionBg: typeof s.captionBg === 'number' && s.captionBg >= CAPTION_BG.min && s.captionBg <= CAPTION_BG.max ? s.captionBg : d.captionBg,
    highContrast: s.highContrast === true,
    colourBlind: s.colourBlind === true,
    reducedMotion: typeof s.reducedMotion === 'boolean' ? s.reducedMotion : d.reducedMotion,
    gameSpeed: (GAME_SPEEDS as readonly number[]).includes(s.gameSpeed as number) ? (s.gameSpeed as number) : 1,
    forwardMode: mode(s.forwardMode),
    burstMode: mode(s.burstMode),
    cinematics: s.cinematics !== false,
    mouseSensitivity: (MOUSE_SENSITIVITIES as readonly number[]).includes(s.mouseSensitivity as number) ? (s.mouseSensitivity as number) : 1,
    invertY: s.invertY === true,
    cameraView: s.cameraView === 'high' ? 'high' : 'chase',
    documentaryView: s.documentaryView === true,
    guidance: s.guidance !== false,
    touchControls: s.touchControls === 'on' || s.touchControls === 'off' ? s.touchControls : 'auto',
  };
}

let current: AccessOptions = load();

function load(): AccessOptions {
  try {
    if (typeof localStorage === 'undefined') return defaultAccess();
    const raw = localStorage.getItem(ACCESS_KEY);
    return raw ? parseAccess(JSON.parse(raw)) : defaultAccess();
  } catch {
    return defaultAccess();
  }
}

export function access(): AccessOptions {
  return current;
}

export function setAccess(patch: Partial<AccessOptions>): void {
  current = parseAccess({ ...current, ...patch });
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(ACCESS_KEY, JSON.stringify(current));
  } catch {
    // Storage is optional.
  }
  applyAccess();
}

/** Multiplier on how fast simulated time passes (App's fixed-step loop). */
export function gameSpeed(): number {
  return current.gameSpeed;
}

/** Push the options onto the page. Safe to call any time. */
export function applyAccess(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--caption-size', `${CAPTION_SIZES[current.captionSize].px}px`);
  root.style.setProperty('--caption-scale', String(CAPTION_SIZES[current.captionSize].px / CAPTION_SIZES.normal.px));
  root.style.setProperty('--caption-bg', String(current.captionBg));
  root.dataset.threats = current.highContrast ? 'contrast' : 'standard';
  root.dataset.colours = current.colourBlind ? 'safe' : 'standard';
  root.dataset.motion = current.reducedMotion ? 'reduced' : 'full';
  root.dataset.view = current.documentaryView ? 'documentary' : 'game';
}

// ---------- The Readability and Gameplay tabs of Settings ----------

function choiceRow<T extends string | number>(label: string, options: { value: T; label: string }[], value: T, set: (v: T) => void, id: string): HTMLElement {
  return h(
    'div',
    { class: 'opt-row' },
    h('span', { class: 'opt-label' }, label),
    h(
      'div',
      { class: 'seg', role: 'group', 'aria-label': label },
      ...options.map((o) => h('button', { 'aria-pressed': String(o.value === value), 'data-opt': `${id}:${o.value}`, onclick: () => set(o.value) }, o.label)),
    ),
  );
}

const onOff = [
  { value: 'off', label: 'Off' },
  { value: 'on', label: 'On' },
];

/** One panel of the Settings screen: re-rendered in place when an option changes. */
function optionsPanel(id: string, title: string, body: (set: (p: Partial<AccessOptions>) => void, o: AccessOptions) => (HTMLElement | null)[], back: () => void, backId: string): HTMLElement {
  const panel = h('div', { class: 'panel options', id });
  const render = () => {
    const set = (p: Partial<AccessOptions>) => {
      setAccess(p);
      render();
    };
    panel.replaceChildren(h('h2', {}, title), ...body(set, access()).filter((e): e is HTMLElement => !!e), h('div', { class: 'row' }, h('button', { class: 'primary', id: backId, 'data-back': true, onclick: back }, 'Back')));
  };
  render();
  return panel;
}

/** The Readability tab of Settings: captions, threat markers and comfort. */
export function accessPanel(back: () => void): HTMLElement {
  return optionsPanel(
    'access-panel',
    'Readability',
    (set, o) => {
      const bg = h('input', { type: 'range', min: String(CAPTION_BG.min), max: String(CAPTION_BG.max), step: '0.05', value: String(o.captionBg), 'aria-label': 'Caption background', id: 'opt-caption-bg' });
      bg.addEventListener('input', () => setAccess({ captionBg: Number(bg.value) }));
      const threatSample = h(
        'div',
        { class: 'threat-sample' },
        ...[
          ['warn', 'seal'],
          ['hot', 'orca'],
          ['opening', 'now'],
        ].map(([cls, label]) => h('div', { class: `threat ${cls === 'warn' ? '' : cls}` }, h('div', { class: 'ring' }), h('span', {}, label))),
      );
      return [
        h('p', { class: 'label', role: 'heading', 'aria-level': '3' }, 'Captions'),
        choiceRow('Text size', (Object.keys(CAPTION_SIZES) as CaptionSize[]).map((k) => ({ value: k, label: CAPTION_SIZES[k].label })), o.captionSize, (v) => set({ captionSize: v }), 'captionSize'),
        h('label', { class: 'opt-row' }, h('span', { class: 'opt-label' }, 'Background'), bg),
        h('div', { class: 'caption', id: 'caption-sample' }, 'The current is working you loose. Face upstream and sink deeper into the gravel.'),
        h('p', { class: 'label', role: 'heading', 'aria-level': '3' }, 'Threat markers'),
        choiceRow('High contrast', onOff, o.highContrast ? 'on' : 'off', (v) => set({ highContrast: v === 'on' }), 'highContrast'),
        choiceRow('Colour-blind-safe colours', onOff, o.colourBlind ? 'on' : 'off', (v) => set({ colourBlind: v === 'on' }), 'colourBlind'),
        threatSample,
        h(
          'p',
          { class: 'muted small' },
          o.colourBlind
            ? 'Yellow rings warn, orange dashed rings mean an attack, and a blue square marks an opening.'
            : 'Amber rings warn, red rings mean an attack, and green marks an opening. Colour-blind-safe colours add shapes as well as colours.',
        ),
        h('p', { class: 'label', role: 'heading', 'aria-level': '3' }, 'Comfort'),
        choiceRow('Reduced motion', onOff, o.reducedMotion ? 'on' : 'off', (v) => set({ reducedMotion: v === 'on' }), 'reducedMotion'),
        h('p', { class: 'muted small' }, 'Softer screen flashes and no pulsing or sliding on-screen markers.'),
        choiceRow('Game speed', GAME_SPEEDS.map((s) => ({ value: s, label: s === 1 ? 'Normal' : `${s}×` })), o.gameSpeed, (v) => set({ gameSpeed: v }), 'gameSpeed'),
        h('p', { class: 'muted small' }, 'Slows the whole game, so there is more time to react. Everything else stays the same.'),
      ];
    },
    back,
    'btn-access-back',
  );
}

/**
 * The Gameplay tab of Settings: the aids (Documentary view, the Field guide's guidance), the camera view
 * and cinematic moments. `extra` goes under the guidance row (the pause menu's "skip guidance for this life").
 */
export function gameplayPanel(back: () => void, extra: HTMLElement | null = null, wild = false): HTMLElement {
  return optionsPanel(
    'gameplay-panel',
    'Gameplay',
    (set, o) => [
      h('p', { class: 'label', role: 'heading', 'aria-level': '3' }, 'Aids'),
      choiceRow('Documentary view', onOff, o.documentaryView ? 'on' : 'off', (v) => set({ documentaryView: v === 'on' }), 'documentaryView'),
      h(
        'p',
        { class: 'muted small' },
        o.documentaryView
          ? 'No labels, rings or arrows. Watch for the predator itself, its shadow, a darkening at the edge of the screen where it is coming from, and your fish flinching. Listen for the warning sounds. Home scent is a faint shimmer in the water and the sense of the way home a soft pull of light. Warnings come just as early as before.'
          : 'Off: threats are marked with labelled rings and arrows, home scent shows as specks and the way home as small markers. On: subtler cues, closer to watching a film.',
      ),
      // On a Wild line the steps never show, so the switch would do nothing (AI Wild playtest 2b): say so instead.
      wild
        ? h('p', { class: 'opt-row', id: 'guidance-wild' }, h('span', { class: 'opt-label' }, 'Field guide steps'), h('span', { class: 'muted' }, 'None on Wild'))
        : choiceRow('Field guide steps', onOff, o.guidance ? 'on' : 'off', (v) => set({ guidance: v === 'on' }), 'guidance'),
      h('p', { class: 'muted small' }, wild ? 'Your line is on Wild: there are no step-by-step goals, only the captions. On a Field guide line, the steps teach each stage of a first life.' : 'On a first life at Field guide difficulty, short step-by-step goals teach each stage. Off: no steps, only the captions.'),
      extra,
      h('p', { class: 'label', role: 'heading', 'aria-level': '3' }, 'Camera'),
      choiceRow(
        'Camera view',
        [
          { value: 'chase', label: 'Low chase' },
          { value: 'high', label: 'High' },
        ],
        o.cameraView,
        (v) => set({ cameraView: v as CameraView }),
        'cameraView',
      ),
      h('p', { class: 'muted small' }, 'Low chase follows near the fish’s depth, so you see it side-on with the surface above. High looks down on its back. In play, the view key cycles low chase, high and through the fish’s eyes.'),
      choiceRow('Cinematic moments', onOff, o.cinematics ? 'on' : 'off', (v) => set({ cinematics: v === 'on' }), 'cinematics'),
      h(
        'p',
        { class: 'muted small' },
        'A few seconds of film-style framing at key moments: hatching, the lake, the night run, the sea, home, spawning. Any key or click returns the camera. Never shown while something is attacking. With reduced motion the camera cuts instead of moving.',
      ),
    ],
    back,
    'btn-gameplay-back',
  );
}
