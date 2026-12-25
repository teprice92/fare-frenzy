// Synthesised sound: engine, tyres, boost and short effects. No audio files. Starts on the first key or tap.
import { clamp } from './util.js';

export class Audio {
  constructor() { this.muted = false; try { this.muted = localStorage.getItem('ff-muted') === '1'; } catch { /* private mode */ } }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(), out = this.out = c.createGain(); out.gain.value = this.muted ? 0 : 0.5; out.connect(c.destination);
    const len = c.sampleRate * 2, nb = c.createBuffer(1, len, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = nb;
    const loop = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { b, g }; };
    this.tyre = loop('bandpass', 1500, 6); this.wind = loop('lowpass', 700, 0.5); this.jet = loop('bandpass', 420, 1.2);
    const f = c.createBiquadFilter(), g = this.eng = c.createGain(); f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = 0; f.connect(g).connect(out); this.engF = f;
    this.osc = [['sawtooth', 1], ['square', 0.5], ['sawtooth', 1.01]].map(([t, m]) => { const o = c.createOscillator(); o.type = t; o.connect(f); o.start(); return { o, m }; });
  }
  mute() { this.muted = !this.muted; try { localStorage.setItem('ff-muted', this.muted ? '1' : '0'); } catch { /* private mode */ } if (this.ctx) this.out.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.02); return this.muted; }
  update(car, inp, on) {
    if (!this.ctx) return; const t = this.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.05), v = car.speed, gear = v < 11 ? 0 : v < 21 ? 1 : v < 32 ? 2 : 3, lo = [0, 9, 18, 28][gear], span = [12, 14, 16, 32][gear], rev = clamp((v - lo) / span, 0, 1);
    const f = 48 + rev * 85 + gear * 7 + (car.grounded ? 0 : 25); for (const { o, m } of this.osc) set(o.frequency, f * m);
    set(this.engF.frequency, 380 + rev * 900 + inp.throttle * 500); set(this.eng.gain, on ? 0.07 + inp.throttle * 0.07 : 0);
    set(this.tyre.g.gain, on && car.grounded ? clamp((Math.abs(car.slip) - 0.2) * 0.5, 0, 0.22) + (car.braking && v > 14 ? 0.1 : 0) : 0); set(this.tyre.b.frequency, 1150 + v * 14);
    set(this.wind.g.gain, on ? clamp((v - 20) / 40, 0, 1) * 0.16 : 0); set(this.jet.g.gain, on && car.boosting ? 0.4 : 0);
  }
  tone(f0, f1, len, vol = 0.2, type = 'square', delay = 0) { const c = this.ctx; if (!c) return; const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len); }
  thud(f, len, vol) { const c = this.ctx; if (!c) return; const t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; b.type = 'lowpass'; b.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + len); }
  play(name, k = 1) {
    if (name === 'stunt') { const f = 520 * 2 ** (Math.min(k, 14) / 12); this.tone(f, f * 1.5, 0.12, 0.12); }
    else if (name === 'crash') { this.thud(900, 0.35, 0.3 + k * 0.4); this.tone(120, 45, 0.2, 0.25, 'triangle'); }
    else if (name === 'land') this.thud(260, 0.2, 0.25 + k * 0.3);
    else if (name === 'hop') this.tone(190, 520, 0.18, 0.18, 'triangle');
    else if (name === 'boost') this.thud(1600, 0.3, 0.3);
    else if (name === 'dive') this.tone(900 + Math.random() * 300, 500, 0.22, 0.05, 'triangle');
    else if (name === 'pickup') [523, 659, 784].forEach((f, i) => this.tone(f, f, 0.12, 0.14, 'square', i * 0.07));
    else if (name === 'cash') [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, f, 0.16, 0.14, 'square', i * 0.06));
    else if (name === 'bad') [330, 262, 196].forEach((f, i) => this.tone(f, f * 0.96, 0.2, 0.16, 'sawtooth', i * 0.14));
    else if (name === 'tick') this.tone(1200, 1200, 0.05, 0.1);
    else if (name === 'over') [392, 392, 523, 392, 311].forEach((f, i) => this.tone(f, f, 0.24, 0.16, 'square', i * 0.17));
  }
}
