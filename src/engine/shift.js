// One shift behind the wheel: clocks, waiting fares, tips and pay. Money is integer cents. Fare maths come from the content. No Three.js.
const STOPPED = 2.4, BOARDING = 0.75, DRIFT_EVERY = 0.8;
const RESTOCK = 0.8;                                      // a new set of fares once fewer than this share are left
const REFILL = { 'near-miss': 0.1, drift: 0.09, jump: 0.14, delivery: 0.25 };

export class Shift {
  /** @param free no clocks and endless fares, for practice */
  constructor(content, random, { free = false, clock } = {}) {
    this.c = content; this.random = random; this.free = free; this.events = [];
    this.clock = free ? Infinity : clock || content.rules.startSeconds; this.total = 0; this.delivered = 0; this.lost = 0; this.bestCombo = 0;
    this.fare = null; this.boarding = null; this.over = false; this.chain = { combo: 0, tipsCents: 0 }; this.slide = 0;
    this.refill();
  }
  /** A fresh set of waiting fares. */
  refill() {
    const { c } = this, by = (list, id) => list.find((o) => o.id === id);
    this.waiting = c.generateFares(this.random).map((quote) => {
      const at = by(c.pickups, quote.pickupId), stop = quote.stops[0];
      return { quote, x: at.x, z: at.z, y: at.y, tier: by(c.tiers, quote.tier), rider: by(c.passengers, stop.passengerId), goal: by(c.destinations, stop.destinationId) };
    });
    this.full = this.waiting.length;
  }
  say(who, key) { const line = who.lines?.[key]; if (line) this.events.push({ type: 'say', name: who.name, text: line.replace('{place}', this.fare?.goal.name ?? this.boarding?.fare.goal.name ?? '') }); }

  /** Where the arrow points: the destination, or null while cruising. */
  get target() { return this.fare?.goal || null; }
  nearest(car) { let best = null, d = Infinity; for (const w of this.waiting) { const k = Math.hypot(w.x - car.x, w.z - car.z); if (k < d) { d = k; best = w; } } return best && { fare: best, distance: d }; }

  stunt(kind, car, label) {
    car.boost = Math.min(1, car.boost + REFILL[kind]);
    if (!this.fare) { this.events.push({ type: 'stunt', kind, label, cents: 0, combo: 0 }); return; }
    const before = this.chain.tipsCents; this.chain = this.c.stunt(this.chain, kind);
    this.bestCombo = Math.max(this.bestCombo, this.chain.combo);
    this.events.push({ type: 'stunt', kind, label, cents: this.chain.tipsCents - before, combo: this.chain.combo });
    if (this.chain.combo % 4 === 2) this.say(this.fare.rider, 'stunt');
  }
  crash() {
    if (!this.fare) return;
    if (this.chain.combo > 0) this.events.push({ type: 'comboLost', combo: this.chain.combo });
    this.chain = this.c.stunt(this.chain, 'collision'); this.say(this.fare.rider, 'collision');
  }

  step(car, dt) {
    if (this.over) return;
    this.clock -= dt;
    if (this.clock <= 0) { this.clock = 0; this.over = true; this.boarding = null; this.events.push({ type: 'over', license: this.c.license(this.total), unfinished: !!this.fare }); return; }
    if (car.drifting && Math.abs(car.slip) > 0.28) { this.slide += dt; if (this.slide >= DRIFT_EVERY) { this.slide -= DRIFT_EVERY; this.stunt('drift', car, 'DRIFT'); } }
    else if (!car.drifting) this.slide = 0;

    const stopped = car.grounded && car.speed < STOPPED, inside = (p, r) => Math.hypot(p.x - car.x, p.z - car.z) < r;
    if (this.boarding) {
      this.boarding.t += dt;
      if (this.boarding.t >= BOARDING) {
        this.fare = this.boarding.fare; this.boarding = null; this.left = this.free ? Infinity : this.fare.quote.seconds; this.chain = { combo: 0, tipsCents: 0 };
        this.events.push({ type: 'pickup', fare: this.fare }); this.say(this.fare.rider, 'pickup');
      }
    } else if (this.fare) {
      this.left -= dt;
      if (this.left <= 0) {
        this.lost++; this.events.push({ type: 'bail', fare: this.fare }); this.say(this.fare.rider, 'timeout'); this.clear();
      } else if (stopped && inside(this.fare.goal, this.fare.goal.radius)) this.deliver(car);
    } else if (stopped) {
      const w = this.waiting.find((o) => inside(o, o.tier.radius));
      if (w) { this.waiting.splice(this.waiting.indexOf(w), 1); this.boarding = { fare: w, t: 0, length: BOARDING }; this.events.push({ type: 'boarding', fare: w }); }
    }
  }
  deliver(car) {
    const { fare } = this, { seconds } = fare.quote, tips = this.chain.tipsCents;
    const r = this.c.settle(fare.quote, this.free ? seconds : Math.min(seconds, this.left), tips, this.free);
    this.total += r.payoutCents; this.delivered++; this.clock += r.addSeconds; car.boost = Math.min(1, car.boost + REFILL.delivery);
    this.events.push({ type: 'delivered', fare, ...r, tipsCents: tips, baseCents: fare.quote.baseCents }); this.say(fare.rider, 'delivery'); this.clear();
  }
  /** The cab is empty again. Rings were hidden during the ride, so this is the moment to restock without anyone seeing it. */
  clear() { this.fare = null; this.chain = { combo: 0, tipsCents: 0 }; if (this.waiting.length < this.full * RESTOCK) this.refill(); }
}
