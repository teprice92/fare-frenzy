// Keyboard, gamepad and on-screen controls. One button per action, all plain holds or taps: there are no gear flicks or button sequences.
import { clamp } from './util.js';

const KEYS = { gas: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], boost: ['ShiftLeft', 'ShiftRight'], drift: ['Space'], hop: ['KeyE', 'KeyJ'] };
const TAPS = { KeyR: 'reset', Escape: 'pause', KeyP: 'pause', KeyM: 'mute', Enter: 'ok', NumpadEnter: 'ok', KeyF: 'fullscreen' };
const MOVE = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
const USED = new Set([...Object.values(KEYS).flat(), ...Object.keys(MOVE)]);
const HOP = 0.14;                                         // a tap this long before landing still counts

/** Stick to steering. A dead middle that doesn't jump at its edge, full lock a little before the rim, and finer control near the centre. */
export function curve(v, dead = 0.12, full = 0.95, power = 1.3) { const a = clamp((Math.abs(v) - dead) / (full - dead), 0, 1); return Math.sign(v) * a ** power; }
/** Triggers rest a hair open on worn pads. */
export const trigger = (v) => clamp((v - 0.05) / 0.9, 0, 1);

/** Thumb travel on glass for full lock, in CSS pixels. Past it the centre comes along, so turning back answers at once. */
const REACH = 58;
export function slide(centre, x) { const d = x - centre; return Math.abs(d) > REACH ? x - Math.sign(d) * REACH : centre; }

/** What the hands feel: [strong, weak, milliseconds, pause before]. */
const FEEL = { pickup: [[0.35, 0.6, 70, 0], [0.2, 0.8, 90, 70]], delivery: [[0.7, 0.5, 110, 0], [0.3, 0.8, 80, 80], [0.8, 0.9, 200, 60]] };
const FIRST = 0.38, AGAIN = 0.12;                         // holding a direction in a menu repeats

export class Input {
  /** @param onTap gets reset, pause, back, mute, ok, fullscreen, up, down, left, right, blur */
  constructor(onTap, touchRoot) {
    this.down = new Set(); this.onTap = onTap; this.hopFor = 0; this.pad = {}; this.rest = {}; this.touch = { steer: 0 }; this.root = touchRoot; this.last = 'keys'; this.out = {}; this.hum = 0;
    this.buzz = true; try { this.buzz = localStorage.getItem('ff-rumble') !== '0'; } catch { /* private mode */ }
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (USED.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.last = 'keys'; this.down.add(e.code); if (KEYS.hop.includes(e.code)) this.hopFor = HOP;
      if (TAPS[e.code]) onTap(TAPS[e.code], e); if (MOVE[e.code]) onTap(MOVE[e.code], e);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => { this.release(); onTap('blur'); });
    // A pad that runs flat mid-corner pauses the game instead of driving on.
    addEventListener('gamepaddisconnected', (e) => { if (this.gp?.index === e.gamepad.index) { this.gp = null; if (this.last === 'pad') onTap('blur'); } });
    this.buildTouch();
  }
  /** Let go of everything: the page lost focus or a menu opened, and the key-up may never arrive. */
  release() { this.down.clear(); this.hopFor = 0; this.letGo?.(); }

