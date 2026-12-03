import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Overlay memory (docs/performance.md, "Memory over minutes of play"): a CSS transition or animation of a blurred
 * shadow or filter makes the browser paint a new blur every frame of it. A software-rasterising browser keeps each one
 * in its Skia cache, and the edge flash's box-shadow transition, a full-screen blur, filled that cache by hundreds of MB.
 * Fade such layers with opacity instead (the flash keeps one shadow per kind and fades its opacity).
 */
const CSS_DIR = join(__dirname, '../../src/ui');
const sheets = readdirSync(CSS_DIR)
  .filter((f) => f.endsWith('.css'))
  .map((f) => ({ file: f, css: readFileSync(join(CSS_DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') }));

/** Blurred: a shadow with a blur radius (third length) above 0, or any blur()/drop-shadow() filter. */
const PAINTED = /(box-shadow|text-shadow|filter|backdrop-filter)\b/;

describe('overlay paint', () => {
  it('there are style sheets to check', () => {
    expect(sheets.map((s) => s.file)).toContain('styles.css');
  });

  it('no transition names a shadow or filter, or "all"', () => {
    const bad: string[] = [];
    for (const { file, css } of sheets) {
      for (const m of css.matchAll(/transition(?:-property)?\s*:\s*([^;}]+)/g)) {
        const value = m[1] ?? '';
        if (PAINTED.test(value) || /(^|[\s,])all\b/.test(value)) bad.push(`${file}: transition: ${value.trim()}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('no keyframes animate a blurred shadow or filter', () => {
    const bad: string[] = [];
    for (const { file, css } of sheets) {
      for (const m of css.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?\})\s*\}/g)) {
        for (const d of (m[2] ?? '').matchAll(/(box-shadow|text-shadow|filter|backdrop-filter)\s*:\s*([^;}]+)/g)) {
          const prop = d[1] ?? '';
          const value = d[2] ?? '';
          // A hard-edged shadow (blur 0, e.g. the guide's "inset 3px 0 0") draws no blur; anything else does.
          const lengths = [...value.matchAll(/(-?[\d.]+)(px|em|rem)?/g)].map((x) => Number(x[1]));
          const blurred = prop.includes('filter') || (lengths.length >= 3 && (lengths[2] ?? 0) > 0);
          if (blurred) bad.push(`${file}: @keyframes ${m[1]}: ${prop}: ${value.trim()}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('the vignette, whose opacity changes most frames in the egg stage, has a compositor layer of its own', () => {
    const css = sheets.find((s) => s.file === 'styles.css')!.css;
    const rule = [...css.matchAll(/(^|\})\s*#vignette\s*\{([^}]*)\}/g)].map((m) => m[2] ?? '').join(';');
    expect(rule).toMatch(/will-change\s*:\s*opacity/);
  });

  it('the edge flash fades by opacity, with its shadow fixed per kind', () => {
    const css = sheets.find((s) => s.file === 'styles.css')!.css;
    const flashRules = [...css.matchAll(/([^{}]*#flash[^{}]*)\{([^}]*)\}/g)].map((m) => ({ sel: (m[1] ?? '').trim(), body: m[2] ?? '' }));
    expect(flashRules.length).toBeGreaterThan(0);
    // The lit state changes only opacity, visibility and timing; shadows come from the kind alone.
    for (const r of flashRules.filter((x) => x.sel.includes('.lit'))) expect(r.body).not.toMatch(/box-shadow/);
    expect(flashRules.some((r) => r.sel.includes("[data-kind='hit']") && /box-shadow/.test(r.body))).toBe(true);
    expect(flashRules.some((r) => r.sel.includes("[data-kind='opening']") && /box-shadow/.test(r.body))).toBe(true);
  });
});
