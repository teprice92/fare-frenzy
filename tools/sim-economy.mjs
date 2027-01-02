// How long a shift lasts and who earns what, without a screen: seeded shifts on every map with drivers of four skills.
//   node tools/sim-economy.mjs [--seeds 5] [--cap 600] [--root .] [--json out.json] [--clock 60] [--map sanFrancisco]
// --root points at another checkout, to compare versions. A shift still running at the cap is stopped and counted as "capped".
// --clock starts the shift with other than the rules' seconds. The routes driven don't depend on the clock, so one long run (--clock 9999 --json) can be replayed against any set of numbers.
// The drivers are the game's own bot held back in ways people are: slower, later to react, now and then missing a corner. They are models, not measurements of people.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** cap: top speed, m/s. react: seconds lost reading the arrow after each pickup and drop-off. slip: missed corners a minute. */
export const SKILLS = {
  expert: { cap: 99, react: 0, slip: 0, boost: true },
  good: { cap: 36, react: 0.5, slip: 0.7, boost: true },
  average: { cap: 27, react: 1, slip: 2, boost: false },
  beginner: { cap: 20, react: 1.8, slip: 3.5, boost: false },
};
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };

/** The bot with a person's limits. */
export function driver(bot, sim, skill, random, DT) {
  let wait = 0, miss = 0, was = null;
  return () => {
    const out = bot.read(), { car, shift } = sim;
    if (shift.fare !== was) { was = shift.fare; wait = skill.react; }
    if ((wait -= DT) > 0) return { ...out, throttle: 0, steer: 0, boost: false, brake: 0 };
    if (miss <= 0 && random() < (skill.slip / 60) * DT) miss = 0.9;
    if ((miss -= DT) > 0) return { ...out, steer: 0, brake: 0, boost: false };
    if (!skill.boost) out.boost = false;
    if (car.speed > skill.cap) { out.throttle = 0; out.boost = false; }
    return out;
  };
}

async function work({ root, jobs, cap, clock }) {
  const at = (p) => import(pathToFileURL(resolve(root, p)).href);
  const [{ loadMaps }, { Sim, DT }, { Bot }, { City }, { rng }] = await Promise.all(['content', 'sim', 'bot', 'city', 'util'].map((n) => at(`src/engine/${n}.js`)));
  const maps = await loadMaps(), cities = new Map();
  for (const { map, skill, seed } of jobs) {
    const content = maps[map]; if (!cities.has(content.id)) cities.set(content.id, new City(content.city));
    const sim = new Sim(content, { seed, clock, city: cities.get(content.id) }), bot = new Bot(sim), read = driver(bot, sim, SKILLS[skill], rng(seed + 99), DT), fares = []; let cur = null, empty = 0;
    while (!sim.shift.over && sim.time < cap) {
      for (const e of sim.step(read())) {
        if (e.type === 'pickup') cur = { tier: e.fare.tier.id, size: e.fare.size, meters: e.fare.quote.meters, quote: e.fare.quote.seconds, pick: e.addSeconds, at: sim.time, empty: sim.time - empty };
        if ((e.type === 'delivered' || e.type === 'bail') && cur) { fares.push({ ...cur, ride: sim.time - cur.at, rating: e.rating || 'Bad', drop: e.addSeconds || 0 }); cur = null; empty = sim.time; }
      }
    }
    parentPort.postMessage({ map: content.id, skill, seed, length: sim.time, capped: !sim.shift.over, delivered: sim.shift.delivered, cents: sim.shift.total, fares });
  }
}

const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), pct = (n, of) => (of ? `${Math.round((100 * n) / of)}%` : '-');
const median = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0, row = (c) => `| ${c.join(' | ')} |`;

