/**
 * A literal player who sees only the screen's marks (AI playtests 8; docs/aiplay/fixes-marks8.md).
 *
 * `MarkScreen` runs the play camera as the Renderer does (src/render/cameraRig.ts, the default low chase view) beside the
 * sim and draws the HUD's marks through the same path as screens/play.ts: projected (each projection carrying its world
 * point), "behind" labels, MarkWords, spread along the edges, laid out round the desktop HUD's boxes, and the last
 * agreement pass. `before` draws them as the build before these fixes did: words from where the arrow is on the screen,
 * the go mark's lane chosen afresh every frame.
 *
 * `ScreenReader` acts on what is drawn, `lag` seconds late (0.8 by default), reading every `period` s as the AI harness
 * did: turn words are a tap of the steer key (`tap` s), "rise" / "dive" are held until the next read, swim is held. A ring
 * with no turn words (all rings before) is steered to the middle of the screen, as the playtesters steered at marks.
 * Nothing here reads where a mark's place is except through what is drawn.
 */
import * as THREE from 'three';
import { CameraRig, type CameraProbe } from '../../src/render/cameraRig';
import { activeThreats } from '../../src/render/threats';
import { foodMarks } from '../../src/render/foodMarks';
import { fryView } from '../../src/sim/stages/fry';
import { layoutOffTouch, placedMemory } from '../../src/ui/markerLayout';
import { RISE_WORDS } from '../../src/ui/hudConfig';
import { agreeDrawn, behindLabels, MarkWords, placeOnScreen, spreadEdgeMarkers, threatMarkers } from '../../src/ui/vitals';
import { escapeMark, EscapeHold, GoHold, goMark } from '../../src/ui/wayCues';
import { downstreamMark, SmoltWayWatch } from '../../src/ui/riverWay';
import type { ThreatMarker } from '../../src/ui/hudView';
import type { World } from '../../src/sim/world';
import { Player, SEC, type Key } from './player';

export const VW = 1280;
export const VH = 720;
/** The desktop HUD's boxes as the playtests' screenshots show them (shares of the window). */
export const GUIDE = { left: 0.0125, top: 0.09, right: 0.309, bottom: 0.36 };
export const OBJECTIVE = { left: 0.69, top: 0.02, right: 0.99, bottom: 0.14 };
export const CAPTION = { left: 0.64, top: 0.87, right: 0.99, bottom: 0.94 };

export type Project = (x: number, y: number, z: number) => { x: number; y: number; behind: boolean; at?: { x: number; y: number; z: number } };
export type Source = (w: World, project: Project, screen: MarkScreen) => ThreatMarker[];

export class MarkScreen {
  readonly rig = new CameraRig();
  readonly cam = new THREE.PerspectiveCamera(65, VW / VH, 0.05, 400);
  readonly words: MarkWords;
  readonly goHold = new GoHold();
  readonly escHold = new EscapeHold();
  /** The fry's marked bite, kept as play.ts keeps it. */
  fryFood: number | undefined;
  fryDeep = false;
  private prev: ReturnType<typeof placedMemory> | undefined;
  private readonly v = new THREE.Vector3();
  private readonly f = new THREE.Vector3();
  private readonly d = new THREE.Vector3();

  /** At sea, the rise and dive words' lead as before AI playtests 9 (RISE_WORDS.play, not .sea). */
  oldSea = false;

  constructor(readonly before = false) {
    this.words = new MarkWords(!before);
  }

