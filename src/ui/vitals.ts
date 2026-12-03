/**
 * The always-visible minimal HUD and the screen-space threat cues.
 *
 * - `Vitals`: energy (yolk for the alevin) and, on the return, fat (strength on the spawning grounds) as two thin
 *   rings in a fixed corner (in the lake a third, the spawning colours coming on), with an early fat warning from the recent rate of burn; on the return a water
 *   temperature chip that shows only when the water is near the heat-stress threshold. Written through HudView,
 *   so the DOM changes only when what is shown changes. The H details panel keeps the rest.
 * - `threatMarkers`: labelled rings and edge arrows for the default view.
 * - `edgeShadow`: Documentary view's cue for a threat off screen, a soft darkening at that edge.
 *
 * Tuning: hudConfig.ts.
 */
import type { World } from '../sim/world';
import type { ActiveThreat } from '../render/threats';
import { threatFocus } from '../render/threats';
import type { HudView, ThreatMarker, VitalRing } from './hudView';
import { alevinView } from '../sim/stages/egg';
import { fallsView } from '../sim/stages/falls';
import { lakeView } from '../sim/stages/returnLake';
import { returnWaterView } from '../sim/stages/returnWater';
import { dryView } from '../sim/challenges/dryRun';
import { smoltView } from '../sim/stages/smolt';
import { spawnState } from '../sim/stages/spawn';
import { EDGE_SHADOW, MARKER_EDGE, VITALS } from './hudConfig';

type Project = (x: number, y: number, z: number) => { x: number; y: number; behind: boolean };

export type FatLevel = 'ok' | 'low' | 'critical';

/** Watches the fat store and says how soon it would run out at the recent rate of burn. */
export class FatWatch {
  private last = NaN;
  private rate = 0;
  private watched = 0;

  reset(): void {
    this.last = NaN;
    this.rate = 0;
    this.watched = 0;
  }

  /** Feed the fat level each frame; returns seconds left at the recent burn (Infinity if not burning). */
  update(fat: number, dt: number): number {
    if (dt > 0 && Number.isFinite(this.last)) {
      const burn = Math.max(0, (this.last - fat) / dt);
      this.rate += (burn - this.rate) * (1 - Math.exp(-VITALS.burn.rateFollow * dt));
      this.watched += dt;
    }
    this.last = fat;
    return this.secondsLeft(fat);
  }

  secondsLeft(fat: number): number {
    if (this.watched < VITALS.burn.minWatch || this.rate <= 1e-6) return Infinity;
    return fat / this.rate;
  }
}

/** How worried the fat ring should look, from the level and the time left at the recent burn. */
export function fatLevel(fat: number, secondsLeft: number): FatLevel {
  const b = VITALS.burn;
  if (fat < VITALS.fat.critical || secondsLeft < b.criticalSeconds) return 'critical';
  if (fat < VITALS.fat.low || secondsLeft < b.warnSeconds) return 'low';
  return 'ok';
}

export function energyLevel(v: number): FatLevel {
  return v < VITALS.energy.critical ? 'critical' : v < VITALS.energy.low ? 'low' : 'ok';
}

/** The estuary's water chip: brackish or salt water, and whether the fish is ready for it ('' upstream). */
export function estuaryChip(w: World): string {
  const v = smoltView(w);
  if (!v || v.estuary < VITALS.salt.chipFrom) return '';
  if (v.over > w.p.get('estuary.stressShown')) return 'salt water: not ready';
  if (v.salinity >= VITALS.salt.seaAbove) return 'salt water';
  if (v.salinity >= w.p.get('estuary.brackishMin')) return 'brackish water';
  return 'fresh water';
}

/** The water chip's text, or '' when the water is comfortable (the return's heat, the estuary's salt). */
export function waterChip(w: World): string {
  if (w.stageId === 'smolt') return estuaryChip(w);
  if (w.challenge) return dryChip(w);
  const v = returnWaterView(w);
  if (!v) return '';
  const stressT = w.p.get('return.water.stressTemp');
  const shown = v.temp >= stressT - VITALS.water.showBelow || v.stress > VITALS.water.stressShown || v.oxygen < w.p.get('return.water.o2Low');
  if (!shown) return '';
  const hot = v.temp >= stressT ? ' · warm' : '';
  return `water ${Math.round(v.temp)}°C${hot}`;
}

/**
 * "Running dry": the water level as a ring (full at full water), labelled by whether it is falling or rising,
 * plus the stranded countdown and heat stress when they matter (challenges/dryRun.ts).
 */
