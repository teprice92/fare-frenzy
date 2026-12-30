// Chase camera. Trails the direction of travel, so a drift swings the cab across the view.
import * as THREE from 'three';
import { clamp, damp, lerp, wrap } from './util.js';

export class Chase {
  constructor() { this.cam = new THREE.PerspectiveCamera(62, 1, 0.3, 4500); this.yaw = null; this.shake = 0; this.slope = 0; this.room = 1; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; }
  reset() { this.yaw = null; }
  kick(p) { if (!this.calm) this.shake = Math.min(1, this.shake + p); }
  update(p, car, city, dt, orbit) {
    const speed = car.speed, back = car.forward < -1.5, slip = back ? 0 : clamp(car.slip, -0.9, 0.9), want = p.yaw + slip * 0.55, snap = this.yaw === null;
    if (snap) { this.yaw = want; this.slope = 0; this.fov = 62; this.y = p.y; }
    this.yaw = wrap(this.yaw + wrap(want - this.yaw) * (1 - Math.exp(-(car.drifting ? 5 : 7) * dt)));
    this.slope = damp(this.slope, car.grounded ? clamp(car.slope || 0, -0.35, 0.35) : 0, 4, dt);
    this.y = car.grounded ? damp(this.y, p.y, 22, dt) : damp(this.y, p.y, 9, dt); this.y = clamp(this.y, p.y - 1.4, p.y + 1.4);
    const yaw = this.yaw + (orbit || 0), dist = 6.7 + speed * 0.028 + (car.boosting ? 0.7 : 0), up = 2.75, s = Math.sin(yaw), c = Math.cos(yaw);
    const hx = p.x, hy = this.y + 1.9, hz = p.z; let x = p.x - s * dist, y = this.y + up - this.slope * dist * 0.75, z = p.z - c * dist;
    const clear = Math.max(0.25, city.clear(hx, hy, hz, x, y, z)); this.room = clear < this.room ? clear : damp(this.room, clear, 4, dt);
    x = lerp(hx, x, this.room); y = lerp(hy, y, this.room); z = lerp(hz, z, this.room); y = Math.max(y, Math.min(city.height(x, z), p.y < city.height(p.x, p.z) - 0.8 ? city.floor(x, z) : Infinity) + 1.1);
    this.shake = Math.max(0, this.shake - dt * 2.4); const k = this.shake * this.shake * 0.5;
    this.cam.position.set(x + (Math.random() - 0.5) * k, y + (Math.random() - 0.5) * k, z + (Math.random() - 0.5) * k);
    const ahead = 6; this.cam.lookAt(p.x + s * ahead, this.y + 1.35 + this.slope * ahead * 1.1, p.z + c * ahead);
    if (!this.calm) this.cam.rotateZ(clamp(slip * 0.07, -0.06, 0.06));
    this.fov = damp(this.fov, 62 + 11 * clamp(speed / 42, 0, 1) + (car.boosting ? 9 : 0), 5, dt); this.cam.fov = this.cam.aspect < 1 ? this.fov + 14 : this.fov;
    this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
}
