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
import { HudView, type ThreatMarker } from '../../ui/hudView';
import { caption, narrationText, OBJECTIVES, sexSymbol, STAGE_TITLES } from '../../ui/text';
import { dryView } from '../../sim/challenges/dryRun';
import { FISH_FRAME, VITALS } from '../../ui/hudConfig';
import { heatTollBar, waterBars } from '../../ui/waterHud';
import { groundsHeat } from '../../sim/stages/heatToll';
import type { App } from '../App';
import { activeThreats, threatFocus, type ActiveThreat } from '../../render/threats';
import { whereOnScreen, type DirCue } from '../directionVoice';
import { SPEECH } from '../../ui/speechConfig';
import { access } from '../../ui/accessibility';
import { behindLabels, clearOfGuide, edgeShadow, FLOW_FACING, MarkWords, placeOnScreen, returnMarkers, spreadEdgeMarkers, trackForMarks, threatMarkers, trackEdgeCue, Vitals } from '../../ui/vitals';
import { foodMarks } from '../../render/foodMarks';
import { fryView } from '../../sim/stages/fry';
import { bearEscapeView, bearGoView, fishWay, netAhead, trackView } from '../../sim/stages/return';
import { layoutMarkers, layoutOffTouch, NetGapPointer, placedMemory, touchKeepOut, type Box, type EdgeBox, type NetLines } from '../../ui/markerLayout';
import { touchActive } from '../../input/touchMode';
import { hideMark } from '../../ui/sculpinWay';
import { FALLS_LABELS, FallsWay } from '../../ui/fallsWay';
import { lakeFatChip } from '../../ui/lakeFat';
import { BranchMemory, escapeMark, goMark, HOME_LABELS, homeEdgeCue, homeMark, homeWay, ledgeMark, siltMark, STUCK_LABELS, upstreamEdgeCue, wayOnEdgeCue } from '../../ui/wayCues';
import { bankChipId, fryCoverChip, RIVER_WAY_LABELS, smoltBirdChip, SmoltWayWatch } from '../../ui/riverWay';
import { COAST_LABELS, CoastWay, coastWayEdgeCue, coastWayMark } from '../../ui/coastWay';
import { eggWayMark } from '../../ui/eggWay';
import { fishFrameShift, framesFish } from '../../ui/fishFrame';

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
    // one of the keep-out boxes already.
    const out = touch ? layoutMarkers(ms, this.keepOut, vw, vh, this.lastPlaced) : layoutOffTouch(clearOfGuide(ms, this.mapAt), this.guideAt, this.captionAt, vw, vh, this.lastPlaced, this.objectiveAt, [this.barsAt]);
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
  private covered(x: number, y: number): boolean {
    // The name line's full-width row is left out: a spot just under the top of the screen is still seen.
    return this.keepOut.some((b) => !(b.x0 === 0 && b.x1 === 1 && b.y0 === 0) && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1);
  }
  /** Where the markers were drawn last frame (the layout's memory: a marker moved off a box doesn't swap places; bug hunt 8). */
  private lastPlaced = new Map<string, { x: number; y: number }>();

  update(app: App, w: World, frameDt: number): void {
    // Performance: HudView writes to the DOM only when something shown has changed.
    const hud = this.hud;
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
    hud.text('hud-objective', w.challenge ? (app.hudDetailed ? (caption('card.dry.goal') ?? '') : '') : asked || fresh ? OBJECTIVES[w.stageId] : '');
    // Shown only because the stage has just begun (a short touch screen leaves it out then: styles.css).
    hud.toggle('hud-objective', 'auto', !w.challenge && fresh && !asked);
    hud.text('hud-hint', app.mode === 'playing' ? hudHint(app.input.locked) : '');

    // Immersive state: the edges darken as the fish weakens.
    const alevin = alevinView(w);
    // "The current is working you loose" goes once the drift has eased (the sim re-arms the line then): it had
    // stayed up into the next step, beside "crawl out" (AI first-timer playtest).
    // It goes as soon as the alevin faces upstream again, too (AI first-timer, round three: the line stayed up after
    // the guide's facing line said "facing upstream").
    if (alevin && (!alevin.loosening || facingUpstream(w, alevin))) app.messages.withdraw('egg.loosening');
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
    // Not threats (AI first-timer playtest): the food the guide's step asks for, the season's two food patches at
    // sea, and a hunter passing at the edge of sight that a caption names (src/render/foodMarks.ts).
    const tod = fv?.tod ?? null;
    const pointFood = playing && app.messages.guide.pointing() === 'food' && tod !== 'night';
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
    const marks = playing ? foodMarks(w, { pointFood, day: tod === 'day', seasonAge, sinceBite }) : [];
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
    const go = doc || !playing ? null : goMark(w, project);
    // (Worked out once a frame: the spoken directions below say it too.)
    const escape = doc || !playing ? null : bearEscapeView(w);
    const way = doc || !playing ? [] : [go ? null : homeMark(w, project, knownBranch), escapeMark(w, project, escape), go, app.messages.guide.pointing() === 'ledge' ? ledgeMark(w, project) : null, siltMark(w, project), hideMark(w, project), this.fallsWay.mark(w, project, (x, y) => this.covered(x, y)), this.branches.mark(w, project), this.vitals.stuck.mark(w, project, knownBranch)].filter((m): m is NonNullable<typeof m> => !!m);
    // The pocket's way out (eggWay.ts): AI phone playtest 4.
    if (!doc && playing) {
      const egg = eggWayMark(w, project);
      if (egg) way.push(egg);
    }
    // The smolt run's downstream mark, and the coast's home-river mark once the fish has left it (AI first-timer, round three).
    const sway = this.smoltWay.step(w, playing ? frameDt : 0);
    // The coast: the home river's mouth once left, or once lost among the mouths (AI Wild playtest 5), said once.
    const coastMark = playing ? this.coastWay.step(w, frameDt) : null;
    if (coastMark?.fresh && coastMark.lost) app.messages.caption('return.mouthsLost');
    if (!doc && playing) {
      if (sway.downstream) way.push(...threatMarkers([sway.downstream], project, w.body.pos));
      const mouth = coastWayMark(coastMark, project);
      if (mouth) way.push(mouth);
    }
    const markers = [...threatMarkers(threats, project, w.body.pos), ...marks.map((m) => ({ ...placeOnScreen(project(m.x, m.y, m.z)), label: m.label, hot: false, kind: m.kind, dy: m.y - w.body.pos.y })), ...coast, ...way];
    // Edge arrows say which way to turn (and a place to go well above or below says rise or dive): AI Wild playtest 2b.
    hud.threats('threats', doc || !markers.length ? [] : this.layout(spreadEdgeMarkers(this.markWords.apply(behindLabels(markers)))));
    // The way on, as the marks say to turn toward it: a bank chip that names a turn takes the same one (kv playtest 5).
    const markTurn = doc || !markers.length ? null : this.markWords.turnFor(WAY_ON_LABELS);
    hud.edgeShadow('edge-shadow', doc ? edgeShadow(threats, w.body.pos, project) : null);
    this.frameFish(app, w, playing);
    // The home river's mouth too, once left (review 12: its line says it is marked).
    // And the smolt run's way on (review 13: "the way marked" in the estuary had nothing to show in Documentary view).
    hud.edgeShadow('edge-pull', doc ? (trackEdgeCue(track, project) ?? (playing ? (homeEdgeCue(w, project, knownBranch) ?? coastWayEdgeCue(coastMark, project) ?? wayOnEdgeCue(sway.downstream?.marker ?? null, project) ?? upstreamEdgeCue(this.vitals.stuck, w, project, knownBranch)) : null)) : null);
    const wayChip = smoltBirdChip(w) ?? fryCoverChip(w) ?? (sway.bank ? { id: bankChipId(markTurn ?? sway.bankSide, false), calm: false } : null) ?? lakeFatChip(w) ?? fedChip;
    this.vitals.update(hud, w, frameDt, playing, { documentary: doc, knownBranch, guideSays: (id) => app.messages.guide.says(id), project, wayChip, wayTurn: markTurn, coastWay: coastMark?.at ?? null });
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
      const go = bearGoView(w);
      if (go) ways.push({ key: 'go', what: SPOKEN_MARKS.go, at: go.at, escape: true });
      const falls = this.fallsWay.shown();
      if (falls) ways.push({ key: `falls:${falls.label}`, what: SPOKEN_MARKS.falls[falls.label] ?? capitalise(falls.label), at: falls.at });
    }
    // While a bear's out-of-reach or go mark is said, not the smell of home too (in the lake it lies past the bear).
    const bearWay = ways.some((m) => m.key.startsWith('escape') || m.key === 'go');
    const downstream = sway.downstream ? { ...sway.downstream.marker, what: sway.downstream.label === RIVER_WAY_LABELS.sea ? 'The open sea' : 'Downstream' } : null;
    if (playing && !doc) app.messages.directions(directionCues(w, threats, marks, track, this.vitals.flowTurnId, fromFish, said && !bearWay ? { showPull: true, pull: said.at, back: said.back, ...('what' in said ? { what: said.what } : {}) } : null, downstream, ways));

    // The ocean map: shown through each time skip at sea, and for the first moments of the season after it.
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

