import { describe, expect, it } from 'vitest';
import { layoutLifeMap, type MapInput } from '../../src/ui/lifeMap';
import { scoreSum } from '../../src/ui/lineageView';
import { Params } from '../../src/sim/params';
import paramFile from '../../src/data/params.json';
import type { ParamFile } from '../../src/sim/params';
import type { Lineage } from '../../src/sim/lineage';
import { returnLayout } from '../../src/sim/stages/return';
import { isRefuge, seeps, stepWater, waterAt } from '../../src/sim/stages/returnWater';
import { newWorld } from './helpers';
import captionsFile from '../../src/data/captions.json';
import { captionTier, SUPERSEDES } from '../../src/app/captionConfig';
import { CaptionQueue, type CaptionItem, type QueueEvent } from '../../src/app/captionQueue';

const CAPTIONS = (captionsFile as unknown as { captions: Record<string, string> }).captions;
const item = (id: string, at: number): CaptionItem => ({ id, vars: {}, tier: captionTier(id), text: CAPTIONS[id] ?? id, at });
const shown = (evs: QueueEvent[]) => evs.filter((e) => e.type === 'show').map((e) => e.item.id);

// Bug hunt 7 (docs/bughunt7.md). Each test would have caught its finding.

describe('bug hunt 7', () => {
  it('the lineage score says each spawn is measured against an average fish of its own sex (finding 1)', () => {
    const p = new Params(paramFile as ParamFile, 'wild');
    const rec = (sex: 'F' | 'M', f: number) => ({ spawned: true, sex, result: { eggs: 2000, young: 300, relativeFitness: f } });
    const l = { records: [rec('M', 1), rec('F', 0.5)] } as unknown as Lineage;
    const text = scoreSum(p, l);
    expect(text).toContain('against an average fish of its sex');
    expect(text).not.toContain('average spawner');
    // 2 spawns × 100 + (1 + 0.5) × 100.
    expect(text).toContain('(200)');
    expect(text).toContain('(150)');
  });

  it("the life map says a male's eggs were fertilized, a female's laid (finding 2)", () => {
    const base: MapInput = { habitat: 'creek', sex: 'M', isJack: false, oceanYears: 2, lakeYears: 1, stage: 'spawn', state: 'spawned', deaths: [], eggs: 2100 };
    const label = (m: MapInput) => layoutLifeMap(m).marks.find((k) => k.kind === 'event' && k.stage === 'spawn')?.label;
    expect(label(base)).toBe('Spawned: 2,100 eggs fertilized');
    expect(label({ ...base, sex: 'F', eggs: 3815 })).toBe('Spawned: 3,815 eggs');
    expect(label({ ...base, eggs: 0 })).toBe('Spawned');
  });

  it('no "cool pool" line at sea before the coast in a warm year; it comes in the river (finding 3)', () => {
    const { w } = newWorld({ seed: 7 });
    Object.assign(w.conditions, { flow: 0.75, temperature: 1.25 });
    w.debugJumpTo(4);
    const L = returnLayout(w)!;
    const lines = () => w.drainEvents().filter((e) => e.type === 'caption').map((e) => e.key);
    lines();
    // At sea the water is cool, as the refuge test reads it, but there is no pool there.
    w.body.pos.x = L.coast - 20;
    w.body.pos.y = -3;
    expect(isRefuge(w, waterAt(w, w.body.pos))).toBe(true);
    for (let i = 0; i < 60; i++) stepWater(w, 1 / 60, true);
    const atSea = lines();
    expect(atSea).not.toContain('return.coolPool');
    expect(atSea).not.toContain('return.coolSeep');
    // In a seep up the river the line still comes (and only once).
    const s = seeps(w).find((x) => x.x > L.coast)!;
    w.body.pos = { x: s.x, y: w.arena.floor(s.x, s.z) + 0.3, z: s.z };
    for (let i = 0; i < 60; i++) stepWater(w, 1 / 60, true);
    const said = lines();
    expect(said.filter((k) => k === 'return.coolSeep' || k === 'return.coolPool')).toHaveLength(1);
  });

  it('once the eggs are laid, "you will spawn with the winner" and waiting for a male are dropped, even when the guide says the next step (finding 4)', () => {
    // Field guide: "Cover the eggs" is the guide's own step, so the line never reaches the queue; it still supersedes.
    const q = new CaptionQueue();
    q.push(item('spawn.rivalFemale', 0), 0);
    q.push(item('spawn.femaleChoice', 200), 200);
    q.push(item('spawn.waitMale', 300), 300);
    expect(shown(q.tick(300))).toEqual(['spawn.rivalFemale']);
    q.supersede('spawn.bury', 2000);
    const later: string[] = [];
    for (let t = 2000; t < 30_000; t += 250) later.push(...shown(q.tick(t)));
    expect(later).not.toContain('spawn.femaleChoice');
    expect(later).not.toContain('spawn.waitMale');
    // One on screen is cut.
    const q2 = new CaptionQueue();
    q2.push(item('spawn.femaleChoice', 0), 0);
    expect(shown(q2.tick(0))).toEqual(['spawn.femaleChoice']);
    q2.supersede('spawn.femaleSpawned', 500);
    expect(q2.tick(500).some((e) => e.type === 'hide' && e.item.id === 'spawn.femaleChoice')).toBe(true);
    for (const id of ['spawn.femaleSpawned', 'spawn.bury', 'spawn.maleSpawned', 'spawn.maleSpawnedAgain']) expect(SUPERSEDES[id]?.length, id).toBeGreaterThan(0);
  });
});
