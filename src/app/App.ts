/**
 * The game shell's coordinator: the app state, mode changes, the fixed-step
 * loop, saving, and the flow from one life to the next. Each screen lives in
 * src/app/screens/ (one module per screen, each with a `show…` function);
 * captions, flashes, journal toasts and the Field guide go out through
 * `messages` (src/app/messages.ts). The simulation lives in src/sim; drawing in src/render.
 */
// Photo mode (src/ui/photoMode.ts, src/render/photoRig.ts): openPhoto / closePhoto below.
import { setLookSetting } from '../render/look/look';
import { guideLifeKey, stillLearning } from './guidance';
import { PhotoMode } from '../ui/photoMode';
import { AudioEngine } from '../audio/engine';
import type { Phase } from '../audio/mood';
import paramFile from '../data/params.json';
import { Input } from '../input/input';
import { ViewKey } from '../input/viewKey';
import { Renderer } from '../render/Renderer';
import { Graphics, isQualitySetting, quality } from '../render/quality';
import { detectSoftwareGL } from '../render/qualityRender';
import { foundFromStray, foundLineage, siblingsFor, startsAsAdult, type FoundOptions, type LifeRecord, type Lineage } from '../sim/lineage';
import { Params, type Difficulty, type ParamFile } from '../sim/params';
import type { FishIdentity, Sex, SimEvent, StageId } from '../sim/types';
import { World } from '../sim/world';
import { seasonPassHeldByBear, seasonPassReady } from '../sim/stages/spawn';
import { bearSwipeAtHer, seasonPassed } from '../sim/stages/spawn/seasonPass';
import { fryView } from '../sim/stages/fry';
import { GORE } from '../render/goreConfig';
import { endSeasonCover, seasonCoverGoes, seasonCoverShown, showSeasonCover } from '../ui/seasonCover';
import { challengeSetup, type ChallengeId } from '../sim/challenges';
import { addToArchive, clearSave, readSave, writeSave, type LifeSave, type SaveFile } from '../save/save';
import { askPersistOnce } from '../save/persist';
import { $ } from '../ui/dom';
// Menus: arrow keys / D-pad move focus, Enter / A choose, Esc / B go back one level (src/ui/menuNav.ts).
import { MenuNav } from '../ui/menuNav';
import { hasRecording, loadNarration, onSpeaking, recordingUrl } from '../ui/narration';
import { caption, narrationText, useDocWords } from '../ui/text';
// Field journal and guided first life: see the section of the same name below.
import { FieldJournal } from '../ui/journal';
import { applyAccess, gameSpeed } from '../ui/accessibility';
import type { DebugPanel } from './debugPanel';
// Play log (opt-in, local only): src/telemetry/playLog.ts; one hook in handleEvents, a tab in screens/settings.ts.
import { PlayLog } from '../telemetry/playLog';
import { access } from '../ui/accessibility';
import { Messages, screenId } from './messages';
import { addedWarningLines, bearWay, bearWayLine, fatAwareLine, goLine, heldBack, lakeBearLine, lakeWaitLine, lureLine, placeLine, strayLine } from './captionConfig';
import { atFallsPool, inRapids } from '../ui/wayCues';
import { fryTwoHunters } from '../render/threats';
import { buildSave } from './saving';
import { loadSettings, QUALITY_URL_PARAM, saveSettings } from './settings';
import { onDeath, showDeath } from './screens/death';
import { challengeScreens, debugPanelModule, endOfLifeScreens, showScreenUnavailable, withScreen } from './lazyScreens';
import { openJournal } from './screens/journal';
import { applySound, refreshGraphicsControls } from './screens/options';
import { showPauseMenu } from './screens/pause';
import { PlayHud } from './screens/play';
import { hideScreen } from './screens/screen';
import { showStageCard } from './screens/stageCard';
import { showTitle } from './screens/title';
import { CHALLENGE_ENTRY } from './challengeEntry';
import { weatherSound } from './weatherSound';
import { TitleView } from './titleView';
import { StagePrep } from './stagePrep';
import { recordFinishedLife } from './lifeEnd';
// Touch and tablets: on-screen controls (src/ui/touchControls.ts), touch detection and Auto's start on phones (src/input/touchMode.ts).
import { TouchControls } from '../ui/touchControls';
import { autoStartLevel, readDevice, refreshTouchMode, touchActive, watchForTouch } from '../input/touchMode';

