/**
 * "This is you" (fresh look; render only, reads the sim, never writes it). A new player often could not tell
 * their own fish from the brood-mates in the gravel, the school on the smolt run or the crowd on the grounds.
 * A soft glow round the player's fish: a short pulse at the start of a stage where look-alikes are about (after the card), and a
 * faint steady one where look-alikes crowd round: the egg stage's brood, the smolt school, the spawning crowd. Off in Documentary view and photo mode.
 * Tuning in youGlowConfig.ts.
 */
import * as THREE from 'three';
import { markAid } from './look/look';
import type { World } from '../sim/world';
import { glowTexture } from './trackGlow';
import { YOU_GLOW } from './youGlowConfig';

/**
 * The ring round the fish at a distance `r` from the sprite's centre (0 centre, 1 edge): clear over the fish, a pale
 * band, a dark edge outside it, clear again before the sprite's edge. Pure (fresh look 2).
 */
export function ringTexel(r: number): { pale: boolean; alpha: number } {
  const R = YOU_GLOW.ring;
  const [l0, l1] = R.light;
  if (r <= l0 || r >= R.dark) return { pale: true, alpha: 0 };
  if (r < l1) {
    const k = (r - l0) / (l1 - l0);
    return { pale: true, alpha: k < 0.5 ? Math.sin(Math.PI * k) : 1 };
  }
  return { pale: false, alpha: 0.9 * Math.pow(1 - (r - l1) / (R.dark - l1), 1.4) };
}

function ringTexture(): THREE.DataTexture {
  const n = 128;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const r = Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2;
      const t = ringTexel(r);
      const i = (y * n + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = t.pale ? 255 : 14;
      data[i + 3] = Math.round(255 * t.alpha);
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

export class YouGlow {
  readonly sprite: THREE.Sprite;
  /** The ring round the fish under the glow, so it reads in lit water too (fresh look 2). */
  readonly shade: THREE.Sprite;
  private readonly material: THREE.SpriteMaterial;
  private readonly shadeMaterial: THREE.SpriteMaterial;
  private readonly sphere = new THREE.Sphere();

  constructor(scene: THREE.Scene) {
    this.material = markAid(new THREE.SpriteMaterial({ map: glowTexture(), color: YOU_GLOW.colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0 }));
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.renderOrder = 3;
    this.sprite.frustumCulled = false;
    this.sprite.visible = false;
    this.shadeMaterial = markAid(new THREE.SpriteMaterial({ map: ringTexture(), color: YOU_GLOW.colour, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
    this.shade = new THREE.Sprite(this.shadeMaterial);
    this.shade.renderOrder = 2;
    this.shade.frustumCulled = false;
    this.shade.visible = false;
    scene.add(this.shade, this.sprite);
  }

  /** How bright the glow is now (0..1 of `YOU_GLOW.opacity`), from the stage clock and the brood around. Pure. */
  static level(stageTime: number, steady: number): number {
    const P = YOU_GLOW.pulse;
    const pulse = stageTime < P.length ? Math.sin(Math.PI * Math.min(1, stageTime / P.length)) ** 0.5 * (0.75 + 0.25 * Math.cos(stageTime * P.speed)) : 0;
    return Math.max(pulse, steady);
  }

  update(w: World, player: THREE.Mesh | null, hidden: boolean): void {
    const show = !!player && player.visible && !hidden && w.status === 'playing';
    if (!show || !player) {
      this.sprite.visible = this.shade.visible = false;
      return;
    }
    const steady = w.stageId === 'egg' ? (w.live('brood').some((b) => b.state !== 'smothered') ? YOU_GLOW.steady.egg : 0) : w.stageId === 'smolt' ? YOU_GLOW.steady.smolt : w.stageId === 'spawn' ? YOU_GLOW.steady.spawn : w.stageId === 'fry' ? (charNear(w) ? YOU_GLOW.steady.fry : 0) : migrantsNear(w) ? YOU_GLOW.steady.migrants : 0;
    // The start pulse only where other fish of the same look are about: not at sea or on the open approach home.
    const alike = YOU_GLOW.pulseStages.includes(w.stageId) || w.live('migrant').length > 0;
    const level = alike ? YouGlow.level(w.stageTime, steady) : steady;
    if (level <= 0.01) {
      this.sprite.visible = this.shade.visible = false;
      return;
    }
    if (!player.geometry.boundingSphere) player.geometry.computeBoundingSphere();
    // This frame's place, not last frame's (the ring sat off the swimming fish's centre).
    player.updateMatrixWorld();
    this.sphere.copy(player.geometry.boundingSphere!).applyMatrix4(player.matrixWorld);
    this.sprite.position.copy(this.sphere.center);
    this.sprite.scale.setScalar(this.sphere.radius * YOU_GLOW.size);
    this.material.opacity = YOU_GLOW.opacity * level;
    this.sprite.visible = true;
    // In the nest the alevin lies in the gravel, and the bed's surface cut the ring along a straight line (AI first-timer
    // round 8): there the ring and glow are drawn over the gravel, as the HUD's marks are.
    const over = w.stageId === 'egg';
    this.material.depthTest = this.shadeMaterial.depthTest = !over;
    this.shade.position.copy(this.sphere.center);
    this.shade.scale.copy(this.sprite.scale);
    this.shadeMaterial.opacity = YOU_GLOW.ring.opacity * level;
    this.shade.visible = true;
  }
}

/** Fellow migrants about the fish on the return (YOU_GLOW.migrantNear). */
export function migrantsNear(w: World): boolean {
  const f = w.body.pos;
  const r = YOU_GLOW.migrantNear;
  return w.live('migrant').some((m) => Math.abs(m.pos.x - f.x) < r && Math.hypot(m.pos.x - f.x, m.pos.z - f.z) < r);
}

/**
 * A Dolly Varden about the fry (YOU_GLOW.charNear; AI first-timer round 9, T842-848: in a later life's lake, past the
 * stage's start pulse, a char came and the player could not tell which of the two fish was theirs).
 */
export function charNear(w: World): boolean {
  const f = w.body.pos;
  const r = YOU_GLOW.charNear;
  return w.live('trout').some((c) => Math.hypot(c.pos.x - f.x, c.pos.y - f.y, c.pos.z - f.z) < r);
}
