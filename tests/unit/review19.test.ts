import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { parseSetup } from '../../src/app/setupMemory';
import { CrowdLayer } from '../../src/render/crowd';
import { bladeClumpGeometry, seeded } from '../../src/render/env/kit';
import { FISH_SHADOW, FishShadows, shadowShape } from '../../src/render/fishShadows';
import { loadLookExtras, setLookSetting } from '../../src/render/look/look';
import { LOOK_DEFAULT } from '../../src/render/look/lookConfig';
import { PLANT_LOOK } from '../../src/render/look/extrasConfig';
import { QUALITY_PRESETS, quality } from '../../src/render/quality';
import { OBJECTIVES, caption, objectiveSaid, useDocWords } from '../../src/ui/text';
import { ALL_FEATURES, guidePrompt, guideSteps, type GuideSnapshot } from '../../src/ui/tutorial';
import { TRAIT_IDS } from '../../src/sim/types';

/**
 * Review 19 (docs/review19.md): the leftovers after review 18, the fish shadows and the photographic look's second round
 * where they meet the game and each other.
 */

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, unknown> }).captions;
/** Words that point at something only the marks view draws: a mark, "(marked)", "marked", "by the marks". */
const MARK_WORDS = /\bmarks?\b|\(marked\)|\bmarked\b/;

function withDocWords<T>(fn: () => T): T {
  try {
    useDocWords(true);
    return fn();
  } finally {
    useDocWords(false);
  }
}

describe("1. Documentary view's words name no mark it does not draw", () => {
  it("the stage objectives (card and HUD) and their spoken words: the lake's deep water mark, the smolt run's hunters' marks", () => {
    // Before: the fry's objective said "go to the deep water mark", the smolt run's "each hunter's mark says what to do".
    expect(OBJECTIVES.fry).toMatch(/deep water mark/);
    expect(OBJECTIVES.smolt).toMatch(/mark says/);
    withDocWords(() => {
      for (const stage of ['egg', 'fry', 'smolt', 'ocean', 'return', 'spawn'] as const) {
        expect(OBJECTIVES[stage], stage).not.toMatch(MARK_WORDS);
        expect(objectiveSaid(stage), stage).not.toMatch(MARK_WORDS);
      }
      expect(OBJECTIVES.fry).toContain('soft green light');
      expect(OBJECTIVES.smolt).toContain('pale flash');
    });
    // Off again: the objectives as they were.
    expect(OBJECTIVES.fry).toMatch(/deep water mark/);
  });

  it('every caption shown in play that points at a mark has a Documentary line, and that line points at none', () => {
    // Lines about the HUD's own rings and charts (the fat ring, the run chart's marks) are not marks the view hides.
    const keep = /^(hud\.|recap\.|change\.|lineage\.|card\.)/;
    const pointing = Object.keys(CAPTIONS).filter((id) => !id.endsWith('.doc') && !keep.test(id) && MARK_WORDS.test(CAPTIONS[id]!) && !/buoy marks/.test(CAPTIONS[id]!) && !/Crosses mark/.test(CAPTIONS[id]!));
    expect(pointing).toContain('smolt.split.short');
    expect(pointing).toContain('spawn.reddChoice');
    for (const id of pointing) {
      const base = id.replace(/\.short$/, '');
      const doc = CAPTIONS[`${base}.doc`];
      expect(doc, id).toBeTruthy();
      expect(doc, id).not.toMatch(MARK_WORDS);
      expect(CLAIMS[`${base}.doc`], id).toBeTruthy();
    }
    withDocWords(() => {
      expect(caption('smolt.split')).not.toMatch(MARK_WORDS);
      expect(caption('spawn.reddChoice')).toContain('faintly ringed');
    });
  });

  it("every Field guide step that names a mark has Documentary words (the female's redd-site step too)", () => {
    const cases: [Parameters<typeof guideSteps>[0], Parameters<typeof guideSteps>[1]][] = [
      ['egg', null],
      ['fry', null],
      ['smolt', null],
      ['ocean', null],
      ['return', null],
      ['spawn', 'female'],
      ['spawn', 'largeMale'],
      ['spawn', 'jack'],
    ];
    for (const [stage, role] of cases) {
      for (const step of guideSteps(stage, role)) {
        if (!MARK_WORDS.test(step.text)) continue;
        expect(step.docText, step.text).toBeTruthy();
        expect(step.docText, step.text).not.toMatch(MARK_WORDS);
      }
    }
    const steps = guideSteps('spawn', 'female');
    const snap = { stage: 'spawn', role: 'female', flags: ALL_FEATURES } as unknown as GuideSnapshot;
    expect(guidePrompt({ index: 0, counts: {} } as never, snap)?.text).toContain('marked site');
    withDocWords(() => expect(guidePrompt({ index: 0, counts: {} } as never, snap)?.text).toContain('faintly ringed'));
    expect(steps[0]!.docText).toBeTruthy();
  });
});