  readonly project: Project = (x, y, z) => {
    const v = this.v.set(x, y, z);
    this.cam.getWorldDirection(this.f);
    const behind = this.d.copy(v).sub(this.cam.position).dot(this.f) < 0;
    v.project(this.cam);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, behind, at: { x, y, z } };
  };

  /** One frame: the camera follows the fish, and the marks are drawn as play.ts draws them. */
  frame(w: World, source: Source, aim: Record<string, unknown> = {}): ThreatMarker[] {
    const a = w.arena;
    const probe: CameraProbe = { surfaceY: a.surfaceY, ground: (x, z) => a.floor(x, z), walls: a.walls ?? [] };
    const b = w.body;
    this.rig.update({ pos: b.pos, vel: b.vel, yaw: b.yaw, pitch: b.pitch, scale: b.scale }, 1 / SEC, probe, false, aim);
    this.cam.position.set(this.rig.pos.x, this.rig.pos.y, this.rig.pos.z);
    this.cam.lookAt(this.rig.look.x, this.rig.look.y, this.rig.look.z);
    this.cam.updateMatrixWorld();
    const ms = source(w, this.project, this);
    this.words.rise = w.stageId === 'ocean' && !this.before && !this.oldSea ? RISE_WORDS.sea : RISE_WORDS.play;
    const worded = this.before ? this.words.apply(behindLabels(ms)) : this.words.apply(behindLabels(ms), w.body);
    const out = agreeDrawn(layoutOffTouch(spreadEdgeMarkers(worded), GUIDE, CAPTION, VW, VH, this.prev, OBJECTIVE));
    this.prev = placedMemory(out);
    return out;
  }
}

/** Marks as play.ts makes them: hunters and ways out (threats.ts), and the food marks (foodMarks.ts). */
export const threatSource: Source = (w, project) => threatMarkers(activeThreats(w), project, w.body.pos);

export function foodSource(o: { pointFood?: boolean; sinceBite?: () => number } = {}): Source {
  return (w, project, s) => {
    const v = fryView(w);
    const marks = foodMarks(w, { pointFood: o.pointFood ?? true, day: v?.tod === 'day', seasonAge: Infinity, sinceBite: o.sinceBite?.() ?? Infinity, keepFood: s.fryFood, ...(s.before ? {} : { keepDeep: s.fryDeep }) });
    const fry = w.stageId === 'fry' ? marks.find((m) => m.kind === 'food') : undefined;
    s.fryFood = fry?.id;
    s.fryDeep = fry?.label === 'deep food';
    return marks.map((m) => ({ ...placeOnScreen(project(m.x, m.y, m.z)), label: m.label, hot: false, kind: m.kind, dy: m.y - w.body.pos.y, ...(m.id !== undefined ? { memo: `${m.kind}#${m.id}` } : {}) }));
  };
}

/** The river bear's marks: its own, the out-of-reach spot (kept, as play.ts keeps it) and the go mark. */
export const bearSource: Source = (w, project, s) => {
  const out = threatMarkers(activeThreats(w), project, w.body.pos);
  const esc = escapeMark(w, project, s.escHold.view(w));
  if (esc) out.push(esc);
  const go = s.before ? goMark(w, project) : goMark(w, project, s.goHold.view(w));
  if (go) out.push(go);
  return out;
};

/** What a mark's words ask: a turn (-1 left, 1 right, 0 none), and rise (1) or dive (-1). */
export function asks(m: ThreatMarker): { turn: number; vertical: number; ahead: boolean; behind: boolean } {
  const l = m.label;
  const turn = /\bturn left\b/.test(l) ? -1 : /\bturn right\b/.test(l) ? 1 : 0;
  const vertical = /\brise\b/.test(l) ? 1 : /\bdive\b/.test(l) ? -1 : 0;
  return { turn, vertical, ahead: /\bahead\b/.test(l), behind: /\bbehind\b/.test(l) };
}

export interface ReaderOpts {
  lag?: number;
  period?: number;
  tap?: number;
  /** Rise and dive as a tap of this many s, not held to the next read (AI playtests 9's sea probes). */
  vTap?: number;
}

/** Counts of what the player saw the target mark do from one read to the next. */
export interface ReadStats {
  reads: number;
  /** Reads whose turn words named the other side from the read before (left to right or back). */
  flips: number;
  /** Reads whose words (turn, rise or dive, behind) differ in any way from the read before. */
  changes: number;
}

/**
 * Reads the drawn marks `lag` s late and presses keys for them. `step(pick, more)`: `pick` finds the mark to follow among
 * those drawn (none: `more(null)` alone), `more` adds keys (burst, a fallback).
 */
export class ScreenReader {
  readonly pl: Player;
  readonly stats: ReadStats = { reads: 0, flips: 0, changes: 0 };
  private history: { t: number; marks: ThreatMarker[] }[] = [];
  private nextRead = 0;
  private turnUntil = 0;
  private turnKey: Key | null = null;
  private vertical: Key | null = null;
  private lastAsk: ReturnType<typeof asks> | null = null;
  readonly lag: number;
  readonly period: number;
  readonly tap: number;
  readonly vTap: number | undefined;
  private vUntil = 0;
  /** The mark the player is following, as last read (null: none showed). */
  seen: ThreatMarker | null = null;

