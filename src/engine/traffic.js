// Traffic and parked cars. Lane followers on the road grid, not physics bodies, until something hits them. No Three.js.
import { clamp, damp, rng, wrap } from './util.js';

export const PAINTS = ['#e8e4da', '#3b6ea8', '#b8322e', '#2f7d5a', '#59606b', '#d98f2b', '#7a4b8c', '#1f2530'];
const LEN = 2.2, AXLE = 1.25, R = 1.0, MAX_PARKED_REACH = 260;

export class Traffic {
  constructor(city, conf, seed = 7) {
    this.city = city; this.conf = conf; this.rand = rng(seed); this.time = 0; this.cars = [];
    this.half = city.X[0].width / 2; this.laneW = city.X[0].width / city.lanes;
    const km = city.edges.reduce((n, e) => n + e.len, 0) / 2000;
    this.count = Math.min(conf.maxCars, Math.round(km * conf.carsPerRoadKm));
    for (const p of city.parked) this.cars.push({ parked: true, x: p.x, z: p.z, y: p.y ?? city.height(p.x, p.z), yaw: p.yaw, vx: 0, vz: 0, vy: 0, paint: this.rand.pick(PAINTS), id: this.cars.length });
  }
  populate(car) { while (this.cars.length < this.count + this.city.parked.length) { const c = { paint: this.rand.pick(PAINTS), van: this.rand() < 0.22, id: this.cars.length }; this.cars.push(c); if (!this.spawn(c, car, 40)) c.hidden = true; } }

