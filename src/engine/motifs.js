// The nine decal motifs of the driver contract, as outlines. One drawing serves the paintwork (a canvas), and the toppers on the roof sign (a shape
// to extrude), since both take moveTo, lineTo and bezierCurveTo. No Three.js, no DOM.

/** Corners [x, y], y up, in a box from -0.5 to 0.5. `+x` is the way the cab drives. */
const poly = (points) => (pen) => { points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.closePath(); };
const round = (n, radius, turn = 0) => poly(Array.from({ length: n }, (_, k) => { const a = turn + (k / n) * Math.PI * 2, r = radius(k); return [Math.sin(a) * r, Math.cos(a) * r]; }));
const star = (r = 0.5) => round(10, (k) => (k % 2 ? r * 0.44 : r));
const at = (draw, x, y, s) => (pen) => draw({ moveTo: (a, b) => pen.moveTo(x + a * s, y + b * s), lineTo: (a, b) => pen.lineTo(x + a * s, y + b * s), bezierCurveTo: (a, b, c, d, e, f) => pen.bezierCurveTo(x + a * s, y + b * s, x + c * s, y + d * s, x + e * s, y + f * s), closePath: () => pen.closePath() });

const heart = (p) => { p.moveTo(0, -0.46); p.bezierCurveTo(-0.2, -0.24, -0.5, -0.04, -0.5, 0.2); p.bezierCurveTo(-0.5, 0.5, -0.12, 0.54, 0, 0.24); p.bezierCurveTo(0.12, 0.54, 0.5, 0.5, 0.5, 0.2); p.bezierCurveTo(0.5, -0.04, 0.2, -0.24, 0, -0.46); p.closePath(); };
const wave = (p) => { p.moveTo(-0.5, -0.4); p.bezierCurveTo(-0.34, -0.3, -0.3, 0.42, 0.1, 0.44); p.bezierCurveTo(0.36, 0.44, 0.48, 0.2, 0.36, 0.02); p.bezierCurveTo(0.3, 0.16, 0.12, 0.2, 0.06, 0.04); p.bezierCurveTo(0, -0.18, 0.2, -0.34, 0.5, -0.4); p.closePath(); };
const flame = (p) => { p.moveTo(0.5, -0.4); p.bezierCurveTo(0.56, 0.1, 0.3, 0.42, -0.06, 0.46); p.bezierCurveTo(0.06, 0.34, 0.08, 0.24, -0.02, 0.18); p.bezierCurveTo(-0.16, 0.24, -0.32, 0.22, -0.5, 0.16); p.bezierCurveTo(-0.32, 0.08, -0.26, 0.02, -0.28, -0.08); p.bezierCurveTo(-0.36, -0.1, -0.42, -0.12, -0.5, -0.2); p.bezierCurveTo(-0.2, -0.24, 0.1, -0.4, 0.5, -0.4); p.closePath(); };
const wing = (p) => { p.moveTo(0.5, -0.12); p.bezierCurveTo(0.42, 0.3, 0.1, 0.44, -0.5, 0.46); p.bezierCurveTo(-0.44, 0.3, -0.36, 0.22, -0.22, 0.17); p.lineTo(-0.4, 0.15); p.bezierCurveTo(-0.34, 0.02, -0.24, -0.04, -0.1, -0.06); p.lineTo(-0.26, -0.1); p.bezierCurveTo(-0.18, -0.24, -0.04, -0.27, 0.08, -0.26); p.lineTo(-0.02, -0.33); p.bezierCurveTo(0.2, -0.42, 0.44, -0.36, 0.5, -0.12); p.closePath(); };
/** The same fire, standing up. */
const torch = (p) => { p.moveTo(0, -0.5); p.bezierCurveTo(-0.34, -0.48, -0.42, -0.2, -0.34, 0.04); p.bezierCurveTo(-0.3, 0.14, -0.26, 0.18, -0.24, 0.28); p.bezierCurveTo(-0.16, 0.2, -0.14, 0.14, -0.13, 0.06); p.bezierCurveTo(-0.06, 0.2, -0.02, 0.34, -0.08, 0.5); p.bezierCurveTo(0.14, 0.36, 0.2, 0.2, 0.18, 0.02); p.bezierCurveTo(0.24, 0.06, 0.26, 0.12, 0.27, 0.2); p.bezierCurveTo(0.44, -0.06, 0.42, -0.46, 0, -0.5); p.closePath(); };
const bolt = poly([[0.16, 0.5], [-0.3, -0.06], [-0.04, -0.06], [-0.18, -0.5], [0.3, 0.12], [0.04, 0.12]]);
const sun = [round(24, (k) => (k % 2 ? 0.34 : 0.5))];
const slash = (x) => poly([[x + 0.02, 0.4], [x + 0.2, 0.4], [x + 0.0, -0.4], [x - 0.18, -0.4]]);
const checks = Array.from({ length: 8 }, (_, k) => { const x = -0.5 + (k % 4) * 0.25, y = -0.25 + Math.floor(k / 4) * 0.25 - 0, o = Math.floor(k / 4) % 2 ? 0.125 : 0; return poly([[x + o, y], [x + o + 0.125, y], [x + o + 0.125, y + 0.25], [x + o, y + 0.25]]); });

/** One emblem, about one unit across, made of one or more outlines. */
export const MOTIFS = {
  wave: [wave], checks, stripe: [slash(-0.27), slash(0), slash(0.27)], flame: [flame], sun, bolt: [bolt], wings: [wing],
  stars: [at(star(), -0.08, -0.04, 0.8), at(star(), 0.37, 0.32, 0.3), at(star(), 0.36, -0.32, 0.22)], hearts: [at(heart, -0.1, -0.04, 0.78), at(heart, 0.36, 0.26, 0.32)],
};
export const motif = (name) => (Object.hasOwn(MOTIFS, name ?? '') ? MOTIFS[name] : MOTIFS.checks);
/** The one outline that stands for the motif by itself, for a sign topper. */
const SOLO = { stars: [star()], hearts: [heart], flame: [torch] };
export const solo = (name) => SOLO[name] || motif(name);
/** Fills the emblem on a canvas, centred on (x, y) and `w` by `h` pixels. `lean` slants it backwards. */
export function stamp(g, name, x, y, w, h, fill, edge = null, line = 0.06, lean = 0) {
  g.save(); g.transform(w, 0, lean * h, -h, x, y); g.beginPath(); for (const draw of motif(name)) draw(g); g.restore();
  if (edge) { g.strokeStyle = edge; g.lineWidth = line * h * 2; g.lineJoin = 'round'; g.stroke(); } g.fillStyle = fill; g.fill();
}
