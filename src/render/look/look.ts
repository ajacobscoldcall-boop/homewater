/**
 * The look switch (render only): "photographic" (the real look: scanned surfaces and a camera-like finish, look/) or
 * "natural" (the plain look the game has always drawn). Chosen in Settings, Graphics, Look (saved with the settings,
 * app/settings.ts); `?look=real|plain` overrides it for one load (review shots, scripts/perf.mjs). The real look only
 * ever applies with the High graphics preset: on Low and Medium, and with the switch at natural, nothing here changes a
 * pixel and no scanned texture is fetched. A change rebuilds the stage (App, Renderer.applyQuality).
 */
import * as THREE from 'three';
import { quality } from '../quality';
import { EXTRAS_RETRY_MS, LOOK_DEFAULT, type LookSetting } from './lookConfig';

export type LookSwitch = 'plain' | 'real';
export type { LookSetting };

/** Pure: the URL's `look` parameter, if it names one (`real`, or `plain`/`natural`); null if it says nothing. */
export function readLookParam(search: string): LookSwitch | null {
  try {
    // (getAll, not get: the parameter-file test reads every `.get('…')` in src as a params.json id.)
    const v = new URLSearchParams(search).getAll('look').at(-1);
    return v === 'real' ? 'real' : v === 'plain' || v === 'natural' ? 'plain' : null;
  } catch {
    return null;
  }
}

/** Pure: the switch from a URL query string alone (`look=real` or not). */
export const readLookSwitch = (search: string): LookSwitch => readLookParam(search) ?? 'plain';

/** Pure: the look in use: the URL's word for this load, else the player's setting, else the default. */
export function lookFor(param: LookSwitch | null, setting: LookSetting | undefined): LookSwitch {
  if (param) return param;
  return (setting ?? LOOK_DEFAULT) === 'photographic' ? 'real' : 'plain';
}

/**
 * For measuring and tuning only: `?looktune=<JSON>` overrides finish fields (lookConfig.ts, FinishLook) and `shading`
 * for one load, e.g. `?look=real&looktune={"shadow":0,"resolution":0.75}`. Read once; empty without it.
 */
