// HTML for everything about the license: the strip on the title screen, the garage rows and the shift results.
import { cash, dollars } from './money.js';

export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LABEL = { shifts: 'Shifts', earningsCents: 'Earned', deliveries: 'Fares' };
const whole = (cents) => dollars(Math.floor(cents / 100) * 100);                    // never rounds up to a target that isn't met
const amount = (stat, n) => (stat === 'earningsCents' ? whole(n) : n.toLocaleString('en-US'));
const plural = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`, shifts = (n) => plural(n, 'shift'), fares = (n) => plural(n, 'fare');   // a fare is one party, however many riders
export const chip = (paint) => `<i class="chip" style="--p:${paint.color}"></i>`;

/** What is still missing for the next rank, in words. */
export function missing(career) {
  const left = Object.fromEntries(career.progress().map((p) => [p.stat, Math.max(0, p.need - p.have)]));
  return [left.shifts && shifts(left.shifts), left.earningsCents && dollars(Math.ceil(left.earningsCents / 100) * 100), left.deliveries && fares(left.deliveries)].filter(Boolean).join(', ');
}
/** Title screen: rank, how far to the next one. All three minimums count, so the bar is their average. */
export function licenseStrip(career) {
  const { rank, next } = career, steps = career.progress(), share = steps.length ? steps.reduce((a, p) => a + p.share, 0) / steps.length : 1;
  return `<div class="strip"><em>LICENSE</em><b>${esc(rank.name)}</b><span>${next ? `To ${esc(next.name)}: ${missing(career)}` : `Top license. Best shift ${cash(career.stats.bestShiftCents)}`}</span><u><i style="width:${(share * 100).toFixed(1)}%"></i></u></div>`;
}
/** One paint in the garage: which license opens it, and whether it is open, on the cab, or what it still takes. */
export function paintRow(career, paint) {
  const rank = career.rankOf(paint), open = career.unlocked(paint), on = career.paint === paint;
  return `${chip(paint)}<span class="what"><b>${esc(paint.name)}</b><small>${esc(rank.name)}${open ? '' : `: ${shifts(rank.shifts)}, ${whole(rank.earningsCents)}, ${fares(rank.deliveries)}`}</small></span><span class="state">${on ? 'ON THE CAB' : open ? 'PAINT IT' : 'LOCKED'}</span>`;
}
export function careerLine({ stats: s }) { return `${shifts(s.shifts)}, ${whole(s.earningsCents)}, ${fares(s.deliveries)}. Best shift ${cash(s.bestShiftCents)}.`; }

const bar = (p) => {
  const old = Math.min(1, p.need ? p.had / p.need : 1), gain = p.stat === 'earningsCents' ? whole(p.have - p.had) : p.have - p.had;
  return `<div class="bar${p.share === 1 ? ' done' : ''}"><em>${LABEL[p.stat]}</em><span>${amount(p.stat, p.have)} / ${amount(p.stat, p.need)}${p.have > p.had ? `<b>+${gain}</b>` : ''}</span><u><i style="width:${(p.share * 100).toFixed(1)}%"></i><i class="was" style="width:${(old * 100).toFixed(1)}%"></i></u></div>`;
};
/** @param shift the finished Shift @param tally from tallyUp() @param report from Career.record() @param grade the content's per-shift license letter @param signOff { name, text }, the cabbie's last word */
export function results({ shift: s, tally: t, report: r, grade, unfinished, signOff, saved }) {
  const rows = [['Base fares', t.fares], ['Tips', t.tips], ['Time bonus', t.time]].map(([k, v]) => `<div><dt>${k}</dt><dd>${cash(v)}</dd></div>`).join('');
  const speeds = Object.entries(t.ratings).map(([k, n]) => `${n} ${esc(k)}`).join(', ');
  return `<div class="shiftside"><h2>SHIFT OVER</h2>
<div class="pay"><div class="earned">${cash(s.total)}</div><div class="grade"><em>GRADE</em><b>${s.total ? esc(grade) : 'None'}</b></div></div>
<p class="sub${r.newBest ? ' best' : ''}">${r.newBest ? 'New best shift!' : `Best shift ${cash(r.bestCents)}`}</p>
<dl class="tally">${rows}</dl>
<p>${s.delivered} delivered${speeds ? ` (${speeds})` : ''}${s.lost ? `, ${s.lost} walked out` : ''}. Best combo ×${s.bestCombo}.${t.best ? ` Top fare: ${esc(t.bestFare)}, ${cash(t.best)}.` : ''}${unfinished ? ' The clock beat the last fare, so it paid nothing.' : ''}</p>${signOff ? `<p class="signoff"><b>${esc(signOff.name)}</b>${esc(signOff.text)}</p>` : ''}</div>
<div class="rankside${r.promoted ? ' up' : ''}"><div class="licence"><em>${r.promoted ? 'NEW LICENSE' : 'LICENSE'}</em><b>${esc(r.rank.name)}</b><span>${esc(r.promoted ? r.rank.rankUp : r.rank.flavor)}</span></div>
${r.paints.length ? `<p class="won">${r.paints.map((p) => `${chip(p)}<span>New paint: <b>${esc(p.name)}</b></span>`).join('')}</p>` : ''}
<p class="line">${esc(r.line)}</p>${r.progress.map(bar).join('')}${saved ? '' : '<p class="unsaved">Not saved on this device.</p>'}</div>`;
}