  constructor(readonly w: World, readonly screen: MarkScreen, o: ReaderOpts = {}) {
    this.pl = new Player(w);
    this.lag = o.lag ?? 0.8;
    this.period = o.period ?? 0.5;
    this.tap = o.tap ?? 0.25;
    this.vTap = o.vTap;
    this.nextRead = w.time + this.lag;
  }

  step(source: Source, pick: (ms: ThreatMarker[]) => ThreatMarker | undefined, more: (m: ThreatMarker | null) => Key[] = () => [], aim: Record<string, unknown> = {}): ThreatMarker[] {
    const w = this.w;
    const drawn = this.screen.frame(w, source, aim);
    this.history.push({ t: w.time, marks: drawn.map((m) => ({ ...m })) });
    while (this.history.length > 2 && this.history[1]!.t <= w.time - this.lag) this.history.shift();
    if (w.time >= this.nextRead) {
      this.nextRead = w.time + this.period;
      const snap = this.history[0]!.t <= w.time - this.lag + 1e-9 ? this.history[0]! : null;
      const m = snap ? (pick(snap.marks) ?? null) : null;
      this.seen = m;
      this.turnKey = null;
      this.vertical = null;
      if (m) {
        const a = asks(m);
        this.stats.reads++;
        if (this.lastAsk) {
          if (a.turn && this.lastAsk.turn && a.turn !== this.lastAsk.turn) this.stats.flips++;
          if (a.turn !== this.lastAsk.turn || a.vertical !== this.lastAsk.vertical || a.behind !== this.lastAsk.behind) this.stats.changes++;
        }
        this.lastAsk = a;
        let turn = a.turn;
        // A ring with no turn words: steer it to the middle of the screen (how the playtesters steered at a mark).
        if (!turn && !a.ahead && !m.off && m.kind !== 'drift') turn = m.x < 0.44 ? -1 : m.x > 0.56 ? 1 : 0;
        // An edge arrow with no words: toward the side it points.
        if (!turn && !a.ahead && m.off && m.kind !== 'drift') turn = Math.cos(m.angle) < -0.3 ? -1 : Math.cos(m.angle) > 0.3 ? 1 : 0;
        if (turn) {
          this.turnKey = turn < 0 ? 'left' : 'right';
          this.turnUntil = w.time + this.tap;
        }
        if (a.vertical) {
          this.vertical = a.vertical > 0 ? 'rise' : 'dive';
          this.vUntil = w.time + (this.vTap ?? Infinity);
        }
      } else this.lastAsk = null;
    }
    const keys: Key[] = [...more(this.seen)];
    if (this.seen && this.seen.kind !== 'drift' && !keys.includes('forward') && !keys.includes('easeOff')) keys.push('forward');
    if (this.turnKey && w.time < this.turnUntil) keys.push(this.turnKey);
    if (this.vertical && w.time < this.vUntil) keys.push(this.vertical);
    this.pl.hold(...keys);
    this.pl.step();
    return drawn;
  }
}

/**
 * The smolt run's marks as play.ts draws them: hunters and ways out, and the way-on mark (riverWay.ts SmoltWayWatch).
 * `before`: no way-past mark beside a merganser, and the downstream mark shown while one comes at this fish, as the
 * build before these fixes drew them (AI Wild playtest 8 followed it into the bird).
 */
export function smoltSource(watch: SmoltWayWatch): Source {
  return (w, project, s) => {
    const list = activeThreats(w).filter((t) => !s.before || t.kind !== 'pass');
    const out = threatMarkers(list, project, w.body.pos);
    let down = watch.step(w, 1 / SEC).downstream;
    if (s.before && !down && w.live('merganser').some((m) => m.state === 'warn' || m.state === 'dive' || (m.state === 'chase' && !m.value))) down = downstreamMark(w, false, 0);
    if (down) out.push(...threatMarkers([down], project, w.body.pos));
    return out;
  };
}