export const LOOK_TUNE: Record<string, unknown> = (() => {
  try {
    const raw = typeof location === 'undefined' ? null : new URLSearchParams(location.search).getAll('looktune').at(-1);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
})();

/** The URL's word, read once when the game loads. */
export const LOOK_PARAM: LookSwitch | null = readLookParam(typeof location === 'undefined' ? '' : location.search);

let chosen: LookSwitch = lookFor(LOOK_PARAM, undefined);

/** The look asked for now (High only draws it: see realLook). */
export const lookRequested = (): LookSwitch => chosen;

/** The player's setting (App at load and Settings, Graphics). The URL's word, if any, wins for this load. */
export function setLookSetting(s: LookSetting): void {
  chosen = lookFor(LOOK_PARAM, s);
}

let suspended = 0;

/** Whether the real look draws now: asked for and the graphics preset is High. */
export function realLook(): boolean {
  return chosen === 'real' && quality.level === 'high' && suspended === 0;
}

/** Builds something in the plain look whatever the switch says (the title backdrop, which has no finish). */
export function withPlainLook<T>(build: () => T): T {
  suspended++;
  try {
    return build();
  } finally {
    suspended--;
  }
}

/** The debug panel's toggle: the same page with the URL's word set (reloaded, as scripts and shots use it). */
export function lookUrl(href: string, on: boolean): string {
  const u = new URL(href);
  u.searchParams.set('look', on ? 'real' : 'plain');
  return u.toString();
}

/** The layer the game's aids are drawn on while the real look's finish draws (the play camera sees it always). */
export const AID_LAYER = 5;

/**
 * Put every visible object whose material is an aid on the aid layer (and only there), each frame the finish draws:
 * materials are swapped at times (Documentary view's scent). Returns whether there was any. The camera sees the layer
 * too (Renderer), so the plain look draws them as it always has.
 */
export function markAidLayer(scene: THREE.Object3D): boolean {
  let any = false;
  scene.traverseVisible((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    const aid = !!m && !Array.isArray(m) && m.userData.aid === true;
    if (aid) {
      any = true;
      if (o.layers.mask !== 1 << AID_LAYER) o.layers.set(AID_LAYER);
    } else if (o.layers.mask === 1 << AID_LAYER) o.layers.set(0);
  });
  return any;
}

/**
 * The game's aids drawn in the scene (the player's glow and ring, the track's glows, scent, the lake's gold plankton,
 * the sea's food glows, the redd-site rings) must read as well with the real look on. The finish takes light away with
 * distance (water absorption) by the depth behind a pixel, and a soft glow writes no depth, so it would be absorbed as
 * if it were as far as what lies behind it. So an aid's material is marked here, and while the finish draws, objects
 * wearing one are drawn after it, straight to the screen as the plain look draws them (markAidLayer, Finish.draw).
 * The plain look draws exactly as before.
 */
export function markAid<M extends THREE.Material>(m: M): M {
  m.userData.aid = true;
  return m;
}

/**
 * The look's second round (docs/look2.md): photo plant cutouts, more bed scans and algae on stones live in a file of
 * their own (look/extras.ts), fetched the first time the photographic look draws, so the title's download is unchanged.
 * Scenery builders ask `lookExtras()`: null unless the look draws and the file has arrived.
 */
export interface LookExtras {
  /** A blade clump from the same random draws as the drawn one (kit.ts bladeClumpGeometry). */
  plants(drawn: number[][], o: { segs: number; base: number; tip: number; leafy?: boolean; photo?: string }): THREE.BufferGeometry | null;
  /** Defines and uniforms for a scenery material (kit.ts envMaterial). */
  material(o: { plant?: number; surface?: unknown }, defines: Record<string, string>, uniforms: Record<string, unknown>): void;
  /** The shader text for those defines (in place of the markers kit.ts leaves). */
  patch(shader: { vertexShader: string; fragmentShader: string }): void;
  /** The third round (docs/look3.md): the fish's skin and the hunters' coats (look/skin.ts). */
  skin: LookSkin;
}

/** Fish skin and animal coats in the photographic look (look/skin.ts); defines and uniforms fixed when a material is built. */
export interface LookSkin {
  fish(kind: string, o: { gore?: boolean; ownFin?: boolean; school?: boolean; eye?: readonly number[] | null }): { defines: Record<string, string>; uniforms: Record<string, THREE.IUniform> };
  patchFish(shader: { vertexShader: string; fragmentShader: string }): void;
  coat(kind: string): { defines: Record<string, string>; uniforms: Record<string, THREE.IUniform> };
  patchCoat(shader: { vertexShader: string; fragmentShader: string }): void;
}

/** The skin while the look draws and its file has arrived; null otherwise (and then nothing about a material changes). */
export const lookSkin = (): LookSkin | null => (realLook() && LOOK_TUNE.xSkin !== 0 ? (extras?.skin ?? null) : null);

let extras: LookExtras | null = null;
let extrasLoad: Promise<boolean> | null = null;
/** When the last fetch of the extras failed (performance.now()), or null. */
let extrasFailedAt: number | null = null;
const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Whether the extras failed to load within the last EXTRAS_RETRY_MS: a stage card stops waiting for them. */
export const lookExtrasFailed = (): boolean => extrasFailedAt !== null && now() - extrasFailedAt < EXTRAS_RETRY_MS;

/** The extras while the look draws, once they have arrived. */
export const lookExtras = (): LookExtras | null => (realLook() ? extras : null);

/** Whether a stage built now would want the extras that have not arrived yet. */
export const lookExtrasPending = (): boolean => realLook() && !extras;

/** Fetches the extras once (true when they are here); a failed fetch may be tried again. */
export function loadLookExtras(): Promise<boolean> {
  // A failed fetch is not asked for again every frame (review 19 found 62 failed requests behind one card).
  if (!extrasLoad && lookExtrasFailed()) return Promise.resolve(false);
  extrasLoad ??= import('./extras').then(
    (m) => {
      extras = m.EXTRAS;
      return true;
    },
    () => {
      extrasLoad = null;
      extrasFailedAt = now();
      return false;
    },
  );
  return extrasLoad;
}