export function report(runs) {
  const out = [row(['Driver', 'Shifts', 'Median length', 'Mean length', 'Capped', 'Deliveries', 'Mean pay', 'Speedy', 'Normal', 'Slow', 'Walked out']), row(Array(11).fill('---'))];
  for (const s of Object.keys(SKILLS)) {
    const r = runs.filter((x) => x.skill === s), f = r.flatMap((x) => x.fares), n = (k) => pct(f.filter((x) => x.rating === k).length, f.length); if (!r.length) continue;
    out.push(row([s, r.length, `${median(r.map((x) => x.length)).toFixed(0)} s`, `${mean(r.map((x) => x.length)).toFixed(0)} s`, pct(r.filter((x) => x.capped).length, r.length), mean(r.map((x) => x.delivered)).toFixed(1), `$${(mean(r.map((x) => x.cents)) / 100).toFixed(0)}`, n('Speedy'), n('Normal'), n('Slow'), n('Bad')]));
  }
  out.push('', 'Net = seconds added on pickup and drop-off, less the seconds spent finding and driving the fare.', '', row(['Driver', 'Fare', 'Count', 'Quote', 'Ride', 'Time left', 'Speedy', 'Pickup', 'Drop-off', 'Find', 'Net']), row(Array(11).fill('---')));
  for (const s of ['expert', 'good', 'average']) for (const t of ['red', 'orange', 'yellow', 'light-green', 'green', 'group']) {
    const f = runs.filter((x) => x.skill === s).flatMap((x) => x.fares).filter((x) => (t === 'group' ? x.size > 1 : x.size === 1 && x.tier === t)); if (!f.length) continue;
    const m = (k) => mean(f.map(k)); out.push(row([s, t, f.length, `${m((x) => x.quote).toFixed(1)} s`, `${m((x) => x.ride).toFixed(1)} s`, `${Math.round(100 * m((x) => 1 - x.ride / x.quote))}%`, pct(f.filter((x) => x.rating === 'Speedy').length, f.length), `+${m((x) => x.pick).toFixed(1)}`, `+${m((x) => x.drop).toFixed(1)}`, `${m((x) => x.empty).toFixed(1)} s`, m((x) => x.pick + x.drop - x.ride - x.empty).toFixed(1)]));
  }
  // Pickups tighten as a shift goes on: this is where it turns against each driver.
  const spans = [[1, 3], [4, 6], [7, 9], [10, 13], [14, Infinity]], cell = (l) => (l.length ? `${mean(l.map((x) => x.pick + x.drop - x.ride - x.empty)).toFixed(1)} (${l.length})` : '-');
  out.push('', 'Mean net by how far into the shift, with the number of fares.', '', row(['Driver', ...spans.map(([a, b]) => (b < Infinity ? `Fares ${a} to ${b}` : `${a} on`))]), row(Array(spans.length + 1).fill('---')));
  for (const s of Object.keys(SKILLS)) { const r = runs.filter((x) => x.skill === s); if (r.length) out.push(row([s, ...spans.map(([a, b]) => cell(r.flatMap((x) => x.fares.slice(a - 1, b))))])); }
  return out.join('\n');
}

if (!isMainThread && workerData?.root) await work(workerData);
else if (isMainThread && process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const root = resolve(arg('root', '.')), seeds = +arg('seeds', 5), cap = +arg('cap', 600), clock = +arg('clock', 0) || undefined, n = Math.max(1, availableParallelism() - 1), jobs = [];
  const ids = (await (await import(pathToFileURL(resolve(root, 'src/engine/content.js')).href)).loadMaps()).map((m) => m.id), only = arg('map');
  if (only && !ids.includes(only)) throw new Error(`no map ${only}: ${ids.join(', ')}`);
  for (let map = 0; map < ids.length; map++) if (!only || ids[map] === only) for (const skill of Object.keys(SKILLS)) for (let seed = 1; seed <= seeds; seed++) jobs.push({ map, skill, seed });
  const runs = [], t = Date.now();
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { root, cap, clock, jobs: jobs.filter((_, i) => i % n === k) } }); w.on('message', (r) => runs.push(r)); w.on('error', no); w.on('exit', ok); })));
  runs.sort((a, b) => a.map.localeCompare(b.map) || a.skill.localeCompare(b.skill) || a.seed - b.seed);
  if (arg('json')) writeFileSync(arg('json'), JSON.stringify(runs));
  console.log(report(runs)); console.error(`${runs.length} shifts in ${((Date.now() - t) / 1000).toFixed(0)} s`);
}
