// One shift behind the wheel: clocks, waiting fares, tips and pay. Money is integer cents. Fare maths come from the content. No Three.js.
const STOPPED = 2.4, BOARDING = 0.75, DRIFT_EVERY = 0.8;
const RESTOCK = 0.8;                                      // a new set of fares once fewer than this share are left
const REFILL = { 'near-miss': 0.1, drift: 0.09, jump: 0.14, speed: 0, delivery: 0.25, dropoff: 0.12 };   // no speed refill: boosting would feed itself
/** Closing speed, m/s, from which a knock is a crash and costs the combo. Below it is a scrape. 8 is also where a wall ends a drift. */
export const HARD = { hit: 4, wall: 8 };
/** The place to stop: a landmark's own forecourt if it has one, else the middle of the crossing. The fare is priced to the crossing either way. */
const goalOf = (d) => (d?.drop ? { ...d, x: d.drop.x, z: d.drop.z } : d);
const CRASH_GAP = 0.6;                                    // one crash into a wall reports for several steps

/** A waiting fare or the one on board: one to four riders, dropped in order. `leg` is the stop being driven to. */
class Fare {
  constructor(quote, at, tier, stops) { Object.assign(this, { quote, x: at.x, y: at.y, z: at.z, tier, stops, leg: 0 }); }
  get rider() { return this.stops[this.leg].rider; }
  get goal() { return this.stops[this.leg].goal; }
  get size() { return this.stops.length; }
  get aboard() { return this.stops.length - this.leg; }
  get name() { return this.quote.groupName || this.stops[0].rider.name; }
}

export class Shift {
  /** @param free no clocks and endless fares, for practice */
  constructor(content, random, { free = false, clock } = {}) {
    this.c = content; this.random = random; this.free = free; this.events = [];
    this.clock = free ? Infinity : clock || content.rules.startSeconds; this.total = 0; this.delivered = 0; this.lost = 0; this.taken = 0; this.bestCombo = 0;
    this.fare = null; this.boarding = null; this.over = false; this.been = []; this.chain = { combo: 0, tipsCents: 0 }; this.slide = 0; this.fast = 0; this.crashWait = 0;
    this.refill();
  }
  /** A fresh set of waiting fares. */
  refill() {
    const { c } = this, by = (list, id) => list.find((o) => o.id === id);
    this.waiting = c.generateFares(this.random).map((quote) => {
      const stops = quote.stops.map((s) => ({ rider: by(c.passengers, s.passengerId), goal: goalOf(by(c.destinations, s.destinationId)) }));
      return new Fare(quote, by(c.pickups, quote.pickupId) ?? by(c.doors || [], quote.pickupId), by(c.tiers, quote.tier), stops);
    });
    this.full = this.waiting.length;
  }
  /** After a drop-off, while nobody sees the fares. Whoever waited at this very landmark's door has found another cab: a fare without a drive to it makes
   *  shifts 15% longer (tools/sim-economy.mjs). And fares back to where the cab has just been go somewhere else as far away, for the same money and time. */
  freshen() {
    if (!this.c.reroute || !this.been.length) return; const here = this.c.destinations.find((d) => d.id === this.been[0]); this.waiting = this.waiting.filter((w) => w.x !== here.x || w.z !== here.z); const ends = new Map(); for (const w of this.waiting) for (const { goal } of w.stops) ends.set(goal.id, (ends.get(goal.id) ?? 0) + 1);
    for (const w of this.waiting) {
      const [stop] = w.stops; if (w.size > 1 || !this.been.includes(stop.goal.id)) continue; const id = this.c.reroute(w.quote, this.been, ends); if (!id) continue;
      ends.set(id, (ends.get(id) ?? 0) + 1); stop.goal = goalOf(this.c.destinations.find((d) => d.id === id)); w.quote = { ...w.quote, stops: [{ ...w.quote.stops[0], destinationId: id }] };
    }
  }
  say(who, key) { const line = who.lines?.[key]; if (line) this.events.push({ type: 'say', key, who, name: who.name, text: line.replace('{place}', this.fare?.goal.name ?? this.boarding?.fare.goal.name ?? '') }); }

  /** Where the arrow points: the destination, or null while cruising. */
  get target() { return this.fare?.goal || null; }
  nearest(car) { let best = null, d = Infinity; for (const w of this.waiting) { const k = Math.hypot(w.x - car.x, w.z - car.z); if (k < d) { d = k; best = w; } } return best && { fare: best, distance: d }; }

