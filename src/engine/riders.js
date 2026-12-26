// The people who matter: waiting at the kerb, running up, climbing in, and walking off at the other end.
// Looks only. The rules (shift.js) decide when someone is aboard; this decides what that looks like.
import * as THREE from 'three';
import { personaOf } from './audioBank.js';
import { Person, SEATED, STREET } from './people.js';
import { slotOf } from './models.js';
import { blend, newPose, part, run, sit, wave, WAVES } from './poses.js';
import { hash } from './look.js';
import { clamp, damp, lerp, wrap } from './util.js';

const JOG = 7, DOOR = { side: 1.45, back: -0.65 }, SEE = 230;
const V = new THREE.Vector3(), A = newPose(), B = newPose();
const ease = (k) => k * k * (3 - 2 * k);
/** How a rider hails: the content's `passenger.wave`, else one of the five by name. */
export const waveOf = (who) => (WAVES.includes(who?.wave) ? who.wave : WAVES[Math.floor(hash(who?.id || 'rider', 12) * WAVES.length)]);

export class Riders {
  /** @param corner (x, z) => [x, y, z] of the sidewalk corner nearest a crossing */
  constructor(group, sim, cabin, corner) { this.group = group; this.sim = sim; this.cabin = cabin; this.corner = corner; this.off = []; }
  /** Someone as this map draws them: the content's model for their kind of person here, once it is in; until then, or without one, in their own clothes. */
  person(rider) { return new Person(rider, slotOf('pax', this.sim.content.people?.[personaOf(rider)])); }
  dispose() { for (const w of this.off) w.p.dispose(); this.cabin?.clear(); }

  /** Everyone for one waiting fare, side by side on the corner, facing the ring. */
  wait(w) {
    const [x, , z] = this.corner(w.x, w.z), yaw = Math.atan2(w.x - x, w.z - z);
    return w.stops.map(({ rider }, k) => {
      const p = this.person(rider), o = (k - (w.size - 1) / 2) * 1.2, px = x + Math.cos(yaw) * o, pz = z - Math.sin(yaw) * o;
      p.home = [px, this.sim.city.height(px, pz), pz]; p.group.position.set(...p.home); p.group.rotation.y = yaw; p.style = waveOf(rider); p.beat = hash(rider.id, 13) * 9; this.group.add(p.group); return p;
    });
  }
  /** The point outside the rear door on their side. `far` keeps them back while the cab still rolls. */
  door(p, k, far, out) {
    const { car } = this.sim, s = Math.sin(car.yaw), c = Math.cos(car.yaw), at = p.group.position, side = p.side ||= (at.x - car.x) * c - (at.z - car.z) * s >= 0 ? 1 : -1, a = side * (DOOR.side + far), b = DOOR.back - k * 0.75;
    out.x = car.x + c * a + s * b; out.z = car.z - s * a + c * b; return out;
  }
  /** Step towards (x, z), or stand if there. Returns the distance left. */
  walk(p, x, z, speed, dt) {
    const at = p.group.position, dx = x - at.x, dz = z - at.z, d = Math.hypot(dx, dz), step = Math.min(d, speed * dt);
    if (d > 1e-3) { at.x += (dx / d) * step; at.z += (dz / d) * step; } at.y = this.sim.city.height(at.x, at.z); if (d > 0.15) p.group.rotation.y += wrap(Math.atan2(dx, dz) - p.group.rotation.y) * Math.min(1, dt * 12); p.phase += step * 2.1; return d - step;
  }

