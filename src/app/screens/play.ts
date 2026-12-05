/**
 * Play: the HUD wiring while a stage is being played (who, objective, hint,
 * vignette, threat markers, detailed bars) and the near-miss hit cue.
 * The fixed-step loop itself is in App.frame.
 */
import { imprintOf } from '../../sim/imprint';
import { alevinView } from '../../sim/stages/egg';
import { fryGrowth } from '../../sim/stages/fry';
import { returnWaterView } from '../../sim/stages/returnWater';
import { smoltView } from '../../sim/stages/smolt';
import { oceanView } from '../../sim/stages/ocean';
import { oceanMapKey, oceanMapNodes } from '../../ui/oceanMapView';
import type { World } from '../../sim/world';
import { hudHint } from '../../ui/controls';
import { h } from '../../ui/dom';
import { HudView } from '../../ui/hudView';
import { caption, OBJECTIVES, sexSymbol, STAGE_TITLES } from '../../ui/text';
import { dryView } from '../../sim/challenges/dryRun';
import { VITALS } from '../../ui/hudConfig';
import { heatTollBar, waterBars } from '../../ui/waterHud';
import { groundsHeat } from '../../sim/stages/heatToll';
import type { App } from '../App';
import { activeThreats } from '../../render/threats';
import { access } from '../../ui/accessibility';
import { edgeShadow, threatMarkers, Vitals } from '../../ui/vitals';

/** Seconds the ocean map stays up after a time skip ends. */
const OCEAN_MAP_LINGER = 1.5;

export class PlayHud {
  /** HUD elements and the values last written to them (src/ui/hudView.ts). */
  private readonly hud = new HudView();
  private hitsHeard = 0;
  /** Stage time the current season at sea began (the map lingers a moment after a skip). */
  private seaSeasonAt = -Infinity;
  /** Always-visible minimal HUD (src/ui/vitals.ts): energy and fat rings, water temperature when it matters. */
  private readonly vitals = new Vitals();

  /** Feel pass: a near miss or a fresh mark (the renderer's wound tracker) gets a sound and a short edge flash; the camera shakes (cameraRig.ts). */
  feelHits(app: App, w: World): void {
    const hits = app.renderer.gore.tracker.hits;
    if (hits === this.hitsHeard) return;
    this.hitsHeard = hits;
    if (app.mode !== 'playing' || w.status !== 'playing') return;
    app.audio.nearMiss();
    app.messages.flash('hit');
  }

  /**
   * No world is drawn (the title, or a challenge left for it): the vignette, which lies outside the HUD, fades out
   * instead of staying at the last fish's weakness over the title (Running dry bug hunt).
   */
  clear(): void {
    this.hud.style('vignette', 'opacity', '0');
    this.hud.edgeShadow('edge-shadow', null);
  }

