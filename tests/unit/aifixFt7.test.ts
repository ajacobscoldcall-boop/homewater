/**
 * The seventh AI playtests from the screen (docs/aiplay/firsttimer7.md, docs/aiplay/wildgamer7.md; fixes in
 * docs/aiplay/fixes-firsttimer7.md): edge arrows and their words, the river bear's "drop back", and the egg's one order
 * at a time. Checked through the real marks and the play camera, and with the literal player (tests/unit/player.ts).
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { CameraRig, type CameraProbe } from '../../src/render/cameraRig';
import { activeThreats } from '../../src/render/threats';
import { heldBack } from '../../src/app/captionConfig';
import { returnLayout, trackView } from '../../src/sim/stages/return';
import { FACE, isLipBear, LIP_END } from '../../src/sim/stages/falls';
import { alevinView } from '../../src/sim/stages/egg';
import { wrapAngle } from '../../src/sim/vec';
import { World } from '../../src/sim/world';
import type { Difficulty } from '../../src/sim/params';
import { layoutOffTouch, placedMemory } from '../../src/ui/markerLayout';
import { advanceGuide, countGuideEvents, freshGuideState, guidePrompt, guideSnapshot } from '../../src/ui/tutorial';
import { agreeDrawn, behindLabels, MarkWords, placeOnScreen, returnMarkers, spreadEdgeMarkers, threatMarkers, wordsSide } from '../../src/ui/vitals';
import { siltChipId } from '../../src/ui/wayCues';
import { MARK_WORDS } from '../../src/ui/hudConfig';
import type { ThreatMarker } from '../../src/ui/hudView';
import { breathe, newWorld } from './helpers';
import { Player, SEC } from './player';

const CAPTIONS = captionsFile.captions as Record<string, string>;
const CLAIMS = (claimsFile as unknown as { captions: Record<string, unknown> }).captions;
const VW = 1280;
const VH = 720;
/** The desktop HUD's boxes as the playtests' screenshots show them (shares of the window). */
const GUIDE = { left: 0.0125, top: 0.09, right: 0.309, bottom: 0.36 };
const OBJECTIVE = { left: 0.69, top: 0.02, right: 0.99, bottom: 0.14 };
const CAPTION = { left: 0.64, top: 0.87, right: 0.99, bottom: 0.94 };

/** An arrow with turn words that points the other way, or nowhere (NaN), as drawn. */
function disagrees(m: ThreatMarker): boolean {
  const side = wordsSide(m.label);
  if (!m.off || !side) return false;
  const c = Math.cos(m.angle);
  return !Number.isFinite(c) || !Number.isFinite(m.x) || !Number.isFinite(m.y) || (side < 0 ? c > -MARK_WORDS.lean + 1e-9 : c < MARK_WORDS.lean - 1e-9);
}

/** The play camera (chase view) as the Renderer drives it, and its projection as Renderer.project does it. */
function cameraFor() {
  const rig = new CameraRig();
  const cam = new THREE.PerspectiveCamera(65, VW / VH, 0.05, 400);
  const v = new THREE.Vector3();
  const f = new THREE.Vector3();
  const d = new THREE.Vector3();
  const update = (w: World) => {
    const a = w.arena;
    const probe: CameraProbe = { surfaceY: a.surfaceY, ground: (x, z) => a.floor(x, z), walls: a.walls ?? [] };
    const b = w.body;
    rig.update({ pos: b.pos, vel: b.vel, yaw: b.yaw, pitch: b.pitch, scale: b.scale }, 1 / SEC, probe, false, {});
    cam.position.set(rig.pos.x, rig.pos.y, rig.pos.z);
    cam.lookAt(rig.look.x, rig.look.y, rig.look.z);
    cam.updateMatrixWorld();
  };
  const project = (x: number, y: number, z: number) => {
    v.set(x, y, z);
    cam.getWorldDirection(f);
    const behind = d.copy(v).sub(cam.position).dot(f) < 0;
    v.project(cam);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, behind };
  };
  return { update, project };
}

