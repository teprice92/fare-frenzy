// Keyboard, gamepad and on-screen controls. One button per action, all plain holds or taps: there are no gear flicks or button sequences.
import { clamp } from './util.js';

const KEYS = { gas: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], boost: ['ShiftLeft', 'ShiftRight'], drift: ['Space'], hop: ['KeyE', 'KeyJ'] };
const TAPS = { KeyR: 'reset', Escape: 'pause', KeyP: 'pause', KeyM: 'mute', Enter: 'ok', NumpadEnter: 'ok', KeyF: 'fullscreen' };
const MOVE = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
const USED = new Set([...Object.values(KEYS).flat(), ...Object.keys(MOVE)]);
const dz = (v) => (Math.abs(v) < 0.13 ? 0 : (v - Math.sign(v) * 0.13) / 0.87);

export class Input {
  /** @param onTap gets reset, pause, mute, ok, fullscreen, up, down, left, right, blur */
  constructor(onTap, touchRoot) {
    this.down = new Set(); this.onTap = onTap; this.hopFor = 0; this.pad = {}; this.touch = { steer: 0 }; this.root = touchRoot;
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (USED.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code); if (KEYS.hop.includes(e.code)) this.hopFor = 0.14;
      if (TAPS[e.code]) onTap(TAPS[e.code], e); if (MOVE[e.code]) onTap(MOVE[e.code], e);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => { this.down.clear(); onTap('blur'); });
    this.buildTouch();
  }

  buildTouch() {
    this.offered = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
    if (!this.offered) return;
    this.root.innerHTML = '<div class="stick"><i></i></div><div class="pads"><button data-k="hop">HOP</button><button data-k="boost">BOOST</button><button data-k="drift">DRIFT</button><button data-k="brake">BRAKE</button><button data-k="gas">GAS</button></div><button class="tpause" aria-label="Pause">II</button>';
    const stick = this.root.querySelector('.stick'), knob = stick.firstChild; let id = null, x0 = 0;
    const move = (e) => { if (e.pointerId !== id) return; const v = clamp((e.clientX - x0) / 62, -1, 1); this.touch.steer = v; knob.style.transform = `translate(${v * 52}px)`; };
    stick.addEventListener('pointerdown', (e) => { id = e.pointerId; x0 = e.clientX; stick.setPointerCapture(id); const r = stick.getBoundingClientRect(); knob.style.left = `${x0 - r.left}px`; });
    stick.addEventListener('pointermove', move);
    const end = (e) => { if (e.pointerId === id) { id = null; this.touch.steer = 0; knob.style.transform = ''; knob.style.left = ''; } }; stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    // Every finger counts for whichever button is under it, so a thumb can roll from GAS to BOOST.
    const pads = this.root.querySelector('.pads'), held = new Map();
    const sync = () => { for (const b of pads.children) { const on = [...held.values()].includes(b.dataset.k); b.classList.toggle('on', on); this.touch[b.dataset.k] = on; } };
    const at = (e) => { const k = document.elementFromPoint(e.clientX, e.clientY)?.dataset?.k; if (k && k !== held.get(e.pointerId)) { if (k === 'hop') this.hopFor = 0.14; held.set(e.pointerId, k); sync(); } };
    pads.addEventListener('pointerdown', (e) => { if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId); at(e); });
    addEventListener('pointermove', (e) => { if (held.has(e.pointerId)) at(e); });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (held.delete(e.pointerId)) sync(); });
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.root.querySelector('.tpause').addEventListener('click', () => this.onTap('pause'));
  }

  /** Call once a frame: gamepad taps for menus, and ageing of a buffered hop. */
  poll(dt) {
    this.hopFor = Math.max(0, this.hopFor - dt);
    const p = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected && g.buttons.length > 9); this.gp = p; if (!p) return;
    const b = (i) => !!p.buttons[i]?.pressed, y = p.axes[1] || 0, x = p.axes[0] || 0;
    const now = { ok: b(0), pause: b(9), reset: b(8), hop: b(0) || b(4), up: b(12) || y < -0.6, down: b(13) || y > 0.6, left: b(14) || x < -0.6, right: b(15) || x > 0.6 };
    for (const k in now) if (now[k] && !this.pad[k]) { if (k === 'hop') this.hopFor = 0.14; else this.onTap(k, 'pad'); }
    this.pad = now;
  }
  read() {
    const on = (k) => KEYS[k].some((c) => this.down.has(c)), t = this.touch, p = this.gp, b = (i) => p?.buttons[i]?.value || 0;
    return {
      throttle: Math.max(on('gas') || t.gas || t.boost ? 1 : 0, b(7)), brake: Math.max(on('brake') || t.brake ? 1 : 0, b(6)),
      steer: clamp((on('right') ? 1 : 0) - (on('left') ? 1 : 0) + t.steer + (p ? dz(p.axes[0] || 0) + b(15) - b(14) : 0), -1, 1),
      boost: on('boost') || !!t.boost || b(2) > 0.5 || b(5) > 0.5, handbrake: on('drift') || !!t.drift || b(1) > 0.5, hop: this.hopFor > 0,
    };
  }
  rumble(k) { this.gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 80 + 140 * k, strongMagnitude: k, weakMagnitude: k * 0.6 })?.catch?.(() => {}); }
}
