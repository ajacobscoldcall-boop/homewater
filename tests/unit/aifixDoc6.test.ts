/**
 * Fixes after the AI Documentary view playtest (docs/aiplay/documentary6.md; write-up docs/aiplay/fixes-documentary6.md).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { addedWarningLines } from '../../src/app/captionConfig';
import { screenId } from '../../src/app/messages';
import { clearOfFish } from '../../src/render/cinematics';
import { CINEMATICS } from '../../src/render/cinematicsConfig';
import type { ActiveThreat } from '../../src/render/threats';
import { returnLayout } from '../../src/sim/stages/return';
import { DOC_CUES, docThreatEdge, docWayCue, fryFoodWay, markPoint } from '../../src/ui/docCues';
import { caption, docId, narrationText, useDocWords } from '../../src/ui/text';
import { guidePrompt, guideSteps, type GuideSnapshot } from '../../src/ui/tutorial';
import { StuckWatch } from '../../src/ui/wayCues';
import { collectLives, renderSummary } from '../../scripts/playlog/summary';
import { intent, newWorld } from './helpers';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, { tag: string }> }).captions;

/** A projection for tests: a point's x/z straight onto the screen around the middle (x right, z down), y ignored. */
const flat = (x: number, _y: number, z: number) => ({ x: 0.5 + x / 20, y: 0.5 + z / 20, behind: false });

describe('Documentary view: a soft light where the marks would be (docCues.ts)', () => {
  it('a place off screen is an edge light toward it, by kind; on screen a glow over it', () => {
    const off = docWayCue([{ at: { x: 30, y: 0, z: 0 }, kind: 'safe' }], flat);
    expect(off.glow).toBeNull();
    expect(off.edge?.kind).toBe('safe');
    expect(Math.abs(off.edge!.angle)).toBeLessThan(0.01); // to the right
    expect(off.edge!.strength).toBe(DOC_CUES.edge.safe);
    const on = docWayCue([{ at: { x: 4, y: 0, z: 2 }, kind: 'way' }], flat);
    expect(on.edge).toBeNull();
    expect(on.glow).toMatchObject({ x: 0.7, y: 0.6, kind: 'way' });
  });

  it('the first place that applies wins; one drawn in the world already gives way while on screen; a reached place shows nothing', () => {
    const c = docWayCue([null, { at: { x: 1, y: 0, z: 1 }, kind: 'way', edgeOnly: true }, { at: { x: -3, y: 0, z: 0 }, kind: 'food' }], flat);
    expect(c.glow?.kind).toBe('food');
    const reached = docWayCue([{ at: { x: 0.5, y: 0, z: 0 }, kind: 'safe' }, { at: { x: 30, y: 0, z: 0 }, kind: 'way' }], flat, { x: 0, y: 0, z: 0 });
    expect(reached).toEqual({ edge: null, glow: null });
  });

  it('markPoint gives the place a mark function would mark, without drawing it', () => {
    expect(markPoint((p) => (p(3, -1, 2), { label: 'x' }))).toEqual({ x: 3, y: -1, z: 2 });
    expect(markPoint((p) => (p(3, -1, 2), null))).toBeNull();
  });

  it("a bear's warning is its own rust-red edge toward it, on screen or off; a hunter's lunge a pale flash; others the old shadow off screen", () => {
    const fish = { x: 0, y: 0, z: 0 };
    const t = (kind: string, at: { x: number; y: number; z: number }, hot = false): ActiveThreat => ({ id: 1, kind, at, marker: at, label: kind, hot, left: hot ? undefined : 0.5 });
    const bearOn = docThreatEdge([t('bear', { x: 2, y: 0, z: -3 })], fish, flat);
    expect(bearOn?.kind).toBe('bear');
    expect(bearOn!.angle).toBeLessThan(0); // up and to the right on screen
    expect(docThreatEdge([t('seal', { x: 3, y: 0, z: 0 }, true)], fish, flat)?.kind).toBe('lunge');
    expect(docThreatEdge([t('seal', { x: 3, y: 0, z: 0 })], fish, flat)).toBeNull();
    expect(docThreatEdge([t('seal', { x: 40, y: 0, z: 0 })], fish, flat)?.kind).toBe('shadow');
  });

  it("the lake's food is pointed to only while none is close", () => {
    const fish = { x: 0, y: 0, z: 0 };
    const far = [{ alive: true, pos: { x: 20, y: 0, z: 0 } }];
    expect(fryFoodWay(far, fish)?.kind).toBe('food');
    expect(fryFoodWay([...far, { alive: true, pos: { x: 3, y: 0, z: 0 } }], fish)).toBeNull();
  });
});

