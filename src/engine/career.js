// The driver's career: totals over every finished shift, the license rank they earn, and the paints that rank opens.
// Ranks, paints and copy are content (CONTENT-NOTES.md, v0.5), with a built-in set in defaults.js. No Three.js, no DOM.
import { progression as BUILT_IN } from './defaults.js';

/** Bump the number if the shape changes in a way `clean` can't read. */
export const SAVE_KEY = 'ff-career-1';
/** What a rank can ask for. The names are the same in the rank rows, in the save and here. */
export const STATS = ['shifts', 'earningsCents', 'deliveries'];
/** Id of a cab's own colours, as opposed to a paint from the content. */
export const HOUSE = 'house';
const HEX = /^#[a-f0-9]{6}$/i;
const count = (n) => Number.isSafeInteger(n) && n >= 0;
const need = (ok, what) => { if (!ok) throw new Error(what); };

// ---- content ----
/** What the engine relies on. Content's own validator is stricter; this one also covers content that has none. */
function check({ ranks, paints, copy }) {
  for (const [list, name] of [[ranks, 'licenseRanks'], [paints, 'cabColors']]) {
    need(Array.isArray(list) && list.length && list.every((r) => r && typeof r.id === 'string' && r.id && typeof r.name === 'string' && r.name), `bad ${name}`);
    need(new Set(list.map((r) => r.id)).size === list.length, `${name} repeats an id`);
  }
  need(ranks.every((r, i) => STATS.every((s) => count(r[s]) && (i ? r[s] >= ranks[i - 1][s] : r[s] === 0))), 'rank minimums must start at 0 and never fall');
  need(ranks.every((r) => [r.flavor, r.rankUp].every((t) => typeof t === 'string')), 'a rank has no text');
  need(paints.every((p) => HEX.test(p.color) && ranks.some((r) => r.id === p.rankId)), 'a paint has a bad colour or rank');
  need(paints[0].rankId === ranks[0].id, 'the first paint must come with the first rank');
  need(['nearMiss', 'nextRank', 'maxRank'].every((k) => typeof copy?.[k] === 'string'), 'bad resultsCopy');
}
/** Ranks, paints and copy belong together, so it is all of the content's or all of the built-in set.
 * @param load as in loadMaps(); `null` asks for the built-in set. */
export async function loadProgression(load = () => import('../content/index.js')) {
  if (load) try {
    const m = await load(), p = { ranks: m.licenseRanks, paints: m.cabColors, copy: m.resultsCopy, builtIn: false };
    check(p); m.validateProgression?.(p.ranks, p.paints, p.copy); return p;
  } catch (e) { console.warn(`[fare-frenzy] built-in license ladder used: ${e.message}`); }
  return { ...BUILT_IN, builtIn: true };
}

// ---- one shift ----
/** Adds up the paid fares of a shift for the results screen. The maths is the content's; this only sums what `settle` returned. */
export const newTally = () => ({ fares: 0, tips: 0, time: 0, best: 0, bestFare: '', ratings: {} });
export function tallyUp(t, e) {
  t.fares += e.baseCents; t.tips += e.tipsCents; t.time += e.bonusCents; t.ratings[e.rating] = (t.ratings[e.rating] || 0) + 1;
  if (e.payoutCents > t.best) { t.best = e.payoutCents; t.bestFare = e.fare.name; }
  return t;
}

// ---- the save ----
/** `driver` and `coats` (paint id by driver id) are only there once a driver has been chosen or painted. `paint` is the one-cab choice from before v0.9. */
const fresh = () => ({ shifts: 0, earningsCents: 0, deliveries: 0, bestShiftCents: 0, paint: null });
/** A usable save from anything at all. A bad field costs only itself. */
export function clean(raw) {
  const out = fresh(); if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const k of [...STATS, 'bestShiftCents']) if (count(raw[k])) out[k] = raw[k];
  if (typeof raw.paint === 'string') out.paint = raw.paint; if (typeof raw.driver === 'string') out.driver = raw.driver;
  if (raw.coats && typeof raw.coats === 'object' && !Array.isArray(raw.coats)) out.coats = Object.fromEntries(Object.entries(raw.coats).filter(([, v]) => typeof v === 'string'));
  return out;
}

