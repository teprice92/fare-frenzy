// The shell: screens, the fixed-step loop, and turning simulation events into pictures and sound.
import * as THREE from 'three';
import { Actors } from './actors.js';
import { Arrow } from './arrow.js';
import { Audio } from './audio.js';
import { Bot } from './bot.js';
import { CABS, makeCab } from './cabs.js';
import { Chase } from './camera.js';
import { CityView } from './cityView.js';
import { Fx } from './fx.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { newLean, stepLean } from './lean.js';
import { cash, dollars } from './money.js';
import { DT, IDLE, Sim } from './sim.js';
import { clamp, damp, wrap } from './util.js';
import { VERSION } from './version.js';

const $ = (s) => document.querySelector(s);

export class Game {
  constructor(content, opts = {}) {
    this.content = content; this.opts = opts; this.state = 'title'; this.time = 0; this.acc = 0; this.sel = 0;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); $('#stage').append(r.domElement);
    r.shadowMap.enabled = opts.shadows !== false; r.shadowMap.type = THREE.PCFSoftShadowMap; this.ratio = Math.min(devicePixelRatio || 1, 1.75);
    const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog('#c9e3ea', 260, 1300);
    s.add(new THREE.HemisphereLight('#dff1ff', '#a98f72', 1.75)); const sun = this.sun = new THREE.DirectionalLight('#fff0d0', 2.5);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 420 }); sun.shadow.normalBias = 0.3; s.add(sun, sun.target);
    this.chase = new Chase(); s.add(this.chase.cam);
    this.sim = new Sim(content, { seed: this.seed(), free: true }); this.city = this.sim.city;
    this.cityView = new CityView(this.city); this.cityView.signs(content.destinations); s.add(this.cityView.group);
    this.fx = new Fx(s, this.chase.cam); this.arrow = new Arrow({ ...content.city.arrow, ...opts.arrow }); s.add(this.arrow.group);
    this.hud = new Hud($('#hud'), content); this.audio = new Audio(); this.input = new Input((k, e) => this.tap(k, e), $('#touch'));
    this.actors = new Actors(s, this.sim, this.content.city.arrow?.color); this.bot = new Bot(this.sim); this.pose = {}; this.lean = newLean();
    let saved = null; try { saved = localStorage.getItem('ff-cab'); } catch { /* private mode */ }
    this.cabId = opts.cab || saved || CABS[0].id; this.cabReady = this.setCab(CABS.find((c) => c.id === this.cabId) || CABS[0]);
    addEventListener('resize', () => this.resize()); this.resize(); this.dropModels();
    for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => this.audio.start());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.tap('blur'); });
  }
  seed() { return this.opts.seed ?? Math.floor(Math.random() * 1e9); }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h); this.chase.cam.aspect = w / h; }

  // ---- cab model ----
  async setCab(def) {
    const n = (this.cabTurn = (this.cabTurn || 0) + 1), cab = await makeCab(def); if (n !== this.cabTurn) return;
    if (this.cab) this.scene.remove(this.cab.group); this.cab = cab; this.cabId = def.id; this.scene.add(cab.group);
    cab.flames = [-0.45, 0.45].map((x) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.3, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.65), new THREE.MeshBasicMaterial({ color: '#4fe0ff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, 0.42, cab.tail); m.visible = false; cab.body.add(m); return m; });
  }
  cycleCab(d) { const i = (CABS.findIndex((c) => c.id === this.cabId) + d + CABS.length) % CABS.length; this.cabId = CABS[i].id; try { localStorage.setItem('ff-cab', this.cabId); } catch { /* private mode */ } this.setCab(CABS[i]); this.menu(); }
  /** Drop a .glb on the window to try it as the cab. */
  dropModels() {
    addEventListener('dragover', (e) => e.preventDefault());
    addEventListener('drop', (e) => { e.preventDefault(); const f = [...e.dataTransfer.files].find((o) => /\.glb$/i.test(o.name)); if (!f) return; const url = URL.createObjectURL(f); this.setCab({ id: 'dropped', url, front: this.opts.cabFront || '-x', wheels: this.opts.cabWheels !== false }).finally(() => URL.revokeObjectURL(url)); });
  }

  // ---- screens ----
  begin(mode) {
    this.mode = mode; this.sim = new Sim(this.content, { seed: this.seed(), free: mode === 'free', clock: this.opts.clock, city: this.city });
    this.actors.dispose(); this.actors = new Actors(this.scene, this.sim, this.content.city.arrow?.color); this.bot = new Bot(this.sim); this.chase.reset(); this.acc = 0; this.state = 'drive'; this.lastTick = 99; this.menu();
    this.hud.bannerShow(mode === 'free' ? 'FREE DRIVE' : 'GO!', mode === 'free' ? 'No clocks. Learn the streets.' : 'Stop in a coloured ring. The colour is the fare.', '');
  }
  toTitle() { this.state = 'title'; this.sim = new Sim(this.content, { seed: this.seed(), free: true, city: this.city }); this.actors.dispose(); this.actors = new Actors(this.scene, this.sim, this.content.city.arrow?.color); this.bot = new Bot(this.sim); this.chase.reset(); this.menu(); }
  items() {
    if (this.state === 'title') return [['START SHIFT', () => this.begin('shift')], ['FREE DRIVE', () => this.begin('free')], [`CAB: ${(CABS.find((c) => c.id === this.cabId)?.name || 'Custom').toUpperCase()}`, () => this.cycleCab(1), (d) => this.cycleCab(d)]];
    if (this.state === 'pause') return [['RESUME', () => this.pause(false)], ['RESTART', () => this.begin(this.mode)], [this.audio.muted ? 'SOUND: OFF' : 'SOUND: ON', () => { this.audio.mute(); this.menu(); }], ['QUIT TO TITLE', () => this.toTitle()]];
    if (this.state === 'over') return [['DRIVE AGAIN', () => this.begin('shift')], ['TITLE', () => this.toTitle()]];
    return [];
  }
  menu(reset = false) {
    const m = $('#menu'), { state } = this; document.body.dataset.state = state; if (m.dataset.state !== state) reset = true; m.dataset.state = state; if (reset) this.sel = 0;
    const items = this.items(), list = `<nav class="items">${items.map(([t], i) => `<button data-i="${i}" class="${i === this.sel ? 'sel' : ''}">${t}</button>`).join('')}</nav>`;
    const keys = this.input.offered ? '<p class="keys">Slide the left side to steer. Hold BRAKE while steering at speed, or DRIFT, to slide.</p>' : `<dl class="keys">${[['Drive', 'W S / ↑ ↓', 'RT LT'], ['Steer', 'A D / ← →', 'Left stick'], ['Drift', 'Brake + steer, or Space', 'LT + steer, or B'], ['Boost', 'Shift', 'X or RB'], ['Hop', 'E', 'A or LB'], ['Reset / pause', 'R / Esc', 'View / Menu']].map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}</dd><dd>${c}</dd></div>`).join('')}</dl>`;
    const badge = `<div class="version">v${VERSION}</div>`;
    if (state === 'title') m.innerHTML = `<section class="title"><h1><span>FARE</span><span>FRENZY</span></h1><p class="tag">${this.content.city.name}${this.content.builtIn ? ' (built-in map)' : ''}. ${this.content.rules.startSeconds} seconds on the clock.</p>${this.classes()}${list}${keys}</section>${badge}`;
    else if (state === 'pause') m.innerHTML = `<section class="panel"><h2>PAUSED</h2>${list}${keys}</section>${badge}`;
    else if (state === 'over') { const s = this.sim.shift; m.innerHTML = `<section class="panel over"><p class="sub">SHIFT OVER</p><div class="licence"><em>LICENSE</em><b></b></div><div class="earned">${cash(s.total)}</div><p class="sub">${s.delivered} delivered${s.lost ? `, ${s.lost} walked out` : ''}. Best combo ×${s.bestCombo}.</p>${list}</section>${badge}`; m.querySelector('.licence b').textContent = this.content.license(s.total); }
    else m.innerHTML = '';
    m.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { this.audio.start(); items[+b.dataset.i][1](); b.blur(); }));
  }
  /** What each ring colour pays, cheapest first. */
  classes() { const { tiers, quote } = this.content; return `<ul class="classes" aria-label="Ring colours and lowest fares">${tiers.map((t) => `<li style="--k:${t.color}">${dollars(quote(t.minMeters).baseCents)}+</li>`).join('')}</ul>`; }
  pause(on) { if (on && this.state === 'drive') this.state = 'pause'; else if (!on && this.state === 'pause') this.state = 'drive'; else return; this.menu(); }
  tap(k, e) {
    if (k === 'mute') { this.audio.mute(); if (this.state === 'pause') this.menu(); return; }
    if (k === 'fullscreen') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); return; }
    if (k === 'blur') { this.pause(true); return; }
    if (this.state === 'drive') { if (k === 'pause') this.pause(true); else if (k === 'reset') { this.sim.rescue(); this.chase.reset(); } return; }
    if (k === 'pause') { this.pause(false); return; }
    const items = this.items(); if (!items.length || (this.state === 'over' && this.overAt > this.time - 0.8)) return;
    if (k === 'ok') { e?.preventDefault?.(); items[this.sel][1](); }
    else if (k === 'up' || k === 'down') { this.sel = (this.sel + (k === 'up' ? -1 : 1) + items.length) % items.length; this.menu(); this.audio.play('tick'); }
    else if (k === 'left' || k === 'right') items[this.sel][2]?.(k === 'left' ? -1 : 1);
  }

  // ---- loop ----
  start() {
    this.menu(true); let last = performance.now(), slow = 0;
    const frame = (now) => {
      requestAnimationFrame(frame); const raw = Math.max(0, (now - last) / 1000); last = now;   // the first timestamp can predate `last`
      if (this.manual) return;
      // Drop resolution, then shadows, if the machine can't hold the pace: feel dies at 30.
      if (raw < 0.2 && !document.hidden) { slow = damp(slow, raw > 1 / 45 ? 1 : 0, 0.6, raw); if (slow > 0.7 && !this.opts.fixedQuality) { slow = 0; if (this.ratio > 0.8) { this.ratio = Math.max(0.75, this.ratio * 0.75); this.resize(); } else if (this.sun.castShadow) this.sun.castShadow = false; } }
      this.frame(Math.min(raw, 0.1));
    };
    requestAnimationFrame(frame);
  }
  /** Advance and draw. Tests call this directly with `manual` set. */
  frame(dt) {
    this.input.poll(dt); const running = this.state !== 'pause', drive = this.state === 'drive'; let inp = IDLE;
    if (running) {
      this.time += dt; this.acc += dt;
      while (this.acc >= DT) {
        this.acc -= DT; inp = this.state === 'title' || (drive && this.opts.bot) ? this.bot.read() : drive ? this.input.read() : IDLE;
        const c = this.sim.car; this.prev = { x: c.x, y: c.y, z: c.z, yaw: c.yaw };
        for (const e of this.sim.step(inp)) this.event(e);
        if (inp.hop && !c.grounded) this.input.hopFor = 0;
      }
    }
    this.draw(running ? dt : 0, inp);
  }

  event(e) {
    const { hud, audio, sim, fx } = this, on = this.state === 'drive', { car, shift } = sim;
    if (e.type === 'wall') { fx.burst(e.x, car.y + 0.6, e.z, 10, { life: 0.4, size: 0.14, grow: 0, r: 1, g: 0.8, b: 0.3, a: 1, fall: 14 }, 9); if (on) { this.chase.kick(clamp(e.power / 40, 0, 0.8)); if (this.time - (this.crashAt || 0) > 0.2) audio.play('crash', clamp(e.power / 40, 0, 1)); this.crashAt = this.time; this.input.rumble(clamp(e.power / 40, 0, 1)); } }
    else if (e.type === 'hit') { fx.burst(e.x, car.y + 0.8, e.z, 14, { life: 0.5, size: 0.16, grow: 0, r: 1, g: 0.75, b: 0.25, a: 1, fall: 14 }, 11); if (on) { this.chase.kick(clamp(e.power / 45, 0.1, 0.7)); audio.play('crash', clamp(e.power / 45, 0, 1)); this.input.rumble(0.6); } }
    else if (e.type === 'land') { this.lean.squash = Math.min(0.25, e.impact * 0.02); if (e.air > 0.3) { fx.burst(car.x, car.y + 0.2, car.z, 8, { life: 0.5, size: 0.9, r: 0.85, g: 0.8, b: 0.72, a: 0.4 }, 5); if (on) { audio.play('land', clamp(e.impact / 20, 0, 1)); this.chase.kick(clamp(e.impact / 60, 0, 0.35)); } } }
    if (!on) return;
    if (e.type === 'hop' || e.type === 'boost') audio.play(e.type);
    else if (e.type === 'dive') audio.play('dive');
    else if (e.type === 'stunt') { hud.call(e.label, e.cents ? `+${cash(e.cents)}${e.aboard > 1 ? ` for ${e.aboard} riders` : ''}` : '+boost', e.kind); audio.play('stunt', e.combo); }
    else if (e.type === 'comboLost' && e.combo > 1) hud.call('COMBO LOST', `×${e.combo}`, 'lost');
    else if (e.type === 'say') hud.say(e.name, e.text);
    else if (e.type === 'pickup') { audio.play('pickup'); if (e.fare.size > 1) hud.bannerShow(`GROUP OF ${e.fare.size}`, `${e.fare.size} stops on one clock. Paid at the last one.`, 'leg'); }
    else if (e.type === 'dropoff') { hud.bannerShow(`STOP ${e.stop} OF ${e.fare.size}`, `${e.rider.name} is out. Next: ${e.fare.goal.name}`, 'leg'); audio.play('pickup'); this.actors.dropOff(car.x, car.z, e.fare.tier.color); }
    else if (e.type === 'bail') { hud.bannerShow('NO FARE', e.fare.size > 1 ? `${e.fare.name} walked out. The whole fare is gone.` : `${e.fare.rider.name} walked out`, 'bad'); audio.play('bad'); for (let k = 0; k < e.aboard; k++) this.actors.dropOff(car.x, car.z, e.fare.tier.color, k); }
    else if (e.type === 'delivered') { hud.bannerShow(e.rating.toUpperCase(), `${cash(e.payoutCents)} banked: ${dollars(e.baseCents)} fare${e.tipsCents ? `, ${cash(e.tipsCents)} tips` : ''}, ${cash(e.bonusCents)} time`, e.rating.toLowerCase()); if (e.addSeconds) hud.extra(e.addSeconds); audio.play('cash'); this.actors.dropOff(car.x, car.z, e.fare.tier.color); }
    else if (e.type === 'over') { this.state = 'over'; this.overAt = this.time; audio.play('over'); this.menu(true); }
  }

  draw(dt, inp) {
    const { sim, city, fx, cab } = this, { car, shift } = sim, a = clamp(this.acc / DT, 0, 1), q = this.prev || car, p = this.pose, near = Math.hypot(q.x - car.x, q.z - car.z) < 4;
    p.x = near ? q.x + (car.x - q.x) * a : car.x; p.y = near ? q.y + (car.y - q.y) * a : car.y; p.z = near ? q.z + (car.z - q.z) * a : car.z; p.yaw = near ? q.yaw + wrap(car.yaw - q.yaw) * a : car.yaw;
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), L = this.lean;
    if (cab) {
      stepLean(L, car, city, p, dt);
      cab.group.position.set(p.x, p.y, p.z); cab.group.rotation.set(-L.slope, p.yaw, L.bank, 'YXZ');
      cab.body.rotation.set(L.pitch, 0, L.roll); cab.body.position.y = -L.squash; cab.body.scale.y = 1 - L.squash * 0.35;
      this.spin = (this.spin || 0) + (car.forward * dt) / 0.37; cab.wheels.forEach((w, i) => { w.rotation.y = i < 2 ? -car.steer * 0.5 + (car.drifting ? car.slip * 0.4 : 0) : 0; w.spin.rotation.x = this.spin; w.position.y = w.radius - (car.grounded ? 0 : 0.12); });
      cab.flames.forEach((f) => { f.visible = car.boosting; f.scale.set(1, 1, 0.8 + Math.random() * 0.7); });
    }
    const slide = car.grounded && car.speed > 8 && (Math.abs(car.slip) > 0.2 || (car.braking && car.speed > 16));
    [-0.85, 0.85].forEach((o, i) => {
      const x = p.x - s * 1.4 - c * o, z = p.z - c * 1.4 + s * o; fx.mark(i, slide && dt ? { x, y: p.y, z } : null);
      if (slide && dt && Math.random() < dt * 40) fx.emit({ x, y: p.y + 0.25, z, vx: car.vx * 0.15, vz: car.vz * 0.15, vy: 0.9, life: 0.7, size: 0.5, grow: 2.6, r: 0.93, g: 0.93, b: 0.95, a: 0.2 });
    });
    if (this.state === 'title') { this.orbit = Math.sin(this.time * 0.17) * 0.9; } else this.orbit = 0;
    this.chase.update(p, car, city, dt || 1e-4, this.orbit);
    const cam = this.chase.cam, wide = innerWidth > 900 && this.state === 'title';      // keep the cab clear of the title panel
    if (wide) cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.22, 0, innerWidth, innerHeight); else if (cam.view?.enabled) cam.clearViewOffset();
    const light = this.sun, gx = Math.round(p.x / 4) * 4, gz = Math.round(p.z / 4) * 4;
    light.target.position.set(gx + s * 30, p.y, gz + c * 30); light.position.copy(light.target.position).add(SUN);
    this.actors.update(a, dt, this.time); this.arrow.update(cam, p, this.state === 'title' ? null : shift.target, dt, this.time);
    fx.update(dt, clamp((car.speed - 40) / 16, 0, 1), this.renderer.domElement.height); this.cityView.sky.position.copy(cam.position);
    if (this.state !== 'title') this.hud.update(sim, Math.atan2(-cam.matrixWorld.elements[8], -cam.matrixWorld.elements[10]));
    const tick = Math.ceil(shift.clock); if (this.state === 'drive' && tick < 10 && tick < this.lastTick) this.audio.play('tick'); this.lastTick = tick;
    this.audio.update(car, inp, this.state === 'drive'); this.renderer.render(this.scene, cam);
  }
}
const SUN = new THREE.Vector3(95, 170, 70);