describe('1. every edge arrow drawn agrees with its words, on every path to the screen', () => {
  it('the real marks through the real play camera, laid out round the desktop HUD as drawn: no arrow points against its words', async () => {
    let checked = 0;
    let bad = 0;
    for (const [stage, seed] of [[4, 1], [4, 2], [4, 3], [5, 4], [5, 5], [5, 6]] as const) {
      const { w } = newWorld({ seed, startStage: stage });
      const camera = cameraFor();
      const words = new MarkWords();
      let prev: ReturnType<typeof placedMemory> | undefined;
      const p = new Player(w);
      let t = 0;
      p.for(45, () => {
        t++;
        // A player swinging this way and that, as the playtests' scripts steered at marks and overshot.
        const ph = Math.floor(t / 40) % 6;
        p.hold('forward', ...(ph === 1 || ph === 2 ? (['left'] as const) : ph === 4 ? (['right'] as const) : []), ...(ph === 5 ? (['dive'] as const) : []));
        if (w.stageId === 'return') w.progress.fat = 1;
        camera.update(w);
        const ms = [...threatMarkers(activeThreats(w), camera.project, w.body.pos), ...(w.stageId === 'return' ? returnMarkers(trackView(w), null, camera.project) : [])];
        const out = agreeDrawn(layoutOffTouch(spreadEdgeMarkers(words.apply(behindLabels(ms))), GUIDE, CAPTION, VW, VH, prev, OBJECTIVE));
        prev = placedMemory(out);
        for (const m of out) {
          if (!m.off || !wordsSide(m.label)) continue;
          checked++;
          if (disagrees(m)) bad++;
        }
        return w.status !== 'playing';
      });
      await breathe();
    }
    expect(checked).toBeGreaterThan(2000);
    expect(bad).toBe(0);
  });

  it('a point in the camera\'s own plane (projected to infinity) is drawn at a real place, its arrow agreeing with the words it gets', () => {
    const words = new MarkWords();
    // Before: x and y NaN, angle NaN, words "on your right" (cos NaN is not below 0); the browser drew the arrow's last rotation.
    for (const s of [{ x: Infinity, y: 0.4, behind: false }, { x: -Infinity, y: Infinity, behind: true }, { x: NaN, y: NaN, behind: false }]) {
      const p = placeOnScreen(s);
      expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.angle)).toBe(true);
      const [m] = agreeDrawn(words.apply([{ ...p, label: 'bear', hot: false }]));
      expect(disagrees(m!)).toBe(false);
    }
  });

  it('the last pass leans an arrow the layout or anything after the words turned the other way, and leaves one that agrees alone', () => {
    // "best gravel · busy · turn right (D)" under an arrow pointing left (AI first-timer 7, shot 15).
    const a = agreeDrawn([{ x: 0.37, y: 0.14, off: true, angle: Math.PI, label: 'best gravel · busy · turn right (D)', hot: false }])[0]!;
    expect(Math.cos(a.angle)).toBeGreaterThanOrEqual(MARK_WORDS.lean - 1e-9);
    // "TRACK · TURN RIGHT (D)" pointing up-left (AI Wild 7, shot 12): now up and to the right.
    const b = agreeDrawn([{ x: 0.74, y: 0.16, off: true, angle: -2.4, label: 'track · turn right (D)', hot: false }])[0]!;
    expect(Math.cos(b.angle)).toBeGreaterThan(0);
    expect(Math.sin(b.angle)).toBeLessThan(0);
    // "LURE · ON YOUR LEFT" with a right-pointing arrow (AI Wild 7, t1124).
    const c = agreeDrawn([{ x: 0.5, y: 0.14, off: true, angle: -0.2, label: 'lure · on your left', hot: false }])[0]!;
    expect(Math.cos(c.angle)).toBeLessThan(0);
    // An arrow that already agrees keeps its angle; a ring and an arrow without turn words are untouched.
    const keep = -2.6;
    expect(agreeDrawn([{ x: 0.2, y: 0.14, off: true, angle: keep, label: 'falls · leap · turn left (A)', hot: false }])[0]!.angle).toBe(keep);
    expect(agreeDrawn([{ x: 0.2, y: 0.4, off: true, angle: 0.3, label: 'out of reach · let go of every key, drift back', hot: false }])[0]!.angle).toBe(0.3);
    expect(agreeDrawn([{ x: 0.2, y: 0.4, off: false, angle: 0.3, label: 'gap', hot: false }])[0]!.angle).toBe(0.3);
  });

  it('reads both the keyboard and the short (touch) turn words', () => {
    expect(wordsSide('food · turn left (A)')).toBe(-1);
    expect(wordsSide('food · turn right')).toBe(1);
    expect(wordsSide('bear · behind · on your left')).toBe(-1);
    expect(wordsSide('bear · on your right')).toBe(1);
    expect(wordsSide('upstream · burst rock to rock')).toBe(0);
  });
});

