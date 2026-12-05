/**
 * Design audit (docs/design-audit.md): promises in docs/DESIGN.md and docs/STAGES.md that the game had fallen
 * short of, checked here, and the brief's numbers that come straight from params.json.
 */
import { describe, expect, it } from 'vitest';
import { REPORT_RECENT, runReport } from '../../src/app/runReport';
import type { LifeLine } from '../../src/app/messages';
import paramFile from '../../src/data/params.json';
import { readFileSync } from 'node:fs';

const line = (n: number): LifeLine => ({ id: `cap.${n}`, stage: 'fry', text: `Line ${n}`, how: 'shown' });

describe('run report (DESIGN.md, Playtest tools: the feedback button)', () => {
  const base = {
    build: 'production',
    fps: 59.6,
    drawCalls: 42,
    graphics: 'Auto: Medium',
    run: { stage: 'fry', fish: { name: 'Alder', z: { size: 0.2 } } },
    generation: 3,
    settings: { gore: 'documentary', gameSpeed: 0.75, documentaryView: true },
    lines: [] as LifeLine[],
    deaths: [{ name: 'Silt', stage: 'egg', cause: 'scour' }],
  };

  it('carries the stage, traits, settings, siblings lost and recent events', () => {
    const r = JSON.parse(runReport({ ...base, lines: [line(1), { ...line(2), how: 'missed' }] }));
    expect(r.fps).toBe(60);
    expect(r.run.stage).toBe('fry');
    expect(r.run.fish.z.size).toBe(0.2);
    expect(r.settings).toEqual(base.settings);
    expect(r.siblingsLost).toEqual([{ name: 'Silt', stage: 'egg', cause: 'scour' }]);
    expect(r.recent).toEqual([
      { stage: 'fry', id: 'cap.1', how: 'shown' },
      { stage: 'fry', id: 'cap.2', how: 'missed' },
    ]);
  });

  it('keeps only the latest lines, oldest first', () => {
    const lines = Array.from({ length: REPORT_RECENT + 7 }, (_, n) => line(n));
    const r = JSON.parse(runReport({ ...base, lines }));
    expect(r.recent).toHaveLength(REPORT_RECENT);
    expect(r.recent[0].id).toBe('cap.7');
    expect(r.recent.at(-1).id).toBe(`cap.${REPORT_RECENT + 6}`);
  });

  it('works with no world yet (title screen)', () => {
    const r = JSON.parse(runReport({ ...base, run: undefined, generation: undefined, deaths: [] }));
    expect(r.run).toBeUndefined();
    expect(r.recent).toEqual([]);
  });
});

describe('the brief and the stage tables quote params.json', () => {
  const params = new Map((paramFile as { params: { id: string; value: number }[] }).params.map((e) => [e.id, e.value]));
  const design = readFileSync(new URL('../../docs/DESIGN.md', import.meta.url), 'utf8');
  const stages = readFileSync(new URL('../../docs/STAGES.md', import.meta.url), 'utf8');
  const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

  it('brood sizes: siblings plus the fish', () => {
    const fg = params.get('lineage.siblings.fieldGuide')!;
    const wild = params.get('lineage.siblings.wild')!;
    expect(design).toContain(`${fg + 1} lives on Field guide and ${wild + 1} on Wild`);
    expect(stages).toContain(`"Field guide" mode gives ${words[fg]} siblings and "Wild" gives ${words[wild]}`);
  });

  it('the smolt school and the spawning season cap', () => {
    expect(stages).toContain(`school of ${params.get('smolt.schoolSize')} smolts`);
    expect(stages).toContain(`${params.get('spawn.duration')} s cap`);
  });

  it('habitat jack base rates', () => {
    for (const h of ['creek', 'river', 'beach']) expect(stages).toContain(`${+(params.get(`genetics.jackBaseRate.${h}`)! * 100).toFixed(1)}%`);
  });
});