const FILE = paramFile as ParamFile;

type Mode = 'menu' | 'playing' | 'paused' | 'photo';

export class App {
  readonly renderer: Renderer;
  /** Graphics quality: the player's preset, and Auto stepping down on slow machines. */
  readonly graphics: Graphics;
  readonly input: Input;
  readonly audio = new AudioEngine({ has: hasRecording, url: recordingUrl });
  /** Captions, edge flashes, journal toasts and the Field guide: all on-screen messages go out through here. */
  readonly messages = new Messages();
  params: Params = new Params(FILE, 'fieldGuide');
  mode: Mode = 'menu';
  lineage: Lineage | null = null;
  world: World | null = null;
  archive: Lineage[] = [];
  settings = loadSettings();
  hudDetailed = false;
  /** Fish of this life who died so far (screens/death.ts, screens/endOfLife.ts). */
  deaths: LifeRecord['deaths'] = [];
  /** Offspring on offer at the end of a life, until one is chosen. Saved, so a reload reopens the choice. */
  pendingKids: FishIdentity[] | null = null;
  /** Years this life's fish spent in the lake, once it has left (route map, saved with the life); null before. */
  lakeYears: number | null = null;
  /** The channel this fish took where the smolt run's river splits (noted from its caption; not saved): the stage cards' map. */
  smoltChannel: 'main' | 'side' | null = null;
  private lifeSeed = 1;
  private acc = 0;
  private last = performance.now();
  /** Smoothed frames per second (the debug panel shows it). */
  fps = 0;
  /** The HUD while playing (screens/play.ts). */
  private readonly playHud = new PlayHud();
  /** On the title screen (or setting up a new lineage from it). */
  atTitle = true;
  /** In the end-of-life sequence and recap. */
  ending = false;
  readonly debug = new URLSearchParams(location.search).has('debug');
  /** The ?debug=1 panel, loaded only with ?debug (lazyScreens.ts). */
  private debugPanel: DebugPanel | null = null;
  readonly playLog = new PlayLog(() => ({ graphics: this.graphics.describe(), gameSpeed: gameSpeed(), guidance: !!this.world && this.guided(this.world), gore: this.settings.gore, cinematics: access().cinematics, reducedMotion: access().reducedMotion, documentaryView: access().documentaryView }));

