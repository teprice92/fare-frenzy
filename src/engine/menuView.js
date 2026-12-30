// HTML for menu rows. Every screen draws its buttons here, so one look means one thing everywhere: solid yellow is the main action, dark is everything else, and the white frame with a pointer is where the keys are.
const ICONS = {
  play: '<path class="fill" d="M6 3.5v17L20.5 12z"/>', road: '<path d="M8 3 3 21M16 3l5 18M12 4v3M12 11v3M12 18v3"/>', paint: '<path d="M4 4h13v6H4zM17 7h3v6h-9v3"/><path class="fill" d="M9 16h4v6H9z"/>',
  sound: '<path class="fill" d="M3 9v6h4l6 5V4L7 9z"/><path d="M16.5 8.5q3 3.5 0 7M19.5 6q5 6 0 12"/>', driver: '<circle cx="12" cy="8" r="4.5"/><path d="M3.5 21q1-7 8.5-7t8.5 7"/>', again: '<path d="M19.5 12a7.5 7.5 0 1 1-2.5-5.6"/><path class="fill" d="M20.5 2v8h-8z"/>',
  back: '<path d="M11 4 3.5 12l7.5 8M4 12h17"/>', quit: '<path d="M13 4H4v16h9M9 12h12M16 6.5l5.5 5.5-5.5 5.5"/>',
};
const icon = (k) => (ICONS[k] ? `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>` : '');

/** One button. @param o { icon, kind: 'primary' | 'leave', sub, value, half, cls, raw } where `raw` replaces everything inside */
const button = (text, o, i, sel) => `<button data-i="${i}" class="${['btn', o.kind, o.half && 'half', o.cls, sel && 'sel'].filter(Boolean).join(' ')}"${sel ? ' aria-current="true"' : ''}>${o.raw ?? `${icon(o.icon)}<span class="label">${text}${o.sub ? `<small>${o.sub}</small>` : ''}</span>${o.value ? `<span class="now">${o.value}</span>` : ''}`}</button>`;

/** @param items from Game.items(). An option `group` starts a new block under that heading (a space for none); `html(selected)` draws a row that is not a button, such as the maps. */
export function rows(items, sel) {
  const out = []; let block = null;
  items.forEach(([text, , , o = {}], i) => {
    if (!block || o.group) out.push(block = { head: o.group?.trim(), foot: o.foot, body: '' });
    block.body += o.html ? o.html(i === sel) : button(text, o, i, i === sel);
  });
  return `<nav class="items">${out.map((b) => `<div class="group${b.foot ? ' foot' : ''}">${b.head ? `<h3>${b.head}</h3>` : ''}${b.body}</div>`).join('')}</nav>`;
}
/** The row drawn left (-1) or right (1) of row i on the same line, or null. */
export function beside(i, d, root = document) {
  const box = (k) => root.querySelector(`#menu [data-i="${k}"]`)?.getBoundingClientRect(), a = box(i), b = box(i + d);
  return a && b && Math.abs(a.top - b.top) < 4 ? i + d : null;
}