describe('2. fish shadows come in with the light, not all at once', () => {
  it('just past the light the shadows need, a shadow is faint, and it reaches full strength over lightFade', () => {
    const at = (light: number) => shadowShape(1, 0.15, 1, 0.1, light)?.alpha ?? 0;
    expect(at(FISH_SHADOW.minLight - 0.01)).toBe(0);
    // Before: at minLight a fish at the bed had about 0.3 darkness at once (the estuary's dozen shadows popped in).
    expect(at(FISH_SHADOW.minLight + 0.01)).toBeLessThan(0.04);
    expect(at(FISH_SHADOW.minLight + FISH_SHADOW.lightFade / 2)).toBeLessThan(at(FISH_SHADOW.minLight + FISH_SHADOW.lightFade) / 2 + 0.01);
    // Daylight is as it was: proportional to the light past the fade.
    expect(at(0.5)).toBeCloseTo(at(1) / 2, 2);
    // Rising the whole way: never a step.
    let last = 0;
    for (let l = FISH_SHADOW.minLight; l <= 1; l += 0.01) {
      const a = at(l);
      expect(a - last).toBeLessThan(0.05);
      last = a;
    }
  });
});

describe("3. the crowd's redds are under the fish shadows", () => {
  it("a crowd redd (see-through, 0.9 alpha at its rim) draws before the shadows, so a fish over a redd keeps its shadow", () => {
    const redd = new CrowdLayer().make('crowdRedd');
    const shadows = new FishShadows(4);
    expect(redd.order).toBeDefined();
    expect(redd.order!).toBeLessThan(shadows.mesh.renderOrder);
    // The fish of the crowd keep the default order (drawn after the shadows, as every fish is).
    expect(new CrowdLayer().make('crowdFemale').order).toBeUndefined();
  });
});

describe("4. the plant cutouts' stand-in before (or without) their atlas", () => {
  it("each card carries its own across (0 at one edge, 1 at the other), so the stand-in blade fills the leaf's outline", async () => {
    await loadLookExtras();
    const was = { ...quality };
    try {
      Object.assign(quality, QUALITY_PRESETS.high);
      setLookSetting('photographic');
      const g = bladeClumpGeometry(seeded(7), { blades: 6, width: 0.08, segs: 5, spread: 0.35, bend: 0.5, base: 0x2b4420, tip: 0x5b7a30, leafy: true });
      const leaf = g.attributes.aLeaf!;
      expect(leaf.count).toBeGreaterThan(0);
      // Pairs of vertices across each row: the left edge 0, the right 1 (before: the atlas's own across, off-centre
      // for most leaves, so the stand-in drew broken fragments of blades).
      for (let i = 0; i < leaf.count; i += 2) {
        expect(leaf.getZ(i)).toBe(0);
        expect(leaf.getZ(i + 1)).toBe(1);
      }
    } finally {
      Object.assign(quality, was);
      setLookSetting(LOOK_DEFAULT);
    }
    expect(PLANT_LOOK.standIn.base).toBeGreaterThan(0.5);
    expect(PLANT_LOOK.standIn.base * (1 - PLANT_LOOK.standIn.taper)).toBeGreaterThan(0.1);
  });
});

describe('5. setup memory with damaged Custom sliders', () => {
  it('strings, NaN, infinities, arrays, nulls and nested objects read as average or the nearest quarter step in range', () => {
    const custom = Object.fromEntries(TRAIT_IDS.map((t, i) => [t, ['abc', Number.NaN, 1e309, -1e309, [1], null, { v: 1 }, 0.3, -2.6, 1.13][i % 10]]));
    // JSON turns NaN and the infinities into null; a hand-edited store might hold anything.
    const c = parseSetup(JSON.stringify({ preset: 'custom', custom })).custom;
    for (const t of TRAIT_IDS) {
      expect(Number.isFinite(c[t]), t).toBe(true);
      expect(c[t]).toBeGreaterThanOrEqual(-2);
      expect(c[t]).toBeLessThanOrEqual(2);
      expect((c[t] * 4) % 1).toBe(0);
    }
    expect(parseSetup('{"custom": [1, 2, 3]}').custom).toEqual(parseSetup(null).custom);
    expect(parseSetup('{"custom": "size"}').custom).toEqual(parseSetup(null).custom);
    expect(parseSetup('{"custom": null}').custom).toEqual(parseSetup(null).custom);
    expect(parseSetup('{not json').custom).toEqual(parseSetup(null).custom);
  });
});

