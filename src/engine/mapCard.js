// The small picture of a map on the title screen, drawn from its colours: sky, sun, land and a few of its buildings.
import { hash, themeOf, visualOf } from './look.js';

/** @returns SVG text. Only validated colours and numbers go into it. */
export function mapCard({ id, city }) {
  const v = visualOf(city), desert = themeOf(city) === 'desert', p = v.buildingPalette, out = [];
  out.push(`<rect width="120" height="44" fill="${v.sky}"/><rect y="18" width="120" height="26" fill="${v.fog}"/><circle cx="${desert ? 92 : 24}" cy="11" r="6" fill="${v.sun}"/>`);
  if (desert) out.push(`<path d="M0 30V20h14l3-5h17l4 6h20l5-9h22l4 7h14l3 5h14v8z" fill="#c08672" opacity=".75"/><rect y="29" width="120" height="8" fill="${v.sidewalk}"/>`);
  else out.push(`<path d="M0 30V24q18-9 38-2t40-3 42 4v7z" fill="${v.sky}" opacity=".45"/><rect y="28" width="120" height="9" fill="${v.sky}" opacity=".8"/>`);
  for (let k = 0; k < 9; k++) { const h = desert ? 5 + hash(id, k) * 5 : 9 + hash(id, k) * 17, w = 7 + hash(id, k + 20) * 4; out.push(`<rect x="${(4 + k * 12.8).toFixed(1)}" y="${(36 - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${p[k % p.length]}"/>`); }
  if (desert) out.push('<path d="M62 36V21M62 30h-4v-5M62 28h4v-4" fill="none" stroke="#4f7a48" stroke-width="2.4" stroke-linecap="round"/>');
  out.push(`<rect y="36" width="120" height="8" fill="${v.road}"/><path d="M0 40h120" stroke="#ffc021" stroke-width="1.2" stroke-dasharray="7 5"/>`);
  return `<svg viewBox="0 0 120 44" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${out.join('')}</svg>`;
}