export class Career {
  /** @param storage localStorage or alike; null or one that throws keeps the career in memory
   *  @param readOnly start from the save but never write it (test runs)
   *  @param drivers the roster; without one there is a single cab and only `paints` */
  constructor(progression, storage = null, { readOnly = false, drivers = [] } = {}) {
    Object.assign(this, progression); this.drivers = drivers; this.houses = new Map(drivers.map((d) => [d, { id: HOUSE, name: 'House Colors', color: d.cab.primary, rankId: this.ranks[0].id }])); this.storage = storage; this.readOnly = readOnly; this.stats = fresh(); this.stored = true; this.load();
  }
  /** Read again before every change, so a second tab's shifts aren't lost. After a failed write, memory is the better copy. */
  load() {
    if (!this.stored) return;
    let text = null; try { text = this.storage?.getItem(SAVE_KEY) ?? null; } catch { return; }
    if (text === null) return;
    try { this.stats = clean(JSON.parse(text)); } catch {
      console.warn('[fare-frenzy] the saved career could not be read; starting a new one');
      if (!this.readOnly) try { this.storage.setItem(`${SAVE_KEY}-broken`, text); this.storage.removeItem(SAVE_KEY); } catch { /* full or blocked */ }
    }
  }
  save() {
    if (this.readOnly || !this.storage) { this.stored = false; return; }
    try { this.storage.setItem(SAVE_KEY, JSON.stringify(this.stats)); this.stored = true; } catch { this.stored = false; }
  }

  /** The last rank with all of its minimums met. */
  rankFor(stats) { return this.ranks.findLast((r) => STATS.every((s) => stats[s] >= r[s])); }
  get rank() { return this.rankFor(this.stats); }
  after(rank) { return this.ranks[this.ranks.indexOf(rank) + 1] || null; }
  get next() { return this.after(this.rank); }
  rankOf(paint) { return this.ranks.find((r) => r.id === paint.rankId); }
  unlocked(paint) { return this.ranks.indexOf(this.rankOf(paint)) <= this.ranks.indexOf(this.rank); }
  /** Who drives: the saved driver if they are still on the roster, else the first. Null without a roster. */
  get driver() { return this.drivers.find((d) => d.id === this.stats.driver) || this.drivers[0] || null; }
  setDriver(driver) { this.load(); this.stats.driver = driver.id; this.save(); }
  /** What this driver's cab can wear: their own colours first, then the paints licenses open. */
  get wardrobe() { const { driver } = this; return driver ? [this.houses.get(driver), ...this.paints] : this.paints; }
  /** The paint a driver last chose. Someone who painted the only cab there was before v0.9 finds it on the first driver's. */
  coatOf(driver) { const { coats, paint } = this.stats; return !driver ? paint : coats && Object.hasOwn(coats, driver.id) ? coats[driver.id] : driver === this.drivers[0] ? paint : null; }
  /** The paint on the cab: the saved one if it exists and is open, else the first. */
  get paint() { const all = this.wardrobe, id = this.coatOf(this.driver), p = all.find((o) => o.id === id); return p && this.unlocked(p) ? p : all[0]; }
  setPaint(paint) { this.load(); if (!this.unlocked(paint)) return false; const { driver } = this; if (driver) this.stats.coats = { ...this.stats.coats, [driver.id]: paint.id }; else this.stats.paint = paint.id; this.save(); return true; }
  cyclePaint(d) { const open = this.wardrobe.filter((p) => this.unlocked(p)), i = open.indexOf(this.paint); this.setPaint(open[(i + d + open.length) % open.length]); }

  /** How far along the way to the next rank: one entry per stat, or an empty list at the top. `had` is before this shift. */
  progress(before = this.stats) {
    const { next } = this; if (!next) return [];
    return STATS.map((stat) => ({ stat, need: next[stat], have: this.stats[stat], had: Math.min(before[stat], this.stats[stat]), share: next[stat] ? Math.min(1, this.stats[stat] / next[stat]) : 1 }));
  }
  /** Bank a finished shift.
   * @returns what the results screen says about it */
  record({ earningsCents, deliveries }) {
    this.load(); const before = this.stats, was = this.rank, sum = (a, b) => Math.min(Number.MAX_SAFE_INTEGER, a + b);
    this.stats = { ...before, shifts: sum(before.shifts, 1), earningsCents: sum(before.earningsCents, earningsCents), deliveries: sum(before.deliveries, deliveries), bestShiftCents: Math.max(before.bestShiftCents, earningsCents) };
    this.save();
    const { rank, next } = this, promoted = rank !== was, progress = this.progress(before), from = this.ranks.indexOf(was), to = this.ranks.indexOf(rank);
    // One more shift could do it: at most one missing, and most of the rest already there.
    const near = !!next && next.shifts - this.stats.shifts <= 1 && progress.every((p) => p.stat === 'shifts' || p.share >= 0.75);
    return {
      was, rank, next, promoted, progress, near, paints: this.paints.filter((p) => { const at = this.ranks.indexOf(this.rankOf(p)); return at > from && at <= to; }),
      line: next ? this.copy[near ? 'nearMiss' : 'nextRank'].replace('{rank}', next.name) : this.copy.maxRank,
      bestCents: this.stats.bestShiftCents, newBest: before.shifts > 0 && earningsCents > before.bestShiftCents,
    };
  }
}
