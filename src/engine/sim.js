// The whole game without a screen. Fixed 1/60 s steps, same inputs and seed give the same run. No Three.js.
import { Cables } from './cablecars.js';
import { Car } from './car.js';
import { City } from './city.js';
import { Peds } from './peds.js';
import { HARD, Shift } from './shift.js';
import { Traffic } from './traffic.js';
import { rng } from './util.js';

export const DT = 1 / 60;
export const IDLE = { throttle: 0, brake: 0, steer: 0, boost: false, handbrake: false, hop: false };
/** Seconds under water, and the longest anyone can be down a dry pit. */
export const SUNK = 1.2, PIT_LIMIT = 9;
const HOLD = { ...IDLE, brake: 1, hold: true };          // stops and stays put, never reverses

export class Sim {
  constructor(content, { seed = 1, free = false, clock, city = new City(content.city) } = {}) {
    this.content = content; this.city = city; this.time = 0;
    this.shift = new Shift(content, rng(seed), { free, clock });
    this.car = new Car(this.spawnPoint(), city);
    this.traffic = new Traffic(city, content.traffic, seed + 7); this.traffic.populate(this.car);
    this.cables = city.tracks.length ? new Cables(city, this.traffic) : null;
    this.peds = new Peds(city, 90, seed + 5); this.sunk = 0; this.down = 0;
  }
  /** Content `city.spawn`, else a gentle street that leads straight to a short fare, in the right-hand lane. */
  spawnPoint() {
    const { city } = this, s = this.content.city.spawn; if (s) return s;
    const last = city.X.length - 1, mx = (city.X[0].at + city.X[last].at) / 2, tiers = this.content.tiers;
    let best = null;
    for (const e of city.edges) for (const w of this.shift.waiting) {
      if (Math.hypot(e.to.x - w.x, e.to.z - w.z) > 5) continue;
      const cost = Math.abs(e.to.y - e.from.y) * 14 + Math.hypot(e.from.x - mx, e.from.z - mx) * 0.4 + tiers.indexOf(w.tier) * 160 + (w.size - 1) * 300 + (e.ramp ? 400 : 0);
      if (!best || cost < best.cost) best = { cost, e };
    }
    const { e } = best || { e: city.edges[0] }, dx = (e.to.x - e.from.x) / e.len, dz = (e.to.z - e.from.z) / e.len, o = city.X[0].width / 8;
    return { x: e.from.x + dx * e.len * 0.35 - dz * o, z: e.from.z + dz * e.len * 0.35 + dx * o, heading: Math.atan2(dx, dz) };
  }
  /** Back onto the nearest road, for the reset button. */
  rescue() {
    const { car, city } = this; let best = null;
    for (const e of city.edges) {
      const dx = (e.to.x - e.from.x) / e.len, dz = (e.to.z - e.from.z) / e.len, t = Math.min(e.len, Math.max(0, (car.x - e.from.x) * dx + (car.z - e.from.z) * dz)), x = e.from.x + dx * t, z = e.from.z + dz * t, facing = dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw), d = Math.hypot(x - car.x, z - car.z) - facing;
      if (!best || d < best.d) best = { d, x: x - dz * 12, z: z + dx * 12, yaw: Math.atan2(dx, dz) };
    }
    car.place(best.x, best.z, best.yaw); this.sunk = this.down = 0;
  }
  /** In a hole? Water takes the cab under for a moment and puts it back on the road. A dry pit has a ramp out; anyone who can't find it is lifted out too. */
  pits(events) {
    const { car, city, shift } = this;
    if (this.sunk > 0) { this.sunk -= DT; car.vx *= 0.9; car.vz *= 0.9; if (this.sunk <= 0) { this.rescue(); events.push({ type: 'rescued' }); } return; }
    const pit = city.pitAt(car.x, car.z), ground = pit && city.height(car.x, car.z); if (!pit || car.y > ground - (pit.water ?? 1.5)) { this.down = 0; return; }
    if (pit.water) { this.sunk = SUNK; car.vy = Math.max(car.vy, -4); shift.crash(); events.push({ type: 'splash', x: car.x, y: ground - pit.water, z: car.z }); return; }
    if (this.down === 0) { shift.crash(); events.push({ type: 'pit' }); }
    this.down += DT; if (this.down > PIT_LIMIT) { this.rescue(); events.push({ type: 'rescued' }); }
  }

  /** At the bottom of something: landing there is no stunt. */
  fallen() { const { car, city } = this; return !!city.pitAt(car.x, car.z) && car.y < city.height(car.x, car.z) - 0.6; }

  /** One step. Returns what happened, for the screen and the speakers. */
  step(inp) {
    const { car, shift, traffic, peds } = this, events = [];
    this.time += DT;
    car.step(shift.boarding || shift.over || this.sunk > 0 ? HOLD : inp, DT);
    for (const e of car.events.splice(0)) {
      events.push(e);
      if (e.type === 'wall' && e.power >= HARD.wall) shift.crash();
      if (e.type === 'land' && e.air > (e.hopped ? 1.05 : 0.6) && !this.fallen()) shift.stunt('jump', car, e.air > 1.5 ? 'HUGE AIR' : 'BIG AIR');
    }
    this.pits(events);
    for (const e of [...traffic.step(car, DT), ...(this.cables?.step(car, DT) ?? [])]) { events.push(e); if (e.type === 'near') shift.stunt('near-miss', car, e.over ? 'LEAPFROG' : 'CLOSE CALL'); else if (e.type === 'hit' && e.power >= HARD.hit) shift.crash(); }
    events.push(...peds.step(car, DT));
    shift.step(car, DT);
    events.push(...shift.events.splice(0));
    return events;
  }
}
