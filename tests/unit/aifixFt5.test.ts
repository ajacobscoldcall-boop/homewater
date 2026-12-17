/**
 * The AI first-timer's fifth playtest from the screen (docs/aiplay/firsttimer5.md; fixes in
 * docs/aiplay/fixes-firsttimer5.md): what the screen now says and marks, and that each line works when followed
 * literally (tests/unit/player.ts) at a screen-only player's reaction time.
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import { forkWay, returnLayout } from '../../src/sim/stages/return';
import { lakeHomeView, lakeState, nearestOnPlume, plumeAt } from '../../src/sim/stages/returnLake';
import { breathe, intent, newWorld } from './helpers';

const intentNone = () => intent({ hold: true });
import { atLake, crossLake, seaCharger, tallyLake } from './ft5Play';
import { fallsView } from '../../src/sim/stages/falls';
import { FALLS_LABELS, FALLS_WAY, FallsWay } from '../../src/ui/fallsWay';
import { guideSteps } from '../../src/ui/tutorial';
import { ESCAPE_LABELS, StuckWatch } from '../../src/ui/wayCues';
import { layoutMarkers, markerRects } from '../../src/ui/markerLayout';
import { ACROSS_WORDS, actionFor } from '../../src/render/threats';
import { RIVER_WAY, RIVER_WAY_LABELS, SmoltWayWatch } from '../../src/ui/riverWay';
import { REDD_SITES } from '../../src/render/reddSitesConfig';
import { litterLines } from '../../src/ui/offspringFit';
import { SUPERSEDES } from '../../src/app/captionConfig';
import { Player } from './player';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;

describe('1. home across the lake', () => {
  it('the home bear: waiting out of reach as its line says, "Go now" comes after its swipe, and following the go mark gets the fish home', async () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const) {
      const after = tallyLake(difficulty, 'now');
      await breathe();
      // Before: waiting out of reach, the bear warned again and again and nothing ever said it had swiped.
      const before = tallyLake(difficulty, 'now', { 'return.lake.bearGo': 0, 'return.lake.bearNoticeLead': 0 });
      await breathe();
      if (process.env.HW_PRINT) console.log(`lake bear ${difficulty}: before ${JSON.stringify(before)}, after ${JSON.stringify(after)}`);
      expect(before.goSaid).toBe(0);
      expect(before.warnings).toBeGreaterThanOrEqual(before.n - 2);
      expect(before.stuck).toBeGreaterThanOrEqual(before.n - 2);
      expect(after.n).toBeGreaterThan(12);
      expect(after.goSaid).toBeGreaterThanOrEqual(after.n - 3);
      expect(after.takenGoing + after.takenWaiting).toBe(0);
      expect(after.home).toBe(after.n);
    }
  });

  it('on a home beach too, nobody is taken following the marks', async () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const) {
      const r = tallyLake(difficulty, 'now', {}, 'beach');
      expect(r.takenGoing + r.takenWaiting).toBe(0);
      expect(r.home).toBe(r.n);
      await breathe();
    }
  });

  it('the whole crossing once ready, following only the marks: home every time, nothing to follow never', async () => {
    for (const difficulty of ['fieldGuide', 'wild'] as const) {
      for (const habitat of ['creek', 'beach'] as const) {
        let home = 0;
        let blank = 0;
        let n = 0;
        for (let seed = 1; seed <= 12; seed++) {
          const r = crossLake(seed, difficulty, {}, habitat);
          n++;
          if (r.out === 'home') home++;
          blank += r.blank;
        }
        // Before (the old plume, the mark only once lost, no go time): a player holding still with nothing on screen
        // saw nothing for the whole two minutes (blank about 120 s a run).
        expect(home, `${difficulty} ${habitat}`).toBe(n);
        expect(blank).toBe(0);
        await breathe();
      }
    }
  });

  it('the lake bear\'s lines say what works: drop back out of its reach, then swim on past while it rests', () => {
    expect(CAPTIONS['return.lake.bear']).toMatch(/[Dd]rop back out of its reach \(marked\) until it swipes/);
    expect(CAPTIONS['return.lake.bear']).toMatch(/swim on past it while it rests/);
    expect(CAPTIONS['return.lake.bear.short']).toMatch(/swim past while it rests/);
  });

  it('once the colours are on the HOME mark shows at once (before: only after a while off the plume)', () => {
    const { w, L } = atLake(5);
    L.lost = 0;
    w.step(intentNone());
    expect(lakeHomeView(w)!.showPull).toBe(true);
    const off = atLake(5, 'fieldGuide', { 'return.lake.pullAlways': 0 });
    off.L.lost = 0;
    off.w.step(intentNone());
    expect(lakeHomeView(off.w)!.showPull).toBe(false);
  });

  it('the HOME mark leads along open water to home and on into the site itself, never "back out" toward the river', () => {
    for (const habitat of ['creek', 'beach'] as const) {
      for (let seed = 1; seed <= 30; seed++) {
        const { w, lay, home } = atLake(seed, 'fieldGuide', {}, habitat);
        // Swimmable all along the home plume.
        for (let i = 0; i <= 40; i++) {
          const at = plumeAt(lay, home, i / 40);
          expect(w.arena.surfaceY - w.arena.floor(at.x, at.z), `seed ${seed} ${habitat} t ${i / 40}`).toBeGreaterThan(1.2);
        }
        // Close to the end of the plume the mark is in the site.
        const near = plumeAt(lay, home, 0.97);
        w.body.pos = { x: near.x, y: -1.5, z: near.z };
        const v = lakeHomeView(w)!;
        // (Ahead of the fish along the plume, return.lake.pullLead on: in the site itself unless the plume is long. Since
        // AI Wild playtest 6 a fish resumed at the lake keeps the first fish's home river, so the lake laid out for it
        // can have the longer plume of seed 18's beach.)
        expect(nearestOnPlume(lay, home, v.pull.x, v.pull.z).t, `seed ${seed} ${habitat}`).toBeGreaterThan(0.97);
        if (home.kind === 'inflow') expect(v.pull.x).toBeGreaterThan(lay.end);
        // Out in the lake on either side of the home river's line: no fork mark ("back out" had led into the coves).
        const lay2 = returnLayout(w)!;
        for (const dz of [-4, -1, 1, 4]) {
          w.body.pos = { x: lay.start + 20, y: -2, z: lay2.homeMouth + dz };
          expect(forkWay(w, true), `seed ${seed} dz ${dz}`).toBeNull();
        }
      }
    }
  });
});

// ---------------------------------------------------------------- 2. the rapids and the falls

describe('2. the falls\' marks hold, the guide names them, and the stuck chip tries the other way', () => {
  const project = (x: number, y: number, z: number) => ({ x: 0.5 + (z - 0) * 0.01, y: 0.5 - y * 0.01 + x * 0, behind: false });

  it('a mark at the falls keeps its words at least FALLS_WAY.hold s; before, they changed from one read to the next', () => {
    const changes = (hold: number) => {
      const { w } = newWorld({ startStage: 4, seed: 7 });
      const f = fallsView(w)!;
      for (const b of w.live('bear')) b.alive = false;
      for (const l of w.live('lure')) l.alive = false;
      for (const m of w.live('migrant')) m.alive = false;
      const lay = returnLayout(w)!;
      // Wandering in the pool's foot, now and then crossing the run's start: the marks swap there.
      w.body.pos = { x: f.poolStart + 1, y: -1.2, z: lay.homeMouth };
      w.body.yaw = 0;
      const way = new FallsWay();
      const saved = FALLS_WAY.hold;
      (FALLS_WAY as { hold: number }).hold = hold;
      const p = new Player(w);
      let last = '';
      let n = 0;
      let shortest = Infinity;
      let since = 0;
      // The launch spot passing in and out from under a control as the camera sways (a phone), every third of a second.
      const covered = () => Math.sin(w.stageTime * 9) > 0;
      p.for(12, () => {
        const m = way.mark(w, project, covered);
        const label = m?.label ?? '';
        if (label !== last) {
          // (Review 15: "run from here" gives way to "leap here" at once once the fish is past the foot, its next step.)
          if (last && label && !(last === FALLS_LABELS.run && label === FALLS_LABELS.leap)) shortest = Math.min(shortest, w.stageTime - since);
          if (label) n++;
          last = label;
          since = w.stageTime;
        }
        // Up the pool at a swim and back down with the current, by turns.
        const t = w.stageTime;
        if (Math.sin(t * 1.3) > 0) p.hold('forward');
        else p.letGo();
        p.faceKeys(0);
      });
      (FALLS_WAY as { hold: number }).hold = saved;
      return { n, shortest };
    };
    const before = changes(0);
    const after = changes(FALLS_WAY.hold);
    if (process.env.HW_PRINT) console.log(`falls marks: before ${JSON.stringify(before)}, after ${JSON.stringify(after)}`);
    expect(before.shortest).toBeLessThan(0.5);
    expect(after.shortest).toBeGreaterThanOrEqual(FALLS_WAY.hold - 0.02);
    expect(after.n).toBeLessThan(before.n / 2);
  });

  it('the Field guide\'s falls step names the pool\'s two marks', () => {
    const step = guideSteps('return', null).find((s) => s.text.startsWith('Over the falls'))!;
    expect(step.text).toContain(`"${FALLS_LABELS.run}"`);
    expect(step.text).toContain(`"${FALLS_LABELS.leap}"`);
  });

  it('still stuck after the chip named a side (and no way-on mark to turn toward), it names the other', () => {
    const { w } = newWorld({ startStage: 4, seed: 3 });
    for (const b of w.live('bear')) b.alive = false;
    // Up a wrong river, nose into its bank, square on (no way-on mark there).
    const lay = returnLayout(w)!;
    const wrong = [-26, 0, 26].find((m) => m !== lay.homeMouth)!;
    w.body.pos = { x: lay.coast + 10, y: -1, z: wrong + 2.6 };
    w.body.yaw = Math.PI / 2;
    const watch = new StuckWatch();
    const p = new Player(w).hold('forward');
    const sides: number[] = [];
    p.for(8, () => {
      watch.step(w, 1 / 60, true);
      w.body.yaw = Math.PI / 2;
      if (watch.stuck && sides[sides.length - 1] !== watch.side) sides.push(watch.side);
    });
    expect(sides.length).toBeGreaterThanOrEqual(2);
    expect(sides[1]).toBe(-sides[0]!);
  });
});

// ---------------------------------------------------------------- 3. marks that hide each other; hunters at sea

describe('3. marks keep their words apart, and the sea\'s hunters say which way to swim', () => {
  it('an edge arrow beside a ring near the same edge steps along the edge: both labels clear (the grounds\' bear and "best gravel")', () => {
    const vw = 1280;
    const vh = 720;
    const bear = { x: 0.05, y: 0.55, label: 'bear · on your left', off: true, angle: Math.PI, hot: true };
    const site = { x: 0.072, y: 0.54, label: 'best gravel · busy', off: false, angle: 0, hot: false, opening: true };
    const out = layoutMarkers([bear, site], [], vw, vh);
    const rects = out.map((m) => markerRects(m, vw, vh));
    const hit = (a: { l: number; t: number; r: number; b: number }, b: { l: number; t: number; r: number; b: number }) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    expect(rects[0]!.some((a) => rects[1]!.some((b) => hit(a, b)))).toBe(false);
    // The ring stayed on its target; the arrow moved.
    expect(out[1]!.x).toBe(0.072);
    expect(out[1]!.label).toBe('best gravel · busy');
  });

  it('a ring whose label has nowhere to go keeps it, stepping off to point back at its target (the estuary\'s "to the open sea")', () => {
    const vw = 1280;
    const vh = 720;
    const birdA = { x: 0.5, y: 0.5, label: 'gull · dive, then up', off: false, angle: 0, hot: true };
    const birdB = { x: 0.5, y: 0.44, label: 'gull · dive, then up', off: false, angle: 0, hot: true };
    const birdC = { x: 0.5, y: 0.56, label: 'gull · dive, then up', off: false, angle: 0, hot: true };
    const sea = { x: 0.51, y: 0.5, label: 'to the open sea', off: false, angle: 0, hot: false, opening: true };
    const out = layoutMarkers([birdA, birdB, birdC, sea], [], vw, vh);
    expect(out[3]!.label).toBe('to the open sea');
  });

  it('an orca or salmon shark\'s mark says which way to turn to swim across its charge, and doing so lives', async () => {
    for (const kind of ['shark', 'orca'] as const) {
      for (const difficulty of ['fieldGuide', 'wild'] as const) {
        let n = 0;
        let mark = 0;
        let circle = 0;
        for (let seed = 1; seed <= 3; seed++) {
          for (const deg of [0, 45, 90, 135, 180, 225, 270, 315]) {
            const a = seaCharger(seed, kind, deg, 'mark', difficulty);
            const c = seaCharger(seed, kind, deg, 'circle', difficulty);
            if (a === null || c === null) continue;
            n++;
            if (a) mark++;
            if (c) circle++;
          }
        }
        if (process.env.HW_PRINT) console.log(`${kind} ${difficulty}: following the mark ${mark}/${n}, circling ${circle}/${n}`);
        expect(n).toBeGreaterThan(16);
        expect(mark).toBe(n);
        expect(circle).toBeLessThan(n / 2);
        await breathe();
      }
    }
  });

  it('the words: turn left or right to swim across, or swim on once it is beside you', () => {
    const { w } = newWorld({ startStage: 3, seed: 2 });
    w.body.yaw = 0;
    const at = (deg: number, id: number) => {
      const a = (deg * Math.PI) / 180;
      return { id, kind: 'shark', state: 'warn', pos: { x: w.body.pos.x + Math.cos(a) * 20, y: w.body.pos.y, z: w.body.pos.z + Math.sin(a) * 20 } } as unknown as Parameters<typeof actionFor>[1];
    };
    expect(actionFor(w, at(90, 1))).toBe(ACROSS_WORDS.on);
    expect(actionFor(w, at(-90, 1))).toBe(ACROSS_WORDS.on);
    expect(actionFor(w, at(150, 1))).toBe(ACROSS_WORDS.right);
    expect(actionFor(w, at(-150, 1))).toBe(ACROSS_WORDS.left);
    // Straight ahead or behind: one side per hunter, kept.
    expect(actionFor(w, at(180, 1))).toBe(actionFor(w, at(178, 1)));
    expect(actionFor(w, at(180, 1))).toBe(actionFor(w, at(-178, 1)));
  });
});

// ---------------------------------------------------------------- 4. leaving the estuary

describe('4. the way to the open sea, turned round in the estuary', () => {
  /** A smolt ready for the sea, in the estuary, turned back up it and wobbling about straight back (overshooting turns). */
  function wobble(turnCos: number) {
    const { w } = newWorld({ startStage: 2, seed: 5, set: { 'smolt.channelChoice.enabled': 0 } });
    const clear = () => {
      for (const e of w.entities) if (['birdShadow', 'seal', 'trout', 'merganser', 'gull'].includes(e.kind)) e.alive = false;
    };
    clear();
    w.body.pos = { x: w.p.get('smolt.estuaryStart') + 40, y: -1.5, z: 0 };
    (w.stage as { salt: { ready: number } }).salt.ready = 1;
    const saved = RIVER_WAY.turnCos;
    (RIVER_WAY as { turnCos: number }).turnCos = turnCos;
    const watch = new SmoltWayWatch();
    const p = new Player(w).hold('easeOff');
    let flips = 0;
    let lastSide = 0;
    p.for(5, () => {
      clear();
      w.body.yaw = Math.PI + 0.35 * Math.sin(w.stageTime * 3);
      const way = watch.step(w, 1 / 60);
      const m = way.downstream!.marker;
      const bearing = Math.atan2(m.z - w.body.pos.z, m.x - w.body.pos.x) - w.body.yaw;
      const side = Math.sign(Math.sin(bearing));
      if (lastSide && side !== lastSide) flips++;
      lastSide = side;
    });
    (RIVER_WAY as { turnCos: number }).turnCos = saved;
    return flips;
  }

  it('the mark stays on one side while the fish faces back up the estuary (before: it swapped sides with each overshoot)', () => {
    const before = wobble(-2);
    const after = wobble(RIVER_WAY.turnCos);
    if (process.env.HW_PRINT) console.log(`open sea mark side flips in 5 s: before ${before}, after ${after}`);
    expect(before).toBeGreaterThanOrEqual(4);
    expect(after).toBe(0);
  });

  it('following it (turn toward it, then swim) leads out of the estuary to sea', () => {
    for (const seed of [5, 8, 13]) {
      const { w } = newWorld({ startStage: 2, seed, set: { 'smolt.channelChoice.enabled': 0 } });
      const clear = () => {
        for (const e of w.entities) if (['birdShadow', 'seal', 'trout', 'merganser', 'gull'].includes(e.kind)) e.alive = false;
      };
      clear();
      w.body.pos = { x: w.p.get('smolt.estuaryStart') + 40, y: -1.5, z: 0 };
      w.body.yaw = Math.PI;
      (w.stage as { salt: { ready: number } }).salt.ready = 1;
      const watch = new SmoltWayWatch();
      const p = new Player(w);
      p.until(() => w.status !== 'playing', 60, () => {
        clear();
        const m = watch.step(w, 1 / 60).downstream?.marker;
        if (m) p.toward(m.x, m.z, ['forward']);
      });
      expect(w.status, `seed ${seed}`).toBe('stageComplete');
    }
  });
});

