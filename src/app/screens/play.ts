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
import { bearSwipeAtHer } from '../../sim/stages/spawn/seasonPass';
import { spawnState } from '../../sim/stages/spawn';
import { oceanView } from '../../sim/stages/ocean';
import { oceanMapKey, oceanMapNodes } from '../../ui/oceanMapView';
import type { World } from '../../sim/world';
import { hudHint } from '../../ui/controls';
import { h } from '../../ui/dom';
import { HudView, type ThreatMarker } from '../../ui/hudView';
import { caption, narrationText, objectiveFor, sexSymbol, STAGE_TITLES, useDocWords } from '../../ui/text';
import { dryView } from '../../sim/challenges/dryRun';
import { FISH_FRAME, RETURN_HINTS, RISE_WORDS, VITALS } from '../../ui/hudConfig';
import { heatTollBar, waterBars } from '../../ui/waterHud';
import { groundsHeat } from '../../sim/stages/heatToll';
import type { App } from '../App';
import { activeThreats, fryTwoHunters, threatFocus, type ActiveThreat } from '../../render/threats';
import { FishWhere, FoodVoice, whereOnScreen, type DirCue } from '../directionVoice';
import { SPEECH } from '../../ui/speechConfig';
import { access } from '../../ui/accessibility';
import { bearWay, bearWayLine, fatAwareLine, heldBack, heldNow, type BearWay } from '../captionConfig';
import { agreeDrawn, behindLabels, foodMarkLabel, clearOfGuide, FLOW_FACING, MarkWords, placeOnScreen, returnMarkers, spreadEdgeMarkers, trackForMarks, threatMarkers, Vitals, wordsPoint } from '../../ui/vitals';
import { FOOD_MARKS, foodMarks, type Mark, type SeaMeet } from '../../render/foodMarks';
import { fryView } from '../../sim/stages/fry';
import { bearEscapeView, bearGoView, fishWay, netAhead, returnLayout, trackView } from '../../sim/stages/return';
import { layoutMarkers, layoutOffTouch, MARK_FONT, MARK_FONT_SHORT, NetGapPointer, placedMemory, touchKeepOut, touchThumbBoxes, type Box, type EdgeBox, type MarkFont, type NetLines } from '../../ui/markerLayout';
import { touchActive } from '../../input/touchMode';
import { hideMark } from '../../ui/sculpinWay';
import { FALLS_LABELS, FallsWay } from '../../ui/fallsWay';
import { lakeFatChip } from '../../ui/lakeFat';
import { BranchMemory, COOL_LABEL, coolMark, ESCAPE_LABELS, GO_LABEL, EscapeHold, escapeMark, GoHold, goMark, HOME_LABELS, homeMark, homeWay, ledgeMark, siltMark, STUCK_LABELS } from '../../ui/wayCues';
import { bankChipId, fryCoolMark, fryCoverChip, passBearChip, fryWarmChip, RIVER_WAY_LABELS, smoltBirdChip, SmoltWayWatch } from '../../ui/riverWay';
import { COAST_LABELS, CoastWay, coastWayMark } from '../../ui/coastWay';
import { eggWayMark } from '../../ui/eggWay';
import { fishFrameShift, framesFish } from '../../ui/fishFrame';
import { docThreatEdge, docWayCue, fryFoodWay, markPoint, type DocWay } from '../../ui/docCues';

/** How often (ms) the touch HUD's boxes are measured for the markers to keep off (a measure forces a layout). */
const KEEP_OUT_EVERY = 250;

/**
 * Seconds the ocean map stays up after a time skip ends (AI first-timer playtest: 1.5 s, mostly in the skip's dark
 * fade, went unnoticed; long enough now to read where the season is).
 */
const OCEAN_MAP_LINGER = 4;

