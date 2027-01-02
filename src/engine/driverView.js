// HTML for picking a cabbie: the wall of portraits and the card of the one picked.
import { esc } from './licenseView.js';
import { RATINGS } from './roster.js';

/** @param portrait driver => picture URL */
export const driverRow = (drivers, chosen, portrait, sel) => `<div class="cast${sel ? ' sel' : ''}" role="group" aria-label="Driver">${drivers.map((d) => `<button data-driver="${esc(d.id)}" aria-pressed="${d === chosen}" aria-label="${esc(d.name)}" style="--p:${d.cab.primary}"><img src="${portrait(d)}" alt="" draggable="false"><span>${esc(d.name.split(' ')[0])}</span></button>`).join('')}</div>`;

/** @param maps for the name of their home town */
export function driverCard(d, maps, max = 5) {
  const home = maps.find((m) => m.id === d.homeMap)?.city.name, pips = (n) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  const rows = RATINGS.filter(([k]) => Number.isInteger(d.stats?.[k])).map(([k, label]) => `<div><dt>${label}</dt><dd role="img" aria-label="${d.stats[k]} of ${max}">${pips(d.stats[k])}</dd></div>`).join('');
  return `<div class="bio" style="--p:${d.cab.primary};--a:${d.cab.accent}"><b>${esc(d.name)}</b><em>${esc(d.personality)}</em><p>${esc(d.bio)}</p>
<div class="spec">${rows ? `<dl>${rows}</dl>` : ''}<p>${home ? `From <b>${esc(home)}</b>. ` : ''}Drives ${d.cab.name ? `the <b>${esc(d.cab.name)}</b>` : `a <b>${esc(d.cab.bodyStyle || 'sedan')}</b>`}.${d.cab.tagline ? ` <b class="motto">${esc(d.cab.tagline)}</b>` : ''}${rows ? '<small>Bragging rights only: every cab drives and pays the same.</small>' : ''}</p></div></div>`;
}
