/**
 * "Running dry" render glue (render only, reads the sim through `dryView`): the structures above the water
 * (the data center, its cooling units, the intake house and the pipe, drawn through Snell's window as boxes
 * in the surface shader, above.ts) and, each frame, what follows the moving level: the surface plane and its
 * shader, caustics (`sharedWater.uSurf`), the wet band on stones and banks (`wetBand`), the plume, and the
 * skyline rebuilt when the level has moved far enough for exposed bars to show.
 */
import * as THREE from 'three';
import { DRY_HALF, dryView, INTAKE_X0, INTAKE_X1 } from '../sim/challenges/dryRun';
import type { World } from '../sim/world';
import type { AboveWater, Plume, StructureBox } from './above';
import { STRUCTURE_KINDS } from './above';
import { DRY_LOOK } from './dryConfig';
import { wetBand } from './env/kit';
import { sharedWater } from './water';

/** The data center and the intake's buildings, in world units (y up from the full-water surface at 0). */
export function dryStructures(): { boxes: StructureBox[]; plume: Plume } {
  const D = DRY_LOOK;
  const cx = (INTAKE_X0 + INTAKE_X1) / 2;
  const z0 = DRY_HALF + D.hall.setback;
  const hz = z0 + D.hall.depth / 2;
  const top = D.bankTop;
  const roof = top + D.hall.height;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const boxes: StructureBox[] = [{ centre: v(cx, top + D.hall.height / 2 - 0.5, hz), half: v(D.hall.length / 2, D.hall.height / 2 + 0.5, D.hall.depth / 2), kind: STRUCTURE_KINDS.wall }];
  const U = D.units;
  const rowLen = D.hall.length - 2 * U.inset;
  for (let r = 0; r < U.rows; r++) {
    const z = hz - D.hall.depth / 2 + U.inset + U.depth / 2 + r * (U.depth + U.gap);
    boxes.push({ centre: v(cx, roof + U.height / 2, z), half: v(rowLen / 2, U.height / 2, U.depth / 2), kind: STRUCTURE_KINDS.units });
  }
  const H = D.house;
  boxes.push({ centre: v(cx, top + H.height / 2 - 0.3, DRY_HALF + 2.4 + H.depth / 2), half: v(H.length / 2, H.height / 2 + 0.3, H.depth / 2), kind: STRUCTURE_KINDS.concrete });
  const P = D.pipe;
  const p0 = DRY_HALF + 2.4 + H.depth;
  boxes.push({ centre: v(cx, top + P.height, (p0 + z0) / 2), half: v(P.radius, P.radius, (z0 - p0) / 2), kind: STRUCTURE_KINDS.pipe });
  // Pipe supports, and a low fence line along the lot.
  for (const f of [0.3, 0.7]) boxes.push({ centre: v(cx, top + P.height / 2, p0 + (z0 - p0) * f), half: v(0.25, P.height / 2, 0.25), kind: STRUCTURE_KINDS.pipe });
  const plume: Plume = { base: v(cx, roof + U.height, hz - D.hall.depth / 2 + U.inset + U.depth), top: v(cx + 6, roof + U.height + D.plume.height, hz + 4), radius: D.plume.radius, strength: D.plume.idle };
  return { boxes, plume };
}

/** Per frame while "Running dry" is played (and harmlessly for other stages, which keep the surface at 0). */
export class DryLook {
  private skylineAt = 0;

  /** At stage build: the structures for the challenge, none for any other stage. Call before `above.build`. */
  build(w: World, above: AboveWater): void {
    this.skylineAt = w.arena.surfaceY;
    if (!w.challenge) {
      above.setStructures([], null);
      wetBand.value.set(0, 0, 0);
      return;
    }
    const s = dryStructures();
    above.setStructures(s.boxes, s.plume, DRY_LOOK.clearing);
  }

  /** Returns true when the skyline should be rebuilt (the level has moved far since). */
  update(w: World, surface: THREE.Mesh | null, surfaceMat: THREE.ShaderMaterial | null, above: AboveWater): boolean {
    const y = w.arena.surfaceY;
    sharedWater.uSurf.value = y;
    if (surface) surface.position.y = y;
    const u = surfaceMat?.uniforms.uSurfaceY;
    if (u) u.value = y;
    const v = dryView(w);
    if (!v) return false;
    wetBand.value.set(v.wetLine, Math.max(0, 1 - v.dryFor / DRY_LOOK.dryTime), 0);
    above.setPlume(DRY_LOOK.plume.idle + (DRY_LOOK.plume.pumping - DRY_LOOK.plume.idle) * v.pump);
    if (Math.abs(y - this.skylineAt) > DRY_LOOK.skylineStep) {
      this.skylineAt = y;
      return true;
    }
    return false;
  }
}
