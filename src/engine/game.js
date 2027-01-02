// The shell: screens, the fixed-step loop, and turning simulation events into pictures and sound.
import * as THREE from 'three';
import { Actors } from './actors.js';
import { Arrow } from './arrow.js';
import { Audio, VOLUMES } from './audio.js';
import { known } from './audioBank.js';
import { Bot } from './bot.js';
import { Cabin } from './cabin.js';
import { cabFor, cabNamed, makeCab } from './cabs.js';
import { Career, HOUSE, newTally, tallyUp } from './career.js';
import { Chase } from './camera.js';
import { CityView } from './cityView.js';
import { BUILT_IN, findMap } from './content.js';
import { driverCard, driverRow } from './driverView.js';
import { Fullscreen } from './fullscreen.js';
import { Fx } from './fx.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { newLean, stepLean } from './lean.js';
import { careerLine, chip, esc, licenseStrip, paintRow, results } from './licenseView.js';
import { masthead } from './logo.js';
import { THEMES } from './look.js';
import { mapCard } from './mapCard.js';
import { beside, rows } from './menuView.js';
import { cash, dollars } from './money.js';
import { tubesOf } from './neon.js';
import { Post, TONE } from './post.js';
import { Quips } from './quips.js';
import { cabbie, findDriver } from './roster.js';
import { HARD } from './shift.js';
import { PARKED, Showroom } from './showroom.js';
import { DT, IDLE, Sim } from './sim.js';
import { clamp, damp, wrap } from './util.js';
import { VERSION } from './version.js';

const $ = (s) => document.querySelector(s);

