/**
 * The ?debug=1 panel's run report: the "feedback button" of docs/DESIGN.md (Playtest tools), which copies a
 * summary of the current run to paste when reporting an issue: the stage, the fish's traits, the settings and
 * the recent events. Before the design audit it had the stage and traits but no settings and no events.
 * Pure (no DOM), so it is unit tested; debugPanel.ts gathers the input.
 */
import type { LifeLine } from './messages';

/** How many of the latest lines of this life (captions shown, guide steps, lines that waited too long) the report keeps. */
export const REPORT_RECENT = 15;

export interface RunReportInput {
  build: string;
  fps: number;
  drawCalls: number;
  /** e.g. "Auto: Medium". */
  graphics: string;
  /** World.summary(): stage, stage time, status, the fish and its traits, the year, siblings left. */
  run: Record<string, unknown> | undefined;
  generation: number | undefined;
  /** The player's settings that change how the game plays or looks (gore, sound, readability, gameplay). */
  settings: Record<string, unknown>;
  /** This life's lines so far (Messages.log), oldest first. */
  lines: readonly LifeLine[];
  /** Siblings lost so far in this life. */
  deaths: readonly { name: string; stage: string; cause: string; where?: string }[];
}

/** The report as pretty-printed JSON, ready for the clipboard. */
export function runReport(i: RunReportInput): string {
  const recent = i.lines.slice(-REPORT_RECENT).map((l) => ({ stage: l.stage, id: l.id, how: l.how }));
  return JSON.stringify(
    {
      build: i.build,
      fps: Math.round(i.fps),
      drawCalls: i.drawCalls,
      graphics: i.graphics,
      generation: i.generation,
      run: i.run,
      settings: i.settings,
      siblingsLost: i.deaths.map((d) => ({ ...d })),
      recent,
    },
    null,
    2,
  );
}
