// How the cab body sits on the road: hill angle, body roll in turns, nose dip, landing squash. Looks only, never handling. No Three.js.
import { clamp, damp } from './util.js';

/** Radians. Positive roll leans the cab to its right. */
export const LEAN = {
  perAccel: 0.0026, max: 0.065, rate: 7,                    // normal cornering: lean per m/s2 of sideways pull, into the turn. Negative leans out
  drift: { perAccel: 0.0042, max: 0.13, slip: 0.08, slipMax: 0.07, rate: 9 },   // the v0.1.0 slide pose
  air: 0.05, slopeRate: 16, bankRate: 14,
};
export const newLean = () => ({ slope: 0, bank: 0, pitch: 0, roll: 0, squash: 0 });

/** Ease the lean `L` towards what the car is doing. `p` is the drawn position { x, z, yaw }. */
export function stepLean(L, car, city, p, dt) {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), D = LEAN.drift;
  let slope, bank = 0, roll, rate = LEAN.rate;
  if (car.grounded) {
    const h = (f, r) => city.support(p.x + s * f - c * r, p.z + c * f + s * r, car.y);      // f metres ahead, r to the right
    slope = Math.atan2(h(1.4, 0) - h(-1.4, 0), 2.8); bank = Math.atan2(h(0, -0.9) - h(0, 0.9), 1.8);
  } else slope = clamp(car.vy * 0.018, -0.3, 0.3);
  const pull = -car.yawRate * car.speed;                    // sideways acceleration, positive in a right turn
  if (!car.grounded) roll = car.steer * LEAN.air;
  else if (car.drifting) { roll = clamp(pull * D.perAccel, -D.max, D.max) + clamp(car.slip * D.slip, -D.slipMax, D.slipMax); rate = D.rate; }
  else roll = clamp(pull * LEAN.perAccel, -LEAN.max, LEAN.max);
  L.slope = damp(L.slope, clamp(slope, -0.5, 0.5), LEAN.slopeRate, dt); L.bank = damp(L.bank, clamp(bank, -0.4, 0.4), LEAN.bankRate, dt);
  L.pitch = damp(L.pitch, clamp(-car.accelNow * 0.0035, -0.09, 0.09) - (car.boosting ? 0.06 : 0), 8, dt);
  L.roll = damp(L.roll, roll, rate, dt); L.squash = damp(L.squash, 0, 9, dt);
  return L;
}
