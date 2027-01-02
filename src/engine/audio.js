// Everything heard. Starts on the first key or tap, as browsers insist. The game calls play, say, scene, update and nothing else.
//   engine, tyres, boost, wind ─┐
//   one-shots ──────────────────┼─ effects ─┐
//   ambience ───────────────────┘           ├─ all ─ limiter ─ speakers
//   voices ─ voices ────────────────────────┤
//   music ── duck ─ music ──────────────────┘
import { Bank, mapSlot, personaOf } from './audioBank.js';
import { Music } from './music.js';
import { clamp } from './util.js';

const KEY = 'ff-audio', START = { music: 0.7, effects: 0.8, voices: 0.9 };
export const VOLUMES = Object.keys(START);
const LOOPS = ['engine-idle', 'engine-drive', 'tyre-drift', 'boost-loop', 'wind'];
/** How loud each one-shot is against the engine, and how much its pitch may wander so repeats don't sound stamped. */
const MIX = { pickup: [0.8], dropoff: [0.7], delivery: [0.9], tip: [0.4, 0.06], combo: [0.5], 'combo-lost': [0.35], timeout: [0.45], crash: [0.9, 0.12], bump: [0.6, 0.15], land: [0.8, 0.1], hop: [0.35, 0.05], boost: [0.6, 0.05], 'near-miss': [0.55, 0.12], 'horn-1': [0.3, 0.14], 'horn-2': [0.3, 0.14], 'cable-bell': [0.4, 0.03], tick: [0.35], 'shift-over': [0.7], 'rank-up': [0.7], 'menu-move': [0.3], 'menu-select': [0.45] };
const VOICE_GAP = 2.4;                                     // seconds between two remarks, unless the second one matters
const MATTERS = new Set(['pickup', 'delivery', 'tip', 'timeout']);