export function dryRings(w: World): VitalRing[] {
  const v = dryView(w);
  if (!v) return [];
  const D = VITALS.dry;
  const falling = v.trend < -D.trendShown;
  const rising = v.trend > D.trendShown;
  const level = 1 + v.level / D.range;
  const out: VitalRing[] = [
    { name: falling ? 'water ↓' : rising ? 'water ↑' : 'water', value: Math.max(0, Math.min(1, level)), level: v.stranded ? 'critical' : falling || v.phase === 'warn' ? 'low' : rising ? 'ready' : 'ok' },
  ];
  if (v.stranded) out.push({ name: 'stranded', value: Math.max(0, v.strandLeft), level: 'critical' });
  if (v.heat > D.heatShown) out.push({ name: 'heat', value: v.heat, level: v.heat > 0.6 ? 'critical' : 'low' });
  return out;
}

/** The challenge's water chip: what the pumps are doing, and the water's warmth when it matters. */
export function dryChip(w: World): string {
  const v = dryView(w);
  if (!v) return '';
  const pumps = v.phase === 'warn' ? 'pumps starting' : v.phase === 'fall' || v.phase === 'hold' ? 'pumps drawing' : v.phase === 'recover' ? 'pumps easing' : '';
  const warm = v.temp >= w.p.get('dry.stressTemp') - VITALS.water.showBelow ? `water ${Math.round(v.temp)}°C` : '';
  return [pumps, warm].filter(Boolean).join(' · ');
}

export class Vitals {
  private fat = new FatWatch();
  private stageKey = '';
  private o2Shown = false;
  private leapLast: number | null = null;
  private leapAge = 0;

  update(hud: HudView, w: World, dt: number, playing: boolean): void {
    const key = `${w.fish.id}|${w.stageIndex}`;
    if (key !== this.stageKey) {
      this.stageKey = key;
      this.fat.reset();
      this.o2Shown = false;
      this.leapLast = null;
    }
    const rings: VitalRing[] = [];
    const alevin = alevinView(w);
    if (alevin) {
      rings.push({ name: 'yolk', value: w.progress.yolk, level: energyLevel(w.progress.yolk) });
      // The water around the alevin while it is short of oxygen or still recovering (eggThreats.ts): oxygen, and strength.
      const lowest = Math.min(alevin.o2, alevin.vigour);
      this.o2Shown = this.o2Shown ? lowest < VITALS.oxygen.hideAbove : lowest < VITALS.oxygen.showBelow;
      if (this.o2Shown) {
        rings.push({ name: 'oxygen', value: alevin.o2, level: alevin.o2 < w.p.get('alevin.o2Low') ? 'critical' : alevin.o2 < VITALS.oxygen.low ? 'low' : 'ok' });
        rings.push({ name: 'strength', value: alevin.vigour, level: energyLevel(alevin.vigour) });
      }
    }
    else rings.push({ name: 'energy', value: w.body.energy, level: energyLevel(w.body.energy) });
    if (w.stageId === 'return') {
      const fat = w.progress.fat;
      const left = this.fat.update(fat, playing ? dt : 0);
      rings.push({ name: 'fat', value: fat, level: fatLevel(fat, left) });
      // In the lake: how far the spawning colours have come on (full when ready to go home).
      const lake = lakeView(w);
      // It glows while the fish rests deep and still and the time goes faster (pacing stream, returnLake.ts restRate).
      if (lake?.entered) rings.push({ name: 'colours', value: lake.ripe, level: lake.rest > 0.5 && lake.ripe < 1 ? 'ready' : 'ok' });
      // In the plunge pool below the falls: how good a leap from here, at this speed, would be (full: enough to clear).
      // In the air the reading stops: keep the ring for a moment at its last value, so it doesn't blink out and back.
      let power = fallsView(w)?.leapPower ?? null;
      if (power !== null) {
        this.leapLast = power;
        this.leapAge = 0;
      } else if (this.leapLast !== null && (this.leapAge += playing ? dt : 0) < VITALS.leap.linger) power = this.leapLast;
      else this.leapLast = null;
      if (power !== null) rings.push({ name: 'leap', value: power, level: power >= 1 ? 'ready' : 'ok' });
    }
    // The smolt run's last stretch: readiness for salt water, from the river mouth on.
    const sv = smoltView(w);
    if (sv && sv.estuary >= VITALS.salt.ringFrom) {
      const level = sv.over > w.p.get('estuary.stressShown') ? 'critical' : sv.ready < sv.readyDone ? 'low' : 'ok';
      rings.push({ name: 'salt ready', value: sv.ready / sv.readyDone, level });
    }
    if (w.challenge) rings.push(...dryRings(w));
    const s = spawnState(w);
    if (s) rings.push({ name: 'strength', value: s.vigour, level: energyLevel(s.vigour) });
    hud.rings('hud-vitals', rings);
    const chip = waterChip(w);
    hud.text('hud-water', chip);
    hud.hidden('hud-water', chip === '');
  }
}

