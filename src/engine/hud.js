// Everything drawn over the game: clocks, fare card, meter, boost, combo, call-outs.
const cash = (cents) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export { cash };

export class Hud {
  constructor(root, content) {
    this.root = root; this.c = content; root.innerHTML = `
      <div class="clock"><em>SHIFT</em><b data-e="clock"></b><i data-e="bonus"></i></div>
      <div class="card" data-e="card"><div class="cardhead"><svg viewBox="-12 -12 24 24" data-e="dir" aria-hidden="true"><path d="M0-10 8 6 0 2-8 6z"/></svg><div><em data-e="cardLabel"></em><b data-e="cardName"></b></div><strong data-e="dist"></strong></div>
        <div class="timer" data-e="timer"><i data-e="timerBar"></i><span data-e="timerText"></span></div></div>
      <div class="meter"><div class="total"><em>EARNED</em><b data-e="total"></b></div><div class="current" data-e="current"><em>ON THE METER</em><b data-e="fare"></b><span data-e="tips"></span></div></div>
      <div class="drive"><div class="combo" data-e="combo"><b data-e="comboN"></b><em>COMBO</em></div><div class="speed"><b data-e="speed"></b><em>MPH</em></div><div class="boost" data-e="boost"><i data-e="boostBar"></i><span>BOOST</span></div></div>
      <div class="calls" data-e="calls" aria-live="polite"></div><div class="say" data-e="say"></div><div class="banner" data-e="banner"></div>`;
    this.e = Object.fromEntries([...root.querySelectorAll('[data-e]')].map((n) => [n.dataset.e, n])); this.cache = {};
    // The passenger timer shows where Speedy and Normal end.
    const marks = content.rules.ratings.filter((r) => r.fraction > 0 && r.fraction < 1); for (const m of marks) { const t = document.createElement('u'); t.style.left = `${m.fraction * 100}%`; this.e.timer.append(t); }
    this.speedy = marks[0]?.fraction ?? 0.5; this.normal = marks[1]?.fraction ?? 0.2;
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
    this.set('cardLabel', fare ? `TAKE ${fare.rider.name.toUpperCase()} TO` : shift.boarding ? 'GETTING IN' : 'NEAREST FARE'); this.set('cardName', fare ? fare.goal.name : shift.boarding ? shift.boarding.fare.rider.name : near ? near.fare.rider.name : '');
    this.e.card.style.setProperty('--c', fare ? '#25e07a' : near ? near.fare.tier.color : '#fff');
    const timed = !!fare && Number.isFinite(shift.left); this.show('timer', timed);
    if (timed) { const f = shift.left / fare.quote.seconds; this.e.timerBar.style.transform = `scaleX(${Math.max(0, f)})`; this.e.timer.style.setProperty('--t', f >= this.speedy ? '#25e07a' : f >= this.normal ? '#ffc928' : '#ff4b3e'); this.set('timerText', shift.left.toFixed(1)); }
    this.set('total', cash(shift.total)); this.show('current', !!fare); if (fare) { this.set('fare', cash(fare.quote.baseCents)); this.set('tips', `+ ${cash(shift.chain.tipsCents)} tips`); }
    this.set('speed', String(Math.round(car.speed * 2.237))); this.e.boostBar.style.transform = `scaleX(${car.boost})`; this.e.boost.classList.toggle('lit', car.boosting);
    this.show('combo', shift.chain.combo > 1); this.set('comboN', `×${shift.chain.combo}`);
  }
  call(text, sub = '', cls = '') { const n = document.createElement('div'); n.className = `call ${cls}`; n.innerHTML = '<b></b><span></span>'; n.firstChild.textContent = text; n.lastChild.textContent = sub; this.e.calls.prepend(n); while (this.e.calls.children.length > 3) this.e.calls.lastChild.remove(); setTimeout(() => n.remove(), 1300); }
  say(name, text) { this.e.say.innerHTML = '<b></b><span></span>'; this.e.say.firstChild.textContent = name; this.e.say.lastChild.textContent = text; this.e.say.classList.add('on'); clearTimeout(this.sayT); this.sayT = setTimeout(() => this.e.say.classList.remove('on'), 2600); }
  bannerShow(title, lines, cls) { const b = this.e.banner; b.className = `banner on ${cls}`; b.innerHTML = '<b></b><span></span>'; b.firstChild.textContent = title; b.lastChild.textContent = lines; clearTimeout(this.banT); this.banT = setTimeout(() => { b.className = 'banner'; }, 2100); }
  extra(s) { this.e.bonus.textContent = `+${s}`; this.e.bonus.classList.remove('pop'); void this.e.bonus.offsetWidth; this.e.bonus.classList.add('pop'); }
}