export class PlayHud {
  /** HUD elements and the values last written to them (src/ui/hudView.ts). */
  private readonly hud = new HudView();
  private hitsHeard = 0;
  /** Stage time the current season at sea began (the map lingers a moment after a skip). */
  private seaSeasonAt = -Infinity;
  /** Always-visible minimal HUD (src/ui/vitals.ts): energy and fat rings, water temperature when it matters. */
  private readonly vitals = new Vitals();
  /** The season at sea the food marks were last timed from, and when it began (stage time). */
  private markSeason = '';
  /** The stage (and fry moment) the objective was last timed from, and when it began (stage time). */
  private objKey = '';
  private objFrom = 0;
  private markSeasonAt = 0;
  /** At sea: this season's bites as last seen, and when the last came (AI first-timer round 4: no sign of eating). */
  private seaBites = 0;
  private seaBiteAt = 0;
  /** The lake: the fry's growth last frame and when it last went up (a bite), and the food bite marked last frame. */
  private fryGrowth = -1;
  private fryBiteAt = 0;
  private fryFood: number | undefined = undefined;
  /** Whether that bite read "deep food" last frame (foodMarks keepDeep: the word is kept a little longer). */
  private fryDeep = false;
  /** The sea's kept meeting with a bite (foodMarks.ts seaMeeting; AI playtests 9: the mark holds still in the water). */
  private seaMeet: SeaMeet | null = null;
  /** The sea's food marks this frame, where they are in the water (review shots: tests/smoke/aifix-sea9-shots.mjs). */
  seaFood: Mark[] = [];
  private fryKey = '';
  /** The return's nets: which gap to point at, and the mesh warning (markerLayout.ts). */
  private readonly nets = new NetGapPointer();
  private readonly markWords = new MarkWords();
  /** The touch HUD's boxes, measured every KEEP_OUT_EVERY ms. */
  private keepOut: Box[] = [];
  private keepOutAt = -Infinity;
  private keepOutTouch = false;
  /** Off touch: the Field guide's and the caption's boxes, measured with the touch boxes' timing. */
  private guideAt: EdgeBox | null = null;
  private captionAt: EdgeBox | null = null;
  private objectiveAt: EdgeBox | null = null;
  private mapAt: EdgeBox | null = null;
  private barsAt: EdgeBox | null = null;
  /** The fork's branch already tried (wayCues.ts). */
  private readonly branches = new BranchMemory();
  private readonly fallsWay = new FallsWay();
  /** The out-of-reach spot, kept while it stays good (AI Wild playtest 6). */
  private readonly escapeHold = new EscapeHold();
  /** The go mark's lane, kept while it can still be reached (AI Wild playtest 8; wayCues.ts GoHold). */
  private readonly goHold = new GoHold();
  /** The camera view last shown and when it changed (performance.now ms). */
  private viewShown = '';
  private viewAt = -Infinity;
  /** The smolt run's way: downstream, and the bank (riverWay.ts; AI first-timer, round three). */
  private readonly smoltWay = new SmoltWayWatch();
  /** The coast's way mark: the home river's mouth once left, or once lost among the mouths (coastWay.ts). */
  private readonly coastWay = new CoastWay();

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
    this.hud.flowArrow('flow-arrow', null);
    this.hud.edgeShadow('edge-pull', null);
    this.hud.wayGlow('way-glow', null);
  }

  /**
   * Markers keep clear of each other's labels on every screen; on a touch screen also of the controls and the HUD
   * (AI phone playtest: markers under Rise, Dive, Burst, on the stick, the rings and the caption). Off touch the
   * Field guide's box is kept clear as before.
   */
  private layout<T extends ThreatMarker>(ms: T[]): T[] {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const touch = touchActive();
    this.measure(touch);
    // Off touch the ocean map is kept clear too (AI first-timer round 2: "thick food" was drawn over it); on touch it is
    // one of the keep-out boxes already. It is a box the layout keeps marks off, as the guide's is (AI first-timer 8:
    // moved "to its right" as the guide's box moves marks, "thick food · behind · turn right" sat on the map at x 99%
    // with its words running off the screen).
    const font = this.font;
    const out = touch ? layoutMarkers(ms, this.markKeepOut, vw, vh, this.lastPlaced, font) : layoutOffTouch(ms, this.guideAt, this.captionAt, vw, vh, this.lastPlaced, this.objectiveAt, [this.barsAt, this.mapAt], font);
    this.lastPlaced = placedMemory(out);
    return out;
  }

  /** The HUD's boxes, measured a few times a second (a measure forces a layout). */
  private measure(touch: boolean): void {
    // Measured a few times a second on every screen (review 9: off touch the guide's and the caption's boxes were read
    // every frame, each a forced layout right after the HUD's writes).
    const now = performance.now();
    if (now - this.keepOutAt > KEEP_OUT_EVERY || touch !== this.keepOutTouch) {
      this.keepOutAt = now;
      this.keepOutTouch = touch;
      this.keepOut = touch ? touchKeepOut() : [];
      // Markers keep off where the thumbs rest too (AI phone playtest 6); the fish's framing keeps to keepOut alone.
      this.markKeepOut = touch ? [...this.keepOut, ...touchThumbBoxes()] : [];
      this.font = markFont(touch, window.innerHeight);
      this.guideAt = touch ? null : guideBox();
      this.captionAt = touch ? null : captionBox();
      this.objectiveAt = touch ? null : boxOf(document.getElementById('hud-objective'));
      this.mapAt = touch ? null : boxById('hud-oceanmap');
      this.barsAt = touch ? null : boxOf(document.getElementById('hud-bars'));
    }
  }

  /**
   * A short touch screen: the picture is shifted so the fish sits clear of the controls and the HUD (AI phone playtest
   * 4: under the guide box at night, at the top edge in the estuary). Elsewhere, no shift.
   */
  private frameFish(app: App, w: World, playing: boolean): void {
    const vh = window.innerHeight;
    const touch = touchActive();
    if (!framesFish(touch, vh) || app.renderer.cameraMode === 'first') {
      this.frameAt = { x: 0, y: 0 };
      app.renderer.setFrameTarget(0, 0);
      return;
    }
    // Paused, or a card or menu up: the picture keeps the shift it has (the Renderer drops it for a death beat itself).
    if (!playing) return;
    this.measure(touch);
    const p = app.renderer.project(w.body.pos.x, w.body.pos.y, w.body.pos.z);
    if (p.behind) return;
    const now = app.renderer.frameShift;
    const fx = p.x - now.x;
    const fy = p.y - now.y;
    // The search tries some 2,000 shifts against every box (0.7 ms a call on a desktop CPU, several on a phone; review
    // 13): it runs again only when the boxes were measured afresh, the window changed, or the fish has moved on screen
    // by half a step of the search and FISH_FRAME.every ms have passed. The picture eases toward it over FRAME_SHIFT.ease.
    const vw = window.innerWidth;
    const t = performance.now();
    const m = this.frameMemo;
    const moved = Math.abs(fx - m.fx) * vw >= FISH_FRAME.step / 2 || Math.abs(fy - m.fy) * vh >= FISH_FRAME.step / 2;
    if (m.boxes !== this.keepOut || m.vw !== vw || m.vh !== vh || (moved && t - m.at >= FISH_FRAME.every)) {
      this.frameAt = fishFrameShift({ x: fx, y: fy }, this.keepOut, vw, vh, this.frameAt);
      this.frameMemo = { boxes: this.keepOut, vw, vh, fx, fy, at: t };
    }
    app.renderer.setFrameTarget(this.frameAt.x, this.frameAt.y);
  }
  private frameAt = { x: 0, y: 0 };
  /** What the last framing search saw (frameFish runs it again only when something it reads has changed). */
  private frameMemo: { boxes: Box[] | null; vw: number; vh: number; fx: number; fy: number; at: number } = { boxes: null, vw: 0, vh: 0, fx: NaN, fy: NaN, at: -Infinity };
  /** Whether a point on screen (shares of the window) lies under one of the touch HUD's boxes as last measured. */
  /**
   * Out of a bear's reach when it warned, the line said to hold the place; a fish that swam on into the swipe anyway is
   * told the way out then (AI playtests round 8: the line had said one thing and the mark, appearing later, another).
   */
  private bearWayAgain(app: App, w: World, playing: boolean): void {
    const way = playing && w.stageId === 'return' && !w.challenge ? bearWay(w) : null;
    if (way && way !== 'clear' && this.bearWayWas === 'clear' && w.time - this.bearWaySaidAt > BEAR_WAY_AGAIN) {
      this.bearWaySaidAt = w.time;
      const lake = (returnLayout(w)?.riverEnd ?? Infinity) < w.body.pos.x;
      // The fish's first bear is said as its first, not "A bear again" (AI first-timer 9, T618).
      app.messages.caption(bearWayLine(fatAwareLine(lake ? 'return.lake.bear' : this.bearWarnings <= 1 ? 'return.bear' : 'return.bearAgain', w.stageId, w.progress.fat), way, w.body.pos.x));
    }
    this.bearWayWas = way;
  }

  /** Count each river bear's warning as it begins, per fish and stage (bearWayAgain: the first is not "again"). */
  private countBearWarnings(w: World): void {
    const key = `${w.fish.id}|${w.stageIndex}`;
    // (A stage begun again, a sibling's or a playtest jump's, starts the count afresh.)
    if (key !== this.bearWarnKey || w !== this.bearWarnWorld || w.stageTime < this.bearWarnTime) {
      this.bearWarnKey = key;
      this.bearWarnWorld = w;
      this.bearWarnings = 0;
      this.bearsWarning.clear();
    }
    this.bearWarnTime = w.stageTime;
    if (w.stageId !== 'return') return;
    for (const b of w.live('bear')) {
      if (b.state === 'warn' && !this.bearsWarning.has(b.id)) {
        this.bearsWarning.add(b.id);
        this.bearWarnings++;
      } else if (b.state !== 'warn') this.bearsWarning.delete(b.id);
    }
  }
  private bearWarnKey = '';
  private bearWarnWorld: World | null = null;
  private bearWarnTime = 0;
  private bearWarnings = 0;
  private readonly bearsWarning = new Set<number>();

  private covered(x: number, y: number): boolean {
    // The name line's full-width row is left out: a spot just under the top of the screen is still seen.
    return this.keepOut.some((b) => !(b.x0 === 0 && b.x1 === 1 && b.y0 === 0) && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1);
  }
  /** Whether "the Dolly Varden first" was said while the two lake hunters are about. */
  private charFirstSaid = false;
  /** The way out of a warning bear's reach last frame, and when its line was last said again (bearWayAgain). */
  private bearWayWas: BearWay | null = null;
  private bearWaySaidAt = -Infinity;
  /** Which food marks to read aloud (directionVoice.ts; review 18). */
  private readonly foodVoice = new FoodVoice();
  /** Where each spoken place lies from the fish's heading, kept between frames as the marks' words are (review 20). */
  private readonly fishWhere = new FishWhere();
  /** keepOut and the thumbs' places: what markers keep off on a touch screen. */
  private markKeepOut: Box[] = [];
  /** How labels are set, measured with the boxes. */
  private font: MarkFont = MARK_FONT;
  /** Where the markers were drawn last frame (the layout's memory: a marker moved off a box doesn't swap places; bug hunt 8). */
  private lastPlaced = new Map<string, { x: number; y: number }>();

  /**
   * Documentary view's places to cue, first that applies first (docCues.ts): the way out of a danger, then the way on
   * (the egg's moving water and stone, the falls, the practice ledge, home, the coast, the smolt run's way, upstream),
   * the magnetic track out of view, and food out of sight.
   */
  private docWays(app: App, w: World, threats: readonly ActiveThreat[], marks: readonly { x: number; y: number; z: number; label: string; kind: string }[], track: { lost: boolean; pull: { x: number; y: number; z: number } } | null, known: boolean, coast: { x: number; y: number; z: number } | null, downstream: { x: number; y: number; z: number } | null, tod: string | null): (DocWay | null)[] {
    const at = (p: { x: number; y: number; z: number } | null | undefined, kind: DocWay['kind'], more: Partial<DocWay> = {}): DocWay | null => (p ? { at: p, kind, ...more } : null);
    const escape = this.escapeHold.view(w);
    const go = this.goHold.view(w);
    const project = (x: number, y: number, z: number) => app.renderer.project(x, y, z);
    this.fallsWay.mark(w, project);
    const falls = this.fallsWay.shown();
    const food = marks.find((m) => m.kind === 'food' && m.label === 'food') ?? marks.find((m) => m.kind === 'food' && m.label !== 'thin food') ?? null;
    const calm = !threats.some((t) => !t.opening && !t.tell);
    return [
      at(escape?.at, 'safe'),
      at(go?.at, 'safe'),
      // The cooler water to wait out a bear in (review 21: its Documentary words sent the fish there with no light).
      at(markPoint((p) => coolMark(w, p)), 'safe'),
      ...threats.filter((t) => t.opening && DOC_SAFE_OPENINGS.has(t.kind)).map((t) => at(t.marker, 'safe')),
      // Spring's outlet and weeds to stay in, and a large male's female: places the lines send the fish to.
      ...threats.filter((t) => t.opening && DOC_WAY_OPENINGS.has(t.kind)).map((t) => at(t.marker, 'way')),
      at(markPoint((p) => eggWayMark(w, p)), 'way'),
      at(markPoint((p) => siltMark(w, p)), 'way'),
      at(markPoint((p) => hideMark(w, p)), 'safe'),
      at(falls?.at, 'way'),
      app.messages.guide.pointing() === 'ledge' ? at(markPoint((p) => ledgeMark(w, p)), 'way') : null,
      at(homeWay(w, known)?.at, 'way'),
      at(coast, 'way'),
      at(downstream, 'way'),
      at(this.vitals.stuck.docPoint(w, known)?.at, 'way'),
      track ? { at: track.pull, kind: 'way', edgeOnly: true, strength: track.lost ? RETURN_HINTS.edgeLost : RETURN_HINTS.edgeSensed } : null,
      at(food, 'food', { edgeOnly: w.stageId === 'ocean' && food?.label !== 'food' }),
      w.stageId === 'fry' && calm && tod !== 'night' && fryView(w)?.phase !== 'skip' ? fryFoodWay(w.live('plankton'), w.body.pos) : null,
    ];
  }

  update(app: App, w: World, frameDt: number): void {
    // Performance: HudView writes to the DOM only when something shown has changed.
    const hud = this.hud;
    // Documentary view's words for lines that name a mark it does not draw (text.ts docId).
    useDocWords(access().documentaryView);
    const f = w.fish;
    const sibs = '◆'.repeat(Math.max(0, w.siblingsLeft));
    const who = w.challenge ? ' · Running dry' : ` · ${sexSymbol(f.sex)} · generation ${f.generation} · ${STAGE_TITLES[w.stageId]}`;
    const sibText = w.challenge ? (w.difficulty === 'wild' ? 'Wild' : 'Field guide') : `siblings ${sibs || 'none'}`;
    hud.children('hud-who', `${f.name}|${who}|${sibText}`, () => [h('b', {}, f.name), who, h('br'), sibText]);
    const guided = app.learning();
    app.messages.guideFrame(w, frameDt, app.mode === 'playing' && w.status === 'playing' && app.guided(w), () => app.skipGuide());
    // The objective shows by itself for a while at the start of each stage and each of the fry's moments.
    const fv = fryView(w);
    const objKey = `${w.fish.id}|${w.stageIndex}|${fv ? (fv.phase === 'skip' ? fv.next : fv.phase) : ''}`;
    if (objKey !== this.objKey) {
      this.objKey = objKey;
      this.objFrom = w.stageTime;
    }
    const sea = oceanView(w);
    const mapUp = !!sea && (sea.phase === 'skip' || (sea.phase === 'season' && w.stageTime - this.seaSeasonAt < OCEAN_MAP_LINGER));
    const fresh = w.stageTime - this.objFrom < VITALS.objective.show && !mapUp;
    const asked = (guided && !app.guided(w)) || app.hudDetailed;
    hud.text('hud-objective', w.challenge ? (app.hudDetailed ? (caption('card.dry.goal') ?? '') : '') : asked || fresh ? objectiveFor(w.stageId, w.checkpoint.stageIndex === w.stageIndex ? w.checkpoint.marker : 0) : '');
    // Shown only because the stage has just begun (a short touch screen leaves it out then: styles.css).
    hud.toggle('hud-objective', 'auto', !w.challenge && fresh && !asked);
    hud.text('hud-hint', app.mode === 'playing' ? hudHint(app.input.locked) : '');

    // Immersive state: the edges darken as the fish weakens.
    const alevin = alevinView(w);
    // "The current is working you loose" goes once the drift has eased (the sim re-arms the line then): it had
    // stayed up into the next step, beside "crawl out" (AI first-timer playtest).
    // It goes as soon as the alevin faces upstream again, too (AI first-timer, round three: the line stayed up after
    // the guide's facing line said "facing upstream").
    // And while the guide's one order is another (AI first-timer round 7: "sink deeper (C)" beside the pocket's "Crawl (W)
    // out" and beside swim-up's "swim straight up"): in the still pocket and once the yolk is ready (heldBack too).
    if (alevin && (!alevin.loosening || facingUpstream(w, alevin) || heldBack('egg.loosening', w))) app.messages.withdraw('egg.loosening');
    // "A bear is reaching for you! Burst now" goes once no swipe is coming at her (it has struck, or she is out of its
    // reach), after its least time on screen: it had stayed up, saying burst, while the bear ate up the bank (review 17).
    if (w.stageId === 'spawn' && !bearSwipeAtHer(w)) app.messages.withdraw('spawn.bearAtYou');
    // Once her eggs are covered, the egg thieves' lines go at once (AI first-timer round 9, T768: "A char is after the
    // loose eggs… cover the eggs" up beside the guide's "covered 100%"; the char comes as the last of the gravel goes on).
    if (w.stageId === 'spawn' && (spawnState(w)?.burial ?? 0) >= 1) {
      app.messages.withdraw('spawn.charEggs', 0);
      app.messages.withdraw('spawn.gullEggs', 0);
    }
    // "It has swiped. Go now" goes once its go time is over or the fish is past the bear (AI first-timer 9: it stayed up
    // ten turns after the fish was past, beside a lure and the practice ledge).
    if (w.stageId === 'return' && !bearGoView(w)) {
      app.messages.withdraw('return.bearGo');
      app.messages.withdraw('return.bearGoLast');
    }
    // Lines held back while what they say is untrue for now (AI first-timer round 8: "Ready for the sea: swim on out"
    // under gulls; captionConfig.ts heldNow).
    app.messages.hold(heldNow(w));
    const fat = w.stageId === 'return' ? w.progress.fat : 1;
    const danger = alevin ? Math.max(alevin.exposure, alevin.drift) : 0;
    const weakness = Math.max(1 - w.body.energy, danger, 1 - fat * 2.2);
    // Rounded to hundredths: written (and its fade restarted) only when it visibly changes (overlay memory).
    hud.style('vignette', 'opacity', (Math.round(Math.max(0, Math.min(0.95, (weakness - 0.35) * 1.4)) * 100) / 100).toString());

    // Markers on threats that are warning or attacking; arrows at the edge for ones off screen (src/render/threats.ts).
    // In Documentary view, a shadow at the edge instead (src/ui/vitals.ts).
    const playing = app.mode === 'playing' && w.status === 'playing';
    const threats = playing ? activeThreats(w) : [];
    // Each projection carries its world point, which placeOnScreen keeps on the marker: MarkWords measures turn words
    // from the fish's own heading with it (AI playtests 8: the chase camera's left, right and middle are not the fish's).
    const project = (x: number, y: number, z: number) => ({ ...app.renderer.project(x, y, z), at: { x, y, z } });
    // Not threats (AI first-timer playtest): the food the guide's step asks for, the season's two food patches at
    // sea, and a hunter passing at the edge of sight that a caption names (src/render/foodMarks.ts).
    const tod = fv?.tod ?? null;
    // The lake's bites: the fry's growth goes up only with one (fry.ts feed; warm water only ever takes it down).
    const fryKey = fv ? `${w.fish.id}|${w.stageIndex}` : '';
    if (fryKey !== this.fryKey || !fv || fv.growth < this.fryGrowth - 0.5 || w.stageTime < this.fryBiteAt) {
      this.fryKey = fryKey;
      this.fryBiteAt = w.stageTime;
      this.fryFood = undefined;
    } else if (fv.growth > this.fryGrowth + 1e-9) this.fryBiteAt = w.stageTime;
    this.fryGrowth = fv?.growth ?? -1;
    const sinceFryBite = w.stageTime - this.fryBiteAt;
    // The food mark: while the guide's step asks to feed, and in any life once a lived lake day has gone a while without
    // a bite (AI Wild playtest 7: on Wild no food was ever marked, and growth read 0 by winter).
    const fryHungry = tod !== null && sinceFryBite >= FOOD_MARKS.fryHungry && fv?.phase !== 'skip';
    const pointFood = playing && (app.messages.guide.pointing() === 'food' || fryHungry) && tod !== 'night';
    const sea0 = sea;
    const seasonKey = sea0 ? `${w.fish.id}|${sea0.index}|${sea0.phase}` : '';
    if (seasonKey !== this.markSeason) {
      this.markSeason = seasonKey;
      this.markSeasonAt = w.stageTime;
    }
    const seasonAge = sea0?.phase === 'season' ? w.stageTime - this.markSeasonAt : Infinity;
    if (seasonAge === 0 || !sea0 || (sea0.bites ?? 0) < this.seaBites) {
      this.seaBites = sea0?.bites ?? 0;
      this.seaBiteAt = w.stageTime;
    } else if (sea0.bites > this.seaBites) {
      this.seaBites = sea0.bites;
      this.seaBiteAt = w.stageTime;
    }
    const sinceBite = w.stageTime - this.seaBiteAt;
    const marks = playing ? foodMarks(w, { pointFood, day: tod === 'day', seasonAge, sinceBite, keepFood: this.fryFood, keepDeep: this.fryDeep, keepSea: this.seaMeet }) : [];
    const seaBite = w.stageId === 'ocean' ? marks.find((m) => m.kind === 'food' && m.meetAt !== undefined) : undefined;
    this.seaMeet = seaBite ? { id: seaBite.id!, at: seaBite.meetAt! } : null;
    this.seaFood = w.stageId === 'ocean' ? marks.filter((m) => m.kind === 'food') : [];
    const fryMark = w.stageId === 'fry' ? marks.find((m) => m.kind === 'food') : undefined;
    this.fryFood = fryMark?.id;
    this.fryDeep = fryMark?.label === 'deep food';
    // At sea, a moment after each bite: how many this season (AI first-timer round 4: two years at sea with no sign of
    // having eaten anything).
    const fedChip = sea0?.phase === 'season' && this.seaBites > 0 && sinceBite < FED_CHIP_SECONDS ? { id: 'ocean.cue.fed', calm: true, vars: { n: this.seaBites } } : null;
    // The sound hears what is marked, drawn or not (Documentary view): a hunter's clock, ways out, food, redd sites.
    app.audio.marks(w.time, threats, marks);
    // The return's coast: the magnetic track's pull and the gillnet ahead (AI first-timer fixes; vitals.ts).
    const doc = access().documentaryView;
    const lines = playing && w.stageId === 'return' && !w.challenge ? netLines(w) : null;
    const nets = this.nets.step(lines, frameDt);
    // Both pointers lead to a gap only through open water, never across mesh (AI Wild playtest 2).
    // While a gap ring shows, the track's pull is that gap (AI Wild playtest 4: TRACK pointed into the mesh on one side
    // while GAP pointed the other way; trackView takes the gap nearest the track, the ring the gap nearest the fish's way).
    const track = trackForMarks(this.nets.routeTrack(playing ? trackView(w) : null, lines), nets);
    const coast = doc ? [] : returnMarkers(track, nets, project);
    // Where to go (AI first-timer round 2; wayCues.ts): the lake's home water once lost, out of a warning bear's reach,
    // the practice ledge while the guide's step about it is up, and the silt's open gap in the egg.
    // Once the fork's other branch has been tried, home is known by elimination whatever the scent (AI Wild playtest 4).
    const knownBranch = playing && this.branches.note(w);
    // The sculpin's stone (sculpinWay.ts) and the plunge pool's one mark (fallsWay.ts: "run from here" / "leap here", or
    // "falls · leap" while the launch spot is off screen, behind or under the controls): AI Wild and phone playtests 4.
    // While a bear's go time is open its mark is the way (at the lake's home stream it is the way home too: AI first-timer
    // round 5, a HOME ring and a "go now" ring on the same mouth pushed each other's words about).
    // The go mark's lane is kept while it can still be reached (AI Wild playtest 8; wayCues.ts GoHold).
    const goView = playing ? this.goHold.view(w) : null;
    const go = doc || !playing ? null : goMark(w, project, goView);
    // (Worked out once a frame: the spoken directions below say it too.)
    const escape = doc || !playing ? null : this.escapeHold.view(w);
    // Out of a bear's reach in warm water, the cooler water to wait in (AI Wild playtest 9; return.ts hotWaitView).
    const way = doc || !playing ? [] : [go ? null : homeMark(w, project, knownBranch), escapeMark(w, project, escape), go, coolMark(w, project), app.messages.guide.pointing() === 'ledge' ? ledgeMark(w, project) : null, siltMark(w, project), hideMark(w, project), this.fallsWay.mark(w, project, (x, y) => this.covered(x, y)), this.branches.mark(w, project), this.vitals.stuck.mark(w, project, knownBranch)].filter((m): m is NonNullable<typeof m> => !!m);
    // The pocket's way out (eggWay.ts): AI phone playtest 4.
    if (!doc && playing) {
      const egg = eggWayMark(w, project);
      if (egg) way.push(egg);
    }
    // The smolt run's downstream mark, and the coast's home-river mark once the fish has left it (AI first-timer, round three).
    const sway = this.smoltWay.step(w, playing ? frameDt : 0);
    // The coast: the home river's mouth once left, or once lost among the mouths (AI Wild playtest 5), said once.
    const coastMark = playing ? this.coastWay.step(w, frameDt, this.vitals.stuck.bank) : null;
    if (coastMark?.fresh && coastMark.lost) app.messages.caption('return.mouthsLost');
    // A Dolly Varden and a merganser at once near the weeds, the char first (AI phone playtest 6): said once a time.
    const two = playing ? fryTwoHunters(w) : null;
    const charFirst = !!two && !two.agree && two.first === 'char';
    if (charFirst && !this.charFirstSaid) app.messages.caption('fry.charFirst');
    this.countBearWarnings(w);
    this.bearWayAgain(app, w, playing);
    if (!two) this.charFirstSaid = false;
    else if (charFirst) this.charFirstSaid = true;
    if (!doc && playing) {
      if (sway.downstream) way.push(...threatMarkers([sway.downstream], project, w.body.pos));
      // Over the weeds in warm water, which way "out past them and deep" is (AI first-timer round 9).
      const cool = fryCoolMark(w, sinceFryBite);
      if (cool) way.push(...threatMarkers([cool], project, w.body.pos));
      const mouth = coastWayMark(coastMark, project);
      if (mouth) way.push(mouth);
    }
    const markers = [...threatMarkers(threats, project, w.body.pos), ...marks.map((m) => ({ ...placeOnScreen(project(m.x, m.y, m.z)), label: foodMarkLabel(m, framesFish(touchActive(), window.innerHeight)), hot: false, kind: m.kind, ...(m.wait ? { still: true } : {}), dy: m.y - w.body.pos.y, ...(m.id !== undefined ? { memo: `${m.kind}#${m.id}` } : {}) })), ...coast, ...way];
    // Edge arrows say which way to turn (and a place to go well above or below says rise or dive): AI Wild playtest 2b.
    // Short words on a short touch screen (AI phone playtest 6: labels of three lines on the thumb buttons).
    this.markWords.compact = framesFish(touchActive(), window.innerHeight);
    // At sea the rise and dive words allow for more of the fish's climb (AI playtests 9; hudConfig.ts RISE_WORDS).
    this.markWords.rise = w.stageId === 'ocean' ? RISE_WORDS.sea : RISE_WORDS.play;
    // The arrow drawn and its words agree on every path, as drawn after the layout (AI playtests 7; vitals.ts agreeDrawn).
    hud.threats('threats', doc || !markers.length ? [] : agreeDrawn(this.layout(spreadEdgeMarkers(this.markWords.apply(behindLabels(markers), w.body)))));
    // The way on, as the marks say to turn toward it: a bank chip that names a turn takes the same one (kv playtest 5).
    const markTurn = doc || !markers.length ? null : this.markWords.turnFor(STUCK_TURN_LABELS);
    // Documentary view (AI Documentary playtest 6; docCues.ts): a bear's rust-red edge toward it, a hunter's lunge as a
    // pale flash toward it, any other threat off screen the soft shadow.
    const threatEdge = doc ? docThreatEdge(threats, w.body.pos, project) : null;
    hud.edgeShadow('edge-shadow', threatEdge);
    hud.dataKind('edge-shadow', threatEdge?.kind ?? 'shadow');
    this.frameFish(app, w, playing);
    // Every place the marks would show, as a soft light: at the edge toward it while off screen, a glow over it while on.
    const docCue = doc && playing ? docWayCue(this.docWays(app, w, threats, marks, track, knownBranch, coastMark?.at ?? null, sway.downstream?.marker ?? null, tod), project, w.body.pos) : null;
    hud.edgeShadow('edge-pull', docCue?.edge ?? null);
    hud.dataKind('edge-pull', docCue?.edge?.kind ?? 'way');
    hud.wayGlow('way-glow', docCue?.glow ?? null);
    // (In Documentary view only the lake's own chips: vitals.ts shows the lake's there, review 18.) The plunge pool's mark
    // as shown goes to the stuck chip in both views: in Documentary view docWays has just worked it out for its light
    // (review 19: there the chip was worked out afresh and could name the side channel's turn beside the leap light).
    const wayChip = doc ? (fryCoverChip(w) ?? fryWarmChip(w, sinceFryBite)) : (smoltBirdChip(w) ?? fryCoverChip(w) ?? (sway.bank ? { id: bankChipId(markTurn ?? sway.bankSide, false), calm: false } : null) ?? fryWarmChip(w, sinceFryBite) ?? lakeFatChip(w) ?? passBearChip(w) ?? fedChip);
    this.vitals.update(hud, w, frameDt, playing, { documentary: doc, knownBranch, guideSays: (id) => app.messages.guide.says(id), project, wayChip, wayTurn: markTurn, coastWay: coastMark?.at ?? null, ...(!playing ? {} : { fallsWay: this.fallsWay.shown()?.at ?? null }) });
    // Heading back out of the home river's mouth (AI Wild playtest 4: a fish lost below the falls swam down the whole
    // river and out into the nets with nothing said; wayCues.ts StuckWatch).
    if (playing && this.vitals.stuck.leaving) app.messages.caption('return.leavingHome');
    // Read captions aloud: what the markers and chips show by place, said in words (directionVoice.ts).
    // Said from where things lie round the fish, not where a short touch screen's shifted picture draws them (review 13:
    // shifted up to a fifth of the width, a thing straight ahead of the fish was read as "to your right").
    const fromFish = (x: number, y: number, z: number) => {
      const q = app.renderer.project(x, y, z);
      const s = app.renderer.frameShift;
      return { x: q.x - s.x, y: q.y - s.y, behind: q.behind };
    };
    // Up the wrong branch the home mark is the way back out: said as such, not as the smell of home (review 14).
    const said = homeWay(w, knownBranch) ?? (coastMark ? { at: coastMark.at, back: coastMark.back, what: SPOKEN_MARKS.homeRiver } : null);
    // The egg's marks, said where they are (keyboard-and-voice playtest 5: "the aqua stream … (marked)", "crawl to the
    // marked stone" and "crawl out to where they move" had no spoken direction). Each mark projects its one point once.
    const ways: SpokenWay[] = [];
    if (playing && !doc) {
      const spoken = (key: string, what: string, mark: (w: World, project: (x: number, y: number, z: number) => { x: number; y: number; behind: boolean }) => unknown) => {
        let at: { x: number; y: number; z: number } | null = null;
        const shown = mark(w, (x, y, z) => ((at = { x, y, z }), fromFish(x, y, z)));
        if (shown && at) ways.push({ key, what, at, escape: true });
      };
      spoken('silt', 'Moving water', siltMark);
      spoken('stone', 'The hiding stone', hideMark);
      spoken('pocket', 'Moving water', eggWayMark);
      // A bear's out-of-reach and go marks, and the plunge pool's mark (review 15: the bear lines read aloud lost their
      // "(marked)" and nothing said where the marks were, the lake's new bear line among them; and the Field guide's
      // falls step, read aloud, named rings no listener can see).
      const esc = escape;
      if (esc) ways.push({ key: esc.drift ? 'escape:drift' : 'escape', what: esc.drift ? SPOKEN_MARKS.drift : SPOKEN_MARKS.escape, at: esc.at, escape: true });
      const go = goView;
      if (go) ways.push({ key: 'go', what: SPOKEN_MARKS.go, at: go.at, escape: true });
      spoken('cool', SPOKEN_MARKS.cool, coolMark);
      const falls = this.fallsWay.shown();
      if (falls) ways.push({ key: `falls:${falls.label}`, what: SPOKEN_MARKS.falls[falls.label] ?? capitalise(falls.label), at: falls.at });
    }
    // While a bear's out-of-reach or go mark is said, not the smell of home too (in the lake it lies past the bear).
    const bearWay = ways.some((m) => m.key.startsWith('escape') || m.key === 'go');
    const downstream = sway.downstream ? { ...sway.downstream.marker, what: sway.downstream.label === RIVER_WAY_LABELS.sea ? 'The open sea' : 'Downstream' } : null;
    const food = this.foodVoice.step(playing ? marks : [], w.time * 1000);
    if (playing && !doc) app.messages.directions(directionCues(w, threats, marks, track, this.vitals.flowTurnId, fromFish, said && !bearWay ? { showPull: true, pull: said.at, back: said.back, ...('what' in said ? { what: said.what } : {}) } : null, downstream, ways, { food, chip: this.vitals.lakeChip, fish: this.fishWhere }));
    this.fishWhere.endFrame();

    // The ocean map: shown through each time skip at sea, and for the first moments of the season after it.
    if (!sea || sea.phase === 'skip') this.seaSeasonAt = sea ? Infinity : -Infinity;
    else if (this.seaSeasonAt === Infinity || this.seaSeasonAt > w.stageTime) this.seaSeasonAt = w.stageTime;
    const showMap = !!sea && playing && (sea.phase === 'skip' || (sea.phase === 'season' && w.stageTime - this.seaSeasonAt < OCEAN_MAP_LINGER));
    if (sea && showMap) hud.children('hud-oceanmap', oceanMapKey(sea), () => oceanMapNodes(sea));
    hud.hidden('hud-oceanmap', !showMap);

    // Which view the camera is in (AI Wild playtest 6: two presses of V put a player in first person, the screen one flat
    // colour, for some 200 reads without knowing it): named for a moment after it changes, and all the while in first
    // person, with the key that changes it.
    const view = app.renderer.cameraMode === 'first' ? 'first' : access().cameraView === 'high' ? 'high' : 'chase';
    if (view !== this.viewShown) {
      if (this.viewShown !== '') this.viewAt = performance.now();
      this.viewShown = view;
    }
    const viewNote = playing && (view === 'first' || performance.now() - this.viewAt < VIEW_NOTE_MS);
    hud.text('hud-view', viewNote ? (caption(`hud.view.${view}`) ?? '') : '');
    hud.toggle('hud-view', 'steady', view === 'first' && performance.now() - this.viewAt >= VIEW_NOTE_MS);
    hud.hidden('hud-view', !viewNote);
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

/** The marks that show the way on (the smolt run's downstream and open sea, the home river's upstream, the fork's home). */
// The plunge pool's marks too (review 15: there the stuck chip turned by its own reckoning, which swapped sides as the
// mark behind the fish wobbled about straight back, while the mark's arrow kept its side).
/** How long the view's name shows after it changes (ms). */
const VIEW_NOTE_MS = 3000;

export const WAY_ON_LABELS: readonly string[] = [RIVER_WAY_LABELS.downstream, RIVER_WAY_LABELS.sea, STUCK_LABELS.upstream, STUCK_LABELS.rapids, HOME_LABELS.home, HOME_LABELS.back, COAST_LABELS.home, COAST_LABELS.back, FALLS_LABELS.run, FALLS_LABELS.leap, FALLS_LABELS.unseen, FALLS_LABELS.side];

/**
 * The marks the bank and stuck chips turn toward, first that shows: a bear's way out of its reach, its cooler water and
 * its go mark while it warns or rests (review 21: pressed along a bank while dropping back from a bear, the chip had
 * named the turn toward "upstream", back at the bear), then the way on.
 */
export const STUCK_TURN_LABELS: readonly string[] = [ESCAPE_LABELS.swim, COOL_LABEL, GO_LABEL, ...WAY_ON_LABELS];

/** Seconds before a bear's line may be said again for a new way out of its reach (bearWayAgain). */
const BEAR_WAY_AGAIN = 4;

/** Seconds the sea's "eaten this season" chip stays after a bite. */
export const FED_CHIP_SECONDS = 3.5;

/** The alevin faces upstream within the sim's tolerance (the flood's tighter one while it runs), as the guide reads it. */
export function facingUpstream(w: World, a: NonNullable<ReturnType<typeof alevinView>>): boolean {
  const d = Math.atan2(Math.sin(w.body.yaw - (a.currentAngle + Math.PI)), Math.cos(w.body.yaw - (a.currentAngle + Math.PI)));
  return Math.abs(d) < w.p.get(a.flood === 'flood' ? 'alevin.floodTolerance' : 'alevin.alignTolerance');
}

/** The return's net lines and gaps, for the gap ring (markerLayout.ts NetGapPointer). */
export function netLines(w: World): NetLines {
  return {
    fish: w.body.pos,
    lines: w.live('netLine').map((n) => n.pos.x),
    gaps: w.live('netGap').map((g) => ({ x: g.pos.x, z: g.pos.z, radius: g.radius ?? 0 })),
    ahead: netAhead(w),
    range: w.p.get('return.netWarnDistance'),
    way: fishWay(w),
    yaw: w.body.yaw,
  };
}

/** The caption on screen (its box, in fractions of the window), or null while none shows. */
function captionBox(): { left: number; top: number; right: number; bottom: number } | null {
  const el = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('#hud-captions > .caption:not(.fade)');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const w = window.innerWidth || 1;
  const hh = window.innerHeight || 1;
  return r.width > 0 ? { left: r.left / w, top: r.top / hh, right: r.right / w, bottom: r.bottom / hh } : null;
}

/** An element's box on screen while it shows (in fractions of the window), else null. */
function boxOf(el: HTMLElement | null): { left: number; top: number; right: number; bottom: number } | null {
  if (!el || el.hidden || !el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) return null;
  const r = el.getBoundingClientRect();
  const w = window.innerWidth || 1;
  const hh = window.innerHeight || 1;
  return r.width > 0 && r.height > 0 ? { left: r.left / w, top: r.top / hh, right: r.right / w, bottom: r.bottom / hh } : null;
}

/** The Field guide's box on screen, in fractions of the window, or null while it is hidden. */
function guideBox(): { left: number; top: number; right: number; bottom: number } | null {
  return boxById('guide');
}

/** An element's box on screen by id, in fractions of the window, or null while it is hidden. */
function boxById(id: string): { left: number; top: number; right: number; bottom: number } | null {
  const el = typeof document === 'undefined' ? null : document.getElementById(id);
  if (!el || el.hidden) return null;
  const r = el.getBoundingClientRect();
  const w = window.innerWidth || 1;
  const hh = window.innerHeight || 1;
  return r.width > 0 ? { left: r.left / w, top: r.top / hh, right: r.right / w, bottom: r.bottom / hh } : null;
}

/** Openings that are the way out of a danger (Documentary view's green light): the lake's and the smolt run's. */
const DOC_SAFE_OPENINGS = new Set(['deep', 'weeds', 'pass']);
/** Openings that are a place to go (Documentary view's blue light). */
const DOC_WAY_OPENINGS = new Set(['outlet', 'stay', 'mate']);

/** A weed this close counts as being in the weeds already (no direction said). */
const IN_WEEDS = 2.5;

/** A marked place to go, said where it is (rank 0.6 if it is the way out of danger, else 1.5). */
export interface SpokenWay {
  key: string;
  what: string;
  at: { x: number; y: number; z: number };
  escape?: boolean;
}

/**
 * The green marks the screen shows as places to go, by kind, as read aloud (keyboard-and-voice playtest 5: "out past
 * the weeds to the deep water mark", "follow the drifting specks to the outlet" pointed at marks nobody said). `true`
 * marks the way out of a danger, said before other directions.
 */
export const SPOKEN_OPENINGS: Readonly<Record<string, { what: string; escape: boolean }>> = {
  deep: { what: 'Deep water', escape: true },
  pass: { what: 'The way past', escape: true },
  outlet: { what: 'The outlet', escape: false },
  stay: { what: 'The weeds to stay in', escape: false },
  redd: { what: 'Your redd', escape: false },
  mate: { what: 'Your female', escape: false },
};

/** What the bear's and the plunge pool's marks are called read aloud (review 15). */
export const SPOKEN_MARKS: { escape: string; drift: string; go: string; cool: string; homeRiver: string; falls: Readonly<Record<string, string>> } = {
  homeRiver: 'The home river',
  cool: 'Cooler water to wait in',
  escape: 'Out of reach',
  drift: 'Let go of every key and drift back, out of reach',
  go: 'Go now, past the bear',
  falls: { [FALLS_LABELS.run]: 'The place to run from', [FALLS_LABELS.leap]: 'The place to leap', [FALLS_LABELS.unseen]: 'The falls, to leap', [FALLS_LABELS.side]: 'The side channel, to swim up' },
};

/**
 * Hunters whose line says to burst at the moment the ring on their mark runs out or they lunge (smolt.seal,
 * smolt.char, ocean.seal), by stage: that moment is said too, "Seal: burst now!" (keyboard-and-voice playtest 5: the
 * seal's lunge was on screen only; its side was said 1 s late and cut by the strike).
 */
export const BURST_NOW: Readonly<Partial<Record<string, readonly string[]>>> = { smolt: ['seal', 'trout'], ocean: ['seal'] };

/** The moment to burst against this hunter: its warning ring nearly run out, or the attack itself under way. */
export function burstMoment(w: World, t: ActiveThreat, share: number = SPEECH.direction.nowShare): boolean {
  if (!BURST_NOW[w.stageId]?.includes(t.kind) || t.opening || t.tell) return false;
  return t.hot || (t.left !== undefined && t.left <= share);
}

/**
 * The directions to say this frame (keyboard-and-voice playtest, ranked 2), from the same projection the markers use:
 * which way to turn in the gravel, where the most pressing hunter is, which way the weeds are while a Dolly Varden
 * hunts, which way the lost track is, and the food the screen marks. Pure but for the projection.
 */
export function directionCues(
  w: World,
  threats: readonly ActiveThreat[],
  marks: readonly { x: number; y: number; z: number; label: string; kind: string }[],
  track: { lost: boolean; pull: { x: number; y: number; z: number } } | null,
  flowTurnId: string,
  project: (x: number, y: number, z: number) => { x: number; y: number; behind: boolean },
  home: { showPull: boolean; pull: { x: number; y: number; z: number }; back?: boolean; what?: string } | null = null,
  downstream: { x: number; y: number; z: number; what?: string } | null = null,
  ways: readonly SpokenWay[] = [],
  extra: { food?: readonly { mark: { x: number; y: number; z: number; label: string }; key: string }[]; chip?: { id: string; calm: boolean } | null; fish?: FishWhere } = {},
): DirCue[] {
  const out: DirCue[] = [];
  const fish = w.body.pos;
  // Where a place is, said as the marks say it: from the fish's own heading when the fish is given (review 20), else
  // where the screen shows it.
  const whereAt = (p: { x: number; y: number; z: number }, key: string) => {
    const screen = whereOnScreen(project(p.x, p.y, p.z));
    return extra.fish ? extra.fish.where(key, p, w.body, screen) : screen;
  };
  // The turn cue is said again every few seconds while the alevin still faces away; "Facing upstream" once, when it
  // has turned (keyboard-and-voice playtest 5: nothing said when to stop turning).
  if (flowTurnId) {
    const facing = flowTurnId === FLOW_FACING;
    // "turn right" and "Facing upstream" don't cut each other back and forth as the flood swings (minGapMs); left to
    // right still at once. Not said over a Field guide step that is saying it already.
    // "Facing upstream" never goes before a line just begun (it had cut "Now swim straight up" at 15%): it waits a moment.
    const common = { key: 'flow', id: flowTurnId, where: null, rank: 1.2, cutAfterMs: SPEECH.direction.turnCutAfterMs, minGapMs: SPEECH.direction.flowMinGapMs };
    out.push(facing ? { ...common, once: true, group: 'facing', skipIfSaying: 'face upstream now' } : { ...common, leadInMs: SPEECH.direction.leadInMs, repeatMs: SPEECH.direction.turnRepeatMs, group: 'turn', skipIfSaying: narrationText(flowTurnId) ?? undefined });
  }
  const focus = threatFocus(threats, fish);
  if (focus) {
    const t = focus.threat;
    // The hunter's name only: a marker's label may carry what to do ("bird · dive"), which read as "Bird · dive ahead"
    // (bug hunt 8); the warning line says what to do.
    const name = capitalise(t.label.split(' · ')[0] ?? t.label);
    out.push({ key: `threat:${t.kind}:${t.id}`, id: 'hud.cue.threat', what: name, where: whereAt(t.marker, `threat:${t.kind}:${t.id}`), rank: 0.5, leadInMs: SPEECH.direction.leadInMs });
    // The moment to act, said as it comes (keyboard-and-voice playtest 5).
    if (burstMoment(w, t)) out.push({ key: `now:${t.kind}:${t.id}`, id: 'hud.cue.burstNow', what: name, where: null, rank: 0, once: true, now: true });
  }
  // The places marked to go, said where they are: the way out first (keyboard-and-voice playtest 5).
  for (const t of threats) {
    const o = t.opening ? SPOKEN_OPENINGS[t.kind] : undefined;
    const at = wordsPoint(t);
    if (o) out.push({ key: `open:${t.kind}:${t.id}`, id: 'hud.cue.threat', what: o.what, where: whereAt(at, `open:${t.kind}:${t.id}`), rank: o.escape ? 0.6 : 1.5 });
  }
  for (const m of ways) out.push({ key: `way:${m.key}`, id: 'hud.cue.threat', what: m.what, where: whereAt(m.at, `way:${m.key}`), rank: m.escape ? 0.6 : 1.5 });
  if (w.stageId === 'fry' && threats.some((t) => t.kind === 'trout' && !t.tell)) {
    let best: { x: number; y: number; z: number } | null = null;
    let bestD = Infinity;
    for (const e of w.live('weed')) {
      const d = Math.hypot(e.pos.x - fish.x, e.pos.z - fish.z);
      if (d < bestD) {
        bestD = d;
        best = e.pos;
      }
    }
    // Where the screen's "weeds" mark is, if it shows (threats.ts fryEscapes), so the words and the mark agree; it is the
    // way out, said right after the hunter (it had waited 8 s behind other lines in the lesson).
    const mark = threats.find((t) => t.kind === 'weeds' && t.opening)?.marker ?? best;
    if (mark && best && bestD > IN_WEEDS) out.push({ key: 'weeds', id: 'fry.cue.weeds', where: whereAt(mark, 'weeds'), rank: 0.6 });
  }
  if (track?.lost) out.push({ key: 'track', id: 'return.cue.track', where: whereAt(track.pull, 'track'), rank: 1.5 });
  // The home water: the home branch at the fork, or the lake's plume once lost (AI first-timer round 2; wayCues.ts).
  // Up the wrong branch at the fork it is the way back out ("Back out behind you"), not where home's smell is.
  if (home?.showPull) {
    const where = whereAt(home.pull, home.back ? 'backOut' : 'home');
    // A mark that is not the smell of home says what it marks (review 15: the coast's "home river" mark, shown to a
    // stray whose scent smells of every river alike, was read as "The smell of home is ahead").
    out.push(home.back ? { key: 'backOut', id: 'hud.cue.threat', what: 'Back out', where, rank: 1.5 } : home.what ? { key: 'home', id: 'hud.cue.threat', what: home.what, where, rank: 1.5 } : { key: 'home', id: 'return.cue.home', where, rank: 1.5 });
  }
  // The smolt run's way to the sea, once lost (riverWay.ts; AI first-timer, round three).
  if (downstream) out.push({ key: 'downstream', id: 'hud.cue.threat', what: downstream.what ?? 'Downstream', where: whereAt(downstream, 'downstream'), rank: 1.5 });
  // Food: when its mark appears or moves on to other food, at most every SPEECH.food.gapMs (FoodVoice; review 18: said
  // through much of each lake day). Without FoodVoice's keys (tests), every food mark as before.
  if (!focus) {
    const food = extra.food ?? marks.filter((m) => m.kind === 'food').map((m) => ({ mark: m, key: `food:${m.label}` }));
    for (const f of food) out.push({ key: f.key, id: 'hud.cue.food', what: capitalise(f.mark.label), where: whereAt(f.mark, f.key), slow: true, rank: 1.5, ...(extra.food ? { once: true } : {}) });
  }
  // The lake's chip (the bird, the weeds' cover, warm water): its words when it shows and when it changes (review 18:
  // no chip was read aloud). A hunter's order goes with the way-out marks; the calm ones and warm water after them.
  const chip = extra.chip;
  if (chip) out.push({ key: 'chip', id: chip.id, where: null, rank: chip.calm ? 1.5 : 0.6, once: true, minGapMs: SPEECH.chip.minGapMs, againAfterMs: SPEECH.chip.againMs, skipIfSaying: narrationText(chip.id) ?? undefined });
  return out;
}

const capitalise = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * How the HUD's labels are set on this screen (markerLayout.ts MarkFont): wider on a short touch screen (touch.css), at
 * the caption size setting's scale (styles.css `.threat { font-size: calc(12px * var(--caption-scale)) }`).
 */
export function markFont(touch: boolean, vh: number): MarkFont {
  const base = framesFish(touch, vh) ? MARK_FONT_SHORT : MARK_FONT;
  const scale = typeof document === 'undefined' ? 1 : Number(getComputedStyle(document.documentElement).getPropertyValue('--caption-scale')) || 1;
  return scale === 1 ? base : { ...base, scale };
}