/** A fish in the home river with one bear left (lures and migrants gone). */
function riverWorld(seed: number, d: Difficulty) {
  const { w } = newWorld({ startStage: 4, seed, difficulty: d });
  for (const l of w.live('lure')) l.alive = false;
  for (const m of w.live('migrant')) m.alive = false;
  return w;
}

/**
 * The river bear's lines followed literally, a screen reader's 0.8 s late: swimming up into a warning by each river
 * bear (not the lip bear) at three lanes, or lying still just below it. `reading`: 'easeOff' holds S, as the old
 * "drop back" / "wait below" was read (S is "ease off, hold against the current" on the Controls page); 'letGo' lets
 * go of every key, as the lines now say. Counts the fish taken.
 */
async function bearLines(reading: 'easeOff' | 'letGo', d: Difficulty, seeds = 8) {
  let n = 0;
  let taken = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    for (const lane of [-0.6, 0, 0.6]) {
      for (const start of ['swim', 'still'] as const) {
        for (let bi = 0; bi < 3; bi++) {
          const w = riverWorld(seed, d);
          const lay = returnLayout(w)!;
          const bears = w.live('bear').filter((b) => b.pos.x > lay.coast && b.pos.x < lay.riverEnd && !isLipBear(b)).sort((a, b) => a.pos.x - b.pos.x);
          const bear = bears[bi];
          if (!bear) continue;
          for (const b of w.live('bear')) if (b !== bear) b.alive = false;
          const zc = bear.pos.x > lay.fork ? lay.homeMouth + lay.homeSide * lay.riverHalf * 0.5 : lay.homeMouth;
          const z = zc + lane * (bear.pos.x > lay.fork ? 2 : 5);
          const x0 = bear.pos.x - (start === 'swim' ? 14 : 3);
          if (x0 > FACE - 2 && x0 < LIP_END + 1) continue;
          w.body.pos = { x: x0, y: -1, z };
          w.body.vel = { x: 0, y: 0, z: 0 };
          w.body.yaw = 0;
          w.progress.fat = 1;
          const p = new Player(w);
          if (start === 'swim') p.hold('forward');
          if (!p.until(() => bear.state === 'warn', 10, () => void (start !== 'swim' && (w.body.vel = { x: 0, y: 0, z: 0 })))) continue;
          n++;
          p.for(0.8);
          if (reading === 'easeOff') p.hold('easeOff');
          else p.letGo();
          p.until(() => bear.state !== 'warn' && bear.state !== 'strike', 6);
          if (w.status === 'dead' && w.deathCause === 'bear') taken++;
        }
      }
    }
    await breathe();
  }
  return { n, taken };
}

describe('2. the river bear\'s lines name what drops the fish back: let go of every key', () => {
  it('the bear lines say to let go of every key and drift back, as the out-of-reach mark does; none says "drop back" or "wait below" with no key', () => {
    for (const id of ['return.bear', 'return.bear.short', 'return.bearAgain', 'return.bearLowFat', 'return.bear.doc', 'return.bearAgain.doc', 'return.bearLowFat.doc']) {
      const line = CAPTIONS[id]!;
      expect(line, id).toMatch(/let go of every key/i);
      expect(line, id).not.toMatch(/\b[Dd]rop back\b|\bWait (in the pool )?below\b/);
      expect(CLAIMS[id], id).toBeTruthy();
    }
  });

  it('following the words (let go) is taken by the bear less often than holding S, as the old words were read, on both difficulties', { timeout: 120_000 }, async () => {
    for (const d of ['fieldGuide', 'wild'] as const) {
      const before = await bearLines('easeOff', d);
      const after = await bearLines('letGo', d);
      console.log(`bear lines ${d}: holding S taken ${before.taken}/${before.n}, letting go taken ${after.taken}/${after.n}`);
      expect(after.n).toBeGreaterThan(30);
      expect(after.taken).toBeLessThan(before.taken);
      expect(after.taken / after.n).toBeLessThan(0.1);
    }
  });
});

function eggWorld(seed: number, firstLife: boolean): World {
  const { w: w0, p } = newWorld({ seed });
  return new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty: 'fieldGuide', siblings: 0, seed: seed * 31 + 7, firstLife });
}

