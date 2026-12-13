/**
 * AI Wild playtest 5 (docs/aiplay/wildgamer5.md; write-up docs/aiplay/fixes-nets-coast5.md): the nets and the coast.
 *
 * 1. In the low chase view a quarter-second tap of A or D swung the GAP ring across the screen. The camera's line-up
 *    and the ring's projection were not the cause: a tap turns the fish 15-30 degrees (more when a slow frame holds the
 *    key), the view shows that faithfully, and on top of it the gap pointer moved the ring to the line's other gap and
 *    back as the tap swung the fish's way across the line. The pointer now switches only once the way has pointed at
 *    the other gap for NET_GAP.switchHold, and the ring says "gap · on course" while the fish is heading through, so a
 *    player keeps straight instead of tapping on.
 * 2. Past the nets a stray adult spent about 120 turns among the river mouths with long stretches of no mark at all.
 *    Among the mouths (past where the track is shown) the home river's mouth is now marked after a few seconds (soonest
 *    for a faint scent), with the way back out of a wrong river first (coastWay.ts CoastWay).
 */
import { describe, expect, it } from 'vitest';
import captionsFile from '../../src/data/captions.json';
import claimsFile from '../../src/data/claims.json';
import { captionTier, SUPERSEDES } from '../../src/app/captionConfig';
import { NetGapPointer, type NetLines } from '../../src/ui/markerLayout';
import { NET_GAP } from '../../src/ui/hudConfig';
import { NET_GAP_ON_COURSE, returnMarkers } from '../../src/ui/vitals';
import { amongMouths, COAST_LABELS, COAST_WAY, coastLostAfter, CoastWay, coastWayMark, homeMouthPoint, inWrongRiver } from '../../src/ui/coastWay';
import { returnLayout } from '../../src/sim/stages/return';
import { stuckTurnSide } from '../../src/ui/wayCues';
import { foundLineage } from '../../src/sim/lineage';
import { World } from '../../src/sim/world';
import { breathe, params } from './helpers';
import { tapRun } from './netsTapper';
import { coastRun } from './coastScreen';
import type { NetYear } from './netsScreen';

const CAPTIONS = (captionsFile as { captions: Record<string, string> }).captions;
const CLAIMS = (claimsFile as { captions: Record<string, { tag: string }> }).captions;
const DT = 1 / 60;

// ---------------------------------------------------------------- 1. the nets

describe('1. the GAP ring under short taps', () => {
  const gaps = [
    { x: 40, z: -6, radius: 1.8 },
    { x: 40, z: 8, radius: 1.8 },
  ];
  const at = (z: number, gap: boolean, yaw?: number): NetLines => ({
    fish: { x: 28, y: -3, z: 0 },
    lines: [40],
    gaps,
    ahead: { at: { x: 40, y: -3, z }, dist: 12, gap },
    range: 20,
    ...(yaw === undefined ? {} : { yaw }),
  });

  it('a tap that swings the fish\'s way toward the other gap for a quarter of a second leaves the ring where it is', () => {
    const p = new NetGapPointer();
    expect(p.step(at(-5, true), DT).gap!.z).toBe(-6);
    // A 0.25 s swing of the way across the line to the other gap, then back.
    for (let t = 0; t < 0.25; t += DT) expect(p.step(at(9, true), DT).gap!.z).toBe(-6);
    for (let t = 0; t < 0.5; t += DT) expect(p.step(at(-4, false), DT).gap!.z).toBe(-6);
    // The old pointer jumped there at once, and back.
    const old = new NetGapPointer({ ...NET_GAP, switchHold: 0 });
    old.step(at(-5, true), DT);
    expect(old.step(at(9, true), DT).gap!.z).toBe(8);
  });

  it('a real change of heading still moves it: the way held on the other gap for NET_GAP.switchHold', () => {
    const p = new NetGapPointer();
    p.step(at(-5, true), DT);
    let z = -6;
    let held = 0;
    while (z === -6 && held < 3) {
      z = p.step(at(9, true), DT).gap!.z;
      held += DT;
    }
    expect(z).toBe(8);
    expect(held).toBeGreaterThanOrEqual(NET_GAP.switchHold - DT);
    expect(held).toBeLessThan(NET_GAP.switchHold + 0.1);
  });

  it('"gap · on course" while the fish heads through the gap (its way and its nose), plain "gap" otherwise', () => {
    const project = (x: number, y: number, z: number) => ({ x: 640 + (z - 0) * 20, y: 360 - y, behind: x < 0 });
    const label = (n: NetLines) => {
      const r = new NetGapPointer().step(n, DT);
      return returnMarkers(null, r, project).find((m) => m.opening)?.label;
    };
    const toward = (z: number) => Math.atan2(z - 0, 40 - 28);
    expect(label(at(-5.5, true, toward(-6)))).toBe(NET_GAP_ON_COURSE);
    // Its way meets the gap but its nose already points at mesh (just after a tap): not yet.
    expect(label(at(-5.5, true, toward(2)))).toBe('gap');
    // Heading for the mesh: plain.
    expect(label(at(1, false, toward(1)))).toBe('gap');
  });

  it('proof: a player who taps toward the ring, as the playtester did, sees it jump to the other gap far less often and is caught less (Wild, big run and changing river)', async () => {
    const out: Record<string, { dead: number; switches: number; big: number; looks: number }> = {};
    for (const version of ['old', 'new'] as const) {
      const o = { dead: 0, switches: 0, big: 0, looks: 0 };
      for (const year of ['big', 'changing'] as NetYear[]) {
        for (const tap of [0.15, 0.25]) {
          for (let seed = 200; seed < 224; seed++) {
            const r = tapRun(seed, year, version === 'old' ? { tap, tune: { switchHold: 0 } } : { tap, readsOnCourse: true });
            if (r.dead) o.dead++;
            o.switches += r.switches;
            o.big += r.moves.filter((m) => m > 300).length;
            o.looks += r.moves.length;
            await breathe();
          }
        }
      }
      out[version] = o;
    }
    if (process.env.HW_DEBUG) console.log('tapper', JSON.stringify(out));
    expect(out.new!.switches).toBeLessThan(out.old!.switches / 4);
    expect(out.new!.dead).toBeLessThan(out.old!.dead);
  }, 300_000);
});

