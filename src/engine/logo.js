// The logo. It ships as a WebP written as base64 text (tools/build-logo.py), because repo snapshots carry text only.
const FILE = 'assets/images/logo.webp.b64.txt', WORDS = '<span>FARE</span><span>FRENZY</span>';
let src = null, asked = null;

/** Resolves to true once the picture is ready to draw, false if it can't be had. Never rejects. Asks once. */
export function loadLogo() {
  return asked ??= (async () => {
    const r = await fetch(FILE); if (!r.ok) throw new Error(`${r.status} for ${FILE}`);
    const url = `data:image/webp;base64,${(await r.text()).trim()}`, img = new Image(); img.src = url; await img.decode(); src = url; return true;
  })().catch((e) => { console.warn(`[fare-frenzy] logo not loaded, using plain text: ${e.message}`); return false; });
}
/** The picture, or '' while there is none. */
export const logoImage = () => (src ? `<img class="logo" src="${src}" alt="Fare Frenzy" width="970" height="574" decoding="sync" draggable="false">` : '');
/** The top of the title screen: the logo (or the name in type) and whatever goes with it. */
export const masthead = (rest = '') => `<header class="masthead${src ? ' pictured' : ''}"><h1>${logoImage() || WORDS}</h1>${rest}</header>`;
/** Puts the logo above the loading line, if the game is still loading when it arrives. */
export async function bootLogo(boot) { if (await loadLogo() && boot.isConnected && boot.textContent === 'Loading') boot.innerHTML = `${logoImage()}<span>Loading</span>`; }
