// The ground in front of a landmark, as data: a slip loop round the drop-off, a carpet to a canopy, a queue behind ropes, flags, valet cars. No Three.js.
// Everything keeps clear of the drop-off, the streets, holes and walls: what doesn't fit is left out. plazaView.js draws it, traffic.js gets the cars.
import { KINDS, turned } from './landmarkKinds.js';

/** Clear metres round the middle of a drop-off. Its painted ring ends at 9.2. */
export const CLEAR = 10;
/** The slip loop: inner and outer edge, metres from the middle of the drop-off. */
export const LOOP = [10.2, 14.6];

/** Can something of radius r stand here? */
export function roomAt(city, x, z, r) {
  const half = city.X[0].width / 2, B = city.bounds;
  if (x < B.x0 + r || x > B.x1 - r || z < B.z0 + r || z > B.z1 - r) return false;
  if (city.X.some((s) => Math.abs(x - s.at) < half + r) || city.Z.some((s) => Math.abs(z - s.at) < half + r)) return false;
  if (city.pits.some((p) => x > p.x0 - r - 1 && x < p.x1 + r + 1 && z > p.z0 - r - 1 && z < p.z1 + r + 1) || city.blocksShortcut(x - r, x + r, z - r, z + r)) return false;
  return !city.near(x, z).some((o) => x > o.x0 - r && x < o.x1 + r && z > o.z0 - r && z < o.z1 + r);
}

/** @param h a landmark as city.placeHeroes() leaves it. Positions come back in map metres, yaw 0 looks along +z. */
export function planPlaza(city, h) {
  const [w, l] = KINDS[h.kind].size, { drop } = h, out = { h, flags: [], ropes: [], queue: [], fans: [], cars: [], pots: [], door: null, podium: null };
  const world = (x, z) => { const [a, b] = turned(h.turn, x, z); return { x: h.x + a, z: h.z + b }; }, far = (p) => Math.hypot(p.x - drop.x, p.z - drop.z), fits = (p, r, gap = CLEAR) => far(p) > gap + r && roomAt(city, p.x, p.z, r);
  const [dx, dz] = turned((4 - h.turn) % 4, drop.x - h.x, drop.z - h.z), side = Math.sign(dx) || 1, aim = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  // The canopy: before the front, as near the drop-off as there is room.
  for (let k = 0; k < 24 && !out.door; k++) { const p = world(Math.max(-w / 2 + 5, Math.min(w / 2 - 5, dx)) - side * k * 2, l / 2 + 4.6); if (fits(p, 3)) out.door = { ...p, yaw: h.turn * Math.PI / 2 }; }
  if (out.door) {
    const [ux, uz] = turned(h.turn, -side, 0), [fx, fz] = turned(h.turn, 0, 1), { x, z } = out.door, yaw = Math.atan2(-ux, -uz);
    for (let k = 0; k < 9; k++) { const p = { x: x + ux * (4.2 + k * 1.15) + fx * 0.2, z: z + uz * (4.2 + k * 1.15) + fz * 0.2 }; if (!fits(p, 0.6)) break; out.queue.push({ ...p, yaw }); const q = { x: p.x + ux * 1.1 + fx * 0.95, z: p.z + uz * 1.1 + fz * 0.95, yaw }; if (k % 2 === 0 && k < 8 && fits(q, 1)) out.ropes.push(q); }
    for (const s of [-1, 1]) { const p = { x: x + fx * 3.4 + ux * s * 3, z: z + fz * 3.4 + uz * s * 3 }; if (fits(p, 0.7)) out.pots.push(p); }
  }
  for (let n = Math.max(3, Math.min(8, Math.floor(w / 11))), k = 0; k < n; k++) { const p = world((k / (n - 1) - 0.5) * (w - 4), l / 2 + 1.7); if (fits(p, 0.5, CLEAR - 1)) out.flags.push({ ...p, yaw: h.turn * Math.PI / 2, tone: k % 2 }); }
  // Round the loop, from one street to the other: valet cars on its far side, people who came to watch, two more flags where it meets the streets.
  const on = (t, r) => ({ x: drop.x + h.sx * Math.cos(t) * r, z: drop.z + h.sz * Math.sin(t) * r }), slot = (t, r) => { const p = on(t, r); return { ...p, yaw: Math.atan2(-h.sx * Math.sin(t), h.sz * Math.cos(t)) }; };
  for (const t of [0.24, 1.33]) { const p = on(t, 15.8); if (fits(p, 0.4)) out.flags.push({ ...p, yaw: h.turn * Math.PI / 2, tone: out.flags.length % 2 }); }
  for (const t of [0.5, 1.07]) { const p = slot(t, 17); if (fits(p, 2.7) && (!out.door || Math.hypot(p.x - out.door.x, p.z - out.door.z) > 6) && !out.queue.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 3.2)) out.cars.push(p); }
  { const p = on(Math.PI / 4, 16); if (fits(p, 0.9)) out.podium = { ...p, yaw: aim(p, drop) }; }
  for (const t of [0.12, 0.34, 0.68, 0.9, 1.24, 1.46]) { const p = on(t, 15.4); if (fits(p, 0.5) && !out.cars.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 3)) out.fans.push({ ...p, yaw: aim(p, drop) }); }
  return out;
}
/** Points on the loop, from street to street, where there is ground for it: [inner, outer] pairs, broken by null. */
export function loopOf(city, { h }, steps = 18) {
  const half = city.X[0].width / 2, free = (x, z) => !city.pitAt(x, z) && !city.near(x, z).some((o) => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1), street = (x, z) => city.X.some((s) => Math.abs(x - s.at) < half) || city.Z.some((s) => Math.abs(z - s.at) < half);
  return Array.from({ length: steps + 1 }, (_, i) => { const t = -0.09 + (i / steps) * (Math.PI / 2 + 0.18), p = LOOP.map((r) => ({ x: h.drop.x + h.sx * Math.cos(t) * r, z: h.drop.z + h.sz * Math.sin(t) * r })); return p.every((q) => free(q.x, q.z)) && !p.every((q) => street(q.x, q.z)) ? p : null; });
}