export class Audio {
  constructor(opts = {}) {
    this.muted = false; this.level = { ...START }; this.bank = new Bank(opts); this.map = null; this.gear = 0; this.rev = 0; this.voice = null; this.nextVoice = 0;
    try { this.muted = localStorage.getItem('ff-muted') === '1'; const v = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k of VOLUMES) if (Number.isFinite(v?.[k])) this.level[k] = clamp(v[k], 0, 1); } catch { /* private mode, or not ours */ }
  }
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume?.().catch?.(() => {}); return; }
    const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return; const c = this.ctx = this.bank.ctx = new A({ latencyHint: 'interactive' });
    const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, lim = c.createDynamicsCompressor(); Object.assign(lim.threshold, { value: -9 }); lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.18; lim.connect(c.destination);
    this.all = gain(this.muted ? 0 : 1, lim); this.bus = Object.fromEntries(VOLUMES.map((k) => [k, gain(this.level[k] ** 2, this.all)])); this.duck = gain(1, this.bus.music); this.bed = gain(0, this.bus.effects); this.music = new Music(this.bank, this.duck);
    // Throttle opens the filter: on the gas the engine barks, off it, it burbles.
    this.load = c.createBiquadFilter(); this.load.type = 'lowpass'; this.load.frequency.value = 900; this.load.connect(this.bus.effects); this.loops = {};
    for (const k of LOOPS) this.bank.get(k).then((got) => got && (this.loops[k] = this.loop(got, k.startsWith('engine') ? this.load : this.bus.effects)));
    if (this.map) { const m = this.map; this.map = null; this.scene(m, this.title); }
    // The rest in the order they are likely to be wanted.
    this.bank.index.then(() => { for (const k of Object.keys(MIX).reverse()) { this.bank.get(k); for (const t of this.bank.takes(k)) this.bank.get(t); } });
  }
  loop(got, to) { const c = this.ctx, src = c.createBufferSource(), g = c.createGain(); src.buffer = got.buffer; src.loop = true; g.gain.value = 0; src.connect(g).connect(to); src.start(0, Math.random() * got.buffer.duration); return { src, g, trim: got.clip?.gain ?? 1 }; }

  // ---- settings ----
  mute(on = !this.muted) { this.muted = on; try { localStorage.setItem('ff-muted', on ? '1' : '0'); } catch { /* private mode */ } if (this.ctx) this.all.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, 0.02); return on; }
  setLevel(k, v) { this.level[k] = clamp(Math.round(v * 10) / 10, 0, 1); try { localStorage.setItem(KEY, JSON.stringify(this.level)); } catch { /* private mode */ } if (this.ctx) this.bus[k].gain.setTargetAtTime(this.level[k] ** 2, this.ctx.currentTime, 0.03); return this.level[k]; }
  /** The page went to the background, or came back. */
  sleep(on) { if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume())?.catch?.(() => {}); }

  // ---- what is going on ----
  /** Which city it is, and whether the title theme plays instead of the city's own track. */
  scene(map, title) {
    this.title = title; const id = mapSlot(map), fresh = id !== this.map; this.map = id; if (!this.ctx) return;
    this.bank.index.then(() => { if (this.map === id && this.title === title) this.music.play(title && this.bank.has('music-title') ? 'music-title' : this.bank.cityClip('music', id)); });
    if (!fresh) return; const old = this.air; this.air = null; if (old) { old.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4); old.src.stop(this.ctx.currentTime + 2); this.bank.forget(old.slot); }
    this.bank.index.then(() => { const slot = this.bank.cityClip('ambience', id); return this.bank.get(slot).then((got) => { if (!got || this.map !== id || this.air) return; this.air = this.loop(got, this.bed); this.air.slot = slot; this.air.g.gain.setTargetAtTime(this.air.trim, this.ctx.currentTime, 0.8); }); });
  }
  /** Every frame. `on` while driving, `paused` in the pause menu. */
  update(car, inp, on, paused, dt) {
    if (!this.ctx) return; const t = this.ctx.currentTime, set = (p, v, s = 0.05) => p.setTargetAtTime(v, t, s), v = car.speed, { loops: L } = this;
    // Four gears. Up a gear the revs drop and climb again; the needle takes a moment to follow, like a real one.
    const up = [11, 21, 32], down = [8, 17, 27]; if (this.gear < 3 && v > up[this.gear]) this.gear++; else if (this.gear > 0 && v < down[this.gear - 1]) this.gear--;
    const lo = [0, 7, 15, 25][this.gear], hi = [12, 22, 33, 60][this.gear], want = clamp((v - lo) / (hi - lo), 0, 1) * 0.85 + (car.grounded ? 0 : 0.2 * inp.throttle) + (car.drifting ? 0.12 : 0); this.rev += (want - this.rev) * (1 - Math.exp(-9 * (dt || 0)));
    const pull = clamp(v / 5, 0, 1), loop = (k, vol, rate) => { const l = L[k]; if (!l) return; set(l.g.gain, vol * l.trim); if (rate) set(l.src.playbackRate, rate); };
    loop('engine-idle', on ? 0.3 * (1 - pull) : 0, 0.95 + this.rev * 0.8 + inp.throttle * 0.25); loop('engine-drive', on ? pull * (0.2 + inp.throttle * 0.16 + this.rev * 0.06) : 0, 0.62 + this.rev * 1.02 + this.gear * 0.05); set(this.load.frequency, 700 + this.rev * 2200 + inp.throttle * 2600);
    const slide = car.grounded ? clamp((Math.abs(car.slip) - 0.16) * 1.1, 0, 0.5) * clamp(v / 14, 0, 1) + (car.braking && v > 14 ? 0.14 : 0) : 0; loop('tyre-drift', on ? slide : 0, 0.82 + v * 0.008);
    loop('boost-loop', on && car.boosting ? 0.42 : 0, 0.8 + v * 0.007); loop('wind', on ? clamp((v - 18) / 40, 0, 1) ** 1.5 * 0.6 + (car.grounded ? 0 : 0.1) : 0, 0.8 + v * 0.008);
    set(this.bed.gain, paused ? 0.1 : on ? 0.42 - clamp(v / 60, 0, 1) * 0.2 : 0.4, 0.3); set(this.duck.gain, paused ? 0.35 : this.voice ? 0.5 : 1, this.voice ? 0.06 : 0.3); this.music.update();
  }

  // ---- one-shots ----
  /** @param k 0..1 how hard  @param o { rate, pan -1..1, far 0..1 } */
  play(name, k = 1, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return null; const takes = this.bank.takes(name), got = this.bank.peek(takes.length ? takes[Math.floor(Math.random() * takes.length)] : name); if (!got) return null; const [vol, wander = 0] = MIX[name] || [0.6];
    return this.fire(got, vol * k * (1 - (o.far || 0)), (o.rate || 1) * (1 + (Math.random() - 0.5) * wander), o.pan || 0, this.bus.effects);
  }
  fire(got, vol, rate, pan, to) {
    const c = this.ctx, src = c.createBufferSource(), g = c.createGain(); src.buffer = got.buffer; src.playbackRate.value = rate; g.gain.value = vol * (got.clip?.gain ?? 1); src.connect(g);
    let end = g; if (pan && c.createStereoPanner) { end = c.createStereoPanner(); end.pan.value = clamp(pan, -1, 1); g.connect(end); } end.connect(to); src.start(); src.onended = () => end.disconnect(); return src;
  }
  /** Climbs a major pentatonic with the combo, so a long chain sounds like one. */
  combo(n) { const s = [0, 2, 4, 7, 9], i = Math.min(Math.max(n, 1) - 1, 12); this.play('combo', 1, { rate: 2 ** ((s[i % 5] + 12 * Math.floor(i / 5)) / 12) }); }
  /** A rider says something, if a clip fits: their own, else their kind of person on this map, else their kind of person anywhere. One voice at a time. */
  async say(who, moment) {
    if (!this.ctx || this.ctx.state !== 'running') return false; const now = this.ctx.currentTime, big = MATTERS.has(moment); if (!big && (this.voice || now < this.nextVoice)) return false;
    return this.speak(this.line(who, moment));
  }
  /** The cabbie says something, if that take is recorded. Never over someone else, except to sign off. */
  async quip(slot, last = false) { if (!this.ctx || this.ctx.state !== 'running' || (!last && this.talking)) return false; return this.speak(this.bank.has(slot) ? slot : null); }
  /** Someone is speaking, or only just stopped. */
  get talking() { return !!this.voice || (!!this.ctx && this.ctx.currentTime < this.nextVoice - VOICE_GAP); }
  async speak(slot) {
    if (!slot) return false; const now = this.ctx.currentTime; this.nextVoice = Math.max(this.nextVoice, now + VOICE_GAP + 0.3); const turn = this.turn = (this.turn || 0) + 1, got = await this.bank.get(slot); if (!got || turn !== this.turn || this.ctx.currentTime - now > 0.8) return false;    // too late to make sense
    this.voice?.stop(); const src = this.voice = this.fire(got, 1, 1, 0, this.bus.voices); this.nextVoice = now + got.buffer.duration + VOICE_GAP; src.addEventListener('ended', () => { if (this.voice === src) this.voice = null; }); return true;
  }
  line(who, moment) { const p = personaOf(who); for (const s of [`voice-${who?.id}-${moment}`, `voice-${p}-${moment}-${this.map}`, `voice-${p}-${moment}`]) { const l = this.bank.takes(s); if (l.length) return l[Math.floor(Math.random() * l.length)]; } return null; }
  /** Fetch a cabbie's lines before the shift. */
  readyDriver(slots) { if (this.ctx) this.bank.index.then(() => { for (const s of slots) if (this.bank.has(s)) this.bank.get(s); }); }
  /** Fetch a party's lines while they are still waving, so nobody speaks late. */
  ready(list) { if (this.ctx) for (const who of list) for (const m of MATTERS) { const s = this.line(who, m); if (s) this.bank.get(s); } }

  /** Try a sound without shipping it: a file named after its slot, dropped on the window. Resolves to the slot, or null if it isn't one. */
  async dropped(file, isSlot) { const slot = file.name.replace(/\.[^.]+$/, '').toLowerCase(); this.start(); if (!this.ctx || !isSlot(slot)) return null; const b = await this.ctx.decodeAudioData(await file.arrayBuffer()); this.bank.fill(slot, b);
    if (LOOPS.includes(slot)) { this.loops[slot]?.src.stop(); this.loops[slot] = this.loop(this.bank.peek(slot), slot.startsWith('engine') ? this.load : this.bus.effects); } else if (slot === this.music.slot || (slot === 'music-title' && this.title) || slot === `music-${this.map}`) { this.music.slot = null; this.scene(this.map, this.title); } else if (this.air && (this.air.slot === slot || slot === `ambience-${this.map}`)) { this.air.src.stop(); this.air = this.loop(this.bank.peek(slot), this.bed); this.air.slot = slot; this.air.g.gain.value = 1; } return slot; }
}