describe('3. the egg: one order at a time', () => {
  it('"working you loose … sink deeper" is held back in the pocket and once the yolk is ready (the guide says crawl out, then swim up)', () => {
    const w = eggWorld(3, true);
    const a = () => alevinView(w)!;
    const p = new Player(w);
    let sawPocket = false;
    let sawReady = false;
    p.until(() => w.stageId !== 'egg' || w.status !== 'playing', 200, () => {
      const v = a();
      const up = wrapAngle(v.currentAngle + Math.PI - w.body.yaw);
      p.hold('dive', ...(v.threat === 'pocket' ? (['forward'] as const) : []), ...(Math.abs(up) > 0.15 ? [up > 0 ? ('right' as const) : ('left' as const)] : []));
      if (v.pocket.phase === 'still') {
        sawPocket = true;
        expect(heldBack('egg.loosening', w)).toBe(true);
      }
      if (v.ready) {
        sawReady = true;
        expect(heldBack('egg.loosening', w)).toBe(true);
        p.hold('rise');
      }
      if (!v.ready && v.pocket.phase === 'none') expect(heldBack('egg.loosening', w)).toBe(false);
    });
    expect(sawPocket).toBe(true);
    expect(sawReady).toBe(true);
  });

  it('once the yolk is ready, rising alone gets the alevin out even turned side-on in a surge, so the flow chip gives way to "swim straight up"; waiting is what kills', async () => {
    let n = 0;
    let out = 0;
    let waitedDead = 0;
    for (const mode of ['rise', 'wait'] as const) {
      for (let seed = 1; seed <= 12; seed++) {
        for (const d of ['fieldGuide', 'wild'] as const) {
          const { w: w0, p } = newWorld({ seed, difficulty: d });
          const w = new World(p, { fish: w0.fish, conditions: w0.conditions, difficulty: d, siblings: 0, seed: seed * 31 + 7, firstLife: seed % 2 === 0 });
          const pl = new Player(w);
          let at = -1;
          pl.until(() => w.status !== 'playing' || pl.saw('egg.emerge'), 300, () => {
            const v = alevinView(w)!;
            const up = wrapAngle(v.currentAngle + Math.PI - w.body.yaw);
            const turn = Math.abs(up) > 0.15 ? [up > 0 ? ('right' as const) : ('left' as const)] : [];
            if (v.ready) {
              if (at < 0) {
                at = w.stageTime;
                w.body.yaw = v.currentAngle + Math.PI / 2;
              }
              if (mode === 'rise') pl.hold('rise');
              else pl.hold('dive', ...turn);
              return;
            }
            pl.hold('dive', ...(v.threat === 'pocket' ? (['forward'] as const) : []), ...(v.threat !== 'sculpin' ? turn : []));
          });
          if (at < 0) continue;
          if (mode === 'rise') {
            n++;
            if (pl.saw('egg.emerge') && w.status !== 'dead') out++;
          } else if (w.status === 'dead') waitedDead++;
        }
        await breathe();
      }
    }
    expect(n).toBeGreaterThan(15);
    expect(out).toBe(n);
    expect(waitedDead).toBeGreaterThan(n / 2);
  });

  it('between the nest\'s dangers the Field guide box says what to do meanwhile instead of vanishing (it was gone about 20 s)', () => {
    const w = eggWorld(3, true);
    let st = freshGuideState('');
    const p = new Player(w);
    let hidden = 0;
    let waiting = 0;
    let frames = 0;
    for (let i = 0; i < 200 * SEC && w.status === 'playing' && w.stageId === 'egg'; i++) {
      const v = alevinView(w)!;
      const up = wrapAngle(v.currentAngle + Math.PI - w.body.yaw);
      p.hold('dive', ...(v.threat === 'pocket' ? (['forward'] as const) : []), ...(v.ready ? (['rise'] as const) : []), ...(v.threat !== 'sculpin' && Math.abs(up) > 0.15 ? [up > 0 ? ('right' as const) : ('left' as const)] : []));
      w.step(p.intent());
      st = countGuideEvents(st, w.drainEvents());
      const snap = guideSnapshot(w);
      st = advanceGuide(st, snap, 1 / SEC);
      const pr = guidePrompt(st, snap);
      frames++;
      if (!pr) hidden++;
      else if (pr.waiting) {
        waiting++;
        expect(pr.text).toMatch(/Keep facing upstream/);
      }
    }
    expect(waiting).toBeGreaterThan(SEC * 3);
    // Hidden only for a moment while a step hands over (before, the box was hidden for every wait).
    expect(hidden / frames).toBeLessThan(0.02);
  });

  it('in the silt the chip keeps one way to go while the alevin crawls between two stones (it said higher, lower, then no way at all)', async () => {
    let swapsBefore = 0;
    let swapsAfter = 0;
    let silted = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const w = eggWorld(seed, true);
      const p = new Player(w);
      let last = '';
      let lastOld = '';
      p.until(() => w.stageId !== 'egg' || w.status !== 'playing', 200, () => {
        const v = alevinView(w)!;
        const up = wrapAngle(v.currentAngle + Math.PI - w.body.yaw);
        if (v.threat === 'silt' && v.silt.level > 0.3) {
          // Crawling about among the stones, now and then rising or sinking (the playtest's slow search for the stream).
          const ph = Math.floor(w.stageTime * 1.5) % 4;
          p.hold('forward', ph === 0 ? 'left' : ph === 2 ? 'right' : 'forward', ...(ph === 1 ? (['rise'] as const) : ph === 3 ? (['dive'] as const) : []));
          const id = siltChipId(w);
          // The old rule: the nearest stone's gap each frame, no hold.
          let best = Infinity;
          let oldId = '';
          for (const s of v.stones) {
            const dx = w.body.pos.x - s.x;
            const dz = w.body.pos.z - s.z;
            const dd = Math.hypot(dx, dz) || 1e-6;
            const out = s.r + w.p.get('alevin.gapWidth') * 0.4;
            const dist = Math.hypot(s.x + (dx / dd) * out - w.body.pos.x, (s.gap - v.height) * 0.5, s.z + (dz / dd) * out - w.body.pos.z);
            if (dist < best) {
              best = dist;
              const dh = s.gap - v.height;
              oldId = dh > 0.18 ? 'egg.cue.stillHigher' : dh < -0.18 ? 'egg.cue.stillLower' : 'egg.cue.still';
            }
          }
          if (v.flowHere >= 0.5) oldId = 'egg.cue.stream';
          silted++;
          const way = (x: string) => (x === 'egg.cue.stillHigher' ? 1 : x === 'egg.cue.stillLower' ? -1 : 0);
          if (way(last) && way(id) && way(last) !== way(id)) swapsAfter++;
          if (way(lastOld) && way(oldId) && way(lastOld) !== way(oldId)) swapsBefore++;
          last = id;
          lastOld = oldId;
        } else p.hold('dive', ...(v.threat === 'pocket' ? (['forward'] as const) : []), ...(v.ready ? (['rise'] as const) : []), ...(v.threat !== 'sculpin' && Math.abs(up) > 0.15 ? [up > 0 ? ('right' as const) : ('left' as const)] : []));
      });
      await breathe();
    }
    console.log(`silt chip: higher/lower swaps, old rule ${swapsBefore}, now ${swapsAfter}, over ${silted} frames`);
    expect(silted).toBeGreaterThan(SEC * 10);
    expect(swapsAfter).toBeLessThan(swapsBefore);
    // With no way up or down to give, the chip still says what to do.
    expect(CAPTIONS['egg.cue.still']).toMatch(/\{key:forward\}/);
  });
});

describe('1b. the edge arrow glyph points one way', () => {
  // AI playtests 8 (docs/aiplay/fixes-marks8.md): the narrow triangle this round made still read backwards at 10-14 px
  // without an outline (its wide base was taken for the head), so it is now an arrow with a shaft, outlined dark
  // (hudView.ts ARROW_PATH); tests/unit/aifixMarks8.test.ts checks its shape. Here: every style draws it taller than wide.
  it('the arrow is drawn taller than wide in every style (one end is plainly the point)', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(new URL('../../src/ui/styles.css', import.meta.url), 'utf8');
    for (const sel of ['.threat .arrow {', '.threat.food .arrow {', '.threat.sighting .arrow {', ":root[data-threats='contrast'] .threat .arrow {"]) {
      const rule = css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)));
      expect(rule, sel).toBeTruthy();
      const wide = Number(rule.match(/width: ([\d.]+)px/)![1]);
      const tall = Number(rule.match(/height: ([\d.]+)px/)![1]);
      expect(tall / wide, sel).toBeGreaterThanOrEqual(1.4);
    }
  });
});