  stunt(kind, car, label) {
    car.boost = Math.min(1, car.boost + REFILL[kind]);
    if (!this.fare) { this.events.push({ type: 'stunt', kind, label, cents: 0, combo: 0 }); return; }
    const before = this.chain.tipsCents; this.chain = this.c.stunt(this.chain, kind, this.fare.aboard);
    this.bestCombo = Math.max(this.bestCombo, this.chain.combo);
    this.events.push({ type: 'stunt', kind, label, cents: this.chain.tipsCents - before, combo: this.chain.combo, aboard: this.fare.aboard });
    if (this.chain.combo % 4 === 2) this.say(this.fare.rider, 'stunt');
  }
  /** A hard collision. The combo goes, the tips already on the meter stay. */
  crash() {
    this.slide = this.fast = 0;
    if (!this.fare || this.crashWait > 0) return;
    this.crashWait = CRASH_GAP;
    if (this.chain.combo > 0) this.events.push({ type: 'comboLost', combo: this.chain.combo });
    this.chain = this.c.stunt(this.chain, 'collision'); this.say(this.fare.rider, 'collision');
  }

  step(car, dt) {
    if (this.over) return;
    this.clock -= dt; this.crashWait -= dt;
    if (this.clock <= 0) { this.clock = 0; this.over = true; this.boarding = null; this.events.push({ type: 'over', license: this.c.license(this.total), unfinished: !!this.fare }); return; }
    if (car.drifting && Math.abs(car.slip) > 0.28) { this.slide += dt; if (this.slide >= DRIFT_EVERY) { this.slide -= DRIFT_EVERY; this.stunt('drift', car, 'DRIFT'); } }
    else if (!car.drifting) this.slide = 0;
    const { speedMps, speedSeconds } = this.c.rules;
    if (this.fare && car.speed >= speedMps) { this.fast += dt; if (this.fast >= speedSeconds) { this.fast -= speedSeconds; this.stunt('speed', car, 'FLAT OUT'); } } else this.fast = 0;

    const stopped = car.grounded && car.speed < STOPPED, inside = (p, r) => Math.hypot(p.x - car.x, p.z - car.z) < r;
    if (this.boarding) {
      this.boarding.t += dt;
      if (this.boarding.t >= BOARDING) {
        this.fare = this.boarding.fare; this.boarding = null; this.left = this.free ? Infinity : this.fare.quote.seconds; this.chain = { combo: 0, tipsCents: 0 }; this.fast = 0;
        const addSeconds = this.free ? 0 : this.c.grant(this.fare.quote, this.taken); this.taken++; this.clock += addSeconds;   // the time the trip needs, once per fare: a group gets its whole route. The riders' own timer is not touched
        this.events.push({ type: 'pickup', fare: this.fare, addSeconds }); this.say(this.fare.rider, 'pickup');
      }
    } else if (this.fare) {
      this.left -= dt;
      if (this.left <= 0) {
        this.lost++; this.events.push({ type: 'bail', fare: this.fare, aboard: this.fare.aboard }); this.say(this.fare.rider, 'timeout'); this.clear();
      } else if (stopped && inside(this.fare.goal, this.fare.goal.radius)) { if (this.fare.aboard > 1) this.dropOff(car); else this.deliver(car); }
    } else if (stopped) {
      const w = this.waiting.find((o) => inside(o, o.tier.radius));
      if (w) { this.waiting.splice(this.waiting.indexOf(w), 1); this.boarding = { fare: w, t: 0, length: BOARDING }; this.events.push({ type: 'boarding', fare: w }); }
    }
  }
  /** One of a group is home. Same clock, same meter, same combo: nothing is paid until the last stop. */
  dropOff(car) {
    const { fare } = this, { rider } = fare; this.say(rider, 'delivery'); fare.leg++; car.boost = Math.min(1, car.boost + REFILL.dropoff);
    this.events.push({ type: 'dropoff', fare, rider, stop: fare.leg });
  }
  deliver(car) {
    const { fare } = this, { seconds } = fare.quote, tips = this.chain.tipsCents;
    const r = this.c.settle(fare.quote, this.free ? seconds : Math.min(seconds, this.left), tips, this.free);
    this.total += r.payoutCents; this.delivered++; this.clock += r.addSeconds; car.boost = Math.min(1, car.boost + REFILL.delivery);
    this.events.push({ type: 'delivered', fare, ...r, tipsCents: tips, baseCents: fare.quote.baseCents, rider: fare.rider }); this.say(fare.rider, 'delivery'); this.clear();
  }
  /** The cab is empty again. Rings were hidden during the ride, so this is the moment to restock without anyone seeing it. */
  clear() { if (this.fare) this.been = [...this.fare.stops.slice(0, this.fare.leg + 1).map((s) => s.goal.id).reverse(), ...this.been].slice(0, 3); this.fare = null; this.chain = { combo: 0, tipsCents: 0 }; if (this.waiting.length < this.full * RESTOCK) this.refill(); this.freshen(); }
}
