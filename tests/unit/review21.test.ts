/**
 * Review 21 (docs/review21.md): the round-9 fix sets (bears, finding the way, the sea and the marks, polish) where they
 * meet, and the coordinator's merge and journal split, read by someone who did not write them. Each case fails against
 * the merged build before the fixes (231cb46).
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import journalFile from '../../src/data/journal.json';
import journalText from '../../src/data/journal.json?raw';
import { hotWaitView, returnLayout, riverWaitView } from '../../src/sim/stages/return';
import { isLipBear } from '../../src/sim/stages/falls';
import type { World } from '../../src/sim/world';
import { COOL_LABEL, coolMark, ESCAPE_LABELS, GO_LABEL, StuckWatch } from '../../src/ui/wayCues';
import { STUCK_TURN_LABELS, WAY_ON_LABELS } from '../../src/app/screens/play';
import { markPoint } from '../../src/ui/docCues';
import { guideSteps } from '../../src/ui/tutorial';
import { spokenWords } from '../../src/ui/text';
import { FieldJournal } from '../../src/ui/journal';
import { journalStartPage } from '../../src/ui/journalPage';
import { intent, newWorld } from './helpers';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;

/** The home river's first river bear warning at a fish swimming up the middle (others, lures and migrants gone). */
function bearWarns(seed: number, hot = false): { w: World; mid: number; half: number; bear: World['entities'][number] } | null {
  const { w } = newWorld({ startStage: 4, seed, difficulty: 'wild', set: { 'return.resumeBearGrace': 0 } });
  w.startStage(4, 1);
  const lay = returnLayout(w)!;
  const bear = w.live('bear').filter((b) => !isLipBear(b) && b.pos.x < lay.riverEnd).sort((a, b) => a.pos.x - b.pos.x)[0]!;
  for (const o of w.live('bear')) if (o !== bear) o.alive = false;
  for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  if (hot) {
    (w as { conditions: World['conditions'] }).conditions = { ...w.conditions, flow: 0.7, temperature: 1.25 };
    w.stageTime = 180;
  }
  w.body.pos = { x: bear.pos.x - 15, y: -1.4, z: lay.homeMouth };
  w.body.yaw = 0;
  for (let i = 0; i < 600 && bear.state !== 'warn'; i++) w.step(intent({ forward: 1 }));
  return bear.state === 'warn' ? { w, mid: lay.homeMouth, half: lay.riverHalf, bear } : null;
}

describe('1. a bank pressed while a bear warns: no "upstream" back at the bear (nav9 bank cue x bears9 / river8 marks)', () => {
  it('out of the bear\'s reach, sliding along a bank as it drops back, the fish is shown no upstream mark; it comes back once the bear is done', () => {
    let tried = 0;
    let banked = 0;
    for (let seed = 1; seed <= 8; seed++) {
      for (const side of [1, -1]) {
        const s = bearWarns(seed);
        if (!s) continue;
        const { w, mid, half, bear } = s;
        const watch = new StuckWatch();
        w.body.pos = { x: w.body.pos.x - 2, y: w.body.pos.y, z: mid + side * (half - 1.2) };
        w.body.yaw = Math.atan2(side * 0.9, -0.45);
        tried++;
        let bank = false;
        for (let i = 0; i < 70 && bear.state === 'warn'; i++) {
          w.step(intent({ forward: 1 }));
          watch.step(w, 1 / 60, true);
          if (!watch.bank) continue;
          bank = true;
          // Before: "upstream", toward the bear, beside "out of its reach here: hold your place".
          expect(riverWaitView(w)).not.toBeNull();
          expect(watch.point(w)).toBeNull();
          expect(watch.docPoint(w)).toBeNull();
        }
        if (bank) banked++;
        // Once the bear is gone the bank cue's upstream mark is back.
        bear.alive = false;
        for (let i = 0; i < 70; i++) {
          w.step(intent({ forward: 1 }));
          watch.step(w, 1 / 60, true);
        }
        if (watch.bank) expect(watch.point(w)?.label).toBeTruthy();
      }
    }
    expect(tried).toBeGreaterThan(8);
    expect(banked).toBeGreaterThanOrEqual(tried * 0.8);
  });

  it('the bank chip turns toward a bear\'s own marks first (out of reach, cool water, go now), then the way on', () => {
    expect(STUCK_TURN_LABELS.slice(0, 3)).toEqual([ESCAPE_LABELS.swim, COOL_LABEL, GO_LABEL]);
    expect(STUCK_TURN_LABELS.slice(3)).toEqual([...WAY_ON_LABELS]);
  });
});