  buildTouch() {
    this.offered = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
    if (!this.offered) return;
    this.root.innerHTML = '<div class="stick"><b></b><i></i></div><div class="pads"><button data-k="hop">HOP</button><button data-k="boost">BOOST</button><button data-k="drift">DRIFT</button><button data-k="brake">BRAKE</button><button data-k="gas">GAS</button></div><button class="tpause" aria-label="Pause">II</button>';
    const stick = this.root.querySelector('.stick'), [ring, knob] = stick.children; let id = null, centre = 0, left = 0;
    const show = (x) => { ring.style.left = `${centre - left}px`; knob.style.left = `${x - left}px`; }, rest = () => { id = null; this.touch.steer = 0; ring.style.left = knob.style.left = ''; stick.classList.remove('on'); };
    const move = (e) => { if (e.pointerId !== id) return; centre = slide(centre, e.clientX); this.touch.steer = curve((e.clientX - centre) / REACH, 0.05, 0.97, 1.2); show(e.clientX); };
    stick.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; centre = e.clientX; left = stick.getBoundingClientRect().left; this.last = 'touch'; try { stick.setPointerCapture(id); } catch { /* already gone */ } stick.classList.add('on'); show(centre); });
    stick.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(t, (e) => { if (e.pointerId === id) rest(); });
    // Every finger counts for whichever button is under it, so a thumb can roll from GAS to BOOST. Between two buttons the last one holds.
    const pads = this.root.querySelector('.pads'), held = new Map();
    const sync = () => { for (const b of pads.children) { const { k } = b.dataset; let on = false; for (const v of held.values()) on ||= v === k; if (this.touch[k] === on) continue; this.touch[k] = on; b.classList.toggle('on', on); } };
    const at = (e) => { const k = document.elementFromPoint(e.clientX, e.clientY)?.dataset?.k; if (k && k !== held.get(e.pointerId)) { this.last = 'touch'; if (k === 'hop') this.hopFor = HOP; held.set(e.pointerId, k); sync(); } };
    pads.addEventListener('pointerdown', (e) => { if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId); at(e); });
    addEventListener('pointermove', (e) => { if (held.has(e.pointerId)) at(e); });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (held.delete(e.pointerId)) sync(); });
    this.letGo = () => { held.clear(); sync(); rest(); };
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.root.querySelector('.tpause').addEventListener('click', () => this.onTap('pause'));
  }

  /** Call once a frame: gamepad taps for menus, and ageing of a buffered hop. @param driving buttons mean the cab, not the menu */
  poll(dt, driving = false) {
    this.hopFor = Math.max(0, this.hopFor - dt);
    const list = navigator.getGamepads?.(); let p = null; if (list) for (const g of list) if (g?.connected && g.buttons.length > 9 && (!p || g.index === this.gp?.index)) p = g;
    this.gp = p; if (!p) return;
    const b = (i) => !!p.buttons[i]?.pressed, y = p.axes[1] || 0, x = p.axes[0] || 0, was = this.pad, now = this.next ||= {};
    now.ok = b(0); now.back = b(1); now.pause = b(9); now.reset = b(8); now.hop = b(0) || b(4); now.up = b(12) || y < -0.6; now.down = b(13) || y > 0.6; now.left = b(14) || x < -0.6; now.right = b(15) || x > 0.6;
    this.next = was; this.pad = now;                        // before the taps: one of them may start the drive
    for (const k in now) {
      if (!now[k]) { this.rest[k] = FIRST; continue; } this.last = 'pad';
      if (!was[k]) { if (k === 'hop') { if (driving) this.hopFor = HOP; } else if (!driving || (k !== 'ok' && k !== 'back')) this.onTap(k, 'pad'); }   // A starts a shift and hops in it: not both with one press
      else if (!driving && (k === 'up' || k === 'down' || k === 'left' || k === 'right') && (this.rest[k] -= dt) <= 0) { this.rest[k] = AGAIN; this.onTap(k, 'pad'); }
    }
  }
  on(k) { for (const c of KEYS[k]) if (this.down.has(c)) return true; return false; }
  read() {
    const t = this.touch, p = this.gp, b = (i) => p?.buttons[i]?.value || 0, o = this.out;
    // On glass one thumb has all the pedals: BOOST and DRIFT keep the gas on, as holding both keys would.
    o.throttle = Math.max(this.on('gas') || t.gas || t.boost || t.drift ? 1 : 0, trigger(b(7))); o.brake = Math.max(this.on('brake') || t.brake ? 1 : 0, trigger(b(6)));
    o.steer = clamp((this.on('right') ? 1 : 0) - (this.on('left') ? 1 : 0) + t.steer + (p ? curve(p.axes[0] || 0) + b(15) - b(14) : 0), -1, 1);
    o.boost = this.on('boost') || !!t.boost || b(2) > 0.5 || b(5) > 0.5; o.handbrake = this.on('drift') || !!t.drift || b(1) > 0.5; o.hop = this.hopFor > 0; return o;
  }

  // ---- rumble: the pad's motors, or the phone's buzzer for the bigger moments ----
  setBuzz(on) { this.buzz = on; try { localStorage.setItem('ff-rumble', on ? '1' : '0'); } catch { /* private mode */ } }
  shake(strong, weak, ms, wait = 0) { try { this.gp?.vibrationActuator?.playEffect?.('dual-rumble', { startDelay: wait, duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) })?.catch?.(() => {}); } catch { /* no such motor */ } }
  /** @param k 0..1 how hard  @param long stretches it */
  rumble(k, long = 1) { if (!this.buzz) return; this.hum = 0.25; if (this.last === 'pad') this.shake(k, k * 0.6, (80 + 140 * k) * long); else if (this.last === 'touch' && k > 0.3) navigator.vibrate?.(Math.round(18 + 45 * k)); }
  pattern(name) { const f = FEEL[name]; if (!this.buzz || !f) return; this.hum = 0.6; if (this.last === 'touch') { navigator.vibrate?.(f.flatMap(([, , ms, gap], i) => (i ? [gap, ms / 3] : [ms / 3])).map(Math.round)); return; } if (this.last !== 'pad') return; let at = 0; for (const [s, w, ms, gap] of f) { at += gap; setTimeout(() => this.shake(s, w, ms), at); at += ms; } }
  /** A light tremble for as long as the tyres slide. Gives way to anything stronger. */
  purr(k, dt) { this.hum -= dt; if (k < 0.1 || this.hum > 0 || !this.buzz || this.last !== 'pad') return; this.hum = 0.1; this.shake(0, 0.12 + k * 0.22, 120); }
}
