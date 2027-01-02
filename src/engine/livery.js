// Paintwork and lettering for the drivers' cabs, drawn on canvases. Colours, words and motifs are the driver's `cab` in the content.
import * as THREE from 'three';
import { stamp } from './motifs.js';
import { bars } from './pride.js';

export const INK = '#16181f', CREAM = '#fff6de';
/** How light a colour looks, 0 to 1. */
export const light = (c) => { const { r, g, b } = new THREE.Color(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = light(a) + 0.05, y = light(b) + 0.05; return Math.max(x, y) / Math.min(x, y); };
/** The colour in the list that stands out most from `from`. */
export const loudest = (from, list) => list.reduce((a, b) => (ratio(from, b) > ratio(from, a) ? b : a));
export const contrast = ratio;

export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** One side of the cab, see-through where the body paint shows. `px` turns metres along the cab (nose +) into pixels, `py` metres up.
 *  First motif on the doors, second behind the back wheel, as the contract asks. */
export function sideArt({ secondary, accent, stripes, decals: [door, rear] }, { from, to, low, high, sill, belt, doors, tail }) {
  const w = 2048, k = w / (to - from), h = Math.round((high - low) * k), px = (z) => (z - from) * k, py = (y) => (high - y) * k;
  return canvas(w, h, (g) => {
    g.fillStyle = secondary; g.fillRect(0, py(sill), w, h); g.fillStyle = accent; g.fillRect(0, py(sill + 0.035), w, 0.03 * k);         // two-tone below the doors, with a pinstripe
    if (stripes) bars(g, stripes, 0, py(belt), w, (belt - sill - 0.035) * k);
    const mid = (sill + 0.05 + belt) / 2, tall = belt - sill - 0.13;
    const band = (name, z0, z1, scale) => {
      const long = { wings: 2.3, flame: 1.7, wave: 1.35 }[name] || 1.2, n = Math.max(1, Math.round((z1 - z0) / (tall * scale * long * 1.12))), step = (z1 - z0) / n;
      if (name === 'checks') { const s = 0.085, cols = Math.floor((z1 - z0) / s); for (let c = 0; c < cols; c++) for (let r = 0; r < 3; r++) { g.fillStyle = (c + r) % 2 ? accent : secondary; g.fillRect(px(z0 + c * s), py(mid + (r - 0.5) * s), s * k + 1, s * k + 1); } return; }
      if (name === 'stripe') { for (const [y, t, c] of [[0.075, 0.075, accent], [-0.035, 0.05, secondary]]) { g.fillStyle = c; g.beginPath(); g.moveTo(px(z0), py(mid + y)); g.lineTo(px(z1), py(mid + y)); g.lineTo(px(z1 - 0.05), py(mid + y - t)); g.lineTo(px(z0 - 0.05), py(mid + y - t)); g.fill(); } return; }
      for (let i = 0; i < n; i++) { const s = scale * tall * (n > 1 ? 1 - 0.12 * (n - 1 - i) : 1); stamp(g, name, px(z0 + step * (i + 0.5)), py(mid), Math.min(s * long, step * 0.96) * k, s * k, accent, secondary, 0.045); }
    };
    band(door, ...doors, 1); band(rear, ...tail, 0.8);
  });
}
/** The first motif, large, for the roof: the chase camera looks at it all shift. */
export const emblem = (name, fill, edge) => canvas(256, 256, (g) => stamp(g, name, 128, 128, 200, 200, fill, edge, 0.045));

/** The lettering on the roof sign. */
export function signArt({ roofSign, primary, secondary, accent, stripes }) {
  const words = loudest(accent, [INK, CREAM, secondary, primary]);
  return canvas(512, 160, (g, w, h) => {
    g.fillStyle = accent; g.fillRect(0, 0, w, h); g.strokeStyle = words; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); if (stripes) bars(g, stripes, 0, 0, w, h);
    let size = 128; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = words;
    do g.font = `800 ${size -= 4}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`; while (g.measureText(roofSign).width > w - 60);
    if (stripes) { g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = INK; g.fillStyle = '#ffffff'; g.strokeText(roofSign, w / 2, h / 2 + size * 0.06); }       // white on ink, over the flag
    g.fillText(roofSign, w / 2, h / 2 + size * 0.06);
  });
}
/** The first motif on a round plate, for the door of a cab that is a model. */
export const roundel = ({ secondary, accent, decals }) => canvas(256, 256, (g) => { g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fillStyle = accent; g.fill(); g.beginPath(); g.arc(128, 128, 110, 0, 7); g.fillStyle = secondary; g.fill(); stamp(g, decals[0], 128, 128, 150, 150, accent); });
/** The flag lengthwise, for the bonnet, roof and boot of a body made in code. */
export const flagArt = (stripes) => canvas(96, 16, (g, w, h) => stripes.forEach((c, i) => { g.fillStyle = c; g.fillRect((w * i) / 6, 0, w / 6, h); }));