describe("Documentary view's words (text.ts docId, `<id>.doc` captions, guide steps' docText)", () => {
  const docIds = Object.keys(CAPTIONS).filter((id) => id.endsWith('.doc'));

  it('every doc line stands in for a caption, is tagged, and points at no mark', () => {
    expect(docIds.length).toBeGreaterThanOrEqual(15);
    for (const id of docIds) {
      expect(CAPTIONS[id.slice(0, -4)], id).toBeTruthy();
      expect(CLAIMS[id], id).toBeTruthy();
      expect(CAPTIONS[id], id).not.toMatch(/\(marked\)|\bmark\b|HOME mark/);
    }
  });

  it('every line that points at a mark has a doc line', () => {
    const pointing = Object.keys(CAPTIONS).filter((id) => !id.endsWith('.doc') && !id.startsWith('hud.') && !id.endsWith('.short') && /\(marked\)|the HOME mark|deep water mark|the marked |the way marked|is marked now/.test(CAPTIONS[id]!));
    expect(pointing.length).toBeGreaterThan(5);
    for (const id of pointing) expect(CAPTIONS[`${id}.doc`], id).toBeTruthy();
  });

  it('while the view is on, the doc line is shown and read; off, the line as before', () => {
    try {
      useDocWords(true);
      expect(docId('return.forkLeft')).toBe('return.forkLeft.doc');
      expect(caption('return.forkLeft')).toContain('soft blue light');
      expect(narrationText('return.leftHome')).toContain('soft blue light');
      // Shown whole: its short line is not used.
      expect(screenId('return.forkLeft')).toBe('return.forkLeft');
      expect(caption('return.bear')).toContain('rust-red');
    } finally {
      useDocWords(false);
    }
    expect(caption('return.forkLeft')).toContain('HOME mark');
    expect(screenId('return.forkLeft')).toBe('return.forkLeft.short');
  });

  it("the guide's steps that name a mark have Documentary words, used while the view is on", () => {
    const stages = ['egg', 'fry', 'smolt', 'ocean', 'return'] as const;
    let n = 0;
    for (const stage of stages) {
      for (const step of guideSteps(stage, null)) {
        if (!/\(marked\)|\bmark\b|"[a-z ]+" ring/.test(step.text)) continue;
        n++;
        expect(step.docText, step.text).toBeTruthy();
        expect(step.docText, step.text).not.toMatch(/\(marked\)|\bmark\b|"[a-z ]+" ring/);
      }
    }
    expect(n).toBeGreaterThanOrEqual(5);
    const steps = guideSteps('return', null);
    const i = steps.findIndex((s) => s.docText?.includes('fork'));
    const snap = { stage: 'return', role: null, flags: {} } as unknown as GuideSnapshot;
    try {
      useDocWords(true);
      expect(guidePrompt({ index: i, counts: {} } as never, snap)?.text).toContain('soft blue light');
    } finally {
      useDocWords(false);
    }
    expect(guidePrompt({ index: i, counts: {} } as never, snap)?.text).toContain('(marked)');
  });
});

describe('the lake: a char that warns with no line on screen (every view)', () => {
  it('a char warning without a char line gets one: the lesson its rings line, later chars fry.trout', () => {
    const warn = [{ type: 'warning', key: 'trout' }];
    expect(addedWarningLines(warn, 'fry', null, true)).toEqual(['fry.lessonRings']);
    expect(addedWarningLines(warn, 'fry')).toEqual(['fry.trout']);
    expect(addedWarningLines([...warn, { type: 'caption', key: 'fry.trout' }], 'fry')).toEqual([]);
    expect(addedWarningLines([...warn, { type: 'caption', key: 'fry.lessonRings' }], 'fry', null, true)).toEqual([]);
    expect(addedWarningLines([{ type: 'warning', key: 'merganser' }], 'fry')).toEqual([]);
  });
});

