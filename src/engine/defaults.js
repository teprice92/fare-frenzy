// Built-in content with the same surface as src/content/index.js (docs/CONTENT.md), used when that is missing or invalid.
const grid = { origin: -500, spacing: 200, width: 32, lanes: 4, columnHeights: [0, 10, 34, 12, 2, 0], rowHeights: [30, 46, 16, 8, 0, 0] };
const point = (c, r) => ({ x: grid.origin + c * grid.spacing, z: grid.origin + r * grid.spacing, y: grid.columnHeights[c] + grid.rowHeights[r] });
const NAMES = ['Summit Lookout', 'Star Dome', 'Tram Depot', 'Mercy Clinic', 'City College', 'Channel Six', 'Courthouse', 'Grand Hotel', 'Union Station', 'Pixel Palace', 'Museum of Odd', 'Mega Mall', 'Slice Bros', 'Wax Attack', 'Firehouse Nine', 'Lefty Field', 'Fish Market', 'Pleasure Pier'];
const destinations = [], pickups = [];
for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
  if ((c + r) % 2) pickups.push({ id: `stop-${c}${r}`, ...point(c, r) });
  else destinations.push({ id: `poi-${c}${r}`, name: NAMES[destinations.length], ...point(c, r), radius: 14 });
}
const city = {
  name: 'Greybox Bay', grid, pickups, destinations, arrow: { style: 'chevron', color: '#ffd21f', asset: null },
  ramps: [{ ...point(3, 3), dx: 0, dz: 1, length: 24, width: 10, rise: 5 }, { ...point(1, 4), dx: 1, dz: 0, length: 20, width: 10, rise: 4 }],
  shortcuts: [{ name: 'Back Lot', from: point(3, 4), to: point(4, 5), width: 16 }],
};
const traffic = { carsPerRoadKm: 4, maxCars: 60, spawnMin: 100, spawnMax: 350, despawn: 420, minGap: 18, intersectionClearance: 24, speedMin: 8, speedMax: 15 };

const tiers = [['red', 0, '#ff4040', 15], ['orange', 400, '#ff9226', 13], ['yellow', 800, '#ffe340', 11], ['light-green', 1200, '#a6ed42', 9], ['green', 1600, '#19cb68', 7]]
  .map(([id, minMeters, color, radius]) => ({ id, minMeters, color, radius }));
const rules = {
  startSeconds: 60, flagCents: 5000, centsPerMeter: 20, boardingAllowance: 6, metersPerSecond: 19, centsPerSecond: 200, speedMps: 30, speedSeconds: 2, travel: { allowance: 1, metersPerSecond: 34, tighten: 0.04, least: 0.5 },
  tips: { speed: 25, jump: 100, drift: 50, 'near-miss': 25 }, comboStep: 0.5,
  ratings: [{ rating: 'Speedy', fraction: 0.45, addSeconds: 5 }, { rating: 'Normal', fraction: 0.2, addSeconds: 2 }, { rating: 'Slow', fraction: 0, addSeconds: 0 }],
  licenses: [[0, 'No License'], [1, 'E'], [100000, 'D'], [200000, 'C'], [300000, 'B'], [400000, 'A'], [500000, 'S'], [1000000, 'Legend'], [2000000, 'Frenzy']],
};
const passengers = [['Dot', 'red'], ['Marcus', 'orange'], ['Juno', 'yellow'], ['Pavel', 'red'], ['Ines', 'orange'], ['Walt', 'yellow'], ['Kiki', 'light-green'], ['Otis', 'red'], ['Bram', 'green']]
  .map(([name, tier]) => ({ id: name.toLowerCase(), name, tier, lines: { pickup: '{place}, please. Quickly!', stunt: 'Do that again!', collision: 'Hey! Careful!', delivery: 'Nice driving.', timeout: 'Forget it, I will walk.' } }));

