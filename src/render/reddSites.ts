/**
 * The redd-site choice on the bed (render only): a soft ring round each of the
 * two marked gravel patches while a female has not yet begun her redd, warm
 * round the busy site, cool round the quiet one, pulsing slowly; faint in
 * Documentary view; fading out once she digs. The HUD names them with markers
 * (src/render/threats.ts, `site` openings). Sites come from the sim's
 * `reddSitesView` (src/sim/stages/spawn/reddChoice.ts). Tuning in reddSitesConfig.ts.
 *
 * The two rings and their materials live as long as the Renderer, so nothing is
 * disposed here (no program churn; see programKeeper.ts).
 */
import * as THREE from 'three';
import { markAid } from './look/look';
import { femaleReddView, reddSitesView } from '../sim/stages/spawn';
import type { World } from '../sim/world';
import { REDD_SITES } from './reddSitesConfig';

const UP = new THREE.Vector3(0, 0, 1);
const normal = new THREE.Vector3();

export class ReddSiteRings {
  private readonly rings: THREE.Mesh[] = [];
  /** Her own redd's ring (femaleReddView). */
  private readonly own: THREE.Mesh;
  /** 1 while shown, easing to 0 after the redd is begun. */
  private shown = 0;
  private clock = 0;

  constructor(scene: THREE.Scene) {
    for (const color of [REDD_SITES.busy, REDD_SITES.quiet]) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1 - REDD_SITES.width, 1, REDD_SITES.segments),
        markAid(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })),
      );
      ring.visible = false;
      ring.renderOrder = 1;
      ring.name = 'reddSiteRing';
      scene.add(ring);
      this.rings.push(ring);
    }
    this.own = new THREE.Mesh(
      new THREE.RingGeometry(1 - REDD_SITES.width, 1, REDD_SITES.segments),
      // An aid like the site rings (look.ts markAid): drawn after the photographic finish, not dimmed by its water (review 10).
      markAid(new THREE.MeshBasicMaterial({ color: REDD_SITES.own, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })),
    );
    this.own.visible = false;
    this.own.renderOrder = 1;
    this.own.name = 'ownReddRing';
    scene.add(this.own);
  }

  /** Her own redd: a ring at the radius she must be inside to spawn, on the bed. */
  private updateOwn(w: World, doc: boolean): void {
    const r = femaleReddView(w);
    this.own.visible = !!r;
    if (!r) return;
    const floor = (x: number, z: number) => w.arena.floor(x, z);
    this.own.scale.setScalar(r.radius);
    this.own.position.set(r.x, floor(r.x, r.z) + REDD_SITES.lift, r.z);
    this.own.quaternion.setFromUnitVectors(UP, normal.set(floor(r.x - 0.5, r.z) - floor(r.x + 0.5, r.z), 1, floor(r.x, r.z - 0.5) - floor(r.x, r.z + 0.5)).normalize());
    const o = REDD_SITES.ownOpacity;
    (this.own.material as THREE.MeshBasicMaterial).opacity = doc ? o.doc : r.over ? o.over : o.away;
  }

  update(w: World, dt: number, doc: boolean): void {
    this.updateOwn(w, doc);
    const v = w.status === 'playing' ? reddSitesView(w) : null;
    this.clock += dt;
    const want = v && v.chosen === null ? 1 : 0;
    this.shown = want ? 1 : Math.max(0, this.shown - dt / REDD_SITES.fadeSeconds);
    if (!v || this.shown <= 0) {
      for (const r of this.rings) r.visible = false;
      if (!v) this.shown = 0;
      return;
    }
    const [lo, hi] = REDD_SITES.opacity;
    const pulse = doc ? REDD_SITES.docOpacity : lo + (hi - lo) * (0.5 + 0.5 * Math.sin((this.clock * Math.PI * 2) / REDD_SITES.pulseSeconds));
    const floor = (x: number, z: number) => w.arena.floor(x, z);
    [v.busy, v.quiet].forEach((site, i) => {
      const ring = this.rings[i]!;
      ring.visible = true;
      const r = site.radius + REDD_SITES.outside;
      ring.scale.setScalar(r);
      ring.position.set(site.x, floor(site.x, site.z) + REDD_SITES.lift, site.z);
      // Lie flat on the sloping bed.
      ring.quaternion.setFromUnitVectors(UP, normal.set(floor(site.x - 0.5, site.z) - floor(site.x + 0.5, site.z), 1, floor(site.x, site.z - 0.5) - floor(site.x, site.z + 0.5)).normalize());
      (ring.material as THREE.MeshBasicMaterial).opacity = pulse * this.shown;
    });
  }
}
