// Colours of a map and of its people, from the optional content fields `city.visual` and `passenger.look`.
// Every field may be missing or wrong: each falls back on its own. No Three.js, so it runs in Node.
const HEX = /^#[a-f0-9]{6}$/i;
const hex = (v, or) => (typeof v === 'string' && HEX.test(v) ? v : or);
const list = (v, or) => { const ok = Array.isArray(v) ? v.filter((c) => typeof c === 'string' && HEX.test(c)) : []; return ok.length ? ok : or; };

export const VISUAL = {
  sky: '#2f8be0', fog: '#cfe6ee', sun: '#fff0d0', road: '#50555f', sidewalk: '#cfc7b6', accent: '#ff5d8f',
  buildingPalette: ['#f2b48a', '#f4e1b5', '#8fc1c9', '#e58f7b', '#c9d6df', '#f7cf7d', '#a9b7d9', '#d9a5b3', '#b8cfa4', '#eee6da'],
  signPalette: ['#e8483c', '#1f7a8c', '#ffc928', '#2f7d5a', '#7a4b8c', '#f08a24', '#2d4f8f'],
};
/** The same for a map that is meant to be lit by neon but doesn't give all its colours. */
export const NIGHT = {
  sky: '#080c29', fog: '#33245a', sun: '#c8e4ff', road: '#1a1e30', sidewalk: '#4c4663', accent: '#ff48ce',
  buildingPalette: ['#304276', '#593675', '#23617b', '#493560', '#783968', '#344872'],
  signPalette: ['#93165f', '#134c79', '#531795', '#075563', '#831f49'],
};
export function visualOf(city) {
  const v = city?.visual || {}, base = v.theme === 'neon' || (v.theme === undefined && city?.arrow?.style === 'neon') ? NIGHT : VISUAL, out = {};
  for (const k of Object.keys(base)) out[k] = Array.isArray(base[k]) ? list(v[k], base[k]) : hex(v[k], base[k]);
  return out;
}

/** How a map is dressed, on top of its colours.
 * coast: sea all round, palms and leafy trees, towers. desert: open sand and mesas, cacti, porches and false fronts, homes and farms, landmarks.
 * neon: desert at night, with one boulevard of resorts, lit signs, lit windows and street light.
 * `air` and `sun` are the strength of the sky's light and of the sun or moon; `haze` is where fog starts and ends, in metres. */
export const THEMES = {
  coast: { clouds: 1, heights: { tower: [38, 95], mid: [14, 34], low: [6, 13] } },
  desert: { clouds: 0.3, heights: { tower: [13, 19], mid: [8, 13], low: [5.4, 7.6] }, landmarks: ['water', 'mission', 'court', 'windmill', 'diner'] },
  neon: { clouds: 0.35, heights: { tower: [24, 46], mid: [11, 21], low: [5.6, 9] }, landmarks: ['wheel', 'chapel', 'fountain', 'diner'], night: true, air: 1.5, sun: 0.9, haze: [140, 1500] },
};
/** From content `city.visual`: `theme` if it names one, else read off the colours. A dark sky over dark haze is neon, dusty air (red well above blue) a desert, sea air a coast. */
export function themeOf(city) {
  const v = city?.visual, t = v?.theme; if (typeof t === 'string' && Object.hasOwn(THEMES, t)) return t;
  const { sky, fog } = visualOf(city), sum = (h) => [1, 3, 5].reduce((a, k) => a + parseInt(h.slice(k, k + 2), 16), 0); if (sum(sky) < 240 && sum(fog) < 330) return 'neon';
  const c = parseInt(fog.slice(1), 16); return (c >> 16) - (c & 255) > 32 ? 'desert' : 'coast';
}
/** Buildings the desert theme can put beside a destination: `destination.landmark` if given, else by name. */
export const LANDMARKS = { water: /water tower/i, mission: /mission/i, court: /courthouse|clock ?tower|town hall/i, windmill: /windmill|farm|ranch|acres|cotton/i, diner: /diner|griddle|drive-in|counter|\beat\b|\bmalt\b|tacos/i, wheel: /\bwheel\b/i, chapel: /chapel/i, fountain: /fountain/i };
export function landmarkOf(d) { return Object.hasOwn(LANDMARKS, d?.landmark ?? '') ? d.landmark : Object.keys(LANDMARKS).find((k) => LANDMARKS[k].test(d?.name || '')) || null; }

/** Same text, same number in 0..1. `salt` gives independent ones. */
export function hash(text, salt = 0) { let h = 2166136261 ^ salt; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }

const COATS = ['#ff6b57', '#ffd166', '#4ecdc4', '#6a7fff', '#f3f3ee', '#c77dff', '#7bd66b', '#ff9ecb'], SKINS = ['#f6d0b1', '#e5ab7d', '#c68850', '#94603a', '#633d27'], HAIRS = ['#1f1a1a', '#4a2f22', '#8a5a30', '#d9b25f', '#b5472e', '#b9b7b2'], LEGS = ['#2b3040', '#4a3b32', '#5b6472', '#26303a', '#7a6a55'];
const HATS = ['cap', 'brim', 'beanie', 'topper'], CUTS = ['short', 'bob', 'bun', 'long'], BODIES = ['jacket', 'long', 'dress'];
/** Colours come from content when given. Shapes come from the id, so a rider looks the same every time. */
export function lookOf(who = {}) {
  const { id = 'rider', look } = who, r = (n) => hash(id, n), pick = (l, n) => l[Math.floor(r(n) * l.length)], given = look && typeof look === 'object' ? look : null;
  return {
    coat: hex(given?.coat, pick(COATS, 1)), skin: hex(given?.skin, pick(SKINS, 2)), hair: hex(given?.hair, pick(HAIRS, 3)),
    hat: given ? hex(given.hat, null) : r(4) < 0.4 ? pick(COATS, 5) : null,      // a look without a hat means a bare head
    legs: pick(LEGS, 6), hatShape: pick(HATS, 7), cut: pick(CUTS, 8), body: pick(BODIES, 9), bag: r(10) < 0.45, size: 0.93 + r(11) * 0.14,
  };
}
