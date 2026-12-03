import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import { captionTier, SUPERSEDES, type CaptionTier } from '../../src/app/captionConfig';
import { CaptionQueue, type CaptionItem, type QueueEvent } from '../../src/app/captionQueue';
import { controlsSummary, touchSummary } from '../../src/ui/controls';
import { caption, narrationText } from '../../src/ui/text';
import { dryDeathLineId, howFarUp } from '../../src/app/screens/challenge';
import * as THREE from 'three';
import { SceneryProbe } from '../../src/render/sceneryProbe';
import { DRY_LOOK, strandLean } from '../../src/render/dryConfig';

/**
 * "Running dry" bug hunt (docs/dryhunt.md): what was found by playing the challenge whole in the built game.
 */

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const item = (id: string, at: number, tier: CaptionTier = captionTier(id)): CaptionItem => ({ id, vars: {}, tier, text: CAPTIONS[id] ?? id, at });
const shown = (evs: QueueEvent[]) => evs.filter((e) => e.type === 'show').map((e) => e.item.id);
function run(q: CaptionQueue, from: number, to: number, step = 16): QueueEvent[] {
  const out: QueueEvent[] = [];
  for (let t = from; t <= to; t += step) out.push(...q.tick(t));
  return out;
}

describe('Running dry bug hunt: captions in order', () => {
  it('"Back in deep enough water" shows at once, before a later "Too shallow to pass", and never after a "Stranded!" it answers', () => {
    // As played (Field guide, novice bot): stranded, the reminder, freed, then pushing at the closed riffle. The freed
    // line was a science line and showed 7 s late, after "Too shallow to pass".
    const q = new CaptionQueue();
    q.push(item('dry.stranded', 0), 0);
    const evs = [...q.tick(0)];
    evs.push(...run(q, 16, 3000));
    q.push(item('dry.strandedAgain', 3000), 3000);
    evs.push(...run(q, 3000, 3500));
    q.push(item('dry.freed', 3500), 3500);
    evs.push(...run(q, 3500, 4000));
    q.push(item('dry.closed', 4000), 4000);
    evs.push(...run(q, 4000, 20000));
    const order = shown(evs);
    expect(order.indexOf('dry.freed')).toBeGreaterThan(-1);
    expect(order.indexOf('dry.freed')).toBeLessThan(order.indexOf('dry.closed'));
    // The freed line cut the "Stranded!" reminder: nothing about being stranded shows after it.
    expect(order.slice(order.indexOf('dry.freed')).filter((id) => id.startsWith('dry.stranded'))).toEqual([]);
  });

  it('a line about being stranded that is still waiting goes when the fish is free', () => {
    const q = new CaptionQueue();
    q.push(item('dry.drawAgain', 0), 0);
    q.tick(0);
    run(q, 16, 1500);
    q.push(item('dry.stranded', 1500), 1500);
    q.push(item('dry.freed', 1600), 1600);
    expect(q.waiting.map((w) => w.id)).toEqual(['dry.freed']);
    expect(shown(run(q, 1600, 15000))).toEqual(['dry.freed']);
  });

  it('"Pressed against the intake screen!" goes up at once, cutting "The intake is pulling" (it showed 2 s late)', () => {
    const q = new CaptionQueue();
    q.push(item('dry.intake', 0), 0);
    q.tick(0);
    q.push(item('dry.screen', 1500), 1500);
    expect(shown(q.tick(1500))).toEqual(['dry.screen']);
  });

  it('every superseding rule names real captions', () => {
    for (const [id, gone] of Object.entries(SUPERSEDES)) {
      expect(CAPTIONS[id], id).toBeTruthy();
      for (const g of gone) expect(CAPTIONS[g], g).toBeTruthy();
    }
  });
});

describe('Running dry bug hunt: read aloud', () => {
  it('no caption reads as a broken sentence once its key is left out ("Press to flop", "Stranded! to flop")', () => {
    // Narration drops {key:…} and {hold:…}; the action has to be in the words before it.
    const bad: string[] = [];
    for (const [id, text] of Object.entries(CAPTIONS)) {
      if (id === 'notes' || typeof text !== 'string') continue;
      const re = /\{(key|hold):\w+\}/g;
      for (let m = re.exec(text); m; m = re.exec(text)) {
        const before = text.slice(0, m.index).trimEnd();
        const prev = before.split(/\s+/).at(-1) ?? '';
        if (!before || /[.!?:]$/.test(prev) || /^(press|tap|use)$/i.test(prev)) bad.push(`${id}: ${narrationText(id)}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('Running dry bug hunt: controls', () => {
  it('the pause menu’s controls line leaves out Act in a challenge (nothing to act on), and keeps it otherwise', () => {
    expect(controlsSummary()).toMatch(/ act\b/);
    expect(controlsSummary({ act: false })).not.toMatch(/ act\b/);
    expect(touchSummary()).toMatch(/Act/);
    expect(touchSummary({ act: false })).not.toMatch(/Act/);
  });
});

describe('Running dry bug hunt: the camera and the intake screen', () => {
  it('a see-through grille flagged cameraSolid stops the camera’s ray (it passed the screen into the bay behind)', () => {
    const plane = (solid: boolean) => {
      const g = new THREE.Group();
      const geo = new THREE.PlaneGeometry(10, 4);
      geo.translate(0, 0, 4.5);
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
      if (solid) m.userData.cameraSolid = true;
      g.add(m);
      return g;
    };
    const probe = new SceneryProbe();
    // From a fish 0.8 in front of the screen, toward the bay behind it.
    probe.build(plane(false));
    expect(probe.rayHit({ x: 0, y: 0, z: 3.7 }, { x: 0, y: 0, z: 1 }, 5)).toBe(Infinity);
    probe.build(plane(true));
    expect(probe.rayHit({ x: 0, y: 0, z: 3.7 }, { x: 0, y: 0, z: 1 }, 5)).toBeCloseTo(0.8, 3);
  });
});

describe('Running dry bug hunt: a stranded fish lies on its side', () => {
  it('leans over while stranded and comes back upright once free (it stood upright on the stones)', () => {
    let r = 0;
    for (let i = 0; i < 120; i++) r = strandLean(r, true, 1 / 60);
    expect(r).toBeGreaterThan(DRY_LOOK.strandRoll * 0.9);
    for (let i = 0; i < 120; i++) r = strandLean(r, false, 1 / 60);
    expect(Math.abs(r)).toBeLessThan(0.05);
    // Photo mode holds the scene still (dt 0): no change.
    expect(strandLean(0.7, true, 0)).toBe(0.7);
  });
});

describe('Running dry bug hunt: the result screen', () => {
  it('a try that died just below the gravel does not read "100%" up the creek (it did at 99.9%)', () => {
    expect(howFarUp(0.999, false)).toBe('99%');
    expect(howFarUp(0.244, false)).toBe('24%');
    expect(howFarUp(1, true)).toBe('100%');
  });

  it('every way the challenge ends has a death line, and none speaks of a river (the challenge is a creek)', () => {
    for (const cause of ['stranded', 'intake', 'heat', 'exhaustion']) {
      const line = caption(dryDeathLineId(cause));
      expect(line, cause).toBeTruthy();
      expect(line, cause).not.toMatch(/river/i);
    }
    expect(dryDeathLineId('heat')).toBe('death.heat.dry');
  });
});