// ---------------------------------------------------------------- 5. the spawning grounds

describe('5. the spawning grounds: the rim, the readouts, the cards', () => {
  it('E held just off a patch\'s edge says to move in (the step no longer hides the "no gravel" lines)', () => {
    const { w } = newWorld({ startStage: 5, seed: 16, sex: 'F' });
    const patch = w.live('gravelPatch')[0]!;
    w.body.pos = { x: patch.pos.x + patch.radius + 0.6, y: w.arena.floor(patch.pos.x + patch.radius + 0.6, patch.pos.z) + 0.6, z: patch.pos.z };
    w.body.vel = { x: 0, y: 0, z: 0 };
    const p = new Player(w).hold('act', 'easeOff');
    p.for(1.5);
    expect(p.saw('spawn.needGravel.rim')).toBe(true);
    // (Review 15: only the two marked sites have a ring, and none with the choice off; the line says to move in over it.)
    expect(CAPTIONS['spawn.needGravel.rim']).toMatch(/Move in onto it/);
    const step = guideSteps('spawn', 'female')[0]!;
    expect(step.covers).not.toContain('spawn.needGravel');
    expect(step.covers).not.toContain('spawn.needGravel.rim');
    // The site rings are drawn inside the gravel's edge: everywhere inside a ring can be dug.
    expect(REDD_SITES.outside).toBeLessThan(0);
  });

  it('a readout never says 100% before it is done (the eggs were 99.6% covered, the player let go, a char came)', () => {
    const step = guideSteps('spawn', 'female').find((s) => s.text.startsWith('Cover the eggs'))!;
    const snap = { spawn: { dig: 1, spawned: true, hiding: false, nearFemale: false, burial: 0.996 } } as unknown as Parameters<NonNullable<typeof step.progress>>[0];
    expect(step.progress!(snap, {})).toBe('covered 99%');
  });

  it('waiting over the redd, the step says whether a male is beside it (no "for a male" once one has come)', () => {
    const step = guideSteps('spawn', 'female').find((s) => s.text.startsWith('Wait over the finished redd'))!;
    expect(step.text).not.toMatch(/for a male/);
    const snap = (male: boolean) => ({ spawn: { dig: 1, spawned: false, hiding: false, nearFemale: false, burial: 0, male } }) as unknown as Parameters<NonNullable<typeof step.progress>>[0];
    expect(step.progress!(snap(true), {})).toMatch(/male is beside/);
    expect(step.progress!(snap(false), {})).toMatch(/no male yet/);
  });

  it('three offspring that would all read the same: a card that leans another way says so, else the page says why they are alike', () => {
    const { p, lineage } = newWorld({ seed: 4 });
    const base = lineage.current;
    const deep = (extra: Partial<Record<'runTiming' | 'bodyDepth', number>>) => ({ sex: 'F' as const, habitat: base.habitat, bv: { ...base.bv, bodyDepth: 1.5, runTiming: 0, ...extra } });
    const cond = { flow: 1.4, temperature: 1, oceanCrowding: 1, runSize: 1 };
    const same = litterLines(p, [deep({}), deep({ bodyDepth: 1.2 }), deep({ bodyDepth: 1.8 })], cond);
    expect(same.alike).toBe(true);
    expect(CAPTIONS['offspring.fit.alike']).toBeTruthy();
    const apart = litterLines(p, [deep({}), deep({ runTiming: 1.5 }), deep({})], cond);
    expect(apart.alike).toBe(false);
    expect(new Set(apart.lines).size).toBeGreaterThan(1);
  });
});

