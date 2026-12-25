// How people move: joint angles as plain numbers, so it runs in Node. people.js puts them on the model. No Three.js.
// Radians, and positive is always the natural way: arms and legs swing forward, elbows and knees bend, `out` lifts an arm sideways.
import { clamp, lerp } from './util.js';

/** L is the person's own left. `y` lifts the whole body in metres; bend, side and twist are the back; nod, tilt and look the head. */
export const JOINTS = ['y', 'pitch', 'roll', 'bend', 'side', 'twist', 'nod', 'tilt', 'look', 'armL', 'outL', 'elbowL', 'armR', 'outR', 'elbowR', 'hipL', 'kneeL', 'hipR', 'kneeR'];
const ZERO = Object.fromEntries(JOINTS.map((k) => [k, 0]));
export const newPose = () => ({ ...ZERO });
const REST = { ...ZERO, outL: 0.1, outR: 0.1, elbowL: 0.18, elbowR: 0.18 };

export function stand(p, t) { Object.assign(p, REST); const b = Math.sin(t * 1.7); p.bend = b * 0.012; p.armL = b * 0.03; p.armR = -b * 0.03; p.side = Math.sin(t * 0.6) * 0.03; p.look = Math.sin(t * 0.45) * 0.35; return p; }

/** Ways to hail a cab. Names are the content's optional `passenger.wave`. */
export const WAVES = ['beckon', 'overhead', 'small', 'double', 'slow'];
/** @param near 0 far away to 1 beside them: the closer the cab, the livelier */
export function wave(p, t, style = 'beckon', near = 0) {
  stand(p, t); p.look = 0; const w = Math.sin(t * (style === 'slow' ? 4 : 8 + near * 3)), up = Math.abs(Math.sin(t * 5));
  if (style === 'overhead') { p.armL = p.armR = 2.95; p.outL = 0.3 + w * 0.3; p.outR = 0.3 + w * 0.3; p.elbowL = p.elbowR = 0.2; p.side = w * 0.05; p.y = up * 0.05 * (1 + near); }
  else if (style === 'small') { p.armL = 0.9; p.outL = 0.5; p.elbowL = 2; p.twist = w * 0.05; p.outL += w * 0.22; p.nod = 0.05; }
  else if (style === 'double') { p.armL = 2.7 + w * 0.3; p.armR = 2.7 - w * 0.3; p.outL = p.outR = 0.35; p.elbowL = 0.5 - w * 0.4; p.elbowR = 0.5 + w * 0.4; p.y = up * (0.1 + near * 0.1); p.kneeL = p.kneeR = (1 - up) * 0.5; p.hipL = p.hipR = (1 - up) * 0.25; }
  else if (style === 'slow') { p.armL = 2.85; p.outL = 0.15 + w * 0.42; p.elbowL = 0.1; p.side = w * 0.05; }
  else { p.armL = 2.2; p.outL = 0.25; p.elbowL = 1 + w * 0.75; p.bend = 0.1 + near * 0.05; p.armR = -0.2; p.elbowR = 0.6; p.y = up * 0.03; }
  return p;
}
/** Walking to running. `phase` grows with the distance covered, `k` is 0 for a stroll and 1 for a sprint. */
export function run(p, phase, k = 1) {
  Object.assign(p, REST); const s = Math.sin(phase), c = Math.cos(phase), leg = lerp(0.42, 0.95, k), arm = lerp(0.35, 1, k);
  p.hipL = s * leg + k * 0.15; p.hipR = -s * leg + k * 0.15; p.kneeL = Math.max(0, c) * lerp(0.7, 1.7, k) + 0.08; p.kneeR = Math.max(0, -c) * lerp(0.7, 1.7, k) + 0.08;
  p.armL = -s * arm; p.armR = s * arm; p.elbowL = p.elbowR = lerp(0.3, 1.5, k); p.bend = lerp(0.03, 0.24, k); p.twist = s * 0.12; p.y = Math.abs(c) * lerp(0.03, 0.1, k) - 0.02; return p;
}
export function sit(p, t = 0) { Object.assign(p, REST); p.hipL = p.hipR = 1.56; p.kneeL = p.kneeR = 0.8; p.outL = p.outR = 0.06; p.armL = p.armR = 0.42; p.elbowL = p.elbowR = 0.75; p.bend = Math.sin(t * 1.5) * 0.01 - 0.06; return p; }