  constructor(private readonly canvas: HTMLCanvasElement) {
    // Quality first: the WebGL context's antialiasing is fixed when it is made.
    // ?quality=low|medium|high|auto overrides the saved setting for this load (review screenshots).
    const urlQuality = new URLSearchParams(location.search).get(QUALITY_URL_PARAM);
    // The look on High (Settings, Graphics; ?look=real|plain overrides it for this load), before any scene is built.
    setLookSetting(this.settings.look);
    this.graphics = new Graphics(isQualitySetting(urlQuality) ? urlQuality : this.settings.quality, autoStartLevel(readDevice(), detectSoftwareGL()));
    this.renderer = new Renderer(canvas);
    this.renderer.applyQuality(quality, false);
    this.titleView = new TitleView(this.renderer);
    this.graphics.onChange = (q, change) => {
      this.renderer.applyQuality(q, change.rebuild);
      this.titleView.backdrop.invalidate();
      refreshGraphicsControls(this.graphics);
    };
    this.input = new Input(canvas);
    this.photo = new PhotoMode({ renderer: this.renderer, stageId: () => this.world?.stageId ?? 'photo', leave: () => this.closePhoto() });
    this.input.onKey = (code) => this.onKey(code);
    watchForTouch();
    this.touchUi = new TouchControls(this.input, $('app'));
    this.menuNav = new MenuNav($('screen'), () => this.mode === 'menu' || this.mode === 'paused');
    this.menuNav.onBack = () => this.menuBack();
    this.renderer.gore.mode = this.settings.gore;
    canvas.addEventListener('click', () => {
      if (this.mode === 'playing') this.input.requestLock();
    });
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && this.mode === 'playing' && this.world?.status === 'playing' && this.wasLocked) this.pause();
      this.wasLocked = !!document.pointerLockElement;
      // Text diet: the first time the mouse takes over steering, a note says how to get the pointer back.
      if (document.pointerLockElement && this.mode === 'playing') this.messages.pointerLocked();
    });
    this.messages.guided = () => !!this.world && this.guided(this.world);
    window.addEventListener('resize', () => this.resize());
    // Leaving the tab, or turning a phone upright (the rotate overlay covers the game), pauses play.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pauseIfPlaying();
      // A hidden tab gets no frames, so nothing stops speech or sound there: do it now (bug hunt 6).
      if (document.hidden) this.messages.stopSpeech();
      this.audio.setHidden(document.hidden);
    });
    try {
      matchMedia('(orientation: portrait) and (max-width: 600px)').addEventListener('change', (e) => {
        if (e.matches && touchActive()) this.pauseIfPlaying();
      });
    } catch {
      // No media query events: the overlay still shows; Pause is still there.
    }
    // Browsers only allow sound after a user gesture: start it on the first one.
    const unlock = () => this.audio.unlock();
    document.addEventListener('pointerdown', unlock, true);
    document.addEventListener('keydown', (e) => e.key !== 'Escape' && unlock(), true);
    onSpeaking((on) => this.audio.setDucked(on));
    if (this.debug) withScreen(debugPanelModule, (m) => (this.debugPanel = new m.DebugPanel(this)));
    applySound(this);
    applyAccess();
    this.resize();
    requestAnimationFrame((t) => this.frame(t));
  }

  private wasLocked = false;
  /** Builds a stage behind its card and warms its shaders before it is drawn (stagePrep.ts). */
  readonly stagePrep = new StagePrep();
  /** The living backdrop behind the title (titleView.ts). */
  readonly titleView: TitleView;
  readonly menuNav: MenuNav;
  /** On-screen touch controls, shown only in play with touch on. */
  readonly touchUi: TouchControls;
  /** Photo mode's panel and controls; the mode it was opened from comes back on leaving. */
  readonly photo: PhotoMode;
  private photoFrom: 'playing' | 'paused' = 'playing';

  async boot(): Promise<void> {
    void loadNarration();
    const save = await readSave();
    if (save) this.archive = save.archive ?? [];
    this.showTitle(save);
  }

  private resize(): void {
    this.renderer.resize(window.innerWidth, window.innerHeight);
  }

  // ---------- Loop ----------

  private frame(now: number): void {
    const frameDt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.fps = this.fps * 0.9 + (frameDt > 0 ? 1 / frameDt : 60) * 0.1;
    // Documentary view's words are chosen before this frame's captions are sent (handleEvents runs before the HUD's
    // update, which also sets it): a warning in a stage's first frame had the ordinary words.
    useDocWords(access().documentaryView);
    const w = this.world;
    // The view key: acted on when it comes up, or held long enough for first person (viewKey.ts).
    const viewAct = this.viewKey.step(now, this.input.isHeld('view'));
    if (viewAct === 'toggle') this.toggleView();
    else if (viewAct === 'first') this.renderer.firstPerson();
    // "Let the season pass" runs the rest of the season in one step, a frozen moment on a slow device: its card is
    // put up first and painted, and the pass runs on the next frame (src/ui/seasonCover.ts; bug hunt 8).
    const passNow = this.passPending(w);
    const coverFirst = passNow && !seasonCoverShown();
    if (coverFirst) showSeasonCover($('app'));
    // The touch stick turns the alevin on the spot in the gravel (touchPad.ts; AI phone playtest 4).
    this.input.touch.egg = w?.stageId === 'egg';
    if (w && this.mode === 'playing' && w.status === 'playing' && !coverFirst) {
      this.acc += frameDt * gameSpeed(); // the slow-game option steps the fixed 60 Hz sim less often
      let steps = 0;
      while (this.acc >= w.dt && steps < 8) {
        w.step(this.input.consume());
        this.acc -= w.dt;
        steps++;
        if (w.status !== 'playing') break;
      }
      this.handleEvents(w.drainEvents());
      this.afterStatus(w);
      // Auto quality measures frame times only while the game is being played.
      this.graphics.frame(now / 1000, w.stageIndex);
    } else if (!coverFirst) {
      this.acc = 0;
    }
    // The cover goes once the pass has run (the post-spawn sequence is up under it), or at once if it didn't run; it
    // stays while the press still waits for a sim step (a fast display or a slow game speed has frames without one:
    // review 10, the card had blinked on and off every other frame until a step came).
    if (seasonCoverGoes(seasonCoverShown(), coverFirst, this.passPending(w))) endSeasonCover(w && seasonPassed(w) ? GORE.end.fadeMs : 0);
    this.messages.frame(frameDt * 1000, !!w && this.mode === 'playing' && w.status === 'playing');
    if (this.mode === 'photo') this.photo.frame(frameDt);
    // A stage new to the renderer is made behind its card before it is drawn (stagePrep.ts).
    const drawWorld = !!w && !this.atTitle && this.stagePrep.frame(this, w);
    // The title's backdrop, or the game's world behind cards, menus and play.
    const backdrop = this.titleView.frame(this, now, frameDt);
    if (w && !backdrop && drawWorld) {
      this.renderer.cinematics.running = this.mode === 'playing'; // cinematic shots hold while paused
      this.renderer.render(w, frameDt);
      this.playHud.feelHits(this, w);
      this.playHud.update(this, w, frameDt);
    } else this.playHud.clear();
    this.audio.update(frameDt, w, this.audioPhase());
    // Rain and wind for the sound (a stub for the sound work; weatherSound.ts).
    if (w) weatherSound(this.audio, this.renderer.weather);
    // Paused: the scene dims and captions, toasts and the guide hide behind the menu (styles.css).
    document.body.classList.toggle('paused', this.mode === 'paused');
    refreshTouchMode();
    // A challenge has nothing to act on: no Act button.
    this.touchUi.frame(!!w && this.mode === 'playing' && w.status === 'playing' && !this.ending && touchActive(), w?.challenge ? null : (w?.stageId ?? null), this.hudDetailed, !w || w.challenge ? false : seasonPassReady(w) ? 'ready' : seasonPassHeldByBear(w) ? 'bear' : false, w?.fish.id ?? '');
    if (this.debug) this.debugPanel?.update();
    requestAnimationFrame((t) => this.frame(t));
  }

  /** Advance the simulation by n steps (tests and playtest tools). */
  stepSim(n: number): void {
    const w = this.world;
    if (!w || this.mode === 'photo') return; // nothing in the sim changes in photo mode
    for (let i = 0; i < n && w.status === 'playing'; i++) w.step(this.input.consume());
    this.handleEvents(w.drainEvents());
    this.afterStatus(w);
  }

  private handleEvents(events: SimEvent[]): void {
    this.messages.setStage(this.world?.stageId ?? null);
    this.audio.onEvents(events);
    this.renderer.gore.onEvents(events, this.world);
    this.renderer.cinematics.onEvents(events, this.world);
    this.journalAndGuideEvents(events);
    // Challenges are played outside the lineage: not in the play log either.
    if (!this.world?.challenge) this.playLog.observe(this.world, events, this.renderer.gore.tracker.hits);
    // A challenge that has just ended says its last line on the result screen (screens/challenge.ts): shown and read
    // as a caption too, it was read aloud, cut and read again from the start (Running dry bug hunt).
    const challengeOver = !!this.world?.challenge && this.world.status !== 'playing';
    for (const ev of events) {
      if (ev.type === 'caption' || ev.type === 'reveal' || ev.type === 'spawned') {
        if (ev.key && !challengeOver) {
          if (ev.key === 'fry.leave' || ev.key === 'fry.leaveSecond') this.lakeYears = ev.key === 'fry.leave' ? 1 : 2;
          if (ev.key === 'smolt.mainChannel' || ev.key === 'smolt.sideChannel') this.smoltChannel = ev.key === 'smolt.sideChannel' ? 'side' : 'main';
          // Low on fat, a bear line offers only the wait out of reach (captionConfig.ts fatAwareLine).
          // A stray adult's own words where a line calls this river its home (captionConfig.ts strayLine).
          // A bear's line says the way out its mark shows (captionConfig.ts bearWayLine), a lure's that a hook is more
          // than low fat can pay (lureLine); a bear's second missed swipe at this fish says it rests long now (goLine).
          const key = this.world ? goLine(lakeWaitLine(strayLine(this.bearLine(placeLine(fatAwareLine(lureLine(ev.key, this.world.progress.fat), this.world.stageId, this.world.progress.fat), inRapids(this.world), atFallsPool(this.world))), this.world.strayAdult), this.world), this.world) : ev.key;
          // "Sink deeper" while the pocket's still water says crawl out (AI first-timer round 4): not said then.
          if (this.world && heldBack(key, this.world)) continue;
          this.messages.caption(key, ev.vars);
          this.lastCaption = caption(screenId(key), ev.vars);
          this.lastSaid = narrationText(screenId(key), ev.vars);
          this.lastSaidKey = { id: screenId(key), vars: ev.vars ?? {} };
        }
      } else if (ev.type === 'warning') {
        this.messages.flash(ev.key === 'opening' ? 'opening' : 'on');
      } else if (ev.type === 'checkpoint') {
        // Mid-stage checkpoints (fry winter, second summer, home river) are kept on disk too.
        void this.save();
      }
    }
    // Every bear warning on the return says something (keyboard-and-voice playtest: the sim says its bear line once a
    // stage, so a second bear took the last fish of the brood with no caption and nothing read aloud).
    if (this.world && !this.world.challenge && this.world.status === 'playing') for (const id of addedWarningLines(events, this.world.stageId, atFallsPool(this.world), fryView(this.world)?.phase === 'lesson', fryTwoHunters(this.world), this.world.stageId === 'spawn' && bearSwipeAtHer(this.world))) this.messages.caption(this.bearLine(fatAwareLine(lakeBearLine(id, this.world), this.world.stageId, this.world.progress.fat)));
  }

  /** A return bear line as the way out of its reach is now (captionConfig.ts bearWayLine). */
  private bearLine(id: string): string {
    const w = this.world;
    return w && w.stageId === 'return' ? bearWayLine(id, bearWay(w), w.body.pos.x) : id;
  }

  /** "Let the season pass" pressed and not yet run by a sim step (the season cover's frame logic, seasonCover.ts). */
  private passPending(w: World | null): boolean {
    return !!w && this.mode === 'playing' && w.status === 'playing' && !w.challenge && this.input.pressedSince('pass') && seasonPassReady(w);
  }

  private lastHandledStatus = '';
  private lastCaption: string | null = null;
  /** The same line as read aloud (no key names), for the stage card to speak (bug hunt 5). */
  private lastSaid: string | null = null;
  private lastSaidKey: { id: string; vars: Record<string, string | number> } | null = null;
  /** Events from a stage's start, shown once the player presses Begin/Continue. */
  pending: SimEvent[] = [];

  /** Hand a finished stage, a death or a finished life to its screen (once per status). */
  afterStatus(w: World): void {
    // Which fish is part of the key: a sibling resumes at the same checkpoint time, so two deaths there
    // before a frame has run would otherwise look like one and the second would never be handled.
    const key = `${w.status}:${w.stageIndex}:${w.time.toFixed(3)}:${w.siblingsLeft}:${w.fish.name}`;
    if (w.status === 'playing' || this.lastHandledStatus === key) return;
    this.lastHandledStatus = key;
    if (w.challenge) {
      // Out of play at once; the challenge's result screen loads with its file (src/app/lazyScreens.ts).
      this.mode = 'menu';
      this.input.releaseLock();
      this.setHudVisible(false);
      withScreen(challengeScreens, (m) => m.onChallengeEnd(this, w), () => showScreenUnavailable());
    }
    else if (w.status === 'stageComplete') this.onStageComplete(w);
    else if (w.status === 'dead') onDeath(this, w);
    else if (w.status === 'lifeComplete') {
      // Recorded and saved at once, in this file; the sequence and the recap are fetched (lifeEnd.ts, review 10).
      const done = recordFinishedLife(this, w);
      if (done) withScreen(endOfLifeScreens, (m) => void m.onLifeComplete(this, w, done), () => showScreenUnavailable());
    }
  }

  private onKey(code: string): void {
    if (this.mode === 'photo') return this.photoKey(code);
    if (code === 'KeyP' && this.mode === 'playing') return this.openPhoto();
    if (this.journalKey(code)) return;
    if (code === 'Escape' && this.mode === 'playing') this.pause();
    else if (code === 'Escape') this.menuBack();
    else if (code === 'KeyV') this.viewKey.press(performance.now());
    else if (code === 'KeyH') this.hudDetailed = !this.hudDetailed;
    else if (code === 'KeyM') this.toggleMute();
  }

  /** Esc or the pad's B in a menu: back one level (the pause menu's Back is Resume). */
  private menuBack(): void {
    if (this.journalBack) return this.journalBack();
    if (!this.menuNav.back() && this.mode === 'paused') this.resume();
  }

  /** The view key (viewKey.ts): a tap switches chase and high (and leaves first person), a hold goes to first person. */
  private readonly viewKey = new ViewKey();

  /** Chase or high view; from first person, back to the one it came from. */
  toggleView(): void {
    this.renderer.toggleView();
  }

  setHudVisible(visible: boolean): void {
    $('hud').hidden = !visible;
  }

  // ---------- Sound ----------

  private audioPhase(): Phase {
    if (this.ending) return 'end';
    if (this.atTitle) return 'title';
    return this.mode === 'playing' ? 'playing' : this.mode === 'paused' || this.mode === 'photo' ? 'paused' : 'menu';
  }

  toggleMute(): void {
    this.settings.muted = !this.settings.muted;
    saveSettings(this.settings);
    applySound(this);
  }

  // ---------- Life to life ----------

  showTitle(save: SaveFile | null): void {
    showTitle(this, save);
  }

  setDifficulty(d: Difficulty): void {
    this.params = new Params(FILE, d);
  }

  /** Found a new lineage (setup screen) and start its first life. */
  foundLineage(opts: FoundOptions): void {
    this.setDifficulty(opts.difficulty);
    this.retireLineage();
    this.lineage = foundLineage(this.params, opts);
    // Ask the browser to keep the save, once per browser, now that a click started a line (persist.ts).
    void askPersistOnce();
    this.deaths = [];
    this.pendingKids = null;
    this.startLife(null);
  }

  /** A stray carries on an extinct line in the same river. */
  foundFromStray(l: Lineage, seed: number, name: string, sex?: Sex): void {
    this.lineage = foundFromStray(this.params, l, seed, name, sex);
    void askPersistOnce();
    this.deaths = [];
    this.pendingKids = null;
    this.startLife(null);
  }

  continueSave(save: SaveFile): void {
    // A line started before the game asked for persistent storage is asked on its first Continue instead.
    void askPersistOnce();
    this.lineage = save.lineage;
    this.archive = save.archive ?? [];
    this.params = new Params(FILE, save.lineage.difficulty);
    this.deaths = save.life?.deaths ?? [];
    this.pendingKids = save.life ? null : (save.pendingOffspring ?? null);
    const last = save.lineage.records.at(-1);
    if (this.pendingKids?.length && last) {
      this.atTitle = false;
      const kids = this.pendingKids;
      withScreen(endOfLifeScreens, (m) => m.showOffspringChoice(this, last, kids), () => showScreenUnavailable());
      return;
    }
    this.pendingKids = null;
    this.startLife(save.life);
  }

  startLife(resume: LifeSave | null): void {
    const l = this.lineage;
    if (!l) return;
    this.atTitle = false;
    this.ending = false;
    this.lifeSeed = resume?.seed ?? Math.floor(Math.random() * 2 ** 31);
    this.lakeYears = resume?.lakeYears ?? null;
    this.smoltChannel = null;
    const firstLife = resume?.firstLife ?? l.records.length === 0;
    const w = new World(this.params, {
      fish: l.current,
      conditions: l.conditions,
      difficulty: l.difficulty,
      siblings: resume?.siblingsLeft ?? siblingsFor(this.params, l),
      seed: this.lifeSeed,
      firstLife,
      // A life the Field guide still guides keeps the fry lesson's first-life timing (a guided stray; round 2b).
      lessonGrace: firstLife || this.guidedLife(),
      // A Wild line founded by a stray adult: its first life starts at the return, in from the sea (lineage.strayAdult).
      strayAdult: startsAsAdult(l),
    });
    if (resume) {
      // The constructor starts the egg stage; drop its events so they don't show over the resumed stage.
      w.drainEvents();
      // A sibling that had restarted the nest after a death there keeps its shorter nest on Wild (eggThreats.ts fullNest).
      w.nestRetry = resume.deaths.some((d) => d.stage === 'egg');
      w.restore(resume.checkpoint, resume.seaWarmth ?? null);
      w.siblingsLeft = resume.siblingsLeft;
      // The saved fish had just died (the save was made on its death screen): reopen that screen.
      const last = resume.deaths.at(-1);
      if (last && last.name === l.current.name) {
        this.world = w;
        w.die(last.cause);
        w.drainEvents();
        this.pending = [];
        showDeath(this, w);
        return;
      }
    }
    this.world = w;
    this.messages.newLife();
    this.pending = w.drainEvents();
    void this.save();
    showStageCard(this, w);
  }

  /** Begin or continue the stage on the card. */
  play(): void {
    const w = this.world;
    if (!w) return;
    this.audio.unlock();
    hideScreen();
    this.setHudVisible(true);
    this.mode = 'playing';
    this.input.clear();
    this.last = performance.now();
    // The card is gone: its line stops being read, so the stage's opening lines are heard (bug hunt 6: they
    // waited behind the card's line and left the screen unspoken).
    this.messages.stopSpeech();
    // Show the stage's opening captions now that the HUD is visible.
    this.handleEvents([...this.pending, ...w.drainEvents()]);
    this.pending = [];
    if (w.stageId !== 'egg') this.input.requestLock();
  }

  /** Pause only a stage that is being played (not cards, death beats or the end sequence). */
  private pauseIfPlaying(): void {
    if (this.mode === 'playing' && this.world?.status === 'playing') this.pause();
  }

  pause(): void {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.input.releaseLock();
    showPauseMenu(this);
  }

  resume(): void {
    if (this.mode !== 'paused') return;
    hideScreen();
    this.mode = 'playing';
    this.input.clear();
    this.last = performance.now();
    if (this.world?.stageId !== 'egg') this.input.requestLock();
  }

  private onStageComplete(w: World): void {
    this.input.releaseLock();
    const note = this.lastCaption;
    // Read on the card only if it was not already read aloud to its end (bug hunt 6: heard twice in a few seconds).
    const said = this.lastSaidKey && this.messages.heardAloud(this.lastSaidKey.id, this.lastSaidKey.vars) ? null : this.lastSaid;
    const advanced = w.advance();
    if (!advanced) return;
    this.pending = w.drainEvents();
    void this.save();
    showStageCard(this, w, note, said);
  }

  // ---------- Photo mode ----------

  /**
   * Open photo mode from play or the pause menu: the simulation stops (no
   * steps run), the HUD hides, cinematic shots end, and a free camera takes
   * over. Not from cards, death beats or the end sequence (mode 'menu').
   */
  openPhoto(): void {
    const w = this.world;
    if (!w || w.status !== 'playing' || (this.mode !== 'playing' && this.mode !== 'paused') || this.ending || this.journalBack) return;
    this.photoFrom = this.mode;
    this.mode = 'photo'; // before the lock goes, so losing it doesn't pause
    this.renderer.cinematics.stop();
    this.input.releaseLock();
    this.input.clear();
    hideScreen();
    document.body.classList.add('photo-mode');
    this.renderer.beginPhoto(w);
    this.photo.show();
  }

  /** Leave photo mode: the camera, HUD and the playing or paused state come back as they were. */
  closePhoto(): void {
    if (this.mode !== 'photo') return;
    this.photo.hide();
    this.renderer.endPhoto();
    document.body.classList.remove('photo-mode');
    this.input.clear();
    this.mode = this.photoFrom;
    if (this.mode === 'paused') return showPauseMenu(this);
    this.last = performance.now();
    if (this.world?.stageId !== 'egg') this.input.requestLock();
  }

  private photoKey(code: string): void {
    if (code === 'Escape' || code === 'KeyP') this.closePhoto();
    else if (code === 'KeyH') this.photo.toggleUi();
    else if (code === 'KeyM') this.toggleMute();
  }

  // ---------- Field journal and guided first life ----------
  // Journal unlocks are kept per browser (src/ui/journal.ts), not in the save.
  // The guide shows step-by-step objectives in a Field guide first life (src/ui/tutorial.ts, through messages).

  readonly journal = new FieldJournal();
  /** While the journal page is open: closes it and reopens the screen it came from. */
  journalBack: (() => void) | null = null;

  private get lifeKey(): string {
    return this.lineage ? guideLifeKey(this.lineage) : '';
  }

  /** A Field guide life before the line's first spawn (src/app/guidance.ts) whose guidance hasn't been skipped. */
  guided(w: World): boolean {
    // A challenge teaches through its own Field guide lines (challenges/), not the life's guide.
    if (w.challenge) return false;
    return access().guidance && this.learning() && !this.messages.guide.isSkipped(this.lifeKey);
  }

  /** The Field guide will guide this line's lives (on, still learning, not skipped): `guided` without a world. */
  private guidedLife(): boolean {
    return access().guidance && this.learning() && !this.messages.guide.isSkipped(this.lifeKey);
  }

  /** A Field guide line none of whose lives has spawned yet (the guide's lives, skipped or not). */
  learning(): boolean {
    const l = this.lineage;
    return !!l && l.difficulty === 'fieldGuide' && stillLearning(l);
  }

  private journalAndGuideEvents(events: SimEvent[]): void {
    const w = this.world;
    // In a challenge only its own entry can unlock: its heat or exhaustion deaths are not the lineage's (review).
    const only = w?.challenge ? CHALLENGE_ENTRY[w.challenge] : undefined;
    this.messages.toast(this.journal.recordEvents(events, { habitat: w?.fish.habitat }, only));
    if (w) this.messages.guideEvents(w, events);
  }

  /** Unlock journal entries by trigger key (and show their toast). */
  noteJournal(triggers: string[]): void {
    this.messages.toast(this.journal.record(triggers));
  }

  skipGuide(): void {
    if (this.world && this.guided(this.world)) this.messages.guide.skip(this.lifeKey);
  }

  /** J opens the journal while paused, Esc closes it, G skips guidance. Returns true if handled. */
  private journalKey(code: string): boolean {
    if (code === 'Escape' && this.journalBack) this.journalBack();
    else if (code === 'KeyJ' && this.mode === 'paused' && !this.journalBack) openJournal(this, () => showPauseMenu(this));
    else if (code === 'KeyJ' && this.mode === 'playing' && this.world?.status === 'playing') {
      // From play (the journal chip names this key): pause, and Back returns to the pause menu.
      this.pause();
      openJournal(this, () => showPauseMenu(this));
    }
    else if (code === 'KeyG' && this.mode === 'playing') this.skipGuide();
    else return false;
    return true;
  }

  // ---------- Lineage depth ----------
  // The drawn tree, records, extinction screen and Lineages page live in src/ui/lineageView.ts.

  /** The save shown on the title screen, so a new lineage can archive the one it replaces. */
  titleSave: SaveFile | null = null;

  /** Keep the line being replaced (if it got anywhere) in the archive for the Lineages page. */
  private retireLineage(): void {
    const old = this.lineage ?? this.titleSave?.lineage ?? null;
    if (old && old.records.length) this.archive = addToArchive(this.archive, old);
  }

  // ---------- Saving ----------

  currentSave(): SaveFile | null {
    return buildSave({ lineage: this.lineage, world: this.world, lifeSeed: this.lifeSeed, deaths: this.deaths, pendingKids: this.pendingKids, archive: this.archive, lakeYears: this.lakeYears });
  }

  async save(): Promise<void> {
    if (this.world?.challenge) return; // a challenge is never saved
    const s = this.currentSave();
    if (s) await writeSave(s);
  }

  async newGameReset(): Promise<void> {
    await clearSave();
  }

  // ---------- Challenges ----------
  // Stand-alone levels from the title (src/sim/challenges/, screens/challenge.ts): outside the lineage, never saved.

  /** The lineage's difficulty while a challenge sets its own (restored on leaving). */
  private paramsBeforeChallenge: Params | null = null;

  /** Start (or restart) a challenge at a difficulty and play it at once (its intro card was the card). */
  startChallenge(id: ChallengeId, difficulty: Difficulty): void {
    this.paramsBeforeChallenge ??= this.params;
    this.setDifficulty(difficulty);
    this.atTitle = false;
    this.ending = false;
    this.renderer.cinematics.stop();
    // A new try: forget how the last one ended (two tries that end on the same tick had the same key, so the
    // second ending was never handled; review of Running dry).
    this.lastHandledStatus = '';
    const w = new World(this.params, challengeSetup(id, difficulty, Math.floor(Math.random() * 2 ** 31)));
    this.world = w;
    this.messages.newLife();
    this.pending = w.drainEvents();
    this.play();
  }

  /** Leave a challenge for the title: the world goes, the lineage's settings come back. */
  leaveChallenge(): void {
    if (!this.world?.challenge) return;
    // Off the pause menu at once: the title waits for the save to be read, and Resume must not be clickable meanwhile.
    this.mode = 'menu';
    hideScreen();
    this.world = null;
    if (this.paramsBeforeChallenge) this.params = this.paramsBeforeChallenge;
    this.paramsBeforeChallenge = null;
    this.messages.clearCaptions();
    void readSave().then((s) => this.showTitle(s));
  }

  // ---------- Playtest tools ----------

  /** Jump to stage i (debug panel, tests and screenshot scripts). */
  debugJump(i: number): void {
    const w = this.world;
    if (!w) return;
    w.debugJumpTo(i);
    this.pending = w.drainEvents();
    showStageCard(this, w);
  }
}

export type { StageId };