  /** Waiting: wave at a passing cab, and come off the kerb to meet one that is pulling up. */
  hail(w, people, dt, time, d) {
    const { car, shift } = this.sim, show = !shift.fare && d < SEE, slow = car.speed < 13 && car.grounded, coming = show && slow && !shift.boarding && d < w.tier.radius + 15, near = clamp(1 - d / 70, 0, 1);
    people.forEach((p, k) => {
      p.group.visible = show; if (!show) return; const at = p.group.position; let left;
      if (coming) { this.door(p, k, car.speed > 2 ? 2.6 : 0.5, V); left = this.walk(p, V.x, V.z, JOG, dt); }
      else { p.side = 0; left = Math.hypot(p.home[0] - at.x, p.home[2] - at.z) > 0.2 ? this.walk(p, p.home[0], p.home[2], 3, dt) : 0; }
      // Nobody stands in front of a moving cab.
      const rx = at.x - car.x, rz = at.z - car.z, r = Math.hypot(rx, rz); if (car.speed > 2 && r < 2.6 && r > 0.01) { at.x += (rx / r) * (2.6 - r); at.z += (rz / r) * (2.6 - r); }
      p.going = damp(p.going || 0, left > 0.3 ? 1 : 0, 10, dt); const look = d < 60 ? Math.atan2(car.x - at.x, car.z - at.z) : Math.atan2(w.x - at.x, w.z - at.z); if (left <= 0.3) p.group.rotation.y += wrap(look - p.group.rotation.y) * Math.min(1, dt * 6);
      p.set(blend(p.pose, wave(A, time + p.beat, p.style, near), run(B, p.phase, coming ? 1 : 0.2), p.going));
    });
  }
  /** Getting in, over the time the rules give it: up to the door, then down into the seat. */
  climb(people, t, length, time) {
    const { car } = this.sim, base = this.cabin.riders.length;
    people.forEach((p, k) => {
      const g = p.group, at = g.position; if (!p.from) { p.from = at.clone(); p.dist = 0; } g.visible = true;
      const u = clamp((t / length) * 1.18 - k * 0.06, 0, 1), go = Math.min(1, u / 0.5), sink = ease(clamp((u - 0.5) / 0.5, 0, 1)), door = this.door(p, 0, 0, V), x = lerp(p.from.x, door.x, ease(go)), z = lerp(p.from.z, door.z, ease(go)), dist = Math.hypot(x - at.x, z - at.z), y = this.sim.city.height(x, z);
      p.phase += Math.min(dist, 0.25) * 2.1; run(A, p.phase, 1); this.cabin.seatAt(base + k, V); const size = lerp(STREET, SEATED, sink); p.scale(size);
      at.set(lerp(x, V.x, sink), lerp(y, V.y - p.hip * size * p.size, sink) + Math.sin(sink * Math.PI) * 0.12, lerp(z, V.z, sink)); g.rotation.y = go < 1 ? Math.atan2(car.x - x, car.z - z) : car.yaw + wrap(Math.atan2(car.x - x, car.z - z) - car.yaw) * (1 - sink);
      sit(B, time); B.bend += Math.sin(sink * Math.PI) * 0.7; p.set(blend(p.pose, A, B, sink));
    });
  }
  /** The rules say they are aboard. */
  aboard(people) { for (const p of people) { p.from = null; p.side = 0; p.group.removeFromParent(); this.cabin.board(p); } }

  /** Out of the door, over to the corner, and a wave (or not) from there. */
  dropOff(rider, happy = true, n = 0) {
    const { car, city } = this.sim, p = this.cabin.leave(rider) || this.person(rider), to = this.corner(car.x, car.z); p.group.position.set(car.x, car.y, car.z); p.side = 0; p.group.position.set(to[0], 0, to[2]); this.door(p, n, 0, V);   // the door on the side they are heading for
    p.scale(STREET); p.group.position.set(V.x, city.height(V.x, V.z), V.z); p.group.rotation.set(0, Math.atan2(to[0] - V.x, to[2] - V.z), 0); this.group.add(p.group); this.off.push({ p, to: [to[0] + n * 1.1, to[2]], t: -n * 0.22, done: 0, happy });
    if (this.off.length > 8) this.off.shift().p.dispose();
  }
  update(dt, time) {
    const { car } = this.sim;
    for (let i = this.off.length - 1; i >= 0; i--) {
      const w = this.off[i], { p } = w, g = p.group; w.t += dt; g.visible = w.t > 0; if (w.t <= 0) continue;
      if (w.t < 0.3) { p.set(blend(p.pose, sit(A, time), run(B, p.phase, 0.3), ease(w.t / 0.3))); g.position.y = this.sim.city.height(g.position.x, g.position.z) - 0.35 * (1 - w.t / 0.3); continue; }
      if (!w.done) { if (this.walk(p, w.to[0], w.to[1], w.happy ? 5.4 : 4, dt) < 0.1) w.done = w.t; p.set(run(p.pose, p.phase, w.happy ? 0.75 : 0.35)); continue; }
      const s = w.t - w.done; g.rotation.y += wrap(Math.atan2(car.x - g.position.x, car.z - g.position.z) - g.rotation.y) * Math.min(1, dt * 7); part(A, time, w.happy); p.set(blend(p.pose, run(B, p.phase, 0), A, Math.min(1, s * 4)));
      const d = Math.hypot(car.x - g.position.x, car.z - g.position.z); if (s > 7 || d > SEE || (s > 2.5 && d > 60)) { p.dispose(); this.off.splice(i, 1); }
    }
  }
}
