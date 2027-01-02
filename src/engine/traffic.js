// Traffic and parked cars. Lane followers on the road grid, not physics bodies, until something hits them. No Three.js.
import { hash } from './look.js';
import { clamp, damp, rng, wrap } from './util.js';

export const PAINTS = ['#e8e4da', '#3b6ea8', '#b8322e', '#2f7d5a', '#59606b', '#d98f2b', '#7a4b8c', '#1f2530'];
const LEN = 2.2, AXLE = 1.25, R = 1.0;
/** Which way street b leaves street a: 1 right, -1 left, 0 straight on. */
const turnOf = (a, b) => { const k = b.dx * -a.dz + b.dz * a.dx; return k > 0.5 ? 1 : k < -0.5 ? -1 : 0; };

/** Body shapes the renderer can draw. All share one collision footprint, so looks never change how a bump feels. */
export const STYLES = ['sedan', 'coupe', 'hatchback', 'compact', 'wagon', 'pickup', 'van', 'truck'];
const COMMON = ['sedan', 'hatchback', 'van', 'sedan', 'pickup', 'truck'];
const HEX = /^#[a-f0-9]{6}$/i;
/** Car `id` of a map, from the optional content `traffic.bodyStyles` and `traffic.palette`: about three in five follow the map, the rest is what any town has. */
export function dressOf(id, conf = {}) {
  const list = (v, ok) => (Array.isArray(v) ? v.filter(ok) : []), own = list(conf.bodyStyles, (n) => STYLES.includes(n)), paints = list(conf.palette, (c) => typeof c === 'string' && HEX.test(c));
  const r = (n) => hash(`car${id}`, n), pick = (l, n) => l[Math.floor(r(n) * l.length)];
  return { style: own.length && r(1) < 0.6 ? pick(own, 2) : pick(COMMON, 3), paint: paints.length && r(4) < 0.6 ? pick(paints, 5) : pick(PAINTS, 6) };
}

export class Traffic {
  constructor(city, conf, seed = 7) {
    this.city = city; this.conf = conf; this.rand = rng(seed); this.time = 0; this.cars = []; this.movers = []; this.loose = [];
    this.half = city.X[0].width / 2; this.laneW = city.X[0].width / city.lanes; this.outer = city.lanes / 2 - 1; this.at = {};
    // Streets out of each crossing, worked out once.
    this.out = new Map(city.nodes.map((n) => [n, []])); for (const e of city.edges) { e.dx = (e.to.x - e.from.x) / e.len; e.dz = (e.to.z - e.from.z) / e.len; if (!e.shut) this.out.get(e.from).push(e); }
    const km = city.edges.reduce((n, e) => n + e.len, 0) / 2000;
    this.count = Math.min(conf.maxCars, Math.round(km * conf.carsPerRoadKm));
    for (const p of city.parked) this.add({ parked: true, x: p.x, z: p.z, y: p.y ?? city.height(p.x, p.z), yaw: p.yaw, vx: 0, vz: 0, vy: 0 });
  }
  add(c) { c.id = this.cars.length; Object.assign(c, dressOf(c.id, this.conf)); this.cars.push(c); return c; }
  populate(car) { while (this.movers.length < this.count) { const c = this.add({}); this.movers.push(c); if (!this.spawn(c, car, 40)) c.hidden = true; } }