/** The marks that show the way on (the smolt run's downstream and open sea, the home river's upstream, the fork's home). */
// The plunge pool's marks too (review 15: there the stuck chip turned by its own reckoning, which swapped sides as the
// mark behind the fish wobbled about straight back, while the mark's arrow kept its side).
export const WAY_ON_LABELS: readonly string[] = [RIVER_WAY_LABELS.downstream, RIVER_WAY_LABELS.sea, STUCK_LABELS.upstream, HOME_LABELS.home, HOME_LABELS.back, COAST_LABELS.home, COAST_LABELS.back, FALLS_LABELS.run, FALLS_LABELS.leap, FALLS_LABELS.unseen];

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
  outlet: { what: 'The outlet', escape: false },
  stay: { what: 'The weeds to stay in', escape: false },
  redd: { what: 'Your redd', escape: false },
  mate: { what: 'Your female', escape: false },
};

/** What the bear's and the plunge pool's marks are called read aloud (review 15). */
export const SPOKEN_MARKS: { escape: string; drift: string; go: string; homeRiver: string; falls: Readonly<Record<string, string>> } = {
  homeRiver: 'The home river',
  escape: 'Out of reach',
  drift: 'Let go of every key and drift back, out of reach',
  go: 'Go now, past the bear',
  falls: { [FALLS_LABELS.run]: 'The place to run from', [FALLS_LABELS.leap]: 'The place to leap', [FALLS_LABELS.unseen]: 'The falls, to leap' },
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
): DirCue[] {
  const out: DirCue[] = [];
  const fish = w.body.pos;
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
    out.push({ key: `threat:${t.kind}:${t.id}`, id: 'hud.cue.threat', what: name, where: whereOnScreen(project(t.marker.x, t.marker.y, t.marker.z)), rank: 0.5, leadInMs: SPEECH.direction.leadInMs });
    // The moment to act, said as it comes (keyboard-and-voice playtest 5).
    if (burstMoment(w, t)) out.push({ key: `now:${t.kind}:${t.id}`, id: 'hud.cue.burstNow', what: name, where: null, rank: 0, once: true, now: true });
  }
  // The places marked to go, said where they are: the way out first (keyboard-and-voice playtest 5).
  for (const t of threats) {
    const o = t.opening ? SPOKEN_OPENINGS[t.kind] : undefined;
    if (o) out.push({ key: `open:${t.kind}:${t.id}`, id: 'hud.cue.threat', what: o.what, where: whereOnScreen(project(t.marker.x, t.marker.y, t.marker.z)), rank: o.escape ? 0.6 : 1.5 });
  }
  for (const m of ways) out.push({ key: `way:${m.key}`, id: 'hud.cue.threat', what: m.what, where: whereOnScreen(project(m.at.x, m.at.y, m.at.z)), rank: m.escape ? 0.6 : 1.5 });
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
    if (mark && best && bestD > IN_WEEDS) out.push({ key: 'weeds', id: 'fry.cue.weeds', where: whereOnScreen(project(mark.x, mark.y, mark.z)), rank: 0.6 });
  }
  if (track?.lost) out.push({ key: 'track', id: 'return.cue.track', where: whereOnScreen(project(track.pull.x, track.pull.y, track.pull.z)), rank: 1.5 });
  // The home water: the home branch at the fork, or the lake's plume once lost (AI first-timer round 2; wayCues.ts).
  // Up the wrong branch at the fork it is the way back out ("Back out behind you"), not where home's smell is.
  if (home?.showPull) {
    const where = whereOnScreen(project(home.pull.x, home.pull.y, home.pull.z));
    // A mark that is not the smell of home says what it marks (review 15: the coast's "home river" mark, shown to a
    // stray whose scent smells of every river alike, was read as "The smell of home is ahead").
    out.push(home.back ? { key: 'backOut', id: 'hud.cue.threat', what: 'Back out', where, rank: 1.5 } : home.what ? { key: 'home', id: 'hud.cue.threat', what: home.what, where, rank: 1.5 } : { key: 'home', id: 'return.cue.home', where, rank: 1.5 });
  }
  // The smolt run's way to the sea, once lost (riverWay.ts; AI first-timer, round three).
  if (downstream) out.push({ key: 'downstream', id: 'hud.cue.threat', what: downstream.what ?? 'Downstream', where: whereOnScreen(project(downstream.x, downstream.y, downstream.z)), rank: 1.5 });
  if (!focus) for (const m of marks) if (m.kind === 'food') out.push({ key: `food:${m.label}`, id: 'hud.cue.food', what: capitalise(m.label), where: whereOnScreen(project(m.x, m.y, m.z)), slow: true, rank: 1.5 });
  return out;
}

const capitalise = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
