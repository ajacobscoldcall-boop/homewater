/**
 * window.__hw: a handle for automated tests and playtesting.
 * Reads state and drives the game without the mouse.
 */
import type { App } from '../app/App';
import { dryView, type DryView } from '../sim/challenges/dryRun';
import { returnWaterView, seeps, type ReturnWaterView, type Seep } from '../sim/stages/returnWater';
import { LOOK_TUNE, setLookSetting, type LookSetting } from '../render/look/look';
import { quality } from '../render/quality';
import { forceFishShadows } from '../render/shadowSwitch';

export interface DebugHandle {
  app: App;
  state(): Record<string, unknown> | null;
  step(n: number): void;
  completeStage(): void;
  click(selector: string): boolean;
  screenText(): string;
  /** The return's water at the fish, and its spring seeps (empty off the return). */
  water(): { at: ReturnWaterView | null; seeps: Seep[] };
  /** The "Running dry" challenge's water and fish (null outside it). */
  dry(): DryView | null;
  /** Switch the look (as Settings, Graphics, Look does, without saving it): the stage rebuilds on the next frame. */
  look(s: LookSetting): void;
  /** Measuring only (scripts/look-cost.mjs): replace the look's tuning overrides (look.ts, LOOK_TUNE) and rebuild. */
  lookTune(t: Record<string, unknown>): void;
  /** Measuring and before-and-after shots: fish shadows on the bed off (false), on (true) or as the preset has them (null). */
  fishShadows(on: boolean | null): void;
}

declare global {
  interface Window {
    __hw?: DebugHandle;
  }
}

export function installDebugHandle(app: App): void {
  window.__hw = {
    app,
    state: () => (app.world ? { mode: app.mode, ...app.world.summary() } : null),
    step: (n) => app.stepSim(n),
    completeStage: () => {
      app.world?.debugComplete();
      app.stepSim(0);
    },
    click: (selector) => {
      const el = document.querySelector<HTMLElement>(selector);
      if (!el) return false;
      el.click();
      return true;
    },
    screenText: () => document.getElementById('screen')?.innerText ?? '',
    dry: () => (app.world ? dryView(app.world) : null),
    water: () => ({ at: app.world ? returnWaterView(app.world) : null, seeps: app.world ? seeps(app.world) : [] }),
    look: (s) => {
      setLookSetting(s);
      app.renderer.applyQuality(quality, true);
    },
    lookTune: (t) => {
      for (const k of Object.keys(LOOK_TUNE)) delete LOOK_TUNE[k];
      Object.assign(LOOK_TUNE, t);
      app.renderer.applyQuality(quality, true);
    },
    fishShadows: (on) => forceFishShadows(on),
  };
}