  /** Point on lane `lane` (0 is next to the centre line; between lanes while changing), `s` metres along street `e`. */
  lane(e, lane, s, out) {
    const o = (lane + 0.5) * this.laneW;
    out.x = e.from.x + e.dx * s - e.dz * o; out.z = e.from.z + e.dz * s + e.dx * o; out.dir = Math.atan2(e.dx, e.dz); return out;
  }
  spawn(c, car, min = this.conf.spawnMin) {
    if (c.hidden && c.retry > this.time) return false; c.retry = this.time + 0.3;       // no room now: look again in a moment, not every step
    const { city, conf, rand } = this, clear = conf.intersectionClearance;
    const near = city.edges.filter((e) => !e.shut && Math.hypot((e.from.x + e.to.x) / 2 - car.x, (e.from.z + e.to.z) / 2 - car.z) < conf.spawnMax);
    for (let k = 0; k < 14 && near.length; k++) {
      const e = rand.pick(near), lane = e.ramp ? this.outer : Math.floor(rand() * city.lanes / 2), s = rand.range(clear, e.len - clear), p = this.lane(e, lane, s, {});
      const dx = p.x - car.x, dz = p.z - car.z, d = Math.hypot(dx, dz), ahead = (dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw)) / d;
      if (d < min || d > conf.spawnMax || (min > 60 && ahead > 0.7 && d < 230)) continue;
      if (this.cars.some((o) => o !== c && !o.hidden && Math.hypot(o.x - p.x, o.z - p.z) < conf.minGap)) continue;
      Object.assign(c, { lane, track: lane, s, turn: null, knocked: 0, back: 0, hidden: false, cruise: rand.range(conf.speedMin, conf.speedMax), speed: conf.speedMin, x: p.x, z: p.z, y: city.height(p.x, p.z), yaw: p.dir, vx: 0, vz: 0, vy: 0, side: 0, wait: 0, stuck: 0, signal: 0, braking: false, roll: 0 });
      this.enter(c, e); return true;
    }
    return false;
  }
  /** On a new street: decide the next turn now, so the car can signal and take the right lane for it. */
  enter(c, e) {
    c.edge = e; const all = this.out.get(e.to), fit = this.fit ||= []; fit.length = 0;
    for (const n of all) { if (n.to === e.from) continue; const t = turnOf(e, n); if (e.ramp && t < 0) continue; fit.push(n); if (t === 0) fit.push(n); }   // straight on is twice as likely; ramp streets keep the outer lane, so no left turn across the others
    if (!fit.length) for (const n of all) if (n.to !== e.from) fit.push(n);
    c.next = this.rand.pick(fit); c.bend = turnOf(e, c.next); c.want = e.ramp || c.next.ramp || c.bend > 0 ? this.outer : c.bend < 0 ? 0 : c.lane;
  }
  green(node, alongX) { const t = this.time / 8 + node.id * 0.37, k = Math.floor(t); return t - k < 0.86 && (k % 2 === 0) === alongX; }

  /** @returns events: { type: 'hit' | 'near', car, power, over } and { type: 'honk', car, x, z } */
  step(car, dt) {
    this.time += dt; const events = [], { cars, loose, conf } = this;
    loose.length = 0; for (const c of cars) if (!c.hidden && (c.knocked || c.turn)) loose.push(c);   // the only ones that leave their lane
    for (const c of cars) {
      if (c.parked && !c.knocked) {                        // nearly all of them, nearly always: nothing to do until the cab is close
        const rx = c.x - car.x, rz = c.z - car.z; if (rx > 12 || rx < -12 || rz > 12 || rz < -12) { c.side = 0; if (c.wait) c.wait = Math.max(0, c.wait - dt); if (c.moved) this.still(c); continue; }
      }
      this.still(c); c.moved = true; c.wait = Math.max(0, (c.wait || 0) - dt);
      if (c.hidden) { this.spawn(c, car); continue; }
      const far = Math.hypot(c.x - car.x, c.z - car.z);
      if (c.knocked) this.slide(c, dt); else if (!c.parked) this.follow(c, car, dt, events);
      if (!c.parked && far > conf.despawn) { if (!this.spawn(c, car)) c.hidden = true; this.still(c); continue; }
      if (far < 12) this.meet(c, car, events); else c.side = 0;
    }
    return events;
  }
  /** Where it was a step ago, for drawing in between. */
  still(c) { c.px = c.x; c.pz = c.z; c.py = c.y; c.pyaw = c.yaw; c.moved = false; }

  follow(c, car, dt, events) {
    const e = c.edge, stop = e.len - this.half - 5, dx = Math.sin(c.yaw), dz = Math.cos(c.yaw);
    let want = c.cruise, room = Infinity;
    if (!c.turn && c.s < stop + 2.5 && !this.green(e.to, Math.abs(e.dx) > 0.5)) room = Math.max(0, stop - c.s);      // past the line by more than that it is already on its way through
    if (!c.turn) for (const o of this.movers) if (o !== c && o.edge === e && o.lane === c.lane && !o.hidden && !o.turn && !o.knocked && o.s > c.s) room = Math.min(room, o.s - c.s - 7);
    for (const o of this.loose) if (o !== c && (o.knocked || o.turn) && Math.abs(o.x - c.x) < 20 && Math.abs(o.z - c.z) < 20) room = Math.min(room, this.ahead(c, o, dx, dz));
    if (this.others) for (const o of this.others) if (Math.abs(o.dx * dx + o.dz * dz) < 0.9) for (const p of o.ends) room = Math.min(room, this.ahead(c, p, dx, dz));     // cable cars go first
    const cab = this.ahead(c, car, dx, dz); room = Math.min(room, cab);
    if (c.turn && c.bend) want = Math.min(want, 9);          // nobody takes a corner flat out
    want = Math.min(want, Math.sqrt(Math.max(0, room) * 9));
    c.speed += clamp(want - c.speed, -14 * dt, 4 * dt);
    c.braking = want < c.speed - 0.4 || c.speed < 0.3; c.roll = (c.roll + c.speed * dt) % 1e4;
    // Held up by the cab for a while: lean on the horn, then again if it stays there.
    if (cab < 3 && c.speed < 1) { c.stuck += dt; if (c.stuck > 2.2) { c.stuck = -3; events.push({ type: 'honk', car: c, x: c.x, z: c.z }); } } else if (c.speed > 2) c.stuck = 0;
    const x0 = c.x, z0 = c.z;
    if (c.turn) {
      const t = c.turn; t.u += (c.speed * dt) / t.len;
      if (t.u >= 1) { c.s = this.half + (t.u - 1) * t.len; c.turn = null; this.enter(c, t.next); c.track = c.lane; }
      else { const u = t.u, v = 1 - u; c.x = v * v * t.a.x + 2 * v * u * t.m.x + u * u * t.b.x; c.z = v * v * t.a.z + 2 * v * u * t.m.z + u * u * t.b.z; }
    } else {
      c.s += c.speed * dt;
      if (c.want !== c.lane && c.speed > 4 && c.s > this.half + 14 && c.s < stop - 30 && this.gap(c, car)) c.lane = c.want;
      if (c.track !== c.lane) c.track = c.track < c.lane ? Math.min(c.lane, c.track + dt * 0.45) : Math.max(c.lane, c.track - dt * 0.45);
      if (c.s >= e.len - this.half) {
        const next = c.next; if (next.ramp) c.lane = this.outer;
        const a = { x: c.x, z: c.z, dir: c.yaw }, b = this.lane(next, c.lane, this.half, {}), straight = Math.abs(Math.cos(a.dir - b.dir)) > 0.7;
        const alongX = Math.abs(Math.sin(a.dir)) > 0.7, m = straight ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : alongX ? { x: b.x, z: a.z } : { x: a.x, z: b.z };
        c.turn = { u: 0, a, b, m, next, len: Math.max(6, straight ? Math.hypot(a.x - b.x, a.z - b.z) : Math.hypot(a.x - m.x, a.z - m.z) * 0.8 + Math.hypot(b.x - m.x, b.z - m.z) * 0.8) };
      }
    }
    c.signal = !c.turn && c.track !== c.lane ? (c.lane > c.track ? 1 : -1) : c.bend && (c.turn || c.s > e.len - this.half - 55) ? c.bend : 0;
    if (!c.turn) {
      const p = this.lane(c.edge, c.track, c.s, this.at), drift = c.track === c.lane ? 0 : Math.sign(c.track - c.lane) * Math.atan2(0.45 * this.laneW, Math.max(c.speed, 6));
      c.x = c.back ? damp(c.x, p.x, 3, dt) : p.x; c.z = c.back ? damp(c.z, p.z, 3, dt) : p.z; c.yaw = wrap(c.yaw + wrap(p.dir + drift - c.yaw) * Math.min(1, dt * 8));
    } else if (Math.hypot(c.x - x0, c.z - z0) > 0.01) c.yaw = wrap(c.yaw + wrap(Math.atan2(c.x - x0, c.z - z0) - c.yaw) * Math.min(1, dt * 10));
    if (c.back) c.back = Math.max(0, c.back - dt);
    c.vx = (c.x - x0) / dt; c.vz = (c.z - z0) / dt; c.y = this.city.height(c.x, c.z);
  }
  /** Is there room beside it in the lane it wants? The cab always has right of way. */
  gap(c, car) {
    for (const o of this.movers) if (o !== c && o.edge === c.edge && !o.hidden && !o.turn && (o.lane === c.want || o.knocked) && Math.abs(o.s - c.s) < 13) return false;
    return Math.hypot(car.x - c.x, car.z - c.z) > 26;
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
      for (const e of this.city.edges) if (!e.shut) for (let lane = 0; lane < this.city.lanes / 2; lane++) {
        const s = clamp(((c.x - e.from.x) * (e.to.x - e.from.x) + (c.z - e.from.z) * (e.to.z - e.from.z)) / e.len, this.half, e.len - this.half - 6), q = this.lane(e, lane, s, {}), d = Math.hypot(q.x - c.x, q.z - c.z) + Math.abs(wrap(q.dir - c.yaw)) * 2;
        if (d < best && !(e.ramp && lane === 0)) { best = d; c.edge = e; c.lane = c.track = lane; c.s = s; }
      }
      this.enter(c, c.edge);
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