export class Game {
  /** @param maps content bundles from loadMaps(), in menu order
   *  @param progression ranks and paints from loadProgression()
   *  @param drivers the roster from loadDrivers() */
  constructor(maps, progression, drivers, opts = {}) {
    this.maps = [...maps]; this.opts = opts; this.state = 'title'; this.time = 0; this.acc = 0; this.sel = 0;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); $('#stage').append(r.domElement);
    r.shadowMap.enabled = opts.shadows !== false; r.shadowMap.type = THREE.PCFSoftShadowMap; this.ratio = Math.min(devicePixelRatio || 1, 1.75);
    r.toneMapping = TONE; this.post = new Post(r); this.post.on = opts.bloom !== false;
    const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog('#ffffff', 220, 1350);
    s.add(this.air = new THREE.HemisphereLight('#ffffff', '#ffffff', 1.7)); const sun = this.sun = new THREE.DirectionalLight('#ffffff', 2.9);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 420 }); sun.shadow.normalBias = 0.3; s.add(sun, sun.target);
    this.chase = new Chase(); s.add(this.chase.cam); this.fx = new Fx(s, this.chase.cam);
    this.audio = new Audio({ recorded: opts.sounds !== 'synth' }); this.input = new Input((k, e) => this.tap(k, e), $('#touch')); this.pose = {}; this.lean = newLean(); this.quips = new Quips(this.audio, (name, text) => { if (this.state === 'drive') this.hud.say(name, text); });
    // Test runs (a bot, a clock of their own) show the career but never add to it.
    let store = null; try { store = localStorage; } catch { /* blocked */ }
    this.career = new Career(progression, store, { readOnly: !!opts.bot || !!opts.clock, drivers }); this.tryPaint = progression.paints.find((o) => o.id === opts.paint) || null;
    if (opts.driver) { const d = findDriver(drivers, opts.driver); if (d) this.career.setDriver(d); else console.warn(`[fare-frenzy] no driver called ${opts.driver}`); }
    this.cabin = new Cabin(cabbie(this.career.driver)); this.showroom = new Showroom(r); this.showroom.onPortrait = () => { if (this.state === 'drivers') this.menu(); };
    // The map asked for, then the last one played, then the rest in menu order, then the built-in one: the first that builds.
    let last = null; try { last = localStorage.getItem('ff-map'); } catch { /* private mode */ }
    if (opts.map && !findMap(maps, opts.map)) console.warn(`[fare-frenzy] no map called ${opts.map}`);
    const first = [findMap(maps, opts.map), findMap(maps, last), ...maps, BUILT_IN].filter(Boolean);
    if (!first.some((m) => this.setMap(m))) throw new Error('no map could be built');
    this.cabReady = this.setCab(cabNamed(opts.cab) || cabFor(this.career.driver));
    addEventListener('resize', () => this.resize()); this.resize();
    // Some browsers report the new size only a frame after the change.
    this.full = new Fullscreen($('#game'), () => { this.resize(); requestAnimationFrame(() => this.resize()); }); $('#corner').innerHTML = this.full.button(); this.full.sync();
    this.dropModels();
    for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => this.audio.start());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.tap('blur'); this.audio.sleep(document.hidden); });
  }
  seed() { return this.opts.seed ?? Math.floor(Math.random() * 1e9); }

  // ---- maps ----
  /** Build a map and swap it in. If anything goes wrong the current one stays, the broken one leaves the menu, and this returns false. */
  setMap(map) {
    if (map === this.content) return true;
    let next = null;
    try {
      const sim = new Sim(map, { seed: this.seed(), free: true }), view = new CityView(sim.city); next = { view };
      view.signs(map.destinations); next.env = this.reflections(view); next.actors = this.cast(sim, map, view);
      next.arrow = new Arrow({ ...map.city.arrow, ...this.opts.arrow }); Object.assign(next, { sim, hud: new Hud($('#hud'), map) });
    } catch (e) {
      console.warn(`[fare-frenzy] map ${map.id} could not be built: ${e.message}`); this.maps = this.maps.filter((m) => m !== map);
      next?.actors?.dispose(); next?.env?.dispose(); next?.view.dispose(); if (this.content) this.hud = new Hud($('#hud'), this.content); return false;
    }
    if (this.content) { this.actors.dispose(); this.scene.remove(this.cityView.group, this.arrow.group); this.cityView.dispose(); this.arrow.dispose(); this.env.dispose(); this.fx.clear(); }
    if (!this.maps.includes(map)) this.maps.push(map);
    const { view, sim, env, actors, arrow, hud } = next, s = this.scene, look = view.visual, haze = new THREE.Color(look.fog);
    Object.assign(this, { content: map, sim, city: sim.city, cityView: view, env, actors, arrow, hud, bot: new Bot(sim), prev: null });
    s.fog.color.copy(haze); this.air.color.copy(haze).lerp(new THREE.Color('#ffffff'), 0.5); this.air.groundColor.set(look.sidewalk).multiplyScalar(0.75); this.sun.color.set(look.sun);
    const { night = false, air = 1.7, sun: sunlight = 2.9, haze: [from, to] = [220, 1350] } = THEMES[sim.city.theme]; this.sunFrom = THEMES[sim.city.theme].glow ? view.sunDir.value.clone().multiplyScalar(SUN.length()) : SUN; this.air.intensity = air; this.sun.intensity = sunlight; s.fog.near = from; s.fog.far = to; this.setNight(night);
    if (night) { this.air.color.set('#8f93e0').lerp(haze, 0.35); this.air.groundColor.set('#5a4a86'); }
    s.environment = env.texture; s.add(view.group, arrow.group); this.chase.reset(); this.audio.scene(map.id, this.state !== 'drive'); return true;
  }
  /** Delivered to a landmark's door: the crowd there cheers, and paper flies. */
  welcome({ fare, rider }) {
    const at = fare.stops.find((s) => s.rider === rider)?.goal; if (!at?.landmark || !this.actors.welcome(at.x, at.z, this.time)) return; const y = this.city.height(at.x, at.z);
    for (const [r, g, b] of [[1, 0.35, 0.45], [1, 0.85, 0.3], [0.35, 0.85, 1], [0.6, 1, 0.5]]) this.fx.burst(at.x, y + 3.4, at.z, 16, { life: 1.7, size: 0.3, grow: 0, r, g, b, a: 1, fall: 7 }, 15);
  }
  cast(sim = this.sim, map = this.content, view = this.cityView) { return new Actors(this.scene, sim, map.city.arrow?.color, view.light, this.cabin); }
  /** Headlamps, and a small light over the cab in the colour of whatever sign or lamp it is passing. Only in the scene at night, so day maps don't pay for them. */
  setNight(on) {
    if (on === !!this.night) return; if (!on) { this.scene.remove(this.night.beam, this.night.beam.target, this.night.near); this.night.beam.dispose(); this.night.near.dispose(); this.night = null; return; }
    const beam = new THREE.SpotLight('#fff0cf', 330, 70, 0.42, 0.8, 1), near = new THREE.PointLight('#ffffff', 0, 16, 1.6); this.night = { beam, near }; this.scene.add(beam, beam.target, near);
  }
  /** From the title screen. */
  pickMap(map) {
    if (this.state !== 'title' || !map || map === this.content) return;
    if (this.setMap(map)) try { localStorage.setItem('ff-map', map.id); } catch { /* private mode */ }
    this.menu();
  }
  cycleMap(d) { const { maps } = this; this.pickMap(maps[(maps.indexOf(this.content) + d + maps.length) % maps.length]); }
  /** The sky, once, as what paint and glass reflect. */
  reflections(view) {
    const { dome } = view, home = dome.parent, box = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.renderer), ground = new THREE.Mesh(new THREE.CircleGeometry(900, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: view.col.road })); ground.position.y = -30;
    const lit = view.night ? tubesOf(view.visual).flatMap((c, k, l) => [0, 1].map((s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 60), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(2.2), side: THREE.DoubleSide, fog: false })), a = ((k + s * l.length) / (l.length * 2)) * Math.PI * 2; m.position.set(Math.cos(a) * 420, 60 + (k % 3) * 70, Math.sin(a) * 420); m.lookAt(0, 0, 0); return m; })) : [];   // signs for paint and chrome to catch
    box.add(dome, ground, ...lit); const env = pm.fromScene(box, 0, 1, 5000); home.add(dome); pm.dispose(); ground.geometry.dispose(); ground.material.dispose(); for (const m of lit) { m.geometry.dispose(); m.material.dispose(); } return env;
  }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h); this.post.resize(Math.floor(w * this.ratio), Math.floor(h * this.ratio)); this.chase.cam.aspect = w / h; }

  // ---- cab model ----
  async setCab(def) {
    const n = (this.cabTurn = (this.cabTurn || 0) + 1), cab = await makeCab(def); if (n !== this.cabTurn) { cab.scrap?.(); return; }
    this.cabin.attach(cab); if (this.cab) { const { group, flames, brakes, eyes } = this.cab; for (const m of [...flames, ...brakes, ...eyes]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } group.removeFromParent(); this.cab.scrap?.(); } this.cab = cab; this.spray(); this.park();
    const { tail: [tx, ty, tw = 0.42, th = 0.17, tz = cab.tail] = [0.62, 0.8], head: [hx, hy, hz = -cab.tail] = [0.66, 0.72] } = cab.lamps || {};
    cab.flames = [-0.45, 0.45].map((x) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.3, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.65), new THREE.MeshBasicMaterial({ color: new THREE.Color('#4fe0ff').multiplyScalar(2), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, 0.42, cab.tail); m.visible = false; cab.body.add(m); return m; });
    cab.brakes = [-tx, tx].map((x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(tw, th).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff1a10').multiplyScalar(3), transparent: true, opacity: 0.8, depthWrite: false })); m.position.set(x, ty, tz - 0.03); m.visible = false; cab.body.add(m); return m; });
    cab.eyes = [-hx, hx].map((x) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0cf').multiplyScalar(3), depthWrite: false })); m.position.set(x, hy, hz + 0.04); m.visible = false; cab.body.add(m); return m; });
  }
  /** Colour the cab: the garage row being looked at, else `?paint=`, else what the driver has on. House colours are the cab as it came. */
  spray() { const { career } = this, p = (this.state === 'garage' && career.wardrobe[this.sel - 1]) || this.tryPaint || career.paint; this.cab?.spray?.(p.id === HOUSE ? null : p.color); }
  /** The cab stands in the showroom while someone is choosing, and on the street otherwise. */
  get choosing() { return this.state === 'drivers' || this.state === 'garage'; }
  park() { const at = this.choosing ? this.showroom.scene : this.scene; if (this.cab && this.cab.group.parent !== at) at.add(this.cab.group); this.showroom.cast(this.state === 'drivers' ? this.career.driver : null); this.cabin.driver.group.visible = this.state !== 'drivers'; }
  /** Another cabbie, in their own cab. */
  hire(driver) { if (!driver || driver === this.career.driver) return; this.tryPaint = null; this.career.setDriver(driver); this.cabin.hire(cabbie(driver)); this.cabReady = this.setCab(cabFor(driver)); this.menu(); }
  cycleDriver(d) { const { drivers, driver } = this.career; this.audio.play('menu-move'); this.hire(drivers[(drivers.indexOf(driver) + d + drivers.length) % drivers.length]); }
  /** Pick a cabbie, then drive. */
  pickDriver(mode) { this.career.load(); this.next = mode; this.from = this.state; this.state = 'drivers'; this.menu(true); }
  leaveDrivers() { if (this.from === 'title') this.back('title', this.next === 'free' ? 'FREE' : 'START'); else this.toTitle(); }
  usePaint(p) { if (this.career.setPaint(p)) { this.tryPaint = null; this.audio.play('menu-select'); } else this.audio.play('menu-move'); this.menu(); }
  cyclePaint(d) { this.tryPaint = null; this.career.cyclePaint(d); this.menu(); }
  /** Behind the title and its sound screen the bot drives; the driver and garage screens have a room of their own. Behind the pause menu, and its sound screen, everything holds still. */
  get idle() { return this.state === 'title' || this.choosing || (this.state === 'sound' && this.behind === 'title'); }
  get held() { return this.state === 'pause' || (this.state === 'sound' && this.behind === 'pause'); }
  garage() { this.career.load(); this.state = 'garage'; this.menu(true); this.sel = 1 + this.career.wardrobe.indexOf(this.career.paint); this.menu(); }
  leaveGarage() { this.back('title', 'GARAGE'); }
  /** Return to a menu with the row we came from selected. */
  back(state, row) { this.state = state; this.menu(true); this.sel = Math.max(0, this.items().findIndex(([t]) => t.startsWith(row))); this.menu(); }
  soundScreen() { this.behind = this.state; this.state = 'sound'; this.menu(true); }
  leaveSound() { this.back(this.behind, 'SOUND'); }
  /** Louder or quieter by a tenth, with something to judge it by. */
  volume(k, d) { const { audio } = this; if (audio.muted) audio.mute(false); audio.setLevel(k, audio.level[k] + d / 10); audio.play(k === 'effects' ? 'pickup' : 'menu-move'); if (k === 'voices') audio.say(this.content.passengers[Math.floor(Math.random() * this.content.passengers.length)], 'thrilled'); this.menu(); }
  /** Drop a .glb on the window to try it as the cab, or a sound named after its slot (docs/AUDIO-ASSETS.md) to hear it in place. */
  dropModels() {
    addEventListener('dragover', (e) => e.preventDefault());
    addEventListener('drop', (e) => { e.preventDefault(); for (const a of e.dataTransfer.files) if (/\.(mp3|wav|ogg|m4a)$/i.test(a.name)) this.audio.dropped(a, known).then((slot) => this.hud.call(slot ? 'SOUND IN' : 'NOT A SOUND SLOT', slot || a.name), (x) => console.warn(`[fare-frenzy] ${a.name}: ${x.message}`));
      const f = [...e.dataTransfer.files].find((o) => /\.glb$/i.test(o.name)); if (!f) return; const url = URL.createObjectURL(f); this.setCab({ id: 'dropped', url, front: this.opts.cabFront || '-x', wheels: this.opts.cabWheels !== false }).finally(() => URL.revokeObjectURL(url)); });
  }

  // ---- screens ----
  begin(mode) {
    this.mode = mode; this.sim = new Sim(this.content, { seed: this.seed(), free: mode === 'free', clock: this.opts.clock, city: this.city });
    this.actors.dispose(); this.actors = this.cast(); this.bot = new Bot(this.sim); this.chase.reset(); this.acc = 0; this.tally = newTally(); this.report = null; this.state = 'drive'; this.lastTick = 99; this.quips.start(this.career.driver); this.audio.scene(this.content.id, false); this.menu();
    this.hud.bannerShow(mode === 'free' ? 'FREE DRIVE' : 'GO!', mode === 'free' ? 'No clocks. Learn the streets.' : 'Stop in a coloured ring. The colour is the fare.', '');
  }
  toTitle() { this.state = 'title'; this.quips.start(null); this.audio.scene(this.content.id, true); this.sim = new Sim(this.content, { seed: this.seed(), free: true, city: this.city }); this.actors.dispose(); this.actors = this.cast(); this.bot = new Bot(this.sim); this.chase.reset(); this.menu(); }
  /** Rows of the screen on show, top to bottom: [label, on click or OK, on left and right, options]. menuView.js draws them and lists the options. */
  items() {
    const { career } = this;
    if (this.state === 'title') return [['START SHIFT', () => this.pickDriver('shift'), null, { icon: 'play', kind: 'primary', sub: `${this.content.rules.startSeconds} seconds on the clock` }], ['FREE DRIVE', () => this.pickDriver('free'), null, { icon: 'road', sub: 'No clocks. Learn the streets' }],
      ...(this.maps.length > 1 ? [['MAP', () => this.cycleMap(1), (d) => this.cycleMap(d), { group: `MAP <b>${esc(this.content.city.name)}</b>`, html: (sel) => this.mapRow(this.maps, sel) }]] : []),
      ['GARAGE', () => this.garage(), (d) => this.cyclePaint(d), { group: 'CAB AND SETTINGS', icon: 'paint', half: true, sub: `${chip(career.paint)}${esc(career.driver.name)}` }], ['SOUND', () => this.soundScreen(), null, { icon: 'sound', half: true, sub: this.audio.muted ? 'Off' : 'Levels' }]];
    if (this.state === 'garage') return [['DRIVER', () => this.cycleDriver(1), (d) => this.cycleDriver(d), { group: 'CABBIE', icon: 'driver', value: `<i class="step">◀</i>${esc(career.driver.name)}<i class="step">▶</i>` }], ...career.wardrobe.map((p, i) => ['', () => this.usePaint(p), null, { group: i ? '' : 'PAINT', raw: paintRow(career, p), cls: `paint${career.unlocked(p) ? '' : ' locked'}${career.paint === p ? ' on' : ''}` }]),
      ['BACK', () => this.leaveGarage(), null, { group: ' ', foot: true, icon: 'back' }]];
    if (this.state === 'drivers') return [['', () => this.begin(this.next), (d) => this.cycleDriver(d), { html: (sel) => driverRow(career.drivers, career.driver, (d) => this.showroom.portrait(d), sel) + driverCard(career.driver, this.maps) }], [this.next === 'free' ? 'FREE DRIVE' : 'START SHIFT', () => this.begin(this.next), null, { group: ' ', icon: 'play', kind: 'primary', cls: 'wide' }], ['BACK', () => this.leaveDrivers(), null, { icon: 'back', cls: 'slim' }]];
    if (this.state === 'pause') return [['RESUME', () => this.pause(false), null, { icon: 'play', kind: 'primary' }], ['RESTART', () => this.begin(this.mode), null, { icon: 'again', half: true }], ['SOUND', () => this.soundScreen(), null, { icon: 'sound', half: true }], ['QUIT TO TITLE', () => this.toTitle(), null, { group: ' ', icon: 'quit', kind: 'leave' }]];
    if (this.state === 'sound') { const { audio, input } = this, on = () => { audio.mute(); this.menu(); }, buzz = () => { input.setBuzz(!input.buzz); input.pattern('delivery'); this.menu(); }, toggle = (v) => `<span class="switch${v ? ' on' : ''}">${v ? 'ON' : 'OFF'}</span>`;
      return [['ALL SOUND', on, on, { icon: 'sound', value: toggle(!audio.muted) }], ...VOLUMES.map((k, n) => { const v = audio.level[k], step = (d) => this.volume(k, d); return [k.toUpperCase(), (e) => step(e?.clientX && e.clientX < e.currentTarget.getBoundingClientRect().left + e.currentTarget.offsetWidth / 2 ? -1 : e?.clientX ? 1 : v >= 1 ? -10 : 1), step, { group: n ? '' : 'LEVELS', value: `<i class="step">−</i><span class="level" role="img" aria-label="${Math.round(v * 10)} of 10">${Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.round(v * 10) ? 'on' : ''}"></i>`).join('')}</span><i class="step">+</i>` }]; }), ['RUMBLE', buzz, buzz, { group: 'CONTROLLER AND PHONE', value: toggle(input.buzz) }], ['BACK', () => this.leaveSound(), null, { group: ' ', icon: 'back' }]]; }
    if (this.state === 'over') return [['DRIVE AGAIN', () => this.begin('shift'), null, { icon: 'again', kind: 'primary', cls: 'wide' }], ...(this.report?.paints || []).filter((p) => p !== career.paint).map((p) => [`PAINT IT ${esc(p.name).toUpperCase()}`, () => { this.sel = 0; this.usePaint(p); }, null, { icon: 'paint' }]), ['CHANGE DRIVER', () => this.pickDriver('shift'), null, { icon: 'driver', half: true }], ['TITLE', () => this.toTitle(), null, { icon: 'quit', half: true, kind: 'leave' }]];
    return [];
  }
  menu(reset = false) {
    const m = $('#menu'), { state } = this; document.body.dataset.state = state; document.body.dataset.behind = this.behind || ''; if (m.dataset.state !== state) reset = true; m.dataset.state = state; if (reset) this.sel = 0;
    const items = this.items(), list = rows(items, this.sel);
    const keys = this.input.offered ? '<p class="keys">Slide the left side to steer. Hold BRAKE while steering at speed, or DRIFT, to slide.</p>' : `<dl class="keys">${[['Drive', 'W S / ↑ ↓', 'RT LT'], ['Steer', 'A D / ← →', 'Left stick'], ['Drift', 'Brake + steer, or Space', 'LT + steer, or B'], ['Boost', 'Shift', 'X or RB'], ['Hop', 'E', 'A or LB'], ['Reset / pause', 'R / Esc', 'View / Menu']].map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}</dd><dd>${c}</dd></div>`).join('')}</dl>`;
    const badge = `<div class="version">v${VERSION}</div>`;
    if (state === 'title') m.innerHTML = `<section class="title">${masthead(licenseStrip(this.career))}${this.maps.length > 1 && !this.content.builtIn ? '' : `<p class="tag">${esc(this.content.city.name)}${this.content.builtIn ? ' (built-in map)' : ''}</p>`}${list}${this.classes()}${keys}</section>${this.full.button()}${badge}`;
    else if (state === 'pause') m.innerHTML = `<section class="panel"><h2>PAUSED</h2>${this.full.button()}${list}${keys}</section>${badge}`;
    else if (state === 'sound') m.innerHTML = `<section class="panel sound"><h2>SOUND</h2>${list}${this.input.offered ? '<p class="keys">Tap the left half of a row for less, the right half for more.</p>' : '<p class="keys">Left and right change the level. M switches all sound off and on.</p>'}</section>${badge}`;
    else if (state === 'drivers') m.innerHTML = `<section class="title garage drivers"><h2>PICK YOUR CABBIE</h2>${list}</section>${badge}`;
    else if (state === 'garage') m.innerHTML = `<section class="title garage"><h2>GARAGE</h2>${licenseStrip(this.career)}<p class="tag">${careerLine(this.career)}</p>${list}</section>${badge}`;
    else if (state === 'over') { const { shift } = this.sim; m.innerHTML = `<section class="panel over">${results({ shift, tally: this.tally, report: this.report, grade: this.content.license(shift.total), unfinished: this.unfinished, signOff: this.signOff, saved: this.career.stored })}${list}</section>${badge}`; }
    else m.innerHTML = '';
    m.querySelectorAll('button:not([data-fs])').forEach((b) => b.addEventListener('click', (e) => { this.audio.start(); if (b.dataset.map) this.pickMap(findMap(this.maps, b.dataset.map)); else if (b.dataset.driver) { this.sel = 0; this.audio.play('menu-move'); this.hire(findDriver(this.career.drivers, b.dataset.driver)); } else { this.sel = +b.dataset.i; if (state !== 'sound') this.audio.play('menu-select'); items[this.sel][1](e); } b.blur(); }));
    if (state !== 'drive') m.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
    this.park(); this.spray();
  }
  /** One picture per map. Click one, or left and right on the row. */
  mapRow(maps, sel) { return `<div class="maps${sel ? ' sel' : ''}${maps.length > 3 ? ' many' : ''}" role="group" aria-label="Map">${maps.map((m) => `<button data-map="${m.id}" aria-pressed="${m === this.content}" style="flex-grow:${Math.max(7, m.city.name.length)}">${mapCard(m)}<span>${m.city.name}</span></button>`).join('')}</div>`; }
  /** What each ring colour pays, cheapest first. */
  classes() { const { tiers, quote } = this.content; return `<ul class="classes" aria-label="Ring colours and lowest fares">${tiers.map((t) => `<li style="--k:${t.color}">${dollars(quote(t.minMeters).baseCents)}+</li>`).join('')}</ul>`; }
  pause(on) { if (on && this.state === 'drive') { this.state = 'pause'; this.input.release(); } else if (!on && this.state === 'pause') this.state = 'drive'; else return; this.menu(); }
  tap(k, e) {
    if (k === 'mute') { this.audio.mute(); if (this.state === 'sound') this.menu(); return; }
    if (k === 'fullscreen') { this.full.toggle(); return; }
    if (k === 'blur') { this.pause(true); return; }
    if (this.state === 'drive') { if (k === 'pause') this.pause(true); else if (k === 'reset') { this.sim.rescue(); this.chase.reset(); } return; }
    if (k === 'pause' || k === 'back') { if (this.state === 'garage') this.leaveGarage(); else if (this.state === 'drivers') this.leaveDrivers(); else if (this.state === 'sound') this.leaveSound(); else this.pause(false); return; }
    const items = this.items(); if (!items.length || (this.state === 'over' && this.overAt > this.time - 0.8)) return;
    if (k === 'ok') { e?.preventDefault?.(); if (this.state !== 'sound') this.audio.play('menu-select'); items[this.sel][1](); }
    else if (k === 'up' || k === 'down') { this.sel = (this.sel + (k === 'up' ? -1 : 1) + items.length) % items.length; this.menu(); this.audio.play('menu-move'); }
    else if (k === 'left' || k === 'right') { const d = k === 'left' ? -1 : 1, to = beside(this.sel, d); if (items[this.sel][2]) items[this.sel][2](d); else if (to !== null) { this.sel = to; this.menu(); this.audio.play('menu-move'); } }
  }

  // ---- loop ----
  start() {
    this.menu(true); let last = performance.now(), slow = 0;
    const frame = (now) => {
      requestAnimationFrame(frame); const raw = Math.max(0, (now - last) / 1000); last = now;   // the first timestamp can predate `last`
      if (this.manual) return;
      // Drop the bloom, then resolution, then shadows, if the machine can't hold the pace: feel dies at 30.
      if (raw < 1 && !document.hidden) { slow = damp(slow, raw > 1 / 45 ? 1 : 0, 0.6, Math.min(raw, 0.25)); if (slow > 0.7 && !this.opts.fixedQuality) { slow = 0; if (this.post.on) this.post.on = false; else if (this.ratio > 0.8) { this.ratio = Math.max(0.75, this.ratio * 0.75); this.resize(); } else if (this.sun.castShadow) this.sun.castShadow = false; } }
      this.frame(Math.min(raw, 0.1));
    };
    requestAnimationFrame(frame);
  }
  /** Advance and draw. Tests call this directly with `manual` set. */
  frame(dt) {
    this.input.poll(dt, this.state === 'drive'); if (this.choosing) { this.show(dt); return; } const running = !this.held, drive = this.state === 'drive'; let inp = IDLE;
    if (running) {
      this.time += dt; this.acc += dt;
      while (this.acc >= DT) {
        this.acc -= DT; inp = this.idle || (drive && this.opts.bot) ? this.bot.read() : drive ? this.input.read() : IDLE;
        const c = this.sim.car; const q = this.prev ||= {}; q.x = c.x; q.y = c.y; q.z = c.z; q.yaw = c.yaw;
        for (const e of this.sim.step(inp)) this.event(e);
        if (inp.hop && !c.grounded) this.input.hopFor = 0;
      }
    }
    if (running) this.quips.update(this.time); this.draw(running ? dt : 0, inp);
  }

  /** The driver and garage screens. The street waits, undrawn. */
  show(dt) {
    this.time += dt; const w = innerWidth, h = innerHeight, narrow = w <= 700, m = $('#menu > section')?.getBoundingClientRect(); this.showroom.update(dt, this.cab, { width: w, height: h, left: narrow ? 0 : m?.right || 0, below: narrow ? h - (m?.top || h) : 0 });
    this.cabin.update(dt, PARKED, this.time); this.audio.update(PARKED, IDLE, false, false, dt); this.post.render(this.showroom.scene, this.showroom.cam);
  }

  event(e) {
    const { hud, audio, sim, fx } = this, on = this.state === 'drive', { car, shift } = sim;
    if (e.type === 'wall') { fx.burst(e.x, car.y + 0.6, e.z, 10, { life: 0.4, size: 0.14, grow: 0, r: 1, g: 0.8, b: 0.3, a: 1, fall: 14 }, 9); if (on) { this.chase.kick(clamp(e.power / 40, 0, 0.8)); if (this.time - (this.crashAt || 0) > 0.2) this.knock(e.power, HARD.wall); this.crashAt = this.time; this.input.rumble(clamp(e.power / 40, 0, 1)); } }
    else if (e.type === 'hit') { fx.burst(e.x, car.y + 0.8, e.z, 14, { life: 0.5, size: 0.16, grow: 0, r: 1, g: 0.75, b: 0.25, a: 1, fall: 14 }, 11); if (on) { this.chase.kick(clamp(e.power / 45, 0.1, 0.7)); this.knock(e.power, HARD.hit); this.input.rumble(0.6); if (e.power > 6 && Math.random() < 0.6) this.honk(e.car, 0.35); } }
    else if (e.type === 'land') { this.lean.squash = Math.min(0.25, e.impact * 0.02); if (e.air > 0.3) { fx.burst(car.x, car.y + 0.2, car.z, 8, { life: 0.5, size: 0.9, r: 0.85, g: 0.8, b: 0.72, a: 0.4 }, 5); if (on) { audio.play('land', clamp(e.impact / 20, 0.2, 1)); this.input.rumble(clamp(e.impact / 40, 0, 0.7), 0.6); this.chase.kick(clamp(e.impact / 60, 0, 0.35)); } } }
    else if (e.type === 'splash') { fx.burst(e.x, e.y + 0.3, e.z, 40, { life: 0.9, size: 0.5, grow: 1.4, r: 0.8, g: 0.93, b: 1, a: 0.75, fall: 16 }, 13); if (on) { hud.call('SPLASH!', 'fishing you out', 'lost'); audio.play('land', 1, { rate: 0.6 }); this.chase.kick(0.6); this.input.rumble(1, 0.8); } }
    else if (e.type === 'pit' && on) { hud.call('IN THE PIT', 'follow the ramp out', 'lost'); this.chase.kick(0.5); this.input.rumble(0.8, 0.8); }
    else if (e.type === 'rescued') this.chase.reset();
    if (!on) return;
    if (e.type === 'hop' || e.type === 'boost') audio.play(e.type);
    else if (e.type === 'honk' || e.type === 'bell') this.honk(e.car);
    else if (e.type === 'near') { audio.play('near-miss', 1, this.where(e.car)); if (!e.over) this.honk(e.car, 0.15); this.cabin.jolt('fear', 0.5); if (this.quips.near(this.time)) this.yelled = this.time; }
    else if (e.type === 'boarding') { audio.ready(e.fare.stops.map((o) => o.rider)); const { rider } = e.fare; audio.say(rider, 'pickup'); if (rider.voice?.pickup) hud.say(rider.name, rider.voice.pickup); }
    else if (e.type === 'stunt') { hud.call(e.label, e.cents ? `+${cash(e.cents)}${e.aboard > 1 ? ` for ${e.aboard} riders` : ''}` : '+boost', e.kind); if (e.cents) { audio.combo(e.combo); audio.play('tip'); } this.cabin.jolt('joy', 0.8); }
    else if (e.type === 'comboLost' && e.combo > 1) { hud.call('COMBO LOST', `×${e.combo}`, 'lost'); audio.play('combo-lost'); }
    else if (e.type === 'say') { if (e.key === 'stunt' && this.yelled === this.time) return; const tip = e.key === 'delivery' && this.tipped && e.who.voice?.tipThanks; hud.say(e.name, tip || e.text); const moment = { stunt: 'thrilled', collision: 'scared', timeout: 'timeout', delivery: tip ? 'tip' : 'delivery' }[e.key]; if (moment) audio.say(e.who, moment); }
    else if (e.type === 'pickup') { audio.play('pickup'); this.input.pattern('pickup'); if (e.addSeconds) hud.extra(e.addSeconds, 'PICKUP'); this.tipped = false; this.quips.aboard(this.time); if (e.addSeconds) hud.bannerShow(`+${e.addSeconds}s`, e.fare.size > 1 ? `time to make all ${e.fare.size} stops` : 'time to make it', 'time'); else if (e.fare.size > 1) hud.bannerShow(`GROUP OF ${e.fare.size}`, `${e.fare.size} stops. Paid at the last one.`, 'leg'); }
    else if (e.type === 'dropoff') { hud.bannerShow(`STOP ${e.stop} OF ${e.fare.size}`, `${e.rider.name} is out. Next: ${e.fare.goal.name}`, 'leg'); audio.play('dropoff'); this.input.pattern('pickup'); this.actors.dropOff(e.rider, true, 0); this.welcome(e); }
    else if (e.type === 'bail') { this.quips.alone(); hud.bannerShow('NO FARE', e.fare.size > 1 ? `${e.fare.name} walked out. The whole fare is gone.` : `${e.fare.rider.name} walked out`, 'bad'); audio.play('timeout'); this.input.rumble(0.5, 1.4); for (let k = 0; k < e.aboard; k++) this.actors.dropOff(e.fare.stops[e.fare.leg + k].rider, false, k); }
    else if (e.type === 'delivered') { this.quips.alone(); tallyUp(this.tally, e); hud.bannerShow(`${e.rating.toUpperCase()}${e.addSeconds ? ` +${e.addSeconds}s` : ''}`, `${cash(e.payoutCents)} banked: ${dollars(e.baseCents)} fare${e.tipsCents ? `, ${cash(e.tipsCents)} tips` : ''}, ${cash(e.bonusCents)} time bonus`, e.rating.toLowerCase()); if (e.addSeconds) hud.extra(e.addSeconds, e.rating.toUpperCase()); this.tipped = e.tipsCents > 0; audio.play('delivery'); this.input.pattern('delivery'); this.actors.dropOff(e.rider, e.rating !== 'Slow', 0); this.welcome(e); }
    else if (e.type === 'over') { this.state = 'over'; this.overAt = this.time; this.unfinished = e.unfinished; this.signOff = this.quips.over(this.time); this.report = this.career.record({ earningsCents: shift.total, deliveries: shift.delivered }); audio.play(this.report.promoted ? 'rank-up' : 'shift-over'); this.menu(true); }
  }
  /** A scrape or a crash, by how hard, which is also what decides the combo. */
  knock(power, hard) { const big = power >= hard; this.audio.play(big ? 'crash' : 'bump', clamp(power / 26, 0.25, 1)); if (big) this.cabin.jolt('fear', 1); }
  /** Where another car is, to the ear: which side of the picture, and how far. */
  where(c) { const e = this.chase.cam.matrixWorld.elements, dx = c.x - e[12], dz = c.z - e[14], d = Math.hypot(dx, dz) || 1; return { pan: ((dx * e[0] + dz * e[2]) / d) * 0.8, far: clamp((d - 8) / 70, 0, 0.95) }; }
  /** @param after seconds: people take a moment to reach for the horn */
  honk(c, after = 0) { if (this.time < (this.honkAt || 0)) return; if (c.track) { this.honkAt = this.time + 0.9; this.audio.play('cable-bell', 1, this.where(c)); return; } this.honkAt = this.time + 1.1; setTimeout(() => { if (this.state === 'drive') this.audio.play(c.id % 3 ? 'horn-1' : 'horn-2', 1, { ...this.where(c), rate: 0.88 + (c.id % 7) * 0.04 }); }, after * 1000); }

  draw(dt, inp) {
    const { sim, city, fx, cab } = this, { car, shift } = sim, a = clamp(this.acc / DT, 0, 1), q = this.prev || car, p = this.pose, near = Math.hypot(q.x - car.x, q.z - car.z) < 4, drive = this.state === 'drive';
    p.x = near ? q.x + (car.x - q.x) * a : car.x; p.y = near ? q.y + (car.y - q.y) * a : car.y; p.z = near ? q.z + (car.z - q.z) * a : car.z; p.yaw = near ? q.yaw + wrap(car.yaw - q.yaw) * a : car.yaw;
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), L = this.lean;
    if (cab) {
      stepLean(L, car, city, p, dt);
      cab.group.position.set(p.x, p.y, p.z); cab.group.rotation.set(-L.slope, p.yaw, L.bank, 'YXZ');
      cab.body.rotation.set(L.pitch, 0, L.roll); cab.body.position.y = -L.squash; cab.body.scale.y = 1 - L.squash * 0.35;
      this.spin = (this.spin || 0) + (car.forward * dt) / 0.37; cab.wheels.forEach((w, i) => { w.rotation.y = i < 2 ? -car.steer * 0.5 + (car.drifting ? car.slip * 0.4 : 0) : 0; w.spin.rotation.x = (this.spin * 0.37) / (w.radius || 0.37); w.position.y = w.radius - (car.grounded ? 0 : 0.12); });
      cab.brakes.forEach((b) => { const on = drive && car.braking; b.visible = on || !!this.night; b.material.opacity = on ? 0.8 : 0.28; }); cab.eyes.forEach((m) => { m.visible = !!this.night; });
      cab.flames.forEach((f) => { f.visible = car.boosting; f.scale.set(1, 1, 0.8 + Math.random() * 0.7); });
    }
    const slide = car.grounded && car.speed > 8 && (Math.abs(car.slip) > 0.2 || (car.braking && car.speed > 16));
    [-0.85, 0.85].forEach((o, i) => {
      const x = p.x - s * 1.4 - c * o, z = p.z - c * 1.4 + s * o; fx.mark(i, slide && dt ? { x, y: p.y, z } : null);
      if (slide && dt && Math.random() < dt * 40) fx.emit({ x, y: p.y + 0.25, z, vx: car.vx * 0.15, vz: car.vz * 0.15, vy: 0.9, life: 0.7, size: 0.5, grow: 2.6, r: 0.93, g: 0.93, b: 0.95, a: 0.2 });
    });
    if (this.cityView.rain && dt && car.grounded && car.speed > 11) for (const o of [-0.8, 0.8]) for (let n = dt * Math.min(car.speed, 45) * 5; Math.random() < n; n--) {   // water off the back tyres, spread over the ground covered since the last frame
      const back = 1.7 + Math.random() * car.speed * dt, out = o * (0.85 + Math.random() * 0.3), r = () => (Math.random() - 0.5) * 3;
      fx.emit({ x: p.x - s * back - c * out, y: p.y + 0.12, z: p.z - c * back + s * out, vx: car.vx * 0.5 + r(), vz: car.vz * 0.5 + r(), vy: 1 + Math.random() * 2.6, fall: 9, life: 0.2 + Math.random() * 0.2, size: 0.1 + Math.random() * 0.14, grow: 1.4, r: 0.72, g: 0.82, b: 0.95, a: 0.055 });
    }
    this.orbit = this.state === 'title' ? Math.sin(this.time * 0.17) * 0.9 : 0;
    this.chase.update(p, car, city, dt || 1e-4, this.orbit);
    // Keep the cab clear of the panel beside it.
    const cam = this.chase.cam, w = innerWidth, h = innerHeight, side = this.idle && w > 900 ? 0.22 : 0;
    if (side) cam.setViewOffset(w, h, -w * side, 0, w, h); else if (cam.view?.enabled) cam.clearViewOffset();
    const light = this.sun, gx = Math.round(p.x / 4) * 4, gz = Math.round(p.z / 4) * 4;
    light.target.position.set(gx + s * 30, p.y, gz + c * 30); light.position.copy(light.target.position).add(this.sunFrom);
    if (this.night) {
      const { beam, near } = this.night; beam.position.set(p.x - s * 1, p.y + 4.6, p.z - c * 1); beam.target.position.set(p.x + s * 19, p.y, p.z + c * 19);   // higher than real lamps, or the road would only catch a graze

      this.cityView.light.read(p.x, p.z, GLOW); const k = Math.max(GLOW.r, GLOW.g, GLOW.b, 0.01); near.color.copy(GLOW).multiplyScalar(1 / k); near.intensity = damp(near.intensity, 5 + Math.min(k, 2) * 9, 6, dt); near.position.set(p.x - s * 1.5, p.y + 4.2, p.z - c * 1.5);
    }
    this.cabin.update(dt, car, this.time); this.actors.update(a, dt, this.time, cam); this.arrow.update(cam, p, this.idle ? null : shift.target, dt, this.time);
    fx.update(dt, clamp((car.speed - 40) / 16, 0, 1), this.renderer.domElement.height); this.cityView.update(sim, cam);
    if (!this.idle) this.hud.update(sim, Math.atan2(-cam.matrixWorld.elements[8], -cam.matrixWorld.elements[10]));
    const tick = Math.ceil(shift.clock); if (this.state === 'drive' && tick < 10 && tick < this.lastTick) this.audio.play('tick'); this.lastTick = tick;
    this.audio.update(car, inp, drive, this.held, dt); if (drive && dt) this.input.purr(car.drifting && car.grounded ? clamp(Math.abs(car.slip), 0, 0.8) : 0, dt); this.post.render(this.scene, cam);
  }
}
const SUN = new THREE.Vector3(95, 150, 70), GLOW = new THREE.Color();