/** Screen position of a world point, clamped to the edge (with an arrow) when off screen. */
function place(project: Project, px: number, py: number, pz: number): { x: number; y: number; off: boolean; angle: number } {
  return placeOnScreen(project(px, py, pz));
}

/**
 * A projected point's marker position: on the point if on screen, else pinned to a box inside the edge
 * (`MARKER_EDGE`: clear of the captions and key hints at the bottom), pointing at it.
 */
export function placeOnScreen(s: { x: number; y: number; behind: boolean }): { x: number; y: number; off: boolean; angle: number } {
  let x = s.x;
  let y = s.y;
  if (s.behind) {
    x = 1 - x;
    y = 1 - y;
  }
  const off = s.behind || x < 0.04 || x > 0.96 || y < 0.06 || y > 0.94;
  const dx = x - 0.5;
  const dy = y - 0.5;
  if (off) {
    const half = dy < 0 ? MARKER_EDGE.top : MARKER_EDGE.bottom;
    const k = Math.min(MARKER_EDGE.side / Math.max(Math.abs(dx), 1e-3), half / Math.max(Math.abs(dy), 1e-3));
    x = 0.5 + dx * k;
    y = 0.5 + dy * k;
  }
  return { x, y, off, angle: Math.atan2(dy, dx) };
}

/** The default view's markers: a labelled ring on each threat, an arrow at the edge for ones off screen. */
export function threatMarkers(list: readonly ActiveThreat[], project: Project): ThreatMarker[] {
  return spreadEdgeMarkers(list.slice(0, 8).map((t) => ({ ...place(project, t.marker.x, t.marker.y, t.marker.z), label: t.label, hot: t.hot, opening: t.opening })));
}

/**
 * Edge arrows pinned to the same stretch of edge are spread apart (fresh look: two "RIVAL" arrows sat on top of
 * each other, labels overlapping): each one too close to an earlier one steps along the edge by `MARKER_EDGE.gap`.
 */
export function spreadEdgeMarkers<T extends { x: number; y: number; off: boolean }>(ms: T[]): T[] {
  const placed: T[] = [];
  const g = MARKER_EDGE.gap;
  const clash = (x: number, y: number) => placed.some((p) => p.off && Math.abs(p.x - x) < g && Math.abs(p.y - y) < g);
  for (const m of ms) {
    // Rings on screen stay on their threats; a second ring with the same label right beside one drops its label.
    if (!m.off && 'label' in m && placed.some((p) => !p.off && (p as { label?: string }).label === (m as { label?: string }).label && Math.abs(p.x - m.x) < g && Math.abs(p.y - m.y) < g / 2)) {
      (m as { label?: string }).label = '';
    }
    if (m.off && clash(m.x, m.y)) {
      const side = Math.abs(m.x - 0.5) >= MARKER_EDGE.side - 1e-6; // on a side edge: step along it, up or down
      const [x0, y0] = [m.x, m.y];
      for (const k of [1, -1, 2, -2, 3, -3, 4, -4]) {
        const x = side ? x0 : Math.min(0.5 + MARKER_EDGE.side, Math.max(0.5 - MARKER_EDGE.side, x0 + k * g));
        const y = side ? Math.min(0.5 + MARKER_EDGE.bottom, Math.max(0.5 - MARKER_EDGE.top, y0 + k * g)) : y0;
        if (!clash(x, y)) {
          m.x = x;
          m.y = y;
          break;
        }
      }
    }
    placed.push(m);
  }
  return ms;
}

/** Documentary view: a soft shadow at the screen edge toward the most pressing threat, only while it is off screen. */
export function edgeShadow(list: readonly ActiveThreat[], fish: { x: number; y: number; z: number }, project: Project): { angle: number; strength: number } | null {
  const f = threatFocus(list, fish);
  if (!f) return null;
  const p = place(project, f.threat.at.x, f.threat.at.y, f.threat.at.z);
  if (!p.off) return null;
  return { angle: p.angle, strength: f.threat.hot ? EDGE_SHADOW.hot : EDGE_SHADOW.warn };
}
