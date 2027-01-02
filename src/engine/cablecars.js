// Cars on rails: cable cars over the hills and streetcars down the avenue, from content `city.tracks`. They keep to their track and give way to nobody for long. No Three.js.
import { approach, clamp } from './util.js';

/** Half length and half width of each kind, its height, and how far its track lies from the middle of the street: clear of the nearest lane of traffic. */
export const RIGS = { cable: { half: 4.3, wide: 1.25, tall: 3.3, out: 1.6 }, tram: { half: 6.4, wide: 1.35, tall: 3.4, out: 2.2 } };
/** Seconds on the turntable at either end. */
export const TURN = 5;

export class Cables {
  constructor(city, traffic) {
    this.city = city; this.traffic = traffic; this.cars = [];
    for (const t of city.tracks) {
      const L = Math.hypot(t.to.x - t.from.x, t.to.z - t.from.z), rig = RIGS[t.kind] || RIGS.cable, ux = (t.to.x - t.from.x) / L, uz = (t.to.z - t.from.z) / L;
      for (let k = 0; k < t.cars; k++) { const c = { id: this.cars.length, track: t, kind: t.kind, rig, L, ux, uz, s: ((k + 0.35) / t.cars) * 2 * L, v: t.speed, turn: 0, wait: 0, stuck: 0, patience: 0, side: 0, ends: [{}, {}] }; this.cars.push(c); this.place(c); this.still(c); }
    }
    traffic.others = this.cars;
  }
  still(c) { c.px = c.x; c.pz = c.z; c.py = c.y; c.pyaw = c.yaw; c.ppitch = c.pitch; }
  /** Out along one rail from 0 to L, back along the other from L to 2L. While it turns round it swings from one to the other. */
  place(c) {
    const back = c.s >= c.L, d = back ? -1 : 1, u = back ? 2 * c.L - c.s : c.s, w = c.turn > 0 ? 1 - c.turn / TURN : 0, o = c.rig.out * Math.cos(w * Math.PI);
    c.dx = c.ux * d; c.dz = c.uz * d; c.x = c.track.from.x + c.ux * u - c.dz * o; c.z = c.track.from.z + c.uz * u + c.dx * o; c.yaw = Math.atan2(c.dx, c.dz) + w * Math.PI;
    const h = (k) => this.city.height(c.x + c.dx * k, c.z + c.dz * k), a = h(c.rig.half * 0.7), b = h(-c.rig.half * 0.7); c.y = Math.max(h(0), (a + b) / 2); c.pitch = c.turn > 0 ? 0 : Math.atan2(a - b, c.rig.half * 1.4);
    c.ends.forEach((p, k) => { const f = (k ? -1 : 1) * (c.rig.half - 0.8); p.x = c.x + c.dx * f; p.z = c.z + c.dz * f; p.y = c.y; });
  }
  /** Free track before it, if `o` is on it. */
  room(c, o, wide) { const rx = o.x - c.x, rz = o.z - c.z, f = rx * c.dx + rz * c.dz; return f > 0 && f < 24 && Math.abs(rx * -c.dz + rz * c.dx) < wide && Math.abs(o.y - c.y) < 3 ? f - c.rig.half - 3 : Infinity; }

  /** @returns events like traffic's, and { type: 'bell', car } when the cab is in the way */
  step(car, dt) {
    const events = [];
    for (const c of this.cars) {
      this.still(c); c.wait = Math.max(0, c.wait - dt); const x0 = c.x, z0 = c.z;
      if (c.turn > 0) { c.turn -= dt; if (c.turn <= 0) { c.turn = 0; c.s = c.s < c.L ? c.L : 0; c.v = 0; } }
      else {
        const cab = this.room(c, car, 2.7); let room = cab; if (c.patience < 3) for (const o of this.traffic.movers) if (!o.hidden) room = Math.min(room, this.room(c, o, 1.9));
        for (const o of this.cars) if (o !== c && o.track === c.track) { const gap = (o.s - c.s + 2 * c.L) % (2 * c.L); if (gap > 0 && gap < 60) room = Math.min(room, gap - 30); }
        const end = (c.s < c.L ? c.L : 2 * c.L) - c.s, want = Math.min(c.track.speed, Math.sqrt(Math.max(0, room) * 6), Math.max(1.2, Math.sqrt(end * 3)));
        c.v = approach(c.v, want, (want < c.v ? 9 : 2.5) * dt); c.patience = c.v < 0.3 && cab === Infinity ? c.patience + dt : Math.max(0, c.patience - dt * (c.v > 2 ? 1 : 0));
        if (cab < 6) { if ((c.stuck -= dt) <= 0) { c.stuck = 2.6; events.push({ type: 'bell', car: c }); } } else c.stuck = Math.min(c.stuck, 0.4);
        if (c.v * dt >= end) { c.s += end - 1e-6; c.turn = TURN; } else c.s += c.v * dt;
      }
      this.place(c); c.vx = (c.x - x0) / dt; c.vz = (c.z - z0) / dt;
      if (Math.abs(c.x - car.x) < 14 && Math.abs(c.z - car.z) < 14) this.meet(c, car, events); else c.side = 0;
    }
    return events;
  }
  /** Ten tonnes: the cab is what moves. */
  meet(c, car, events) {
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), { half, wide, tall } = c.rig, r = car.T.radius, dy = car.y - c.y, speed = car.speed;
    if (speed > 13) { const dx = car.vx / speed, dz = car.vz / speed, rx = c.x - car.x, rz = c.z - car.z, side = rx * dx + rz * dz > 0 ? 1 : -1, lat = Math.abs(rx * -dz + rz * dx), over = dy > tall - 0.4 && lat < 3, by = Math.abs(dy) < 1.8 && lat < 4.3; if (c.side === 1 && side === -1 && c.wait === 0 && (over || by) && dy < 14) { c.wait = 3; events.push({ type: 'near', car: c, over }); } c.side = side; }
    if (dy > tall || dy < -2) return;
    for (const e of [1, -1]) {
      const ox = Math.sin(car.yaw) * car.T.axle * e, oz = Math.cos(car.yaw) * car.T.axle * e, rx = car.x + ox - c.x, rz = car.z + oz - c.z, f = rx * s + rz * k, l = rx * k - rz * s, qf = clamp(f, -half, half), ql = clamp(l, -wide, wide); let nf = f - qf, nl = l - ql, d = Math.hypot(nf, nl), deep;
      if (d > r) continue; if (d > 1e-6) { nf /= d; nl /= d; deep = r - d; } else if (half - Math.abs(f) < wide - Math.abs(l)) { nf = Math.sign(f) || 1; nl = 0; deep = half - Math.abs(f) + r; } else { nf = 0; nl = Math.sign(l) || 1; deep = wide - Math.abs(l) + r; }
      const nx = nf * s + nl * k, nz = nf * k - nl * s, close = (c.vx - car.vx) * nx + (c.vz - car.vz) * nz; car.x += nx * deep; car.z += nz * deep;
      if (close > 0.3) { car.vx += nx * close * 1.15; car.vz += nz * close * 1.15; if (c.wait === 0 || close > 6) events.push({ type: 'hit', car: c, power: close, x: car.x - nx, z: car.z - nz }); c.wait = 3; }
    }
  }
}
