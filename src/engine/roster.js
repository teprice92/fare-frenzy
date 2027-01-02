// Who can drive. The roster is content (`drivers` in src/content/index.js, docs/CONTENT.md); what each cabbie looks like is worked out here.
// Drivers and cabs are looks and character only: nothing in here reaches the simulation. No Three.js, no DOM.
import { drivers as BUILT_IN } from './defaults.js';

const HEX = /^#[a-f0-9]{6}$/i, need = (ok, what) => { if (!ok) throw new Error(what); }, text = (t) => typeof t === 'string' && t.trim();
/** The ratings in the contract, in the order they are shown. They are for show: every cab drives the same. */
export const RATINGS = [['speed', 'Speed'], ['acceleration', 'Launch'], ['handling', 'Grip']];

/** What the engine relies on. Content's own validator is stricter; this one also covers content that has none. */
function check(list) {
  need(Array.isArray(list) && list.length, 'no drivers'); need(new Set(list.map((d) => d?.id)).size === list.length, 'two drivers share an id');
  for (const d of list) {
    need(d && [d.id, d.name, d.personality, d.bio].every(text), `driver ${d?.id} is missing text`); const { cab } = d;
    need(cab && [cab.primary, cab.secondary, cab.accent].every((c) => HEX.test(c)), `${d.id}'s cab has a bad colour`);
    need(cab.stripes === undefined || (Array.isArray(cab.stripes) && cab.stripes.length === 6 && cab.stripes.every((c) => HEX.test(c))), `${d.id}'s cab has bad stripes`);
    need(cab.camo === undefined || (Array.isArray(cab.camo) && cab.camo.length === 3 && cab.camo.every((c) => HEX.test(c))), `${d.id}'s cab has bad camo`); need(cab.tagline === undefined || text(cab.tagline), `${d.id}'s cab has a bad tagline`);
    need(text(cab.roofSign) && Array.isArray(cab.decals) && cab.decals.length === 2 && cab.decals.every(text), `${d.id}'s cab has no sign or decals`);
  }
}
/** The roster in menu order; never empty. All of the content's or all of the built-in one.
 * @param load as in loadMaps(); `null` asks for the built-in roster */
export async function loadDrivers(load = () => import('../content/index.js')) {
  if (load) try { const m = await load(); check(m.drivers); m.validateDrivers?.(m.drivers); return m.drivers; } catch (e) { console.warn(`[fare-frenzy] built-in driver used: ${e.message}`); }
  return BUILT_IN;
}
const plain = (id) => String(id ?? '').toLowerCase().trim();
export const findDriver = (drivers, id) => (plain(id) && drivers.find((d) => plain(d.id) === plain(id))) || null;

/** Clothes, hair and props per driver. Same fields as a rider's look (look.js), plus shapes and `wear` (people.js). */
const CABBIES = {
  pippa: { coat: '#19b3a6', skin: '#e5ab7d', hair: '#e8c06a', legs: '#103650', cut: 'bob', body: 'jacket', wear: ['grin', 'goggles'] },
  bram: { coat: '#1f4f63', skin: '#e0a182', hair: '#e9e6de', hat: '#ff6944', hatShape: 'beanie', legs: '#2b3040', cut: 'short', body: 'jacket', wear: ['beard'] },
  tansy: { coat: '#fff0cc', skin: '#94603a', hair: '#7a1f14', hat: '#d64621', hatShape: 'cap', legs: '#462237', cut: 'long', body: 'jacket', wear: ['grin', 'scarf'], trim: '#d64621' },
  orris: { coat: '#582e73', skin: '#c68850', hair: '#8f8a86', legs: '#26303a', cut: 'short', body: 'jacket', wear: ['grin', 'glasses', 'moustache', 'bowtie'], trim: '#ed995b' },
  velva: { coat: '#3a2577', skin: '#f6d0b1', hair: '#ff55aa', hat: '#17131f', hatShape: 'topper', legs: '#17131f', cut: 'long', body: 'jacket', wear: ['grin', 'bowtie'], trim: '#63f6ed' },
  kip: { coat: '#fbf4e4', skin: '#633d27', hair: '#ffe467', legs: '#ed4774', cut: 'short', body: 'jacket', wear: ['grin', 'mohawk', 'shades', 'scarf'], trim: '#ed4774' },
  nori: { coat: '#ff6099', skin: '#f3c7a0', hair: '#57c21d', legs: '#243260', cut: 'bob', body: 'jacket', wear: ['grin', 'headset'], trim: '#243260' },
  suzu: { coat: '#234a96', skin: '#e9b78f', hair: '#17161c', legs: '#1b2233', cut: 'bun', body: 'jacket', wear: ['grin', 'scarf', 'glasses'], trim: '#e44138' },
  taylor: { coat: '#5b8fb0', skin: '#f2c3a2', hair: '#9a7147', legs: '#27406a', cut: 'short', body: 'jacket', wear: ['grin', 'glasses', 'curls'], trim: '#3f6f90' },
  marshall: { coat: '#3b3b41', skin: '#edbd9b', hair: '#4a3324', legs: '#191a1f', cut: 'short', body: 'jacket', wear: ['grin', 'goatee', 'scarf'], trim: '#141418' },
};
/** The person to draw for a driver. `driver.look` in the content wins; someone new gets clothes in their cab's colours and a face from their id. `model` names a body of their own (`driver.model`), worn once it is in. */
export function cabbie(driver) {
  const { id, cab, look, model } = driver, given = look && typeof look === 'object' ? look : null, own = Object.hasOwn(CABBIES, id) ? CABBIES[id] : null;
  return { id: `cabbie-${id}`, model, look: { ...(own || { coat: cab.secondary, trim: cab.accent, wear: ['grin'] }), ...given } };
}
