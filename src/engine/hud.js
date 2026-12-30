// Everything drawn over the game: clocks, fare card, meter, boost, combo, call-outs.
import { colorOf, iconOf, isKind } from './landmarkKinds.js';
import { cash, dollars } from './money.js';

export class Hud {
  constructor(root, content) {
    this.root = root; this.c = content; this.guide = content.city.arrow?.color || '#25e07a'; root.innerHTML = `
      <div class="clock"><em>SHIFT</em><b data-e="clock"></b><i data-e="bonus"><b></b><span></span></i></div>
      <div class="card" data-e="card"><div class="cardhead"><svg viewBox="-12 -12 24 24" data-e="dir" aria-hidden="true"><path d="M0-10 8 6 0 2-8 6z"/></svg><div><em data-e="cardLabel"></em><b data-e="cardName"></b></div><strong data-e="dist"></strong></div>
        <div class="mark off" data-e="mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path data-e="markIcon" fill-rule="evenodd"/></svg><span data-e="markText"></span></div>
        <div class="ride" data-e="ride"><b data-e="price"></b><span class="pips" data-e="pips"></span><span data-e="then"></span></div>
        <div class="timer" data-e="timer"><i data-e="timerBar"></i><em data-e="worth"></em><span data-e="timerText"></span></div></div>
      <div class="meter"><div class="total"><em>EARNED</em><b data-e="total"></b></div><div class="current" data-e="current"><em>ON THE METER</em><b data-e="fare"></b><span data-e="tips"></span></div></div>
      <div class="drive"><div class="combo" data-e="combo"><b data-e="comboN"></b><em>COMBO</em></div><div class="speed"><b data-e="speed"></b><em>MPH</em></div><div class="boost" data-e="boost"><i data-e="boostBar"></i><span>BOOST</span></div></div>
      <div class="reach" data-e="reach"></div>
      <div class="calls" data-e="calls" aria-live="polite"></div><div class="say" data-e="say"></div><div class="banner" data-e="banner"></div>`;
    this.e = Object.fromEntries([...root.querySelectorAll('[data-e]')].map((n) => [n.dataset.e, n])); this.cache = {};
    // The passenger timer shows where Speedy and Normal end.
    const marks = content.rules.ratings.filter((r) => r.fraction > 0 && r.fraction < 1); for (const m of marks) { const t = document.createElement('u'); t.style.left = `${m.fraction * 100}%`; this.e.timer.append(t); }
    this.ratings = content.rules.ratings; this.speedy = marks[0]?.fraction ?? 0.45; this.normal = marks[1]?.fraction ?? 0.2;
  }
  set(k, v) { if (this.cache[k] !== v) { this.cache[k] = v; this.e[k].textContent = v; } }
  show(k, on) { const c = `${k}?`; if (this.cache[c] !== on) { this.cache[c] = on; this.e[k].classList.toggle('off', !on); } }

