// Drives with the same inputs a player has. Runs behind the title screen and in the headless checks.
import { clamp, wrap } from './util.js';

export class Bot {
  constructor(sim) { this.sim = sim; this.stuck = 0; this.back = 0; this.key = null; }
  read() {
    const { car, shift, city, traffic } = this.sim, out = { throttle: 0, brake: 0, steer: 0, boost: false, handbrake: false, hop: false };
    if (!shift.fare) { const near = shift.nearest(car); this.goal = near?.fare; } else this.goal = shift.fare.goal;
    const g = this.goal; if (!g || shift.over) return out;
    const beside = shift.fare?.goal.drop ? 35 : 5, key = `${g.x},${g.z},${!!shift.fare}`;
    if (key !== this.key) { this.key = key; this.path = city.route(car.x, car.z, g.x, g.z).nodes.filter((n) => Math.hypot(n.x - g.x, n.z - g.z) > beside); }
    while (this.path.length && Math.hypot(this.path[0].x - car.x, this.path[0].z - car.z) < 17) this.path.shift();
    const next = this.path[0] || g, after = this.path[1] || (this.path.length ? g : null), speed = car.speed;
    const dx = next.x - car.x, dz = next.z - car.z, d = Math.hypot(dx, dz);
    // Aim down the street, a little to the right, and round slower cars.
    let aim = Math.atan2(dx, dz), side = d > 60 ? 5 : 0;
    const fx = dx / d, fz = dz / d;
    for (const c of traffic.cars) {
      if (c.hidden) continue; const rx = c.x - car.x, rz = c.z - car.z, f = rx * fx + rz * fz, l = rx * -fz + rz * fx;
      if (f > 0 && f < 12 + speed && Math.abs(l) < 3) side = l > 0 ? -5 : 7;
    }
    if (d > 25) aim -= Math.atan2(side, Math.max(30, Math.min(d, 45)));
    const err = wrap(aim - car.yaw); out.steer = clamp(-err * 2.6, -1, 1);
    const turn = after ? Math.abs(wrap(Math.atan2(after.x - next.x, after.z - next.z) - Math.atan2(dx, dz))) : 0;
    const corner = !after ? 0 : turn > 0.5 ? 19 : 60, room = Math.max(0, d - (after ? 14 : 4)), limit = Math.sqrt(corner * corner + 2 * 27 * room);
    if (speed > limit + 1) out.brake = 1; else if (Math.abs(err) < 1.4 || speed < 9) out.throttle = 1;
    if (Math.abs(err) > 0.7 && speed > 14) { out.brake = 1; out.throttle = after ? 0.4 : 0; }
    if (!after && d < 45 && speed > 9 && Math.abs(err) > 0.5) { out.brake = 1; out.throttle = 0; out.steer = 0; }   // overshot: stop, then turn round
    if (!after && d < (shift.fare ? (g.drop ? g.radius - 4 : 9) : g.tier.radius - 3) && speed < 25) { out.brake = speed > 1 ? 1 : 0; out.throttle = 0; out.steer = 0; }
    out.boost = Math.abs(err) < 0.15 && limit > speed + 18 && car.boost > (car.boosting ? 0.02 : 0.45);
    this.stuck = speed < 1.5 && d > 12 && !shift.boarding ? this.stuck + 1 : 0;
    if (this.stuck > 70) { this.back = 55; this.stuck = 0; }
    if (this.back > 0) { this.back--; return { ...out, throttle: 0, boost: false, brake: 1, steer: -out.steer }; }
    return out;
  }
}