// ---------------------------------------------------------------- 2. the coast

/** A world at the return, the fish placed by the coast. */
function atCoast(o: { stray?: boolean; seed?: number } = {}) {
  const p = params('wild');
  const seed = o.seed ?? 5;
  const lineage = foundLineage(p, { preset: 'quick', sex: 'F', name: 'Test', difficulty: 'wild', seed });
  const w = new World(p, { fish: lineage.current, conditions: { flow: 1, temperature: 1, oceanCrowding: 1, runSize: 1 }, difficulty: 'wild', siblings: 0, seed, startStage: 0, ...(o.stray ? { strayAdult: true, firstLife: true } : {}) });
  if (!o.stray) w.debugJumpTo(4);
  for (const b of w.live('bear')) b.alive = false;
  return { w, lay: returnLayout(w)! };
}

const wrongOf = (home: number) => [-26, 0, 26].filter((m) => m !== home).sort((a, b) => Math.abs(a) - Math.abs(b))[0]!;

describe('2. lost among the river mouths, the way is marked', () => {
  it('a stray adult at the coastline beside a wrong mouth: nothing at first, the home river\'s mouth marked after COAST_WAY.after.weak s, out in front of it while the fish is off to its side', () => {
    const { w, lay } = atCoast({ stray: true });
    const wrong = wrongOf(lay.homeMouth);
    w.body.pos = { x: lay.coast - 1, y: -1.8, z: wrong };
    expect(amongMouths(w)).toBe(true);
    expect(coastLostAfter(w)).toBe(COAST_WAY.after.weak);
    expect(homeMouthPoint(w)).toBeNull();
    const cw = new CoastWay();
    let m = cw.step(w, DT);
    let t = DT;
    while (!m && t < 10) {
      m = cw.step(w, DT);
      t += DT;
    }
    expect(m).not.toBeNull();
    expect(t).toBeCloseTo(COAST_WAY.after.weak, 1);
    expect(m!.fresh).toBe(true);
    expect(m!.back).toBe(false);
    expect(m!.at.z).toBe(lay.homeMouth);
    // Off to the side of the mouth: out from the coastline in front of it, so the way runs along the shore.
    expect(m!.at.x).toBe(lay.coast - COAST_WAY.offshore);
    expect(cw.step(w, DT)!.fresh).toBe(false);
    // In front of the mouth: it stays, and points in.
    w.body.pos = { x: lay.coast - 1, y: -1.8, z: lay.homeMouth + 2 };
    expect(amongMouths(w)).toBe(false);
    expect(cw.step(w, DT)!.at.x).toBeGreaterThan(lay.coast);
    const project = () => ({ x: 640, y: 360, behind: false });
    expect(coastWayMark(cw.step(w, DT), project)?.label).toBe(COAST_LABELS.home);
  });

  it('up a wrong river: "back out", straight back down its channel to the sea', () => {
    const { w, lay } = atCoast({ stray: true });
    const wrong = wrongOf(lay.homeMouth);
    w.body.pos = { x: lay.coast + 12, y: -1.6, z: wrong + 1 };
    expect(inWrongRiver(w)).toBe(true);
    const cw = new CoastWay();
    let m = null;
    for (let t = 0; t < 4 && !m; t += DT) m = cw.step(w, DT);
    expect(m!.back).toBe(true);
    expect(m!.at).toMatchObject({ x: lay.coast - COAST_WAY.backOut, z: wrong + 1 });
    expect(coastWayMark(m, () => ({ x: 640, y: 360, behind: false }))?.label).toBe(COAST_LABELS.back);
  });

  it('a clear scent waits longer before the mark; nothing in the home river or out at sea where the track is shown', () => {
    const { w, lay } = atCoast();
    w.progress.imprint = 1;
    expect(coastLostAfter(w)).toBe(COAST_WAY.after.strong);
    const cw = new CoastWay();
    w.body.pos = { x: lay.coast - 6, y: -2, z: wrongOf(lay.homeMouth) };
    for (let t = 0; t < 20; t += 0.1) expect(cw.step(w, 0.1)).toBeNull();
    w.body.pos = { x: lay.coast + 4, y: -2, z: lay.homeMouth };
    expect(cw.step(w, 0.1)).toBeNull();
  });

  it('stuck against the bank by the mouths, the stuck chip names the turn toward the mark, not away from it', () => {
    const { w, lay } = atCoast({ stray: true });
    const wrong = wrongOf(lay.homeMouth);
    const toward = Math.sign(lay.homeMouth - wrong);
    // At the coastline past the wrong mouth, nosed into the bank, facing away from home along the shore.
    w.body.pos = { x: lay.coast, y: -1.8, z: wrong - toward * 3.2 };
    w.body.yaw = -toward * (Math.PI / 2 - 0.12);
    const cw = new CoastWay();
    let m = null;
    for (let t = 0; t < 4 && !m; t += DT) m = cw.step(w, DT);
    const want = Math.atan2(m!.at.z - w.body.pos.z, m!.at.x - w.body.pos.x);
    const turn = Math.sign(Math.atan2(Math.sin(want - w.body.yaw), Math.cos(want - w.body.yaw)));
    expect(stuckTurnSide(w, false, m!.at)).toBe(turn);
  });

  it('its line: said once, a "do" line, tagged a device, and it drops "the pull has faded"', () => {
    expect(CAPTIONS['return.mouthsLost']).toBeTruthy();
    expect(CAPTIONS['return.mouthsLost']!.length).toBeLessThanOrEqual(115);
    expect(captionTier('return.mouthsLost')).toBe('guide');
    expect(CLAIMS['return.mouthsLost']?.tag).toBe('device');
    expect(SUPERSEDES['return.mouthsLost']).toContain('return.lostTrack');
  });

  it('proof: a stray adult that follows only the screen, lost beside a wrong mouth on Wild, reaches the home river every time; before, 8 in 20 did not, some with no mark for up to two minutes', async () => {
    const res = { before: { home: 0, longest: 0 }, after: { home: 0, longest: 0 } };
    for (const version of ['before', 'after'] as const) {
      for (let seed = 1; seed <= 20; seed++) {
        const cw = new CoastWay();
        const r = coastRun(seed, 'wild', {
          stray: true,
          start: 'shore',
          wayMark: version === 'before' ? (w) => homeMouthPoint(w) : (w, dt) => cw.step(w, dt)?.at ?? null,
        });
        if (r.home) res[version].home++;
        res[version].longest = Math.max(res[version].longest, r.longestUnmarked);
        await breathe();
      }
    }
    if (process.env.HW_DEBUG) console.log('coast', JSON.stringify(res));
    expect(res.after.home).toBe(20);
    expect(res.after.longest).toBeLessThan(COAST_WAY.after.weak + 1);
    expect(res.before.home).toBeLessThan(17);
    expect(res.before.longest).toBeGreaterThan(60);
  }, 300_000);
});
