// The small picture of a map on the title screen, drawn from its colours: sky, sun, land and a few of its buildings.
import { hash, themeOf, visualOf } from './look.js';

const svg = (parts) => `<svg viewBox="0 0 120 44" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${parts.join('')}</svg>`;
/** Night: moon and stars, lit windows, a neon edge on every roof. */
function neonCard(id, v) {
  const r = (k, n) => hash(id, k * 31 + n), tube = [v.accent, '#4fd8ff', '#ffc069'], out = [`<rect width="120" height="44" fill="${v.sky}"/><rect y="16" width="120" height="22" fill="${v.fog}"/><circle cx="104" cy="8" r="4" fill="${v.sun}"/>`];
  for (let k = 0; k < 14; k++) out.push(`<rect x="${(r(k, 1) * 118).toFixed(1)}" y="${(r(k, 2) * 13).toFixed(1)}" width=".8" height=".8" fill="${v.sun}"/>`);
  for (let k = 0; k < 9; k++) {
    const h = 11 + r(k, 3) * 19, w = 8 + r(k, 4) * 4, x = 2 + k * 13, c = tube[k % 3]; out.push(`<rect x="${x}" y="${(36 - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${v.buildingPalette[k % v.buildingPalette.length]}"/><path d="M${x} ${(36 - h).toFixed(1)}h${w.toFixed(1)}" stroke="${c}" stroke-width="1.4"/>`);
    for (let n = 0; n < 5; n++) out.push(`<rect x="${(x + 1.4 + r(k, n + 5) * (w - 4)).toFixed(1)}" y="${(38 - h + r(k, n + 11) * (h - 5)).toFixed(1)}" width="1.4" height="1.4" fill="#ffcf8a"/>`);
  }
  out.push(`<rect y="36" width="120" height="8" fill="${v.road}"/><path d="M0 36.4h120" stroke="${v.accent}" stroke-width=".9"/><path d="M0 40h120" stroke="#ffc021" stroke-width="1.2" stroke-dasharray="7 5"/>`); return svg(out);
}

/** Rain on a night of towers: stacked signs down their sides, a mast, everything twice in the wet road. */
function tokyoCard(id, v) {
  const r = (k, n) => hash(id, k * 31 + n), tube = ['#4fe6ff', '#ff5cc0', '#9a7bff'], n = (x) => x.toFixed(1), out = [`<rect width="120" height="44" fill="${v.sky}"/><rect y="12" width="120" height="26" fill="${v.fog}"/><path d="M88 36l5.4-29h1.2L100 36M90.4 24h7.2M92 15h4" fill="none" stroke="#e46a86" stroke-width="1.3"/>`];
  for (let k = 0; k < 11; k++) {
    if (k === 8) continue; const h = 14 + r(k, 3) * 20, w = 8 + r(k, 4) * 3, x = k * 11, c = tube[k % 3]; out.push(`<rect x="${x}" y="${n(36 - h)}" width="${n(w)}" height="${n(h)}" fill="${v.buildingPalette[k % v.buildingPalette.length]}"/><rect x="${n(x + w - 2)}" y="${n(38 - h)}" width="2.6" height="${n(h * 0.55)}" fill="${c}"/><rect x="${n(x + w - 1.6)}" y="36.6" width="2" height="6" fill="${c}" opacity=".45"/>`);
    for (let m = 0; m < 4; m++) out.push(`<rect x="${n(x + 1 + r(k, m + 5) * (w - 6))}" y="${n(38 - h + r(k, m + 11) * (h - 6))}" width="2.4" height="1" fill="#ffe2b4"/>`);
  }
  out.push(`<rect y="36" width="120" height="8" fill="${v.road}" opacity=".72"/><path d="M0 36.3h120" stroke="${v.accent}" stroke-width=".7"/>`); let d = ''; for (let k = 0; k < 26; k++) d += `M${n(r(k, 21) * 120)} ${n(r(k, 22) * 38)}l-.8 5`; out.push(`<path d="${d}" stroke="#d6ecff" stroke-width=".45" opacity=".55"/>`); return svg(out);
}

/** @returns SVG text. Only validated colours and numbers go into it. */
export function mapCard({ id, city }) {
  const v = visualOf(city), theme = themeOf(city); if (theme === 'tokyo') return tokyoCard(id, v); if (theme === 'neon') return neonCard(id, v); const desert = themeOf(city) === 'desert', p = v.buildingPalette, out = [];
  out.push(`<rect width="120" height="44" fill="${v.sky}"/><rect y="18" width="120" height="26" fill="${v.fog}"/><circle cx="${desert ? 92 : 24}" cy="11" r="6" fill="${v.sun}"/>`);
  if (desert) out.push(`<path d="M0 30V20h14l3-5h17l4 6h20l5-9h22l4 7h14l3 5h14v8z" fill="#c08672" opacity=".75"/><rect y="29" width="120" height="8" fill="${v.sidewalk}"/>`);
  else out.push(`<path d="M0 30V24q18-9 38-2t40-3 42 4v7z" fill="${v.sky}" opacity=".45"/><rect y="28" width="120" height="9" fill="${v.sky}" opacity=".8"/>`);
  for (let k = 0; k < 9; k++) { const h = desert ? 5 + hash(id, k) * 5 : 9 + hash(id, k) * 17, w = 7 + hash(id, k + 20) * 4; out.push(`<rect x="${(4 + k * 12.8).toFixed(1)}" y="${(36 - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${p[k % p.length]}"/>`); }
  if (desert) out.push('<path d="M62 36V21M62 30h-4v-5M62 28h4v-4" fill="none" stroke="#4f7a48" stroke-width="2.4" stroke-linecap="round"/>');
  out.push(`<rect y="36" width="120" height="8" fill="${v.road}"/><path d="M0 40h120" stroke="#ffc021" stroke-width="1.2" stroke-dasharray="7 5"/>`);
  return svg(out);
}