  update(sim, cam) {
    const { car, shift } = sim, { fare } = shift, near = fare || shift.boarding ? null : shift.nearest(car), t = shift.clock;
    this.set('clock', Number.isFinite(t) ? (t < 10 ? t.toFixed(1) : Math.ceil(t).toString()) : 'FREE'); this.root.classList.toggle('low', t < 10); this.root.classList.toggle('free', !Number.isFinite(t));
    const goal = fare?.goal || near?.fare, a = goal ? Math.atan2(goal.x - car.x, goal.z - car.z) - cam : 0;
    this.show('card', !!goal || !!shift.boarding);
    if (goal) { this.e.dir.style.transform = `rotate(${-a}rad)`; this.set('dist', `${Math.round(Math.hypot(goal.x - car.x, goal.z - car.z))} m`); }
    else this.set('dist', '');
    this.set('cardLabel', fare ? `TAKE ${fare.rider.name.toUpperCase()} TO` : near?.fare.size > 1 ? `NEAREST: GROUP OF ${near.fare.size}` : shift.boarding ? 'GETTING IN' : 'NEAREST FARE'); this.set('cardName', fare ? fare.goal.name : shift.boarding ? shift.boarding.fare.name : near ? near.fare.name : '');
    const shown = fare || shift.boarding?.fare || near?.fare; this.show('ride', !!shown);
    // A chip in the landmark's own colour, with its outline: the same shape that stands on the skyline.
    const mark = shown && isKind(shown.goal.landmark) ? shown.goal : null; this.show('mark', !!mark); if (mark && this.marked !== mark.landmark) { this.marked = mark.landmark; this.e.markIcon.setAttribute('d', iconOf(mark.landmark)); this.e.mark.style.setProperty('--m', colorOf(mark.landmark)); } if (mark) this.set('markText', fare ? 'LANDMARK' : mark.name.toUpperCase());
    this.e.card.style.setProperty('--c', fare ? this.guide : shown ? shown.tier.color : '#fff');
    if (shown) {
      this.e.ride.style.setProperty('--k', shown.tier.color); this.set('price', dollars(shown.quote.baseCents)); this.pips(shown);
      const later = shown.stops[shown.leg + 1]?.goal.name;
      this.set('then', fare ? (later ? `then ${later}` : fare.size > 1 ? 'Last stop: pays the lot' : '') : shown.size > 1 ? 'Paid at the last stop' : mark ? '' : `to ${shown.goal.name}`);
    }
    // Over the arrow, where the eyes already are. Inside the zone it takes the arrow's place.
    const d = fare ? Math.hypot(goal.x - car.x, goal.z - car.z) : 0, here = !!fare && d < goal.radius;
    this.show('reach', !!fare); if (fare) { this.set('reach', here ? 'STOP HERE' : `${Math.round(d)} m`); this.e.reach.classList.toggle('here', here); }
    const timed = !!fare && Number.isFinite(shift.left); this.show('timer', timed);
    if (timed) { const f = shift.left / fare.quote.seconds; this.e.timerBar.style.transform = `scaleX(${Math.max(0, f)})`; this.e.timer.style.setProperty('--t', f >= this.speedy ? '#25e07a' : f >= this.normal ? '#ffc928' : '#ff4b3e'); this.set('timerText', shift.left.toFixed(1)); this.set('worth', this.worth(f)); }
    this.money('total', shift.total); this.show('current', !!fare); if (fare) { this.money('fare', fare.quote.baseCents); this.money('tips', shift.chain.tipsCents, '+ ', ' tips'); }
    this.set('speed', String(Math.round(car.speed * 2.237))); this.e.boostBar.style.transform = `scaleX(${car.boost})`; this.e.boost.classList.toggle('lit', car.boosting);
    this.show('combo', shift.chain.combo > 1); this.set('comboN', `×${shift.chain.combo}`);
  }
  /** What stopping now would be called and put on the shift clock. */
  worth(f) { const r = this.ratings.find((o) => f >= o.fraction) || this.ratings.at(-1), s = r.addSeconds; return `${r.rating.toUpperCase()} ${s ? `+${s}s` : 'no time'}`; }
  /** Money is slow to format, so only when it changes. */
  money(k, cents, before = '', after = '') { const was = this.cache.cents ||= {}; if (was[k] === cents) return; was[k] = cents; this.set(k, before + cash(cents) + after); }
  /** One dot per stop of a group: done, current, to come. */
  pips(f) { const k = f.size > 1 ? `${f.size}/${f.leg}` : ''; if (this.cache.pipKey === k) return; this.cache.pipKey = k; this.e.pips.innerHTML = k ? f.stops.map((_, i) => `<i class="${i < f.leg ? 'done' : i === f.leg ? 'now' : ''}"></i>`).join('') : ''; }
  call(text, sub = '', cls = '') { const n = document.createElement('div'); n.className = `call ${cls}`; n.innerHTML = '<b></b><span></span>'; n.firstChild.textContent = text; n.lastChild.textContent = sub; this.e.calls.prepend(n); while (this.e.calls.children.length > 3) this.e.calls.lastChild.remove(); setTimeout(() => n.remove(), 1300); }
  say(name, text) { this.e.say.innerHTML = '<b></b><span></span>'; this.e.say.firstChild.textContent = name; this.e.say.lastChild.textContent = text; this.e.say.classList.add('on'); clearTimeout(this.sayT); this.sayT = setTimeout(() => this.e.say.classList.remove('on'), 2600); }
  bannerShow(title, lines, cls) { const b = this.e.banner; b.className = `banner on ${cls}`; b.innerHTML = '<b></b><span></span>'; b.firstChild.textContent = title; b.lastChild.textContent = lines; clearTimeout(this.banT); this.banT = setTimeout(() => { b.className = 'banner'; }, 2100); }
  /** Seconds put on the shift clock, beside it, and what for. */
  extra(s, why = '') { const [n, w] = this.e.bonus.children; n.textContent = `+${s}s`; w.textContent = why; this.e.bonus.classList.remove('pop'); void this.e.bonus.offsetWidth; this.e.bonus.classList.add('pop'); }
}
