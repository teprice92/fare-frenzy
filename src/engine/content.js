// The only gateway to src/content/. The interface is src/content/index.js, described in docs/CONTENT.md.
// Fare maths and data belong together, so it is all or nothing: anything missing or invalid means the built-in set.
const DATA = ['city', 'destinations', 'pickups', 'passengers', 'traffic', 'rules', 'tiers'];
const CALLS = ['stunt', 'settle', 'license', 'quote', 'generateFares'];

/** @param load returns the content module; replaceable for tests. `null` asks for the built-in set. */
export async function loadContent(load = () => import('../content/index.js')) {
  if (load) try {
    const m = await load();
    const missing = [...DATA.filter((k) => !m[k]), ...CALLS.filter((k) => typeof m[k] !== 'function')];
    if (missing.length) throw new Error(`missing ${missing.join(', ')}`);
    m.validateContent?.();
    return { ...Object.fromEntries([...DATA, ...CALLS].map((k) => [k, m[k]])), builtIn: false };
  } catch (e) { console.warn(`[fare-frenzy] src/content not used, playing the built-in set: ${e.message}`); }
  return { ...(await import('./defaults.js')).default, builtIn: true };
}