  lane(e, lane, s, out) {
    const dx = (e.to.x - e.from.x) / e.len, dz = (e.to.z - e.from.z) / e.len, o = (lane + 0.5) * this.laneW;
    out.x = e.from.x + dx * s - dz * o; out.z = e.from.z + dz * s + dx * o; out.dir = Math.atan2(dx, dz); return out;
  }
  spawn(c, car, min = this.conf.spawnMin) {
    const { city, conf, rand } = this, clear = conf.intersectionClearance;
    const near = city.edges.filter((e) => Math.hypot((e.from.x + e.to.x) / 2 - car.x, (e.from.z + e.to.z) / 2 - car.z) < conf.spawnMax);
    for (let k = 0; k < 14 && near.length; k++) {
      const e = rand.pick(near), lane = e.ramp ? city.lanes / 2 - 1 : Math.floor(rand() * city.lanes / 2), s = rand.range(clear, e.len - clear), p = this.lane(e, lane, s, {});
      const dx = p.x - car.x, dz = p.z - car.z, d = Math.hypot(dx, dz), ahead = (dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw)) / d;
      if (d < min || d > conf.spawnMax || (min > 60 && ahead > 0.7 && d < 230)) continue;
      if (this.cars.some((o) => o !== c && !o.hidden && Math.hypot(o.x - p.x, o.z - p.z) < conf.minGap)) continue;
      Object.assign(c, { edge: e, lane, s, turn: null, knocked: 0, hidden: false, cruise: rand.range(conf.speedMin, conf.speedMax), speed: conf.speedMin, x: p.x, z: p.z, y: city.height(p.x, p.z), yaw: p.dir, vx: 0, vz: 0, vy: 0, side: 0, wait: 0 });
      return true;
    }
    return false;
  }
  green(node, alongX) { const t = this.time / 8 + node.id * 0.37, k = Math.floor(t); return t - k < 0.86 && (k % 2 === 0) === alongX; }

  /** @returns events: { type: 'hit' | 'near', car, power, over } */
  step(car, dt) {
    this.time += dt; const events = [];
    for (const c of this.cars) {
      c.px = c.x; c.pz = c.z; c.py = c.y; c.pyaw = c.yaw; c.wait = Math.max(0, (c.wait || 0) - dt);
      if (c.hidden) { this.spawn(c, car); continue; }
      const far = Math.hypot(c.x - car.x, c.z - car.z);
      if (c.knocked) this.slide(c, dt); else if (!c.parked) this.follow(c, car, dt);
      if (!c.parked && far > this.conf.despawn) { if (!this.spawn(c, car)) c.hidden = true; c.px = c.x; c.pz = c.z; c.py = c.y; c.pyaw = c.yaw; continue; }
      if (far < 12) this.meet(c, car, events); else c.side = 0;
    }
    return events;
  }

  follow(c, car, dt) {
    const e = c.edge, stop = e.len - this.half - 5, dx = Math.sin(c.yaw), dz = Math.cos(c.yaw);
    let want = c.cruise, room = Infinity;
    if (!c.turn && c.s < stop && !this.green(e.to, Math.abs(e.to.x - e.from.x) > 1)) room = stop - c.s;
    for (const o of this.cars) {
      if (o === c || o.hidden) continue;
      if (o.edge === e && o.lane === c.lane && !o.turn && !c.turn && !o.knocked) { if (o.s > c.s) room = Math.min(room, o.s - c.s - 7); }
      else if (Math.abs(o.x - c.x) < 20 && Math.abs(o.z - c.z) < 20 && (o.knocked || o.turn)) room = Math.min(room, this.ahead(c, o, dx, dz));
    }
    room = Math.min(room, this.ahead(c, car, dx, dz));
    want = Math.min(want, Math.sqrt(Math.max(0, room) * 9));
    c.speed += clamp(want - c.speed, -14 * dt, 4 * dt);
    const from = { x: c.x, z: c.z };
    if (c.turn) {
      const t = c.turn; t.u += (c.speed * dt) / t.len;
      if (t.u >= 1) { c.edge = t.next; c.s = this.half + (t.u - 1) * t.len; c.turn = null; }
      else { const u = t.u, v = 1 - u; c.x = v * v * t.a.x + 2 * v * u * t.m.x + u * u * t.b.x; c.z = v * v * t.a.z + 2 * v * u * t.m.z + u * u * t.b.z; }
    } else {
      c.s += c.speed * dt;
      if (c.s >= e.len - this.half) {
        const ways = this.city.edges.filter((n) => n.from === e.to && n.to !== e.from), next = this.rand.pick(ways);
        if (next.ramp) c.lane = this.city.lanes / 2 - 1;
        const a = { x: c.x, z: c.z, dir: c.yaw }, b = this.lane(next, c.lane, this.half, {}), straight = Math.abs(Math.cos(a.dir - b.dir)) > 0.7;
        const alongX = Math.abs(Math.sin(a.dir)) > 0.7, m = straight ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : alongX ? { x: b.x, z: a.z } : { x: a.x, z: b.z };
        c.turn = { u: 0, a, b, m, next, len: Math.max(6, straight ? Math.hypot(a.x - b.x, a.z - b.z) : Math.hypot(a.x - m.x, a.z - m.z) * 0.8 + Math.hypot(b.x - m.x, b.z - m.z) * 0.8) };
      }
    }
    if (!c.turn) { const p = this.lane(c.edge, c.lane, c.s, {}); c.x = c.back ? damp(c.x, p.x, 3, dt) : p.x; c.z = c.back ? damp(c.z, p.z, 3, dt) : p.z; c.yaw = wrap(c.yaw + wrap(p.dir - c.yaw) * Math.min(1, dt * 8)); }
    else if (Math.hypot(c.x - from.x, c.z - from.z) > 0.01) c.yaw = wrap(c.yaw + wrap(Math.atan2(c.x - from.x, c.z - from.z) - c.yaw) * Math.min(1, dt * 10));
    if (c.back) c.back = Math.max(0, c.back - dt);
    c.vx = (c.x - from.x) / dt; c.vz = (c.z - from.z) / dt; c.y = this.city.height(c.x, c.z);
  }
  /** Free road before `o`, if it is in the way of c. */
  ahead(c, o, dx, dz) {
    const rx = o.x - c.x, rz = o.z - c.z, f = rx * dx + rz * dz;
    return f > 0 && f < 22 && Math.abs(rx * -dz + rz * dx) < 2.6 && Math.abs(o.y - c.y) < 3 ? f - 6.5 : Infinity;
  }

  /** Bumped: skid freely, then find the lane again. */
  slide(c, dt) {
    c.knocked = Math.max(0, c.knocked - dt);
    c.x += c.vx * dt; c.z += c.vz * dt; c.yaw = wrap(c.yaw + c.spin * dt);
    const g = this.city.support(c.x, c.z, c.y); c.vy -= 26 * dt; c.y += c.vy * dt;
    if (c.y <= g) { c.y = g; c.vy = 0; const k = Math.exp(-2.2 * dt); c.vx *= k; c.vz *= k; c.spin *= k; }
    const p = { x: c.x, z: c.z };
    this.city.collide(p, 1.3, c.y, 1.4, (nx, nz) => { const v = c.vx * nx + c.vz * nz; if (v < 0) { c.vx -= 1.4 * v * nx; c.vz -= 1.4 * v * nz; } });
    c.x = p.x; c.z = p.z;
    if (!c.knocked) {
      c.vx = c.vz = 0; c.y = g; if (c.parked) return;
      c.turn = null; c.back = 1.5; c.speed = 0;
      let best = Infinity;                                 // rejoin the closest lane
      for (const e of this.city.edges) for (let lane = 0; lane < this.city.lanes / 2; lane++) {
        const s = clamp(((c.x - e.from.x) * (e.to.x - e.from.x) + (c.z - e.from.z) * (e.to.z - e.from.z)) / e.len, this.half, e.len - this.half - 6), q = this.lane(e, lane, s, {}), d = Math.hypot(q.x - c.x, q.z - c.z) + Math.abs(wrap(q.dir - c.yaw)) * 2;
        if (d < best && !(e.ramp && lane === 0)) { best = d; c.edge = e; c.lane = lane; c.s = s; }
      }
      if (best > 14) c.hidden = true;                      // came to rest off the road: tow it away
    }
  }

  meet(c, car, events) {
    const rx = c.x - car.x, rz = c.z - car.z, dy = car.y - c.y, speed = car.speed;
    // Near miss: it went from ahead to behind, close by, without a touch.
    if (speed > 13) {
      const dx = car.vx / speed, dz = car.vz / speed, f = rx * dx + rz * dz, lat = Math.abs(rx * -dz + rz * dx), side = f > 0 ? 1 : -1;
      const over = dy > 1.1 && lat < 2.2, by = Math.abs(dy) < 1.6 && lat < 3.7;
      if (c.side === 1 && side === -1 && c.wait === 0 && (over || by) && dy < 9) { c.wait = 3; events.push({ type: 'near', car: c, over }); }
      c.side = side;
    }
    if (Math.abs(dy) > 1.5 || Math.hypot(rx, rz) > LEN * 2.4) return;
    let best = null;
    for (const a of [1, -1]) for (const b of [1, -1]) {
      const nx = c.x + Math.sin(c.yaw) * AXLE * b - car.x - Math.sin(car.yaw) * car.T.axle * a, nz = c.z + Math.cos(c.yaw) * AXLE * b - car.z - Math.cos(car.yaw) * car.T.axle * a, d = Math.hypot(nx, nz) || 0.01, deep = R + car.T.radius - d;
      if (deep > 0 && (!best || deep > best.deep)) best = { deep, nx: nx / d, nz: nz / d };
    }
    if (!best) return;
    const { deep, nx, nz } = best, close = (car.vx - c.vx) * nx + (car.vz - c.vz) * nz;
    c.x += nx * deep; c.z += nz * deep;                    // it always gives way, so the cab is never wedged
    if (close > 0.5) {
      car.vx -= nx * close * 0.3; car.vz -= nz * close * 0.3;
      c.vx += nx * close * 1.15 + car.vx * 0.2; c.vz += nz * close * 1.15 + car.vz * 0.2; c.vy = Math.min(7, close * 0.2);
      c.spin = clamp((this.rand() - 0.5) * close * 0.7, -7, 7); c.knocked = 2.2; c.turn = null;
      if (c.wait === 0 || close > 6) events.push({ type: 'hit', car: c, power: close, x: c.x - nx, z: c.z - nz });
      c.wait = 3;
    }
  }
}