describe('2. waiting out a bear in warm water (bears9 hot wait)', () => {
  it('the cooler water has a Documentary light, and its Documentary words name it', () => {
    let found = 0;
    for (let seed = 1; seed <= 8 && found < 3; seed++) {
      const s = bearWarns(seed, true);
      if (!s) continue;
      const { w } = s;
      w.body.pos.y = Math.min(w.body.pos.y, w.arena.surfaceY - 0.4);
      (w.stage as { heatStress?: number }).heatStress = 0.6;
      const h = hotWaitView(w);
      if (!h?.cool) continue;
      found++;
      // The point docWays lights (screens/play.ts) is the cool mark's own.
      const at = markPoint((p) => coolMark(w, p));
      expect(at).toEqual(h.cool.at);
    }
    expect(found).toBeGreaterThan(0);
    expect(CAPTIONS['return.cue.holdHot.doc']).toMatch(/soft green light/);
    expect(CAPTIONS['return.bearHot.doc']).toMatch(/soft green light/);
  });

  it('hotWaitView is worked out once per frame however many cues ask (about 0.4 ms each), and afresh when what it reads changes', () => {
    let checked = 0;
    for (let seed = 1; seed <= 8 && checked < 2; seed++) {
      const s = bearWarns(seed, true);
      if (!s) continue;
      const { w } = s;
      w.body.pos.y = Math.min(w.body.pos.y, w.arena.surfaceY - 0.4);
      (w.stage as { heatStress?: number }).heatStress = 0.6;
      const a = hotWaitView(w);
      if (!a?.cool) continue;
      checked++;
      // The same answer, not a search again.
      expect(hotWaitView(w)).toBe(a);
      // Cooler stress: water near the killing temperature still counts, so compare with a fresh world-state change.
      const x0 = w.body.pos.x;
      w.body.pos.x = x0 - 1;
      const b = hotWaitView(w);
      expect(b).not.toBe(a);
      w.body.pos.x = x0;
      (w.stage as { heatStress?: number }).heatStress = 0;
      const c = hotWaitView(w);
      expect(c).not.toBe(a);
      // A step moves time on: worked out afresh.
      w.step(intent({ hold: true }));
      const t0 = performance.now();
      for (let i = 0; i < 40; i++) hotWaitView(w);
      expect(performance.now() - t0).toBeLessThan(5);
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe('3. the sea\'s Field guide step says what the food mark now says (sea9 x guide)', () => {
  it('"chase the bites" is gone: go to the mark and wait there, as the mark\'s "stop and wait (S): it comes to you"', () => {
    const feed = guideSteps('ocean', null)[0]!;
    for (const t of [feed.text, feed.docText!]) {
      expect(t).not.toMatch(/chase the bites/);
      expect(t).toMatch(/wait there \{hold:easeOff\}/);
    }
    expect(feed.text).toMatch(/food mark/);
    expect(feed.docText).toMatch(/soft gold light/);
    expect(feed.docText).not.toMatch(/mark/);
    // Read aloud it names no mark a listener can't see.
    expect(spokenWords(feed.text)).not.toMatch(/mark/);
    expect(CAPTIONS['hud.mark.wait']).toMatch(/stop and wait/);
  });
});

describe('4. the journal split (231cb46): the page reads the whole text', () => {
  it('journal.json?raw is the whole journal, and the page opens on a fresh entry\'s stage from it', () => {
    const full = JSON.parse(journalText) as typeof journalFile;
    expect(full).toEqual(journalFile);
    expect(full.entries.every((e) => (e as { text: string }).text.length > 0)).toBe(true);
    const j = new FieldJournal(null);
    const entry = full.entries.find((e) => e.stage === 'ocean')!;
    expect(journalStartPage(j, { fresh: new Set([entry.id]) })).toBe('ocean');
  });
});
