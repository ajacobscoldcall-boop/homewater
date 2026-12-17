/**
 * The sea and the marks' words after the ninth AI playtests (docs/aiplay/firsttimer9.md #1, #4 and the square glow,
 * docs/aiplay/wildgamer9.md #5 and #7; fixes in docs/aiplay/fixes-sea9.md). Checked with a literal player who sees only
 * the screen (tests/unit/marksScreen.ts, tests/unit/sea9Play.ts): the real play camera, the marks drawn as play.ts draws
 * them, read 0.8 s late, turns as short taps. `HW_PRINT=1` prints the numbers.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { FOOD_AFTER_SURFACE } from '../../src/render/krill';
import { FOOD_MARKS, foodMarks, reachTime, SEA_MEET, seaMeeting } from '../../src/render/foodMarks';
import { foodAhead, oceanView } from '../../src/sim/stages/ocean';
import { addedWarningLines, WARNING_CAPTIONS } from '../../src/app/captionConfig';
import { guideSteps } from '../../src/ui/tutorial';
import { MARKER_EDGE, RISE_WORDS } from '../../src/ui/hudConfig';
import { ARROWS_AS_SAID, drawAsSaid, EDGE_SLACK, foodMarkLabel, MarkWords, placeOnScreen, wordsSide } from '../../src/ui/vitals';
import type { ThreatMarker } from '../../src/ui/hudView';
import type { Difficulty } from '../../src/sim/params';
import { breathe, newWorld } from './helpers';
import { CAPTION, GUIDE, MarkScreen, OBJECTIVE, threatSource, VH, VW, type Source } from './marksScreen';
import * as THREE from 'three';
import { layoutOffTouch } from '../../src/ui/markerLayout';
import { agreeDrawn, behindLabels, spreadEdgeMarkers } from '../../src/ui/vitals';
import { Player, SEC } from './player';
import { seaFeed, seaSource } from './sea9Play';
import { foodSource } from './marksScreen';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, { tag: string }> }).captions;
const PRINT = !!process.env.HW_PRINT;
const BOTH: Difficulty[] = ['fieldGuide', 'wild'];

// ---------------------------------------------------------------- 1. feeding at sea

describe('1. feeding at sea: the mark is where to meet a bite, and a screen player feeds', () => {
  it('foodAhead forecasts where a bite will be: within half a unit 1.5 s ahead (the sim eats within 1.1 u)', () => {
    const { w } = newWorld({ startStage: 3, seed: 2, firstLife: true });
    const errs: number[] = [];
    const due: { id: number; t: number; at: { x: number; y: number; z: number } }[] = [];
    const p = new Player(w);
    p.for(30, () => {
      for (const e of w.entities) if (['seal', 'orca', 'shark'].includes(e.kind)) e.alive = false;
      w.body.pos = { x: 60, y: -10, z: 60 };
      if (oceanView(w)?.phase !== 'season') return;
      for (const d of due.filter((q) => Math.abs(q.t - w.stageTime) < 1e-6)) {
        const h = w.entities.find((e) => e.id === d.id);
        if (h?.alive) errs.push(Math.hypot(h.pos.x - d.at.x, h.pos.y - d.at.y, h.pos.z - d.at.z));
      }
      if (Math.round(w.stageTime * SEC) % 30 === 0) for (const h of w.live('herring').slice(0, 8)) due.push({ id: h.id, t: w.stageTime + 1.5, at: foodAhead(w, h, 1.5)! });
    });
    errs.sort((a, b) => a - b);
    expect(errs.length).toBeGreaterThan(200);
    expect(errs[Math.floor(errs.length * 0.5)]!).toBeLessThan(0.5);
    expect(errs[Math.floor(errs.length * 0.9)]!).toBeLessThan(0.8);
  });

  it('the mark keeps its bite and meeting time (it holds still in the water), and says to stop and wait once the fish is there', () => {
    const { w } = newWorld({ startStage: 3, seed: 3, firstLife: true });
    const p = new Player(w);
    p.until(() => oceanView(w)?.phase === 'season', 10, (q) => q.letGo());
    // (A season's food appears at its patch's middle and takes its place in the orbit on the first step.)
    p.for(0.5, () => void p.letGo());
    for (const e of w.entities) if (['seal', 'orca', 'shark'].includes(e.kind)) e.alive = false;
    const patch = oceanView(w)!.patches[0]!;
    // Outside the patch (no bite eaten on the way), facing it.
    w.body.pos = { x: patch.x - 11, y: patch.y, z: patch.z };
    w.body.yaw = 0;
    const here = w.live('herring').filter((e) => e.home && Math.hypot(e.home.x - patch.x, e.home.z - patch.z) < 0.01);
    const first = seaMeeting(w, here)!;
    expect(first).not.toBeNull();
    expect(first.meetAt).toBeGreaterThan(w.stageTime);
    // The fish can get there by then, by the reader's forward model.
    expect(reachTime(w, first)).toBeLessThanOrEqual(first.meetAt - w.stageTime + 1e-6);
    p.for(0.3, () => {
      w.body.pos = { x: patch.x - 11, y: patch.y, z: patch.z };
      w.body.vel = { x: 0, y: 0, z: 0 };
    });
    const kept = seaMeeting(w, here, { id: first.bite.id, at: first.meetAt })!;
    expect(kept.bite.id).toBe(first.bite.id);
    expect(kept.meetAt).toBe(first.meetAt);
    expect(Math.hypot(kept.x - first.x, kept.y - first.y, kept.z - first.z)).toBeLessThan(0.6);
    // At the place, the bite still to come: "stop and wait".
    w.body.pos = { x: kept.x, y: kept.y, z: kept.z };
    w.body.vel = { x: 0, y: 0, z: 0 };
    const marks = foodMarks(w, { pointFood: true, day: false, seasonAge: 20, sinceBite: 10, keepSea: { id: kept.bite.id, at: kept.meetAt } });
    const m = marks.find((x) => x.label === 'food')!;
    expect(m.wait).toBe(true);
    expect(foodMarkLabel(m)).toBe('food · stop and wait (S): it comes to you');
    // "stop and wait" carries no turn, rise or dive words.
    const shown = new MarkWords().apply([{ ...placeOnScreen({ x: 0.5, y: 0.5, behind: false, at: m }), label: foodMarkLabel(m), hot: false, kind: 'food', still: true, dy: 2.5 }], w.body)[0]!;
    expect(shown.label).toBe('food · stop and wait (S): it comes to you');
  });

  it('between 12 and 16 u from a patch there is always a mark (the screen player drifted there with none)', () => {
    const { w } = newWorld({ startStage: 3, seed: 5, firstLife: true });
    const p = new Player(w);
    p.until(() => oceanView(w)?.phase === 'season', 10, (q) => q.letGo());
    const v = oceanView(w)!;
    for (const pa of v.patches) {
      w.body.pos = { x: pa.x + 14, y: pa.y, z: pa.z };
      const marks = foodMarks(w, { pointFood: false, day: false, seasonAge: 20, sinceBite: 0 });
      expect(marks.some((m) => m.kind === 'food')).toBe(true);
    }
  });

  it.each(BOTH)('%s: a player following the screen 0.8 s late, in short taps, eats about twice the bites in a season, with fewer flips; the thick patch still gives more than the thin', async (d) => {
    const run = async (before: boolean, patch: 'thick' | 'thin') => {
      let bites = 0;
      let seasons = 0;
      let flips = 0;
      let reads = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const f = seaFeed(seed, d, { before, patch });
        bites += f.bites;
        seasons += f.perSeason.length;
        flips += f.flips;
        reads += f.reads;
        await breathe();
      }
      return { perSeason: bites / seasons, flips: flips / Math.max(1, reads) };
    };
    const thickBefore = await run(true, 'thick');
    const thickAfter = await run(false, 'thick');
    const thinBefore = await run(true, 'thin');
    const thinAfter = await run(false, 'thin');
    if (PRINT) console.log(`${d} sea bites per season, thick ${thickBefore.perSeason.toFixed(2)} → ${thickAfter.perSeason.toFixed(2)}, thin ${thinBefore.perSeason.toFixed(2)} → ${thinAfter.perSeason.toFixed(2)}; turn flips per read thick ${thickBefore.flips.toFixed(2)} → ${thickAfter.flips.toFixed(2)}`);
    expect(thickAfter.perSeason).toBeGreaterThan(thickBefore.perSeason * 1.6);
    expect(thinAfter.perSeason).toBeGreaterThan(thinBefore.perSeason * 1.3);
    expect(thickAfter.perSeason).toBeGreaterThan(thinAfter.perSeason);
    expect(thickAfter.flips).toBeLessThan(thickBefore.flips);
  }, 300_000);

  it('at sea the rise and dive words allow for the fish\'s climb and wait for a larger difference than elsewhere', () => {
    expect(RISE_WORDS.sea.lead).toBeGreaterThan(RISE_WORDS.play.lead);
    expect(RISE_WORDS.sea.vertical).toBeGreaterThan(RISE_WORDS.play.vertical);
    // A fish already climbing at 3 u/s toward food 4 u above is told nothing more (it will get there), not "rise".
    const words = new MarkWords();
    words.rise = RISE_WORDS.sea;
    const fish = { pos: { x: 0, y: -10, z: 0 }, yaw: 0, vel: { x: 4, y: 3, z: 0 } };
    const m: ThreatMarker = { ...placeOnScreen({ x: 0.5, y: 0.3, behind: false, at: { x: 8, y: -6, z: 0 } }), label: 'food', hot: false, kind: 'food' };
    expect(words.apply([m], fish)[0]!.label).toBe('food · ahead');
  });

  it('"stop and wait" is a HUD word, tagged as a game aid', () => {
    for (const id of ['hud.mark.wait', 'hud.mark.waitWord']) {
      expect(CAPTIONS[id]).toBeTruthy();
      expect(CLAIMS[id]?.tag).toBe('device');
    }
    expect(FOOD_MARKS.seaHungryMeet).toBeLessThan(FOOD_MARKS.seaHungry);
  });
});

// ---------------------------------------------------------------- 2. every arrow drawn as its words say

/** Edge arrows drawn against their words, through the real play camera in the lake, the smolt run, at sea and home. */
async function sweep(before: boolean): Promise<{ arrows: number; side: number; vertical: number; ahead: number; hunter: number; verticals: number; aheads: number; top: number; seaArrows: number }> {
  ARROWS_AS_SAID.on = !before;
  const out = { arrows: 0, side: 0, vertical: 0, ahead: 0, hunter: 0, verticals: 0, aheads: 0, top: 0, seaArrows: 0 };
  const cases: [number, number, boolean][] = [[1, 1, false], [2, 3, false], [3, 1, true], [3, 2, true], [3, 3, true], [3, 4, true], [4, 4, false]];
  for (const [stage, seed, first] of cases) {
    const { w } = newWorld({ seed, startStage: stage, ...(first ? { firstLife: true } : {}) });
    const s = new MarkScreen();
    const p = new Player(w);
    const st = { seasonAt: 0, biteAt: 0, bites: 0, key: '' };
    const src: Source = stage === 3 ? seaSource(st, () => true) : stage === 1 ? (foodSource() as Source) : threatSource;
    let t = 0;
    p.for(stage === 3 ? 70 : 35, () => {
      t++;
      const ph = Math.floor(t / 40) % 7;
      p.hold('forward', ...(ph === 1 || ph === 2 ? (['left'] as const) : ph === 4 ? (['right'] as const) : []), ...(ph === 5 ? (['dive'] as const) : ph === 6 ? (['rise'] as const) : []));
      if (w.stageId === 'return') w.progress.fat = 1;
      const drawn = s.frame(w, src);
      for (const m of drawn) {
        if (!m.off) continue;
        out.arrows++;
        if (w.stageId === 'ocean') {
          out.seaArrows++;
          if (m.y < 0.5 - 0.3) out.top++;
        }
        const c = Math.cos(m.angle);
        const sy = Math.sin(m.angle);
        const side = wordsSide(m.label);
        if (side && (side < 0 ? c > -0.42 + 1e-9 : c < 0.42 - 1e-9)) {
          out.side++;
          if (PRINT && out.side < 6) console.log('side against', JSON.stringify({ label: m.label, x: m.x, y: m.y, angle: m.angle, says: m.says }));
        }
        // (An arrow the layout moved off a box near its target points back at it: markerLayout.ts. Only edge arrows.)
        const onEdge = Math.abs(m.x - 0.5) >= MARKER_EDGE.side - EDGE_SLACK || m.y <= 0.5 - MARKER_EDGE.top + EDGE_SLACK || m.y >= 0.5 + MARKER_EDGE.bottom - EDGE_SLACK;
        const says = onEdge ? m.says : undefined;
        if (says?.v && !says.ahead) {
          out.verticals++;
          if (Math.abs(sy) > 1e-6 && Math.sign(sy) === Math.sign(says.v)) out.vertical++;
        }
        if (says?.ahead && !says.side) {
          out.aheads++;
          const want = says.v < 0 ? 1 : -1;
          if (Math.abs(c) > 0.05 || Math.sign(sy) !== want) {
            out.ahead++;
            if (PRINT && out.ahead < 6) console.log('ahead against', JSON.stringify({ label: m.label, x: m.x, y: m.y, angle: m.angle, says: m.says, stage: w.stageId }));
          }
        }
        const turn = /turn (left|right): put it beside you/.exec(m.label)?.[1];
        const on = / on your (left|right)/.exec(m.label)?.[1];
        if (turn && on && turn !== on) out.hunter++;
      }
      return w.status !== 'playing';
    });
    await breathe();
  }
  ARROWS_AS_SAID.on = true;
  return out;
}

