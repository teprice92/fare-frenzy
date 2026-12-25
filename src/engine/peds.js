// People on the sidewalks. They walk round their block and always dive clear: nobody can be run over. No Three.js.
import { rng, wrap } from './util.js';

const REACH = 170, SAFE = 2.6;
export const SHIRTS = ['#ff6b57', '#ffd166', '#4ecdc4', '#6a7fff', '#f3f3ee', '#c77dff', '#7bd66b', '#ff9ecb'];

export class Peds {
  constructor(city, count = 90, seed = 5) {
    this.city = city; this.rand = rng(seed);
    this.list = Array.from({ length: count }, () => ({ shirt: this.rand.pick(SHIRTS), state: 'gone', t: 0 }));
  }
  /** Point at distance s round the block's sidewalk. */
  walkAt(b, s) {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, L = 2 * (w + d); s = ((s % L) + L) % L;
    if (s < w) return [b.x0 + s, b.z0, Math.PI / 2]; s -= w;
    if (s < d) return [b.x1, b.z0 + s, 0]; s -= d;
    if (s < w) return [b.x1 - s, b.z1, -Math.PI / 2];
    return [b.x0, b.z1 - (s - w), Math.PI];
  }
  spawn(p, car, min) {
    const { city, rand } = this;
    for (let k = 0; k < 8; k++) {
      const i = Math.floor(rand() * (city.X.length - 1)), j = Math.floor(rand() * (city.Z.length - 1)), r = city.blockRect(i, j), b = { x0: r.x0 + 2.5, x1: r.x1 - 2.5, z0: r.z0 + 2.5, z1: r.z1 - 2.5 }, s = rand.range(0, 2000), [x, z] = this.walkAt(b, s), d = Math.hypot(x - car.x, z - car.z);
      if (d < min || d > REACH) continue;
      Object.assign(p, { b, s, x, z, y: city.height(x, z), pace: rand.range(1, 1.9) * (rand() < 0.5 ? -1 : 1), state: 'walk', t: 0, yaw: 0 }); return;
    }
  }
  step(car, dt) {
    const events = [], speed = car.speed;
    for (const p of this.list) {
      if (p.state === 'gone') { this.spawn(p, car, this.started ? 70 : 12); continue; }
      const rx = p.x - car.x, rz = p.z - car.z, d = Math.hypot(rx, rz);
      if (d > REACH + 30) { p.state = 'gone'; continue; }
      p.t += dt;
      if (p.state === 'walk') {
        p.s += p.pace * dt; const [x, z, yaw] = this.walkAt(p.b, p.s); p.x = x; p.z = z; p.yaw = p.pace > 0 ? yaw : wrap(yaw + Math.PI);
      } else if (p.state === 'dive') {
        const k = Math.max(0, 1 - p.t / 0.55); p.x += p.dx * 11 * k * dt; p.z += p.dz * 11 * k * dt;
        if (p.t > 1.5) { p.state = 'back'; p.t = 0; }
      } else {                                             // up, and back to the sidewalk
        const [x, z] = this.walkAt(p.b, p.s), gx = x - p.x, gz = z - p.z, g = Math.hypot(gx, gz);
        if (g < 0.2) p.state = 'walk'; else { p.x += (gx / g) * Math.min(g, 2.6 * dt); p.z += (gz / g) * Math.min(g, 2.6 * dt); p.yaw = Math.atan2(gx, gz); }
      }
      if (Math.abs(car.y - p.y) < 2.5 && d < 45) {
        if (speed > 5 && p.state !== 'dive') {
          const ux = car.vx / speed, uz = car.vz / speed, f = rx * ux + rz * uz, lat = rx * -uz + rz * ux;
          if (f > -1 && f < speed * 0.8 + 3 && Math.abs(lat) < SAFE) {
            const s = lat >= 0 ? 1 : -1; Object.assign(p, { state: 'dive', t: 0, dx: -uz * s, dz: ux * s, yaw: Math.atan2(-uz * s, ux * s) }); events.push({ type: 'dive', x: p.x, z: p.z });
          }
        }
        // Whatever happens, never inside the car.
        const f = rx * Math.sin(car.yaw) + rz * Math.cos(car.yaw), l = -rx * Math.cos(car.yaw) + rz * Math.sin(car.yaw);
        if (Math.abs(f) < 2.8 && Math.abs(l) < 1.6) { const push = (1.6 - Math.abs(l)) * (l >= 0 ? 1 : -1); p.x -= Math.cos(car.yaw) * push; p.z += Math.sin(car.yaw) * push; }
      }
      p.y = this.city.height(p.x, p.z);
    }
    this.started = true;
    return events;
  }
}
