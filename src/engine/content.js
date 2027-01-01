// The only gateway to src/content/. The interface is src/content/index.js, described in docs/CONTENT.md.
// Content exports `maps`, one complete bundle per city. Fare maths and data belong together, so a bundle is all or nothing:
// a map with anything missing or invalid is left out, and with none left the built-in set plays instead.
import builtInSet from './defaults.js';
const DATA = ['city', 'destinations', 'pickups', 'passengers', 'traffic', 'rules', 'tiers'];
const CALLS = ['grant', 'stunt', 'settle', 'license', 'quote', 'generateFares'];

/** The map of last resort. */
export const BUILT_IN = { ...builtInSet, id: 'builtin', builtIn: true };
const plain = (id) => String(id ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

function bundle(m, id) {
  if (!m || typeof m !== 'object') throw new Error('not a map');
  const missing = [...DATA.filter((k) => !m[k]), ...CALLS.filter((k) => typeof m[k] !== 'function')];
  if (missing.length) throw new Error(`missing ${missing.join(', ')}`);
  if (!plain(id)) throw new Error('no id');
  m.validateContent?.(); m.generateFares(() => 0);
  return { ...Object.fromEntries([...DATA, ...CALLS].map((k) => [k, m[k]])), doors: m.doors || [], reroute: m.reroute, id, builtIn: false };
}
/** Every playable map, in menu order; never empty.
 * @param load returns the content module; replaceable for tests. `null` asks for the built-in set. */
export async function loadMaps(load = () => import('../content/index.js')) {
  const out = [];
  if (load) try {
    const m = await load(), list = Array.isArray(m.maps) && m.maps.length ? m.maps : null;
    const add = (b, id) => { try { const ok = bundle(b, id); if (out.some((o) => plain(o.id) === plain(ok.id))) throw new Error('its id is taken'); out.push(ok); } catch (e) { console.warn(`[fare-frenzy] map ${id ?? '?'} left out: ${e.message}`); } };
    for (const b of list || []) add(b, b?.id);
    for (const b of out) if (m.passengerModels && Object.hasOwn(m.passengerModels, b.id)) b.people = m.passengerModels[b.id];      // which model each kind of rider wears here; looks only (riders.js)
    if (!out.length) add({ ...m, validateContent: () => m.validateContent?.(m.city, m.passengers, m.traffic) }, 'kiteBay');   // content with a single map, or whose list is broken
  } catch (e) { console.warn(`[fare-frenzy] src/content not used: ${e.message}`); }
  if (!out.length) { if (load) console.warn('[fare-frenzy] playing the built-in map'); out.push(BUILT_IN); }
  return out;
}
/** The map asked for by id (case and punctuation don't matter), or null. */
export const findMap = (maps, id) => (plain(id) && maps.find((m) => plain(m.id) === plain(id))) || null;
/** One map: the one asked for, else Kite Bay, else the first. */
export async function loadContent(load, id) { const maps = await loadMaps(load); return findMap(maps, id) || findMap(maps, 'kiteBay') || maps[0]; }