describe('2. every edge arrow is drawn the way its words say', () => {
  it('through the real play camera (the lake, the smolt run, four first years at sea, the return): no "rise" pointing down, no "dive" up, every lone "ahead" points straight up (or down with "dive"), no hunter told to turn one way while said to be on the other', async () => {
    const before = await sweep(true);
    const after = await sweep(false);
    if (PRINT) console.log('arrows before', JSON.stringify(before), 'after', JSON.stringify(after));
    expect(after.arrows).toBeGreaterThan(1500);
    expect(before.vertical + before.ahead).toBeGreaterThan(20);
    expect(after.side).toBe(0);
    expect(after.vertical).toBe(0);
    expect(after.ahead).toBe(0);
    expect(after.hunter).toBe(0);
    expect(after.verticals).toBeGreaterThan(100);
    expect(after.aheads).toBeGreaterThan(20);
    // Fewer of the sea's arrows piled along the top edge.
    expect(after.top / Math.max(1, after.seaArrows)).toBeLessThanOrEqual(before.top / Math.max(1, before.seaArrows));
  }, 300_000);

  it('the camera looking straight down at sea (AI Wild playtest 9, picture 11): marks with turn words go to their side edges, so the top edge no longer holds them all', () => {
    const count = (before: boolean) => {
      ARROWS_AS_SAID.on = !before;
      const cam = new THREE.PerspectiveCamera(65, VW / VH, 0.05, 400);
      const fish = { pos: { x: 0, y: -10, z: 0 }, yaw: 0, vel: { x: 4, y: 0, z: 0 } };
      let top = 0;
      let all = 0;
      let against = 0;
      for (let k = 0; k < 24; k++) {
        // Above the fish, looking straight down, the picture's up a little ahead of the fish (as in the shot).
        const a = (k / 24) * Math.PI * 2;
        cam.position.set(-1, -2.5, 0);
        cam.up.set(Math.cos(a * 0.1), 0, Math.sin(a * 0.1));
        cam.lookAt(0, -10, 0);
        cam.updateMatrixWorld();
        const project = (x: number, y: number, z: number) => {
          const v = new THREE.Vector3(x, y, z);
          const f = new THREE.Vector3();
          cam.getWorldDirection(f);
          const behind = v.clone().sub(cam.position).dot(f) < 0;
          v.project(cam);
          return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, behind, at: { x, y, z } };
        };
        const places = [
          { label: 'thin food', at: { x: 20, y: -5, z: -9 + k * 0.5 } },
          { label: 'thick food', at: { x: 16, y: -6, z: 14 - k * 0.3 } },
          { label: 'food', at: { x: 9, y: -6, z: 4 + (k % 5) } },
        ];
        const ms: ThreatMarker[] = places.map((p) => ({ ...placeOnScreen(project(p.at.x, p.at.y, p.at.z)), label: p.label, hot: false, kind: 'food' as const, dy: p.at.y + 10 }));
        ms.push({ ...placeOnScreen(project(14, -4, -12)), label: 'seal passing', hot: false, kind: 'sighting' });
        const words = new MarkWords();
        words.rise = RISE_WORDS.sea;
        const drawn = agreeDrawn(layoutOffTouch(spreadEdgeMarkers(words.apply(behindLabels(ms), fish)), GUIDE, CAPTION, VW, VH, undefined, OBJECTIVE));
        for (const m of drawn) {
          if (!m.off) continue;
          all++;
          if (m.y < 0.2) top++;
          const side = wordsSide(m.label);
          if (side && Math.sign(Math.cos(m.angle)) !== side) against++;
        }
      }
      ARROWS_AS_SAID.on = true;
      return { top, all, against };
    };
    const before = count(true);
    const after = count(false);
    if (PRINT) console.log('looking down: arrows on the top edge', JSON.stringify(before), '→', JSON.stringify(after));
    expect(before.top / before.all).toBeGreaterThan(0.45);
    expect(after.top / after.all).toBeLessThan(before.top / before.all * 0.6);
    expect(after.against).toBe(0);
  });

  it('the first-timer\'s cases: "food · rise" on the bottom edge points up from the top; "home · ahead" at the left edge points up from the top edge\'s middle', () => {
    const rise = { x: 0.49, y: 0.78, angle: Math.PI / 2, off: true };
    drawAsSaid(rise, { side: 0, v: 1, ahead: false });
    expect(Math.sin(rise.angle)).toBeLessThan(0);
    expect(rise.y).toBeCloseTo(0.14, 5);
    const ahead = { x: 0.11, y: 0.4, angle: Math.PI, off: true };
    drawAsSaid(ahead, { side: 0, v: 0, ahead: true });
    expect(ahead.angle).toBeCloseTo(-Math.PI / 2, 6);
    expect(ahead.x).toBeGreaterThanOrEqual(0.38);
    const turnRise = { x: 0.37, y: 0.78, angle: 1.9, off: true };
    drawAsSaid(turnRise, { side: -1, v: 1, ahead: false });
    expect(Math.sin(turnRise.angle)).toBeLessThan(0);
    expect(Math.cos(turnRise.angle)).toBeLessThan(0);
  });

  it('an orca straight behind: its turn takes the side said for it (T406: "turn left: put it beside you · behind · on your right")', () => {
    const fish = { pos: { x: 0, y: -10, z: 0 }, yaw: 0, vel: { x: 4, y: 0, z: 0 } };
    const words = new MarkWords();
    // First seen behind and to the right, then a little round to the left of straight back: the side is held right.
    const mk = (z: number): ThreatMarker => ({ ...placeOnScreen({ x: 0.5, y: 0.9, behind: true, at: { x: -12, y: -10, z } }), label: 'orca · turn left: put it beside you', hot: true });
    words.apply([mk(2)], fish);
    const m = words.apply([mk(-0.5)], fish)[0]!;
    expect(m.label).toMatch(/on your right/);
    expect(m.label).toMatch(/turn right: put it beside you/);
  });
});

