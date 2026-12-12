/**
 * A female on the spawning grounds with a fixed guarding skill, for the tests of the redd-site choice and
 * "let the season pass" (src/sim/stages/spawn/reddChoice.ts, seasonPass.ts). She swims to a site, digs, waits for
 * a male, covers the eggs, then guards: each rival that comes within reach she charges with chance `skill` (a charge
 * drives off every rival in reach), and each bear swipe aimed at her she dodges with the share of rivals she has in
 * fact driven off so far, so she is as attentive to bears as to rivals (her own seeded coin, never the world's rng).
 * Her record is the sim's own count (`rivalsDriven`, `steals`, `superimposed`), kept while the season pass is on.
 */
import { reddSitesView, spawnState } from '../../src/sim/stages/spawn';
import { Rng } from '../../src/sim/rng';
import type { Intent } from '../../src/sim/types';
import { distXZ, wrapAngle } from '../../src/sim/vec';
import type { World } from '../../src/sim/world';
import { intent } from './helpers';

export class Guard {
  private readonly coin: Rng;
  private readonly calls = new Map<string, boolean>();
  /** Press "let the season pass" as soon as it is offered. */
  pass = false;
  passedAt = -1;

  /** Dodge bears at this rate instead of at her own rival record (to tell the two skills apart). */
  bearSkill: number | null = null;
  /** Charge rivals while she digs and waits, not only once she has spawned (a novice keeps digging). */
  defendEarly = true;

  constructor(
    readonly skill: number,
    readonly site: 'busy' | 'quiet' | 'best',
    seed: number,
  ) {
    this.coin = new Rng(seed * 7919 + 13);
  }

  private decide(key: string, p = this.skill): boolean {
    let v = this.calls.get(key);
    if (v === undefined) {
      v = this.coin.chance(p);
      this.calls.set(key, v);
    }
    return v;
  }

  private steer(w: World, x: number, z: number, over: Partial<Intent> = {}): Intent {
    const b = w.body;
    const d = wrapAngle(Math.atan2(z - b.pos.z, x - b.pos.x) - b.yaw);
    const far = Math.hypot(x - b.pos.x, z - b.pos.z);
    return intent({ forward: far > 2 ? 1 : 0.5, turn: Math.max(-1, Math.min(1, d * 3)), ...over });
  }

  /** Where she means to dig. */
  target(w: World): { x: number; y: number; z: number } {
    const v = reddSitesView(w);
    if (v && this.site !== 'best') return this.site === 'busy' ? v.busy : v.quiet;
    const best = w.live('gravelPatch').sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0]!;
    return best.pos;
  }

  intent(w: World): Intent {
    const s = spawnState(w)!;
    const fish = w.body.pos;
    if (this.pass && s.role === 'female' && !s.passed) {
      const v = w.p.get('spawn.seasonPass.enabled') >= 0.5;
      if (v && s.buriedAt !== undefined && w.stageTime - s.buriedAt >= w.p.get('spawn.seasonPass.after')) {
        this.passedAt = w.stageTime;
        return intent({ passPressed: true });
      }
    }
    const bear = w.live('bear')[0];
    if (bear?.state === 'warn' && bear.home && distXZ(bear.home, fish) < w.p.get('spawn.bearRadius') + w.p.get('spawn.seasonPass.dodgeMargin')) {
      // As attentive to a bear as she has been to rivals: her own record so far (the skill until a rival has come).
      const won = s.rivalsDriven ?? 0;
      const n = won + s.steals + s.superimposed;
      if (this.decide(`bear:${Math.round((w.stageTime + bear.timer) * 10)}`, this.bearSkill ?? (n > 0 ? won / n : this.skill))) {
        const ax = fish.x - bear.home.x || 0.5;
        const az = fish.z - bear.home.z;
        const len = Math.hypot(ax, az) || 1;
        return this.steer(w, fish.x + (ax / len) * 6, Math.max(-6, Math.min(6, fish.z + (az / len) * 6 + (fish.z > 0 ? -2 : 2))), { forward: 1, burst: true });
      }
    }
    const redd = w.live('redd')[0];
    // Each rival she decides about once, as it comes within reach; a charge drives off every rival in reach.
    for (const r of w.live('rival')) {
      if (r.state !== 'approach' || (!s.spawned && !this.defendEarly)) continue;
      if (distXZ(r.pos, fish) > w.p.get('spawn.chargeRadius') || Math.abs(r.pos.y - fish.y) > w.p.get('spawn.chargeHeight')) continue;
      if (this.decide(`rival:${r.id}`)) return intent({ actionPressed: true });
    }
    const t = redd?.pos ?? this.target(w);
    if (distXZ(t, fish) > 1.0) return this.steer(w, t.x, t.z);
    if (s.dig < 1 || (s.spawned && s.burial < 1)) return intent({ action: true });
    return intent();
  }
}
