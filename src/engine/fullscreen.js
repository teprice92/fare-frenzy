// Full screen for the whole game: canvas, HUD, menus and touch controls together. Where the browser has no such thing (iPhone Safari, some embeds) every call does nothing and no button is offered.
export class Fullscreen {
  /** @param root the element that fills the screen  @param onChange called after the browser goes in or out, by whatever route (button, F, Esc, a swipe) */
  constructor(root, onChange = () => {}, doc = document) {
    this.root = root; this.doc = doc;
    for (const t of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(t, () => { this.sync(); onChange(this.on); });
    // One listener for every button, as the menus rebuild theirs. Enter and Space on a focused button must not also reach the menu or the cab.
    root?.addEventListener('click', (e) => { const b = e.target.closest?.('[data-fs]'); if (b) { this.toggle(); b.blur(); } });
    root?.addEventListener('keydown', (e) => { if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && e.target.closest?.('[data-fs]')) e.stopPropagation(); });
    this.sync();
  }
  get supported() { const { doc, root } = this; return !!(root && (root.requestFullscreen || root.webkitRequestFullscreen) && (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled)); }
  get on() { return !!(this.doc.fullscreenElement || this.doc.webkitFullscreenElement); }
  /** Has to be called straight from a key press or click, or the browser refuses. A refusal is not an error. */
  toggle() {
    if (!this.supported) return false; const { doc, root } = this;
    try { const p = this.on ? (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc) : root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen(); p?.catch?.(() => {}); } catch { return false; }   // older Safari returns nothing
    return true;
  }
  get label() { return this.on ? 'Exit full screen' : 'Full screen'; }
  /** A button for a menu, or nothing where it could not work. */
  button() { return this.supported ? `<button type="button" class="fs" data-fs aria-label="${this.label}">${ICON}<span>${this.label.toUpperCase()}</span><kbd>F</kbd></button>` : ''; }
  /** Bring the buttons on screen up to date. */
  sync() {
    const { root, on, label } = this; if (!root) return; root.classList.toggle('full', on);
    for (const b of root.querySelectorAll('[data-fs]')) { b.hidden = !this.supported; b.setAttribute('aria-label', label); b.title = `${label} (F)`; const s = b.querySelector('span'); if (s) s.textContent = label.toUpperCase(); }
  }
}
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="grow" d="M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6"/><path class="shrink" d="M9 3v6H3M21 9h-6V3M15 21v-6h6M3 15h6v6"/></svg>';
