// How the cab body sits on the road: hill angle, body roll in turns, nose dip, landing squash. Looks only, never handling. No Three.js.
import { clamp, damp } from './util.js';

/** Radians. Positive roll leans the cab to its right. */
export const LEAN = {
  perAccel: -0.0024,                 // roll per m/s2 of cornering load. Negative leans out of the turn, like a real car; positive leans in
  max: 0.1,                          // roll closes in on this smoothly and never reaches it
  rate: 13, bankRate: 26,            // spring speeds: higher follows faster. The springs never overshoot
  slideGrip: 1.35,                   // load per m/s of sideways slip in a drift
  slopeRate: 16,
};
export const newLean = () => ({ slope: 0, bank: 0, bankV: 0, pitch: 0, roll: 0, rollV: 0, squash: 0 });

/** Critically damped spring on L[key], exact for any dt: starts gently, settles once, same at every frame rate. */
function spring(L, key, to, rate, dt) {
  const off = L[key] - to, k = (L[key + 'V'] + rate * off) * dt, e = Math.exp(-rate * dt);
  L[key] = to + (off + k) * e; L[key + 'V'] = (L[key + 'V'] - rate * k) * e;
}

/** Sideways load on the body in m/s2, positive in a right turn. None in the air. */
export function cornerLoad(car) {
  if (!car.grounded) return 0;
  const turn = -car.yawRate * car.forward;
  if (!car.drifting) return turn;
  // A slide still loads the outside while the wheel is centred or countersteering, so the body doesn't flop over mid-drift.
  const d = car.driftDir; return d * Math.max(turn * d, car.speed * Math.sin(car.slip) * d * LEAN.slideGrip, 0);
}

/** Ease the lean `L` towards what the car is doing. `p` is the drawn position { x, z, yaw }. */
export function stepLean(L, car, city, p, dt) {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
  let slope, bank = 0;
  if (car.grounded) {
    const h = (f, r) => city.support(p.x + s * f - c * r, p.z + c * f + s * r, car.y);      // f metres ahead, r to the right
    slope = Math.atan2(h(1.4, 0) - h(-1.4, 0), 2.8); bank = Math.atan2(h(0, -0.9) - h(0, 0.9), 1.8);
  } else slope = clamp(car.vy * 0.018, -0.3, 0.3);
  L.slope = damp(L.slope, clamp(slope, -0.5, 0.5), LEAN.slopeRate, dt); spring(L, 'bank', clamp(bank, -0.4, 0.4), LEAN.bankRate, dt);
  L.pitch = damp(L.pitch, clamp(-car.accelNow * 0.0035, -0.09, 0.09) - (car.boosting ? 0.06 : 0), 8, dt);
  spring(L, 'roll', LEAN.max * Math.tanh((cornerLoad(car) * LEAN.perAccel) / LEAN.max), LEAN.rate, dt);
  L.squash = damp(L.squash, 0, 9, dt);
  return L;
}
