// Stand-in sounds, worked out as plain samples, for every slot that has no recorded clip yet (docs/AUDIO-ASSETS.md).
// Struck metal, rubber, air and engine pulses instead of beeps. No Web Audio here, so it runs in Node.
import { rng } from './util.js';

const TAU = Math.PI * 2;
const secs = (s, rate) => new Float32Array(Math.round(s * rate));
/** Resonant filter; `mode` 0 low, 1 band, 2 high. Frequency may change on every sample. */
function filter(rate) { let low = 0, band = 0; return (x, f, q, mode) => { const k = 2 * Math.sin(Math.PI * Math.min(f, rate / 6.5) / rate), high = x - low - band / q; band += k * high; low += k * band; return mode === 0 ? low : mode === 1 ? band / q : high; }; }
/** Add fn(t seconds, u 0..1) from `at` for `len` seconds. */
function lay(out, rate, at, len, fn) { const a = Math.round(at * rate), n = Math.min(Math.round(len * rate), out.length - a); for (let i = 0; i < n; i++) out[a + i] += fn(i / rate, i / n); return out; }
const peak = (list, to = 0.9) => { let m = 1e-6; for (const d of list) for (const v of d) m = Math.max(m, Math.abs(v)); for (const d of list) for (let i = 0; i < d.length; i++) d[i] *= to / m; return list; };
/** A few milliseconds in and out, so nothing clicks. */
const soft = (d, rate, a = 0.002, b = 0.02) => { const n = Math.round(a * rate), m = Math.round(b * rate); for (let i = 0; i < n; i++) d[i] *= i / n; for (let i = 0; i < m; i++) d[d.length - 1 - i] *= i / m; return d; };
/** Bake the join of a loop: the end fades into the start. The result is `fade` seconds shorter. */
export function seamless(list, rate, fade) {
  const n = list[0].length, f = Math.min(Math.round(fade * rate), Math.floor(n / 3)); if (f < 1) return list;
  return list.map((d) => { const o = d.slice(0, n - f); for (let i = 0; i < f; i++) { const k = (i / f) * (Math.PI / 2); o[i] = d[i] * Math.sin(k) + d[n - f + i] * Math.cos(k); } return o; });
}

// ---- materials ----
const bell = (out, r, at, f, len, vol, parts = [[1, 1], [2.01, 0.55], [2.74, 0.42], [4.1, 0.25], [5.43, 0.16]]) => lay(out, r, at, len, (t) => { let v = 0; for (const [m, a] of parts) if (f * m < r / 2.2) v += Math.sin(TAU * f * m * t) * a * Math.exp(-t * (3.2 + m * 1.6) / len); return v * vol * Math.min(1, t * 900); });
const coin = (out, r, at, vol, f = 4300) => bell(out, r, at, f, 0.32, vol, [[1, 1], [1.37, 0.7], [1.83, 0.5], [2.21, 0.2]]);
const thump = (out, r, at, f, len, vol) => lay(out, r, at, len, (t) => Math.sin(TAU * (f * t + f * 0.05 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 7 / len) * vol * Math.min(1, t * 600));
function rush(out, r, at, len, vol, f, q, mode, shape, seed = 3) { const n = rng(seed), k = filter(r); return lay(out, r, at, len, (t, u) => k(n() * 2 - 1, typeof f === 'function' ? f(u) : f, q, mode) * shape(u, t) * vol); }
const fall = (p) => (u) => (1 - u) ** p;
const swell = (a) => (u) => (u < a ? u / a : (1 - (u - a) / (1 - a)) ** 1.7);
/** Reeds and brass: a stack of harmonics that closes as it fades. */
const reed = (out, r, at, f, len, vol, bright = 9, bend = 0) => { let ph = 0; return lay(out, r, at, len, (t, u) => { ph += (f * 2 ** ((bend * u * u) / 12)) / r; const env = Math.min(1, t * 45) * Math.min(1, (1 - u) * 9); let v = 0; for (let h = 1; h <= 14 && f * h < r / 2.2; h++) v += (Math.sin(TAU * h * ph) / h) * Math.exp(-h / (bright * (0.35 + env * 0.65))); return v * env * vol; }); };

/** An engine as what it is: exhaust pulses into a pipe. Written round and round the buffer, so the loop has no seam. */
function motor(r, rpm, rough, seed) {
  const cycle = 120 / rpm, turns = Math.max(6, Math.round(2.2 / cycle)), n = Math.round(cycle * turns * r), out = new Float32Array(n), R = rng(seed), size = [1, 0.86, 0.95, 0.8], len = Math.round(0.075 * r);
  for (let t = 0; t < turns; t++) for (let c = 0; c < 4; c++) {
    const at = Math.round(((t + (c + (R() - 0.5) * 0.05 * rough) / 4) / turns) * n), a = size[c] * (1 + (R() - 0.5) * 0.35 * rough), air = filter(r);
    for (let i = 0; i < len; i++) { const s = i / r, v = Math.sin(TAU * 88 * s) * Math.exp(-s * 52) + Math.sin(TAU * 176 * s + 0.6) * Math.exp(-s * 70) * 0.7 + Math.sin(TAU * 415 * s) * Math.exp(-s * 120) * 0.42 + Math.sin(TAU * 930 * s) * Math.exp(-s * 210) * 0.18 + air((R() * 2 - 1) * Math.exp(-s * 85), 1500, 1.1, 0) * 0.34; out[(at + i + n) % n] += v * a * Math.min(1, s * 1500); }
  }
  for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * 1.5); let mean = 0; for (const v of out) mean += v / n; for (let i = 0; i < n; i++) out[i] -= mean; return out;
}
const bird = (out, r, at, f, vol) => { for (let k = 0; k < 3; k++) { let ph = 0; lay(out, r, at + k * 0.34, 0.26, (t, u) => { ph += (f * (1 + 0.35 * Math.sin(u * Math.PI)) * (1 - u * 0.25)) / r; return (Math.sin(TAU * ph) + 0.4 * Math.sin(TAU * 2 * ph)) * Math.sin(u * Math.PI) ** 2 * vol * (1 - k * 0.25); }); } };
/** Two channels of slow weather. `fn(channel, noise, filters)` returns a sample maker. */
function bed(r, len, seed, fn) { return [0, 1].map((ch) => { const n = rng(seed + ch * 97), f = Array.from({ length: 5 }, () => filter(r)), make = fn(ch, () => n() * 2 - 1, f), out = secs(len, r); for (let i = 0; i < out.length; i++) out[i] = make(i / r, i); return out; }); }