// ---------------------------------------------------------------- 3. a second hunter at sea has its line

describe('3. at sea, every hunter of a kind warns in words, not the first alone', () => {
  it('a warning with no line of its kind in the same frame gets its "again" line; the first keeps the sim\'s own', () => {
    expect(addedWarningLines([{ type: 'warning', key: 'orca' }, { type: 'caption', key: 'ocean.orca' }], 'ocean')).toEqual([]);
    expect(addedWarningLines([{ type: 'warning', key: 'orca' }], 'ocean')).toEqual(['ocean.orcaAgain']);
    expect(addedWarningLines([{ type: 'warning', key: 'shark' }], 'ocean')).toEqual(['ocean.sharkAgain']);
    expect(addedWarningLines([{ type: 'warning', key: 'seal' }], 'ocean')).toEqual(['ocean.sealAgain']);
    for (const id of ['ocean.orcaAgain', 'ocean.sharkAgain', 'ocean.sealAgain']) {
      expect(CAPTIONS[id]).toBeTruthy();
      expect(CLAIMS[id]?.tag).toBe('device');
      expect(WARNING_CAPTIONS).toContain(id);
    }
  });

  it('in a real first life the second orca (or any hunter of a kind met before) brings a line', () => {
    // Every warning at sea over a fish's years, hunters left alone but the fish kept alive.
    let warnings = 0;
    let unsaid = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const { w } = newWorld({ startStage: 3, seed, firstLife: true });
      const p = new Player(w);
      let read = 0;
      p.for(200, () => {
        w.body.energy = 1;
        for (const e of w.entities) if (['orca', 'shark', 'seal'].includes(e.kind) && (e.state === 'charge' || e.state === 'lunge') && Math.hypot(e.pos.x - w.body.pos.x, e.pos.z - w.body.pos.z) < 4) e.alive = false;
        const evs = p.seen.slice(read);
        read = p.seen.length;
        const said = [...evs.filter((e) => e.type === 'caption').map((e) => e.key!), ...addedWarningLines(evs, w.stageId)];
        for (const e of evs) {
          if (e.type !== 'warning' || !['orca', 'shark', 'seal'].includes(e.key!)) continue;
          warnings++;
          if (!said.some((k) => k === `ocean.${e.key}` || k === `ocean.${e.key}Again`)) unsaid++;
        }
        p.hold('forward');
        return w.stageId !== 'ocean' || w.status !== 'playing';
      });
    }
    if (PRINT) console.log(`sea hunter warnings ${warnings}, with no line ${unsaid}`);
    expect(warnings).toBeGreaterThan(6);
    expect(unsaid).toBe(0);
  }, 120_000);

  it('the hunter passes no longer say "far off" (one swims through the fish\'s patch), and the guide step covers the again lines', () => {
    expect(CAPTIONS['ocean.sight.orca']).not.toMatch(/far off/i);
    expect(CAPTIONS['ocean.sight.seal']).not.toMatch(/far off/i);
    const steps = guideSteps('ocean', null);
    const hunter = steps.find((s) => s.covers?.includes('ocean.orca'))!;
    for (const id of ['ocean.orcaAgain', 'ocean.sharkAgain', 'ocean.sealAgain']) expect(hunter.covers).toContain(id);
  });
});

// ---------------------------------------------------------------- 4. the sea's food glow

describe('4. the sea\'s see-through food draws after the water surface', () => {
  it('the patch glow, the haze and the see-through krill and squid come after the surface\'s renderOrder 1', () => {
    expect(FOOD_AFTER_SURFACE).toBeGreaterThan(1);
    expect(SEA_MEET.on).toBe(true);
  });
});