const roadDistance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
const quote = (meters) => ({ meters, tier: tiers.findLast((t) => meters >= t.minMeters).id, baseCents: rules.flagCents + Math.round(meters * rules.centsPerMeter), seconds: rules.boardingAllowance + Math.ceil(meters / rules.metersPerSecond) });
const grant = ({ meters }, taken = 0) => { const { allowance, metersPerSecond, tighten, least } = rules.travel; return Math.max(1, Math.round((allowance + meters / metersPerSecond) * Math.max(least, 1 - tighten * taken))); };
function stunt({ combo = 0, tipsCents = 0 }, event, aboard = 1) {
  if (event === 'collision') return { combo: 0, tipsCents };
  return { combo: combo + 1, tipsCents: tipsCents + Math.round(rules.tips[event] * (1 + combo * rules.comboStep) * aboard) };
}
function settle({ baseCents, seconds }, remaining, tipsCents = 0, fixed = false) {
  if (remaining <= 0) return { rating: 'Bad', payoutCents: 0, bonusCents: 0, addSeconds: 0 };
  const { rating, addSeconds } = rules.ratings.find((r) => remaining / seconds >= r.fraction), bonusCents = Math.round(remaining * rules.centsPerSecond);
  return { rating, payoutCents: baseCents + tipsCents + bonusCents, bonusCents, addSeconds: fixed ? 0 : addSeconds };
}
const license = (cents) => rules.licenses.findLast(([min]) => cents >= min)[1];
const groups = [['Night Shift', 'stop-10', [['juno', '11'], ['pavel', '22'], ['ines', '33']]], ['Two for the Pier', 'stop-52', [['marcus', '42'], ['bram', '44']]]]
  .map(([name, pickupId, stops]) => ({ name, pickupId, stops: stops.map(([passengerId, at]) => ({ passengerId, destinationId: `poi-${at}` })) }));
function groupFare({ name, pickupId, stops }) {
  let from = pickups.find((p) => p.id === pickupId), meters = 0;
  for (const s of stops) { const to = destinations.find((d) => d.id === s.destinationId); meters += roadDistance(from, to); from = to; }
  return { pickupId, groupName: name, stops, ...quote(meters) };
}
function generateFares(random = Math.random) {
  const free = pickups.filter((p) => !groups.some((g) => g.pickupId === p.id)), fares = groups.map(groupFare), leads = groups.map((g) => g.stops[0].passengerId);
  for (const p of passengers) {
    if (leads.includes(p.id)) continue;
    const all = free.flatMap((a) => destinations.map((b) => ({ pickupId: a.id, stops: [{ passengerId: p.id, destinationId: b.id }], ...quote(roadDistance(a, b)) }))).filter((f) => f.tier === p.tier);
    if (!all.length) continue;
    const fare = all[Math.floor(random() * all.length)];
    free.splice(free.findIndex((a) => a.id === fare.pickupId), 1); fares.push(fare);
  }
  return fares;
}
export default { city, destinations, pickups, passengers, traffic, rules, tiers, groups, quote, grant, stunt, settle, license, generateFares, roadDistance };

/** License ladder for when the content has none (career.js). Same ids and minimums as the content, so a save means the same with either. */
const ranks = [['rookie', 'Trainee', 0, 0, 0], ['curb', 'Cabbie', 1, 5000, 1], ['block', 'Regular', 2, 40000, 4], ['shortcut', 'Old Hand', 4, 120000, 9], ['rush', 'Expert', 7, 250000, 17], ['legend', 'Master Cabbie', 12, 500000, 30]]
  .map(([id, name, shifts, earningsCents, deliveries]) => ({ id, name, shifts, earningsCents, deliveries, flavor: 'Licensed to drive.', rankUp: 'License upgraded!' }));
const paints = [['yellow', 'Yellow', '#ffcc19'], ['aqua', 'Aqua', '#25e5ff'], ['coral', 'Coral', '#ff7558'], ['lime', 'Lime', '#93f53a'], ['pink', 'Pink', '#ff79cf'], ['violet', 'Violet', '#bd9aff']]
  .map(([id, name, color], i) => ({ id, name, color, rankId: ranks[i].id }));
export const progression = { ranks, paints, copy: { nearMiss: 'Nearly there: {rank}.', nextRank: 'Next license: {rank}.', maxRank: 'Top license.' } };
/** One cabbie for when the content has no roster (roster.js). */
export const drivers = [{ id: 'cabbie', name: 'Sam Meter', personality: 'Knows a shortcut', bio: 'Sam has driven this town for years and still waves at every crossing.', homeMap: null,
  cab: { bodyStyle: 'sedan', primary: '#ffc21a', secondary: '#1b1d24', accent: '#fff4c4', roofSign: 'TAXI', decals: ['checks', 'stripe'] } }];
