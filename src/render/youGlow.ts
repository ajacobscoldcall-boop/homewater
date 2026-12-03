/**
 * "This is you" (fresh look; render only, reads the sim, never writes it). A new player often could not tell
 * their own fish from the brood-mates in the gravel, the school on the smolt run or the crowd on the grounds.
 * A soft glow round the player's fish: a short pulse at the start of a stage where look-alikes are about (after the card), and a
 * faint steady one where look-alikes crowd round: the egg stage's brood, the smolt school, the spawning crowd. Off in Documentary view and photo mode.
 * Tuning in youGlowConfig.ts.
 */
import * as THREE from 'three';
import type { World } from '../sim/world';
import { glowTexture } from './trackGlow';
import { YOU_GLOW } from './youGlowConfig';

export class YouGlow {
  readonly sprite: THREE.Sprite;
  private readonly material: THREE.SpriteMaterial;
  private readonly sphere = new THREE.Sphere();

  constructor(scene: THREE.Scene) {
    this.material = new THREE.SpriteMaterial({ map: glowTexture(), color: YOU_GLOW.colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0 });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.renderOrder = 3;
    this.sprite.frustumCulled = false;
    this.sprite.visible = false;
    scene.add(this.sprite);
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
      this.sprite.visible = false;
      return;
    }
    const steady = w.stageId === 'egg' ? (w.live('brood').some((b) => b.state !== 'smothered') ? YOU_GLOW.steady.egg : 0) : w.stageId === 'smolt' ? YOU_GLOW.steady.smolt : w.stageId === 'spawn' ? YOU_GLOW.steady.spawn : 0;
    // The start pulse only where other fish of the same look are about: not at sea or on the open approach home.
    const alike = YOU_GLOW.pulseStages.includes(w.stageId) || w.live('migrant').length > 0;
    const level = alike ? YouGlow.level(w.stageTime, steady) : steady;
    if (level <= 0.01) {
      this.sprite.visible = false;
      return;
    }
    if (!player.geometry.boundingSphere) player.geometry.computeBoundingSphere();
    this.sphere.copy(player.geometry.boundingSphere!).applyMatrix4(player.matrixWorld);
    this.sprite.position.copy(this.sphere.center);
    this.sprite.scale.setScalar(this.sphere.radius * YOU_GLOW.size);
    this.material.opacity = YOU_GLOW.opacity * level;
    this.sprite.visible = true;
  }
}