describe('the home river in Documentary view: upstream as soon as the fish faces down or makes no headway', () => {
  it('facing downstream for a moment brings the upstream point (the mark itself waits for 1.5 s)', () => {
    const { w } = newWorld({ startStage: 4, seed: 4 });
    const lay = returnLayout(w)!;
    for (const b of w.live('bear')) b.alive = false;
    for (const l of w.live('lure')) l.alive = false;
    for (const m of w.live('migrant')) m.alive = false;
    w.body.pos = { x: 104, y: -1.6, z: lay.homeMouth };
    w.body.yaw = Math.PI;
    const watch = new StuckWatch();
    let t = 0;
    while (!watch.docPoint(w) && t < 3) {
      w.step(intent());
      watch.step(w, 1 / 60, true);
      t += 1 / 60;
    }
    expect(t).toBeLessThan(1);
    expect(watch.point(w)).toBeNull();
    expect(watch.docPoint(w)!.at.x).toBeGreaterThan(w.body.pos.x);
  });
});

describe('a resumed sibling is not met by a bear at once (return.resumeBearGrace)', () => {
  const resumed = (set: Record<string, number> = {}) => {
    const { w } = newWorld({ seed: 6, set });
    w.debugJumpTo(4);
    w.checkpoint = { stageIndex: 4, marker: 1, progress: { ...w.progress } };
    w.die('exhaustion');
    w.continueWithSibling('Sib');
    // A bear just above the resumed fish, ready to warn.
    const bear = w.live('bear').sort((a, b) => a.pos.x - b.pos.x)[0]!;
    bear.pos = { ...bear.pos, x: w.body.pos.x + 3 };
    bear.state = 'idle';
    let warnedAt = -1;
    for (let i = 0; i < 60 * 6 && w.status === 'playing'; i++) {
      w.step(intent());
      if (warnedAt < 0 && bear.state === 'warn') warnedAt = i / 60;
    }
    return warnedAt;
  };

  it('no bear warns at it in its first seconds; with the grace at 0 it does', () => {
    expect(resumed()).toBe(-1);
    expect(resumed({ 'return.resumeBearGrace': 0 })).toBeGreaterThanOrEqual(0);
  });
});

describe('the cinematic camera keeps clear of other fish (shot 14: inside a migrant\'s mouth)', () => {
  it('a point inside a nearby fish is pushed out to the clearance', () => {
    const P = { x: 0.2, y: 0, z: 0 };
    expect(clearOfFish(P, [{ alive: true, kind: 'migrant', pos: { x: 0, y: 0, z: 0 } }], 1)).toBe(true);
    expect(Math.hypot(P.x, P.y, P.z)).toBeCloseTo(CINEMATICS.fishClear, 5);
    const Q = { x: 5, y: 0, z: 0 };
    expect(clearOfFish(Q, [{ alive: true, kind: 'migrant', pos: { x: 0, y: 0, z: 0 } }, { alive: true, kind: 'bear', pos: { x: 5, y: 0, z: 0 } }], 1)).toBe(false);
  });
});

describe('the play log keeps Documentary view (every view)', () => {
  it('the summary counts it, and older logs read as not recorded', () => {
    const old = JSON.parse(readFileSync('tests/unit/fixtures/playlog-a.json', 'utf8'));
    const withDoc = JSON.parse(JSON.stringify(old));
    for (const l of withDoc.lives) for (const a of l.attempts) a.settings.documentaryView = true;
    expect(renderSummary(collectLives([{ name: 'a', data: old }]))).toMatch(/Documentary view:\*\* not recorded/);
    expect(renderSummary(collectLives([{ name: 'b', data: withDoc }]))).toMatch(/Documentary view:\*\* on/);
  });

  it('App records it with the other settings', () => {
    const src = readFileSync('src/app/App.ts', 'utf8');
    expect(src).toMatch(/documentaryView: access\(\)\.documentaryView/);
  });
});