/** What the ride does to people: -1..1 values, eased by `feel`. side: thrown towards their left. surge: thrown forward (braking). air, fear, joy: 0..1. */
export const newRide = () => ({ side: 0, surge: 0, air: 0, fear: 0, joy: 0 });
/** Ease the ride towards what the cab is doing. `load` is the sideways push in m/s2, positive in a right turn (cornerLoad in lean.js). */
export function feel(r, { load = 0, accel = 0, grounded = true }, dt) {
  const to = (k, v, rate) => { r[k] += (v - r[k]) * (1 - Math.exp(-rate * dt)); };
  to('side', clamp(load / 26, -1, 1), 6); to('surge', clamp(-accel / 38, -1, 1), 7); to('air', grounded ? 0 : 1, grounded ? 9 : 5); to('fear', 0, 1.1); to('joy', 0, 0.9); return r;
}
/** Bodies lean with the turn and heads stay upright; hard braking puts hands on the seat in front; in the air arms go up. */
export function react(p, r, t, own = 0) {
  const { side, surge, air, fear, joy } = r, grip = clamp(Math.max(Math.abs(side) - 0.35, surge - 0.25, fear) * 2, 0, 1), up = clamp(air * 1.3 - fear, 0, 1), cheer = clamp(joy * 1.6 - grip, 0, 1), mix = (k, v, a) => { p[k] = lerp(p[k], v, a); };
  p.side += side * 0.36; p.tilt -= side * 0.24; p.bend += surge * 0.34 + fear * 0.12; p.nod += -surge * 0.1 + fear * 0.25; p.twist += side * 0.1; p.y += air * 0.05;
  mix('armL', 1.35, grip); mix('elbowL', 0.4, grip); mix('armR', 1.2, grip); mix('elbowR', 0.55, grip);
  if (side > 0.3) { mix('armL', 1.9, (side - 0.3) * grip); mix('outL', 0.5, (side - 0.3) * grip); } else if (side < -0.3) { mix('armR', 1.9, (-side - 0.3) * grip); mix('outR', 0.5, (-side - 0.3) * grip); }
  mix('armL', 2.5, up); mix('armR', 2.5, up); mix('elbowL', 0.9, up); mix('elbowR', 0.9, up);
  if (own % 2) { mix('armL', 2.4 + Math.sin(t * 13 + own) * 0.25, cheer); mix('elbowL', 1.1, cheer); } else { mix('armR', 2.4 + Math.sin(t * 13 + own) * 0.25, cheer); mix('elbowR', 1.1, cheer); } return p;
}
/** At the wheel. `steer` -1 left to 1 right, `slip` the angle of the slide, `back` when reversing. */
export function drive(p, r, { steer = 0, slip = 0, back = false }, t) {
  sit(p, t); p.armL = 1.02 + steer * 0.4; p.armR = 1.02 - steer * 0.4; p.outL = 0.02 - steer * 0.12; p.outR = 0.02 + steer * 0.12; p.elbowL = 0.62 - steer * 0.2; p.elbowR = 0.62 + steer * 0.2;
  p.side = r.side * 0.24 - steer * 0.05; p.tilt = -r.side * 0.2; p.bend = 0.02 + r.surge * 0.12; p.nod = -r.surge * 0.08; p.look = back ? -2 : clamp(slip * 0.7 - steer * 0.35, -0.9, 0.9); p.twist = back ? -0.7 : 0; if (back) { p.armR = 1.3; p.outR = 0.9; p.elbowR = 0.3; }
  p.y = r.air * 0.03; p.look += Math.sin(t * 0.5) * 0.06; return p;
}
/** Glad to be there, or not. */
export function part(p, t, happy) {
  if (happy) return wave(p, t, 'slow', 0.6);
  stand(p, t); const s = Math.sin(t * 9); p.armL = 2.2 + s * 0.35; p.elbowL = 1.5; p.outL = 0.3; p.armR = 0.3; p.elbowR = 1.9; p.outR = 0.55; p.bend = 0.16; p.nod = -0.1; return p;
}
export function blend(out, a, b, k) { for (const j of JOINTS) out[j] = a[j] + (b[j] - a[j]) * k; return out; }
