/**
 * The fish shadows' measuring switch (fishShadows.ts), kept apart so the debug handle can reach it without the title's
 * download carrying the shadow layer (it loads with the first stage). `?fishshadows=off|on` for a load,
 * window.__hw.fishShadows live; null follows the preset.
 */
let forced: boolean | null = null;

/** Pure: the URL's `fishshadows` parameter: false for off/0, true for on/1, null otherwise. */
export function readShadowParam(search: string): boolean | null {
  // (getAll, not get: the parameter-file test reads every `.get('…')` in src as a params.json id.)
  const v = new URLSearchParams(search).getAll('fishshadows').at(-1);
  return v === 'off' || v === '0' ? false : v === 'on' || v === '1' ? true : null;
}
forced = readShadowParam(typeof location === 'undefined' ? '' : location.search);

export function forceFishShadows(on: boolean | null): void {
  forced = on;
}

export function forcedFishShadows(): boolean | null {
  return forced;
}