// ---------------------------------------------------------------- 6. the Wild playtest's rapids, lake and estuary

describe('6. Wild round five: rapids, lake and estuary', () => {
  it('stuck in the home river, the chip names the same turn as the upstream mark', () => {
    let agree = 0;
    let n = 0;
    for (const seed of [3, 4, 5, 6]) {
      for (const side of [1, -1]) {
        for (const tilt of [-0.5, 0, 0.5]) {
          const { w } = newWorld({ startStage: 4, seed });
          const lay = returnLayout(w)!;
          for (const b of w.live('bear')) b.alive = false;
          for (const l of w.live('lure')) l.alive = false;
          w.body.pos = { x: lay.coast + 25, y: -1, z: lay.homeMouth + side * (lay.riverHalf - 0.8) };
          const yaw = side * (Math.PI / 2) + tilt;
          w.body.yaw = yaw;
          const watch = new StuckWatch();
          const p = new Player(w).hold('forward');
          p.for(3, () => {
            w.body.yaw = yaw;
            watch.step(w, 1 / 60, true);
          });
          const u = watch.point(w);
          if (!watch.stuck || !u) continue;
          n++;
          const want = Math.atan2(u.at.z - w.body.pos.z, u.at.x - w.body.pos.x);
          const d = Math.atan2(Math.sin(want - w.body.yaw), Math.cos(want - w.body.yaw));
          if ((d >= 0 ? 1 : -1) === watch.side) agree++;
        }
      }
    }
    expect(n).toBeGreaterThan(10);
    expect(agree).toBe(n);
  });

  it('dropping back from a bear as its mark says is not "swimming back down the home river"', () => {
    const { w } = newWorld({ startStage: 4, seed: 5, difficulty: 'wild' });
    const lay = returnLayout(w)!;
    for (const l of w.live('lure')) l.alive = false;
    const bear = w.live('bear').filter((b) => b.pos.x < lay.fork).sort((a, b) => a.pos.x - b.pos.x)[0]!;
    for (const o of w.live('bear')) if (o !== bear) o.alive = false;
    const watch = new StuckWatch();
    // Far up the river first, then back near the mouth with a bear warning, carried down.
    w.body.pos = { x: lay.coast + 40, y: -1, z: lay.homeMouth };
    watch.step(w, 1 / 60, true);
    w.body.pos = { x: lay.coast + 12, y: -1, z: lay.homeMouth };
    w.body.vel = { x: -2, y: 0, z: 0 };
    bear.state = 'warn';
    bear.timer = 2;
    let said = false;
    for (let i = 0; i < 120; i++) {
      watch.step(w, 1 / 60, true);
      if (watch.leaving) said = true;
    }
    expect(said).toBe(false);
  });

  it('the practice ledge\'s lines go once the falls\' are said', () => {
    expect(SUPERSEDES['return.falls']).toEqual(expect.arrayContaining(['return.practice', 'return.practiceMiss']));
    expect(SUPERSEDES['return.leapMiss.slow']).toEqual(expect.arrayContaining(['return.practice']));
  });

  it('the drift mark names the keys: let go of every key', () => {
    expect(ESCAPE_LABELS.drift).toMatch(/let go of every key/);
  });

  it('resting deep and still in the lake while the colours come on holds the fish there (before: the outflow carried it back to the river)', () => {
    const drift = (hold: number) => {
      const { w } = newWorld({ startStage: 4, seed: 9, difficulty: 'wild', set: { 'return.lake.restHold': hold } });
      w.startStage(4, 3);
      const L = lakeState(w)!;
      for (const b of w.live('bear')) b.alive = false;
      for (const m of w.live('migrant')) m.alive = false;
      const p = new Player(w);
      // Just out of the river, deep in the inlet trough (where the playtest's fish stopped), then rest as the chip says.
      const lay = L.layout;
      const zc = (lay.inletZ0 + lay.inletZ1) / 2;
      const u = 14;
      L.entered = true;
      w.body.pos = { x: lay.start + u, y: -3.5, z: zc - 0.6 * zc * (u / 36) };
      w.body.vel = { x: 0, y: 0, z: 0 };
      const x0 = w.body.pos.x;
      p.letGo().for(20);
      return { x0, x1: w.body.pos.x, start: L.layout.start };
    };
    const before = drift(0);
    const after = drift(1);
    if (process.env.HW_PRINT) console.log(`lake rest: before ${JSON.stringify(before)}, after ${JSON.stringify(after)}`);
    expect(before.x1).toBeLessThan(before.x0 - 3);
    expect(Math.abs(after.x1 - after.x0)).toBeLessThan(1);
  });

  it('in the estuary, "ready for the sea" and the open-sea mark wait while gulls are overhead', () => {
    const { w } = newWorld({ startStage: 2, seed: 5, set: { 'smolt.channelChoice.enabled': 0 } });
    for (const e of w.entities) if (['seal', 'trout', 'merganser'].includes(e.kind)) e.alive = false;
    w.body.pos = { x: w.p.get('smolt.estuaryStart') + 20, y: -1.5, z: 0 };
    const salt = (w.stage as { salt: { ready: number } }).salt;
    salt.ready = 1;
    const gull = w.spawn('birdShadow', { x: w.body.pos.x, y: 0, z: 0 }, { state: 'warn', timer: 99 });
    const watch = new SmoltWayWatch();
    const p = new Player(w).hold('easeOff');
    let way = watch.step(w, 0);
    p.for(1, () => {
      gull.timer = 99;
      way = watch.step(w, 1 / 60);
    });
    expect(p.saw('estuary.ready')).toBe(false);
    expect(way.downstream).toBeNull();
    gull.alive = false;
    p.for(1, () => void (way = watch.step(w, 1 / 60)));
    expect(p.saw('estuary.ready')).toBe(true);
    expect(way.downstream?.label).toBe(RIVER_WAY_LABELS.sea);
  });
});