  update(app: App, w: World, frameDt: number): void {
    // Performance: HudView writes to the DOM only when something shown has changed.
    const hud = this.hud;
    const f = w.fish;
    const sibs = '◆'.repeat(Math.max(0, w.siblingsLeft));
    const who = w.challenge ? ' · Running dry' : ` · ${sexSymbol(f.sex)} · generation ${f.generation} · ${STAGE_TITLES[w.stageId]}`;
    const sibText = w.challenge ? (w.difficulty === 'wild' ? 'Wild' : 'Field guide') : `siblings ${sibs || 'none'}`;
    hud.children('hud-who', `${f.name}|${who}|${sibText}`, () => [h('b', {}, f.name), who, h('br'), sibText]);
    const guided = w.firstLife && app.lineage?.difficulty === 'fieldGuide';
    app.messages.guideFrame(w, frameDt, app.mode === 'playing' && w.status === 'playing' && app.guided(w), () => app.skipGuide());
    hud.text('hud-objective', w.challenge ? (app.hudDetailed ? (caption('card.dry.goal') ?? '') : '') : (guided && !app.guided(w)) || app.hudDetailed ? OBJECTIVES[w.stageId] : '');
    hud.text('hud-hint', app.mode === 'playing' ? hudHint(app.input.locked) : '');

    // Immersive state: the edges darken as the fish weakens.
    const alevin = alevinView(w);
    const fat = w.stageId === 'return' ? w.progress.fat : 1;
    const danger = alevin ? Math.max(alevin.exposure, alevin.drift) : 0;
    const weakness = Math.max(1 - w.body.energy, danger, 1 - fat * 2.2);
    // Rounded to hundredths: written (and its fade restarted) only when it visibly changes (overlay memory).
    hud.style('vignette', 'opacity', (Math.round(Math.max(0, Math.min(0.95, (weakness - 0.35) * 1.4)) * 100) / 100).toString());

    // Markers on threats that are warning or attacking; arrows at the edge for ones off screen (src/render/threats.ts).
    // In Documentary view, a shadow at the edge instead (src/ui/vitals.ts).
    const playing = app.mode === 'playing' && w.status === 'playing';
    const threats = playing ? activeThreats(w) : [];
    const project = (x: number, y: number, z: number) => app.renderer.project(x, y, z);
    hud.threats('threats', access().documentaryView ? [] : threatMarkers(threats, project, w.body.pos));
    hud.edgeShadow('edge-shadow', access().documentaryView ? edgeShadow(threats, w.body.pos, project) : null);
    this.vitals.update(hud, w, frameDt, playing, { documentary: access().documentaryView, guideSays: (id) => app.messages.guide.says(id) });

    // The ocean map: shown through each time skip at sea, and for the first moments of the season after it.
    const sea = oceanView(w);
    if (!sea || sea.phase === 'skip') this.seaSeasonAt = sea ? Infinity : -Infinity;
    else if (this.seaSeasonAt === Infinity || this.seaSeasonAt > w.stageTime) this.seaSeasonAt = w.stageTime;
    const showMap = !!sea && playing && (sea.phase === 'skip' || (sea.phase === 'season' && w.stageTime - this.seaSeasonAt < OCEAN_MAP_LINGER));
    if (sea && showMap) hud.children('hud-oceanmap', oceanMapKey(sea), () => oceanMapNodes(sea));
    hud.hidden('hud-oceanmap', !showMap);

    hud.hidden('hud-bars', !app.hudDetailed);
    if (app.hudDetailed) {
      const rows: [string, number][] = [];
      // Energy, yolk and fat are always shown by the rings (vitals.ts); the details panel keeps the rest.
      if (alevin) rows.push(['hold', 1 - alevin.drift], ['daylight', alevin.light], ['water moving', alevin.flowHere], ['oxygen', alevin.o2], ['strength', alevin.vigour]);
      if (w.stageId === 'fry') rows.push(['growth', fryGrowth(w)]);
      // The smolt run: readiness for salt water, and the salinity around the fish (src/sim/stages/estuary.ts).
      const smolt = smoltView(w);
      if (smolt) rows.push(['salt ready', smolt.ready], ['salinity', smolt.salinity]);
      // Imprinting (src/sim/imprint.ts): how well the fish has learned the smell of home.
      if (w.stageId !== 'ocean' && w.stageId !== 'spawn' && !w.challenge) rows.push(['home scent', imprintOf(w.p, w.progress)]);
      // "Running dry": the level, how warm the water is, and heat stress (challenges/dryRun.ts).
      const dry = dryView(w);
      if (dry) rows.push(['water level', Math.max(0, Math.min(1, 1 + dry.level / VITALS.dry.range))], ['up the creek', dry.progress], ['heat stress', dry.heat]);
      if (!alevin) rows.push(['depth', Math.min(1, (w.arena.surfaceY - w.body.pos.y) / 8)]);
      const bars = rows.map(([name, value]) => ({ name, value, low: value < 0.25 && name !== 'depth' && name !== 'daylight' && name !== 'salinity' }));
      const water = returnWaterView(w);
      if (water) bars.push(...waterBars(w.p, water));
      const toll = heatTollBar(w.p, groundsHeat(w));
      if (toll) bars.push(toll);
      hud.bars('hud-bars', bars);
    }
  }
}