const LOOP = { loop: true };
/** Every slot with a stand-in: how it is made, and at what sample rate if not the player's. */
export const RECIPES = {
  'engine-idle': { ...LOOP, make: (r) => [motor(r, 820, 1.4, 5)] },
  'engine-drive': { ...LOOP, make: (r) => [motor(r, 2200, 0.7, 9)] },
  'tyre-drift': { ...LOOP, fade: 0.4, make: (r) => { const out = secs(2.8, r), n = rng(21), f = [0, 0, 0, 0].map(() => filter(r)); lay(out, r, 0, 2.8, (t) => { const x = n() * 2 - 1, w = Math.sin(t * 9.1) * 0.035 + Math.sin(t * 23.7) * 0.02 + Math.sin(t * 3.3) * 0.04, flutter = 0.75 + 0.25 * Math.sin(t * 61 + Math.sin(t * 7) * 3); return (f[0](x, 860 * (1 + w), 26, 1) * 2.6 + f[1](x, 1310 * (1 + w * 1.2), 34, 1) * 2.2 + f[2](x, 2050 * (1 + w * 0.8), 20, 1) * 0.8) * flutter + f[3](x, 420, 0.8, 0) * 0.32; }); return [out]; } },
  'boost-loop': { ...LOOP, fade: 0.3, make: (r) => { const n = rng(31), a = filter(r), b = filter(r); return [lay(secs(1.8, r), r, 0, 1.8, (t) => { const x = n() * 2 - 1; return a(x, 260 + Math.sin(t * 15) * 30, 1.6, 0) * 0.9 + b(x, 2400, 1.2, 1) * 0.25; })]; } },
  wind: { ...LOOP, fade: 0.6, rate: 22050, make: (r) => { const n = rng(41), a = filter(r); return [lay(secs(4, r), r, 0, 4, (t) => a(n() * 2 - 1, 520 + Math.sin(t * 1.7) * 140 + Math.sin(t * 4.3) * 60, 0.8, 0) * (0.8 + 0.2 * Math.sin(t * 2.9)))]; } },

  pickup: { make: (r) => { const o = secs(0.9, r); thump(o, r, 0, 92, 0.16, 0.9); rush(o, r, 0, 0.07, 0.7, 1400, 0.9, 0, fall(2)); rush(o, r, 0.05, 0.02, 0.6, 3600, 2, 1, fall(1)); rush(o, r, 0.2, 0.025, 0.7, 2600, 3, 1, fall(1)); bell(o, r, 0.21, 1568, 0.65, 0.42); return [o]; } },
  dropoff: { make: (r) => { const o = secs(0.7, r); rush(o, r, 0, 0.03, 0.7, 2300, 2, 1, fall(1)); thump(o, r, 0.14, 84, 0.18, 0.9); rush(o, r, 0.14, 0.09, 0.6, 1100, 0.9, 0, fall(2)); bell(o, r, 0.24, 1175, 0.45, 0.25); return [o]; } },
  delivery: { make: (r) => { const o = secs(1.5, r); bell(o, r, 0, 1319, 0.9, 0.42); bell(o, r, 0.13, 1760, 1.25, 0.5); const n = rng(51); for (let k = 0; k < 7; k++) coin(o, r, 0.28 + k * 0.055 + n() * 0.03, 0.2 * (1 - k * 0.09), 3500 + n() * 1900); return [o]; } },
  tip: { make: (r) => { const o = secs(0.42, r); coin(o, r, 0, 0.5, 4150); coin(o, r, 0.07, 0.28, 4700); return [o]; } },
  combo: { make: (r) => { const o = secs(0.4, r); bell(o, r, 0, 659, 0.38, 0.7, [[1, 1], [3.93, 0.3], [9.2, 0.06]]); rush(o, r, 0, 0.015, 0.25, 2500, 1, 1, fall(1)); return [o]; } },
  'combo-lost': { make: (r) => { const o = secs(0.55, r); reed(o, r, 0, 233, 0.42, 0.4, 3, -7); rush(o, r, 0, 0.12, 0.4, 700, 0.8, 0, fall(2)); return [o]; } },
  timeout: { make: (r) => { const o = secs(1.1, r); reed(o, r, 0, 311, 0.34, 0.5, 5, -1); reed(o, r, 0.36, 247, 0.7, 0.55, 4, -5); return [o]; } },
  crash: { make: (r) => { const o = secs(0.9, r), n = rng(61); thump(o, r, 0, 62, 0.3, 1); rush(o, r, 0, 0.3, 1, (u) => 2600 - u * 1900, 0.9, 0, fall(2.4)); for (let k = 0; k < 9; k++) bell(o, r, n() * 0.07, 310 + n() * 1900, 0.28, 0.13, [[1, 1], [1.47, 0.8], [2.09, 0.6], [2.56, 0.5]]); for (let k = 0; k < 8; k++) coin(o, r, 0.16 + n() * 0.45, 0.05, 2600 + n() * 3000); return [o]; } },
  bump: { make: (r) => { const o = secs(0.4, r); thump(o, r, 0, 78, 0.22, 0.9); rush(o, r, 0, 0.12, 0.6, 900, 0.8, 0, fall(2.5)); return [o]; } },
  land: { make: (r) => { const o = secs(0.5, r); thump(o, r, 0, 55, 0.3, 1); rush(o, r, 0, 0.16, 0.5, 480, 0.8, 0, fall(2)); rush(o, r, 0.05, 0.22, 0.14, (u) => 900 + Math.sin(u * 30) * 250, 9, 1, fall(1.4)); return [o]; } },
  hop: { make: (r) => { const o = secs(0.34, r); let ph = 0; lay(o, r, 0, 0.32, (t, u) => { ph += (150 + 190 * u + 26 * Math.sin(t * 150) * (1 - u)) / r; return (Math.sin(TAU * ph) + 0.25 * Math.sin(TAU * 3 * ph)) * (1 - u) ** 1.6 * 0.6; }); rush(o, r, 0, 0.2, 0.35, (u) => 500 + u * 1500, 1.2, 1, swell(0.3)); return [o]; } },
  boost: { make: (r) => { const o = secs(0.9, r); thump(o, r, 0, 70, 0.25, 0.7); rush(o, r, 0, 0.85, 1, (u) => 500 + 3200 * u * (1.4 - u), 1.4, 1, swell(0.18)); return [o]; } },
  'near-miss': { make: (r) => [rush(secs(0.5, r), r, 0, 0.5, 1, (u) => 1900 - 1300 * u, 1.8, 1, swell(0.4))] },
  'horn-1': { make: (r) => { const o = secs(0.5, r); reed(o, r, 0, 415, 0.46, 0.4, 10); reed(o, r, 0, 523, 0.46, 0.36, 10); return [o]; } },
  'horn-2': { make: (r) => { const o = secs(0.75, r); for (const a of [0, 0.22]) { reed(o, r, a, 330, a ? 0.48 : 0.15, 0.4, 8); reed(o, r, a, 392, a ? 0.48 : 0.15, 0.36, 8); } return [o]; } },
  'cable-bell': { make: (r) => { const o = secs(1.1, r); [0, 0.15, 0.3, 0.52].forEach((a, k) => bell(o, r, a, k % 2 ? 1046 : 1109, k === 3 ? 0.55 : 0.3, 0.42, [[1, 1], [2.4, 0.5], [3.9, 0.25]])); return [o]; } },
  tick: { make: (r) => { const o = secs(0.12, r); bell(o, r, 0, 1250, 0.1, 0.8, [[1, 1], [2.6, 0.4]]); return [o]; } },
  'shift-over': { make: (r) => { const o = secs(2.2, r); for (const a of [0, 0.24, 0.48]) bell(o, r, a, 880, a > 0.4 ? 1.7 : 0.6, 0.5); return [o]; } },
  'rank-up': { make: (r) => { const o = secs(2.2, r); [784, 988, 1175, 1568, 1976].forEach((f, k) => bell(o, r, k * 0.11, f, k === 4 ? 1.7 : 0.8, 0.34)); return [o]; } },
  'menu-move': { make: (r) => { const o = secs(0.06, r); rush(o, r, 0, 0.03, 0.6, 1900, 3, 1, fall(1.5)); return [o]; } },
  'menu-select': { make: (r) => { const o = secs(0.3, r); rush(o, r, 0, 0.03, 0.7, 2300, 2, 1, fall(1)); bell(o, r, 0.03, 1047, 0.26, 0.4); return [o]; } },

  'ambience-kitebay': { ...LOOP, fade: 1.5, rate: 22050, make: (r) => { const l = bed(r, 11, 71, (ch, n, f) => (t) => { const x = n(), roll = Math.max(0, Math.sin(t * 0.62 + ch * 0.7)) ** 2 * 0.8 + 0.16; return f[0](x, 420 + roll * 1500, 0.7, 0) * roll + f[1](x, 160, 0.7, 0) * 0.35; }); bird(l[0], r, 3.1, 1500, 0.05); bird(l[1], r, 7.2, 1320, 0.04); return l; } },
  'ambience-florence': { ...LOOP, fade: 1.5, rate: 22050, make: (r) => bed(r, 10, 73, (ch, n, f) => (t) => { const x = n(), gust = 0.5 + 0.3 * Math.sin(t * 0.7 + ch) + 0.2 * Math.sin(t * 1.9 + ch * 2); return f[0](x, 300 + gust * 380, 1.2, 0) * gust * 0.8 + f[1](x, 5200 / 2, 14, 1) * (0.5 + 0.5 * Math.sin(t * 118)) * (0.35 + 0.35 * Math.sin(t * 0.9 + ch * 1.4)) * 0.5; }) },
  'ambience-lasvegas': { ...LOOP, fade: 1.5, rate: 22050, make: (r) => bed(r, 10, 79, (ch, n, f) => (t) => { const x = n(), talk = 0.5 + 0.5 * Math.sin(t * 5.1 + Math.sin(t * 1.3 + ch) * 4), wash = 0.7 + 0.3 * Math.sin(t * 0.8 + ch * 1.7); return f[0](x, 210, 0.8, 0) * wash * 0.9 + f[1](x, 560 + talk * 260, 5, 1) * talk * 0.3 + f[2](x, 2600, 0.8, 1) * 0.1; }) },
  'ambience-tokyo': { ...LOOP, fade: 1.5, rate: 22050, make: (r) => bed(r, 11, 83, (ch, n, f) => { let drop = 0; return (t) => { const x = n(); drop = Math.abs(x) > 0.9985 ? 1 : drop * 0.985; const train = Math.max(0, Math.sin((t - 4) * 0.55)) ** 3; return f[0](x, 3000, 0.7, 1) * 0.5 + f[1](x, 900, 0.7, 0) * 0.16 + f[2](x * drop, 2100, 3, 1) * 0.5 + f[3](x, 120, 1, 0) * train * 0.9 * (0.75 + 0.25 * Math.sign(Math.sin(t * 13))); }; }) },
  'ambience-city': { ...LOOP, fade: 1.5, rate: 22050, make: (r) => bed(r, 9, 89, (ch, n, f) => (t) => { const x = n(); return f[0](x, 230, 0.8, 0) * (0.75 + 0.25 * Math.sin(t * 0.7 + ch)) + f[1](x, 1400, 0.7, 1) * 0.12; }) },
};

/** The stand-in for a slot as { rate, channels }, or null if silence is better: made-up music and voices would only sound fake. */
export function render(slot, rate = 44100) {
  const o = RECIPES[slot]; if (!o) return null; const r = o.rate || rate; let list = o.make(r); if (o.fade) list = seamless(list, r, o.fade); peak(list); if (!o.loop) for (const d of list) soft(d, r); return { rate: r, channels: list };
}
