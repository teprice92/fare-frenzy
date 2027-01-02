// San Francisco's landmarks (v0.15). Same rules and same frame as the builders in landmarkView.js, which calls them.
// Looks only. Every shape and name is made up: these are nods to kinds of building, not copies of any one of them.
import * as THREE from 'three';
import { cableCar } from './cableView.js';
import { tint } from './geo.js';
import { awning, blob, cut, each, sides, swept } from './landmarkMore.js';
import { STEADY } from './neon.js';

const TAU = Math.PI * 2, ORANGE = '#e2532e', DEEP = '#b93f22', CREAM = '#fff3dc', GOLD = '#e8b23e', STONE = '#e6cba6', GREEN = '#2f8f68', GLASS = '#33505c';
const quiet = { frame: '#fff3dc', mode: STEADY, t: 0.25 };
/** A half-round arch standing on y, its opening `w` wide, drawn as a dark panel with a pale edge. */
const arch = (k, x, y, z, w, h, c = GLASS, edge = CREAM) => { const pts = (r, rise) => [[-r, 0], [r, 0], [r, rise], ...Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * Math.PI) * r, rise + Math.sin((i / 8) * Math.PI) * r]), [-r, rise]]; k.add(tint(cut(pts(w / 2 + 0.4, h - w / 2), 0.3, x, y, z), edge), tint(cut(pts(w / 2, h - w / 2), 0.3, x, y, z + 0.08), c)); };
/** A pelican, standing, looking along +x. */
const pelican = (k, x, y, z, s = 1) => { k.add(tint(blob(1.1 * s, 1.35, 1, 0.9).rotateZ(0.35).translate(x, y + 1.9 * s, z), '#f4efe4'), tint(blob(0.42 * s, 1.15, 1, 0.9, 10).translate(x + 1.25 * s, y + 4 * s, z), '#fffaf0'), tint(new THREE.ConeGeometry(0.34 * s, 2.3 * s, 7).rotateZ(-Math.PI / 2 - 0.25).translate(x + 2.5 * s, y + 3.65 * s, z), '#f2a23a')); k.bar([x + 0.75 * s, y + 2.3 * s, z], [x + 1.1 * s, y + 3.9 * s, z], 0.24 * s, '#f4efe4', 7); for (const e of [-0.35, 0.35]) k.bar([x, y, z + e * s], [x, y + 1.1 * s, z + e * s], 0.09 * s, '#e08a2e', 5); };

export const BAY = {
  /** The toll plaza: two towers of the bridge in small, and a row of booths under a roof between them. */
  gateBridge(k) {
    sides((s) => { const x = s * 18; for (const z of [-2.1, 2.1]) k.box(3, 40, 1.5, x, 0, z, ORANGE, 0.82); each(5, (i) => k.box(2.6, 1.6, 4.4, x, 7 + i * 7.6, 0, i % 2 ? DEEP : ORANGE)); k.box(4.6, 3, 6.4, x, 0, 0, STONE).box(3.2, 1.2, 5.4, x, 39.4, 0, DEEP).ball(0.8, x, 41.4, 0, '#ffd9b0', 10); });
    // Main cables from tower to tower and down to the ground, with hangers.
    for (const z of [-1.9, 1.9]) { const sag = (u) => 19 + 20 * (2 * u - 1) ** 2; each(16, (i) => { const a = i / 16, b = (i + 1) / 16; k.bar([-18 + 36 * a, sag(a), z], [-18 + 36 * b, sag(b), z], 0.3, ORANGE, 6); if (i) k.bar([-18 + 36 * a, sag(a), z], [-18 + 36 * a, 11, z], 0.08, '#f2a27f', 4); }); sides((s) => k.bar([s * 18, 39, z], [s * 31.5, 0, z], 0.3, ORANGE, 6)); }
    k.box(36, 0.9, 7, 0, 10.2, 0, DEEP).box(38, 0.5, 9, 0, 8.2, 0, CREAM); each(5, (i) => { const x = -14 + i * 7; k.box(2.4, 8, 3, x, 0, 0, i % 2 ? CREAM : '#f3d8b8').panel(0, x, 2, 1.7, 2, 1.55, GLASS).box(2.6, 0.5, 3.2, x, 4.6, 0, ORANGE); if (i < 4) k.bar([x + 1.2, 1.3, 2], [x + 5.4, 1.9 + (i % 2) * 3.5, 2], 0.12, i % 2 ? '#fffaf0' : ORANGE, 5); });
    k.sign(k.name, 13.6, 33, 4.6, 3.9, { ...quiet, back: '#26343f' }); k.word('TOLLS PAID IN SMILES', 9.2, 20, 1.3, 4.6, '#26343f');
  },
  /** A rotunda by a lagoon, open on every side, with a curved colonnade either way. */
  fineRotunda(k) {
    const T = '#eab98a', P = '#f3cfa4', D = '#d98f5a', z = -14, ring = (n, r, f) => each(n, (i) => { const a = (i / n) * TAU; f(Math.sin(a) * r, z + Math.cos(a) * r, a); });
    k.cyl(15, 15.8, 1.2, 0, 0, z, P, 8).cyl(12.6, 12.6, 3.6, 0, 16.4, z, T, 32).cyl(13.3, 13.3, 0.8, 0, 16, z, P, 32).cyl(13.4, 13.2, 0.9, 0, 20, z, P, 32).cyl(10.8, 11.4, 4, 0, 20.9, z, T, 24).cyl(11.3, 11.3, 0.6, 0, 24.7, z, P, 24).dome(10.8, 0, 25, z, D, 0.92, 28).cyl(1.4, 1.8, 1.6, 0, 34.6, z, P, 10).ball(1, 0, 36.9, z, GOLD, 10);
    ring(16, 12, (x, q, a) => { if (k.h && Math.abs(Math.sin(a)) < 0.25 && Math.cos(a) > 0) return; k.cyl(0.85, 1, 14.4, x, 1.2, q, P, 9).cyl(1.3, 1, 0.9, x, 15.2, q, T, 8); }); ring(8, 11.2, (x, q) => k.box(1.5, 2.6, 1.5, x, 20.9, q, P)); k.cyl(9.4, 9.4, 14, 0, 1.2, z, '#a8663e', 20, true).dome(9.4, 0, 15.1, z, '#c27d4c', 0.15, 20);
    sides((s) => { each(8, (i, u) => { const x = s * (19 + u * 17), q = -22 + Math.sin(u * 1.5) * 7; for (const e of [-1.8, 1.8]) k.cyl(0.62, 0.74, 11, x, 0.6, q + e, P, 8); if (i % 3 === 1) { k.box(3, 3.4, 4.6, x, 13.6, q, T).box(3.4, 0.5, 5, x, 17, q, P); k.add(tint(blob(0.9, 0.9, 1.5, 0.9, 8).translate(x, 18.6, q), P)); } else k.box(2.9, 2.2, 5, x, 11.6, q, T); k.box(3, 0.6, 5.6, x, 0, q, P); k.box(2.95, 0.5, 5.4, x, 13.5, q, P); }); k.shrub(s * 15.5, 1, 1.9, '#5b8f4b').shrub(s * 20, 3, 1.5, '#6a9f55').cyl(0.3, 0.5, 9, s * 34, 0, 1, '#7a5a3c', 6).add(tint(blob(3.2, 1, 1.1, 1, 10).translate(s * 34, 10.4, 1), '#4c8a48')); });
    // Swans on the lagoon.
    k.mover(0, 0, 18, (q) => each(3, (i) => { const a = i * 2.1, r = 5.5 + i * 1.6, x = Math.cos(a) * r * 2, w = Math.sin(a) * r * 0.9; q.add(tint(blob(0.9, 0.75, 0.6, 1.3, 10).translate(x, -0.4, w), '#ffffff'), tint(new THREE.TorusGeometry(0.5, 0.14, 6, 10, Math.PI * 1.1).rotateY(Math.PI / 2).translate(x, 0.5, w + 1), '#ffffff'), tint(new THREE.ConeGeometry(0.12, 0.45, 5).rotateX(Math.PI / 2).translate(x, 0.55, w + 1.75), '#f2902e')); }), (g, t) => { g.position.x = Math.sin(t * 0.12) * 6; });
    k.sign(k.name, 3.2, 26, 2.8, 31.2, { ...quiet, back: '#7d4a30' });
  },
  /** Two sheds of fish and a round sign as big as a house, with the crab that pays for it all. */
  crabWharf(k) {
    sides((s) => { const x = s * 19.5; k.box(23, 7, 9, x, 0, -3.5, s < 0 ? '#3b7f93' : '#e7d3ae').gable(25, 4.6, 11, x, 7, -3.5, '#8c3a30').windows(23, 9, x, -3.5, 3.2, 7, { sides: [0], row: 3.4, bay: 3.8, fill: 0.6 }); awning(k, 23, 2.4, x, 3.5, 2, s < 0 ? '#ff5a46' : '#2f7f9c'); each(4, (i) => { const c = x - 8 + i * 5.2; k.box(3.6, 1.1, 1.5, c, 0, 3, '#9a6a42').add(tint(blob(1.4, 1.1, 0.4, 0.5, 8).translate(c, 1.2, 3), i % 2 ? '#ff6a4a' : '#dfe8ee')); }); });
    k.word('SOURDOUGH', 5.9, 14, 1.6, 1.25, CREAM, 0, -19.5).word('STEAMED TODAY', 5.9, 16, 1.6, 1.25, '#a5302a', 0, 19.5);
    // The sign: a ship's wheel on a post.
    for (const x of [-1.6, 1.6]) k.box(0.9, 15, 0.9, x, 0, -1, '#e9dfc8'); const Y = 21; k.add(tint(new THREE.CylinderGeometry(9, 9, 1.2, 36).rotateX(Math.PI / 2).translate(0, Y, -1), '#1f5f86'), tint(new THREE.TorusGeometry(9, 0.8, 8, 40).translate(0, Y, -1), CREAM)); each(8, (i) => { const a = (i / 8) * TAU + 0.39; k.bar([Math.cos(a) * 9, Y + Math.sin(a) * 9, -1], [Math.cos(a) * 11.4, Y + Math.sin(a) * 11.4, -1], 0.5, '#c98a45', 7); });
    for (const q of [0, 2]) k.word('CRABAPPLE', Y + 4.4, 12.6, 2.7, q ? 1.74 : -0.26, CREAM, q).word('WHARF', Y - 5.2, 8.6, 2.7, q ? 1.74 : -0.26, '#ffd45a', q);
    k.mover(0, Y - 0.3, 0.1, (q) => { const R = '#f0442f', L = '#c22f20'; q.add(tint(blob(2.9, 1.15, 0.72, 0.34).translate(0, 0, 0), R), tint(blob(1, 1, 1, 0.5, 8).scale(1, 0.7, 1).translate(0, -0.5, 0.9), '#ff8a5e')); sides((s) => { each(3, (i) => { q.bar([s * 2.5, -0.5 - i * 0.5, 0], [s * (4.7 - i * 0.4), 0.2 - i, 0.1], 0.24, L, 5).bar([s * (4.7 - i * 0.4), 0.2 - i, 0.1], [s * (5.3 - i * 0.5), -1.5 - i * 0.7, 0.1], 0.17, L, 5); }); q.bar([s * 2.5, 0.7, 0], [s * 4.4, 2, 0.1], 0.36, R, 6).add(tint(blob(1.1, 0.8, 1.15, 0.5, 10).translate(s * 4.5, 3, 0.1), R), tint(new THREE.ConeGeometry(0.42, 1.5, 6).rotateZ(s * 0.5).translate(s * 4.1, 4.1, 0.2), '#ff8a5e')); q.bar([s * 0.8, 1.7, 0.2], [s * 0.9, 2.8, 0.4], 0.12, L, 5).ball(0.34, s * 0.9, 2.95, 0.4, '#16181f', 8); }); }, (g, t) => { g.rotation.z = Math.sin(t * 1.7) * 0.09; });
    each(3, (i) => k.cyl(0.28, 0.32, 3.4, -5 + i * 5, 0, 7.4, '#7a5a3c', 7)); pelican(k, 0, 3.4, 7.4, 0.55);
  },
  /** The landing for boats to the rock: a terminal, a searchlight tower, and the bird it is named after. */
  prisonRock(k) {
    k.box(44, 8, 9, 0, 0, -3.5, '#e8e2d2').box(45, 1, 10, 0, 8, -3.5, '#4f8296').windows(44, 9, 0, -3.5, 1, 7, { sides: [0], bay: 4, row: 6, tall: 0.6, fill: 0.62 }).box(20, 4, 7, 6, 9, -4, '#d6dfe0').windows(20, 7, 6, -4, 9.3, 12.8, { sides: [0, 1, 3], row: 3.4, bay: 2.8, fill: 0.7 }).box(21, 0.7, 8, 6, 13, -4, '#4f8296');
    k.sign(k.name, 6.2, 30, 3, 1.9, { ...quiet, back: '#2b4653' }); k.word('ONE WAY? RETURN? YOUR CALL', 3, 22, 1.2, 1.14, '#2b4653');
    for (const [x, z] of [[-26.6, -5.6], [-24.4, -5.6], [-26.6, -3.4], [-24.4, -3.4]]) k.bar([x, 0, z], [x, 16, z], 0.22, '#6d7f86', 5); each(4, (i) => { k.bar([-26.6, i * 4, -3.4], [-24.4, i * 4 + 4, -3.4], 0.12, '#6d7f86', 4).bar([-24.4, i * 4, -3.4], [-26.6, i * 4 + 4, -3.4], 0.12, '#6d7f86', 4); }); k.box(4.4, 0.5, 4.4, -25.5, 16, -4.5, '#4f8296').box(3, 2.6, 3, -25.5, 16.5, -4.5, CREAM).windows(3, 3, -25.5, -4.5, 16.9, 18.7, { row: 1.8, bay: 1.4, fill: 0.8 }).roof(5, 2, 5, -25.5, 19.1, -4.5, '#4f8296');
    k.mover(-25.5, 22, -4.5, (q) => q.cyl(0.9, 0.7, 1.4, 0, -0.7, 0, '#39464d', 12).add(tint(new THREE.CylinderGeometry(0.8, 0.8, 0.2, 14).rotateX(Math.PI / 2).translate(0, 0, 0.8), '#fff8cf')), (g, t) => { g.rotation.y = t * 0.6; });
    each(5, (i) => { const x = 24 + (i % 2) * 2.4; k.cyl(0.35, 0.4, 2.6 + i * 0.35, x, 0, -6 + i * 2.2, '#7a5a3c', 7); }); pelican(k, 15, 13.7, -4, 1.9); pelican(k, 24, 2.6, -6, 0.5); pelican(k, 26.4, 3.3, 0.4, 0.5);
  },
  /** A road sign for the road itself: a pink ribbon of hairpins as high as the hill. */
  switchbackGarden(k) {
    k.box(30, 8, 15, 0, 0, -6, '#f2dccf').box(31.4, 0.9, 16.4, 0, 8, -6, '#c2568c').windows(30, 15, 0, -6, 0.6, 7.6, { bay: 4.2, row: 6.6, tall: 0.62, fill: 0.56 }); arch(k, 0, 0, 1.6, 3.6, 5.6, '#7c3658');
    k.add(tint(cut([[-12, 0], [12, 0], [13, 1.5], [13, 29], [12, 31], [-12, 31], [-13, 29], [-13, 1.5]], 1.6, 0, 10.5, -8), '#2f6d57'), tint(cut([[-11.4, 1], [11.4, 1], [12, 2], [12, 28.5], [11.4, 30], [-11.4, 30], [-12, 28.5], [-12, 2]], 1.8, 0, 10.5, -8), '#3f8a6b')); for (const x of [-9, 9]) k.box(1.2, 3, 1.2, x, 8.8, -8, '#4a5a52');
    const pts = []; for (let i = 0; i <= 84; i++) { const u = i / 84, y = 13 + u * 26; pts.push([Math.sin(u * Math.PI * 6) * 8.2 * (1 - u * 0.25), y]); } for (const q of [1, -1]) { const z = -8 + q * 1.25; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i]; k.bar([a, b, z], [c, d, z], 1.15, '#ffe9f2', 6).bar([a, b, z + q * 0.45], [c, d, z + q * 0.45], 0.85, '#ef5f9f', 6); } }
    k.add(tint(new THREE.ConeGeometry(2.6, 4, 3).scale(1, 1, 0.5).translate(0, 41.3, -8), '#ef5f9f')); k.sign(k.name, 10.4, 19, 2.9, 2.2, { ...quiet, back: '#7c3658' });
    each(7, (i) => { const x = -15 + i * 5; if (Math.abs(x) < 3) return; k.box(3.4, 1, 2.2, x, 0, 6.5 + (i % 2) * 3, '#b5593c'); each(4, (n) => k.add(tint(blob(0.75, 1, 0.9, 1, 7).translate(x - 1.1 + n * 0.75, 1.5, 6.5 + (i % 2) * 3), ['#ff6fae', '#ffd45a', '#b779e8', '#ff8a66'][(i + n) % 4]))); });
  },
  /** A tower like the business end of a fire hose, fluted from top to bottom, with a brass nozzle. */
  hoseTower(k) {
    const W = '#f7e8c8', S = '#e6cf9f'; k.box(26, 7, 21, 0, 0, -1, W).box(27, 1, 22, 0, 7, -1, S).windows(26, 21, 0, -1, 0.8, 6.8, { row: 5.8, bay: 3.6, tall: 0.62 }); arch(k, 0, 0, 9.7, 3.6, 5.4, '#7a3a2a', S); k.cyl(7.4, 8.2, 3, 0, 8, -1, S, 24);
    k.cyl(5, 6.2, 50, 0, 10, -1, W, 24); each(16, (i) => { const a = (i / 16) * TAU; k.bar([Math.cos(a) * 6.2, 10, -1 + Math.sin(a) * 6.2], [Math.cos(a) * 5.05, 60, -1 + Math.sin(a) * 5.05], 0.5, S, 5); });
    k.cyl(6, 5.4, 1.2, 0, 60, -1, S, 24).cyl(4, 4, 6, 0, 61.2, -1, GLASS, 16); each(10, (i) => { const a = (i / 10) * TAU; k.box(1.3, 6, 1.3, Math.cos(a) * 4.8, 61.2, -1 + Math.sin(a) * 4.8, W); }); k.cyl(5.9, 5.9, 1.2, 0, 67.2, -1, S, 24).cyl(4.6, 5.2, 2, 0, 68.4, -1, GOLD, 20).cyl(2.4, 4.2, 4.2, 0, 70.4, -1, GOLD, 20).cyl(2.9, 2.9, 0.9, 0, 74.6, -1, '#c98f2a', 20).cyl(1.9, 2.1, 0.3, 0, 75.4, -1, '#5a3c14', 16);
    // The hose: coiled round the foot, then up to the top.
    const hose = []; for (let i = 0; i <= 150; i++) { const a = i * 0.25, up = Math.max(0, i - 40) / 110; hose.push([Math.cos(a) * (i < 40 ? 9.4 : 7 - up * 1.1), 8.8 + (i < 40 ? i * 0.045 : 1.8 + up * 47), -1 + Math.sin(a) * (i < 40 ? 9.4 : 7 - up * 1.1)]); } for (let i = 1; i < hose.length; i++) k.bar(hose[i - 1], hose[i], 0.42, i % 14 < 2 ? GOLD : '#c8392c', 6);
    k.sign(k.name, 10, 20, 2.9, 10.2, { ...quiet, back: '#8c2f24' }); sides((s) => { k.cyl(0.9, 1.1, 2, s * 10.5, 0, 11.6, '#d23a2c', 10).dome(0.95, s * 10.5, 2, 11.6, '#d23a2c', 0.9, 10).ball(0.3, s * 10.5, 3, 11.6, GOLD, 8).cyl(0.45, 0.45, 0.5, s * 10.5 + s * 1.1, 0.9, 11.6, GOLD, 8); });
  },
  /** A long hall of arches on the water, and a clock tower to set your meter by. */
  ferryClock(k) {
    const S = '#eadcc0', D = '#cdb78e', B = '#6a7f86'; k.box(72, 11, 18, 0, 0, -2, S).box(73.4, 1, 19.4, 0, 11, -2, D).box(72.8, 0.7, 18.8, 0, 5.8, -2, D).gable(18, 3.6, 72, 0, 0, 0, B).solid.at(-1).rotateY(Math.PI / 2).translate(0, 12, -2);
    each(17, (i) => { const x = -34 + i * 4.25; if (Math.abs(x) < 5.5) return; arch(k, x, 0, 7.1, 2.9, 5); k.panel(0, x, 7.2, 1.9, 2.8, 7.1, GLASS); }); k.windows(72, 18, 0, -2, 1, 11, { sides: [2], row: 4.6, bay: 4.2 });
    k.box(13, 16, 4, 0, 0, 6.4, S).box(14, 1, 5, 0, 16, 6.4, D); arch(k, 0, 0, 8.5, 7, 9, '#3c4c55'); k.box(10, 40, 10, 0, 0, -2, S); for (const y of [20, 27, 34]) { k.box(10.5, 0.6, 10.5, 0, y, -2, D); k.windows(10, 10, 0, -2, y + 1, y + 6, { row: 5, bay: 2.8, fill: 0.34 }); } k.box(11.4, 1, 11.4, 0, 40, -2, D).box(10.6, 10, 10.6, 0, 41, -2, S).box(11.6, 0.9, 11.6, 0, 51, -2, D); for (let q = 0; q < 4; q++) k.clock(q, 46, 4.1, 5.4, 0, -2);
    for (const [w, y, h] of [[8, 51.9, 5], [6, 57.9, 4.4]]) { k.box(w * 0.66, h, w * 0.66, 0, y, -2, GLASS).box(w + 0.6, 0.7, w + 0.6, 0, y + h, -2, D); each(4, (i) => { const [a, b] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i]; k.box(1.3, h, 1.3, a * (w / 2 - 0.6), y, -2 + b * (w / 2 - 0.6), S); }); } k.cyl(0.4, 2.6, 4.6, 0, 63, -2, B, 8).bar([0, 67, -2], [0, 73, -2], 0.13, '#e9eef2').ball(0.4, 0, 73, -2, GOLD, 8).mover(0, 71.4, -2, (q) => q.box(3.4, 1.9, 0.08, 1.8, -0.9, 0, ORANGE), (g, t) => { g.rotation.y = Math.sin(t * 1.3) * 0.35 + 0.6; });
    k.sign(k.name, 13.2, 11.4, 2.5, 8.8, { ...quiet, back: '#25464e' }); sides((s) => k.word(s < 0 ? 'FERRIES' : 'FARES', 12.2, 11, 2.3, 7.9, '#25464e', 0, s * 22));
  },
  /** Three roofs of green tile over the street into another town. */
  jadeGate(k) {
    const T = '#2f9a70', D = '#1f6b50', R = '#c8352c'; for (const [x, h] of [[-20.5, 11], [-8, 15], [8, 15], [20.5, 11]]) { k.box(3.4, h, 4.6, x, 0, 0, '#e9dcc2').box(4.4, 1.6, 5.6, x, 0, 0, '#bfae8e').box(2.2, h - 4, 4.8, x, 2.6, 0, R); }
    k.box(21, 2.4, 2.6, 0, 13, 0, R).box(20, 0.7, 2.9, 0, 12.6, 0, GOLD).box(18.6, 1, 5, 0, 15.4, 0, '#1f4f8f'); swept(k, 25, 10, 0, 16.6, 0, 4, T, D); k.box(13, 1, 1, 0, 20.3, 0, D); sides((s) => { k.box(14, 1.9, 2.4, s * 14.3, 9.4, 0, R).box(13, 0.6, 2.7, s * 14.3, 9, 0, GOLD).box(12, 0.8, 4.4, s * 14.3, 11.3, 0, '#1f4f8f'); swept(k, 16.5, 8.4, s * 15, 12.2, 0, 3, T, D); k.add(tint(blob(0.9, 1.6, 0.9, 0.7, 9).rotateZ(s * 0.5).translate(s * 5.6, 21.8, 0), GOLD), tint(new THREE.ConeGeometry(0.5, 2.6, 6).rotateZ(s * 0.9).translate(s * 7.4, 22.6, 0), GOLD)); }); k.ball(0.95, 0, 22, 0, '#ffd45a', 12);
    for (const q of [0, 2]) k.word('JADE KITE', 14.3, 12, 2, 1.45, '#ffe08a', q);
    // Lion dogs, and lanterns across every way in.
    sides((s) => { const x = s * 24, z = 7.5; k.box(4, 1.8, 4.4, x, 0, z, '#bfae8e').add(tint(blob(1.4, 0.95, 1.1, 1.2, 10).translate(x, 3, z - 0.3), '#d8d2c0'), tint(blob(1.15, 1, 1, 1, 10).translate(x, 4.9, z + 0.6), '#e9e3d2'), tint(blob(0.6, 1.1, 0.8, 1, 8).translate(x, 4.6, z + 1.6), '#d8d2c0')); each(7, (i) => { const a = (i / 7) * TAU; k.ball(0.42, x + Math.cos(a) * 1.05, 5.1 + Math.sin(a) * 1.05, z + 0.3, '#b9b29c', 6); }); });
    k.mover(0, 11.6, 0, (q) => { each(5, (i) => { const x = -5 + i * 2.5; q.add(tint(blob(0.72, 1, 1.15, 1, 10).translate(x, -1.2, 0), i % 2 ? '#ffb13c' : '#e8382c')).cyl(0.3, 0.3, 0.2, x, -0.5, 0, GOLD, 8).bar([x, -0.3, 0], [x, 1, 0], 0.05, '#3a2a20', 4).bar([x, -2, 0], [x, -2.9, 0], 0.08, GOLD, 4); }); }, (g, t) => { g.rotation.x = Math.sin(t * 1.6) * 0.07; });
    k.sign(k.name, 5.6, 9, 1.7, 2.7, { ...quiet, s: 0, back: '#1f6b50' });
  },
  /** An office pyramid that ends in the point of a spindle, with the thread still on it. */
  spirePyramid(k) {
    const W = '#f6efdf', G = '#3b4f5f', H = 150, half = (y) => 21 * (1 - y / 176), N = 38; each(4, (q) => { each(5, (i) => { const s = -17 + i * 8.5, [a, b] = [[s, 20.4], [20.4, s], [s, -20.4], [-20.4, s]][q]; k.bar([a, 0, b], [a * 0.97 + (q % 2 ? 0 : 3.2), 8, b * 0.97 + (q % 2 ? 3.2 : 0)], 0.75, W, 6).bar([a, 0, b], [a * 0.97 - (q % 2 ? 0 : 3.2), 8, b * 0.97 - (q % 2 ? 3.2 : 0)], 0.75, W, 6); }); });
    k.box(34, 8, 34, 0, 0, 0, G).windows(34, 34, 0, 0, 0.5, 7.5, { row: 6.4, bay: 4, tall: 0.76, fill: 0.86, glass: '#5b7f8c' }); each(N, (i) => { const y = 8 + (i * (H - 8)) / N, h = (H - 8) / N, w = half(y) * 2; k.box(w, h * 0.5, w, 0, y, 0, W).box(w - 0.7, h * 0.52, w - 0.7, 0, y + h * 0.48, 0, i % 2 ? G : '#465d6e'); });
    sides((s) => k.box(4, 62, 7, s * 8.4, 78, 0, '#e7dcc6', 0.55)); k.cyl(1.2, 4, 14, 0, H - 1, 0, W, 4).lathe([[1.2, 163], [1.9, 165], [1, 168], [0.5, 172], [0.05, 178]], 0, 0, GOLD, 12);
    const P = '#e0566f', th = []; for (let i = 0; i <= 84; i++) { const a = i * 0.42, y = 152 + i * 0.12; th.push([Math.cos(a) * (3.9 - i * 0.02), y, Math.sin(a) * (3.9 - i * 0.02)]); } for (let i = 1; i < th.length; i++) k.bar(th[i - 1], th[i], 0.34, P, 5); const tail = (u) => [3.9 - u * 1.5 + Math.sin(u * 5) * 2 + u * 14, 152 - u * 140, half(152 - u * 140) + 1.3]; each(40, (i) => k.bar(tail(i / 40), tail((i + 1) / 40), 0.32, P, 5));
    k.sign(k.name, 10.6, 27, 3.6, 21.6, { ...quiet, back: '#2b3a47' });
  },
  /** Where the line ends: the car comes round on a wooden table, pushed by hand. */
  turntable(k) {
    const R = '#a5302a'; k.cyl(7.6, 7.9, 0.5, 0, 0, 0, '#8d8577', 36).circle(7.5, 0, 0.55, 0, 0.18, GOLD); each(28, (i) => { const a = (i / 28) * TAU; k.bar([Math.cos(a) * 9.4, 0, Math.sin(a) * 9.4], [Math.cos(a) * 9.4, 1.1, Math.sin(a) * 9.4], 0.08, GOLD, 5); });
    k.mover(0, 0.5, 0, (q) => { each(9, (i) => { const x = -6 + i * 1.5, l = Math.sqrt(49 - x * x) * 2; q.box(1.42, 0.2, l, x, 0, 0, i % 2 ? '#a8753f' : '#996735'); }); for (const x of [-0.55, 0.55]) q.box(0.12, 0.1, 13.6, x, 0.2, 0, '#4b4f55'); q.add(cableCar().translate(0, 0.25, 0)); each(3, (i) => { const x = -1.4 + i * 1.4; q.add(tint(new THREE.CapsuleGeometry(0.24, 0.75, 3, 7).rotateX(0.5).translate(x, 0.95, -5.5), ['#2f5f8a', '#7c3658', '#3f7a52'][i]), tint(new THREE.SphereGeometry(0.19, 8, 6).translate(x, 1.72, -5.15), '#d9a27c')); }); }, (g, t) => { const u = (t % 16) / 16, s = Math.min(1, u * 1.7); g.rotation.y = (Math.floor(t / 16) + s * s * (3 - 2 * s)) * Math.PI; });
    k.box(10, 7, 10, -16, 0, -14, '#f0dfb8').gable(12, 3.6, 12, -16, 7, -14, '#7d2a24').windows(10, 10, -16, -14, 1, 6.6, { bay: 3, row: 5.4, tall: 0.6 }).box(3, 4, 0.3, -16, 0, -8.9, R); awning(k, 10, 2.2, -16, 4.9, -8, R); k.word('TICKETS & TALL TALES', 6.3, 8.6, 0.9, -8.9, '#7d2a24', 0, -16);
    k.box(1.6, 17, 1.6, 14.5, 0, -15.5, '#5a3a24').box(3, 1, 3, 14.5, 0, -15.5, '#8d8577').bar([14.5, 15.5, -15.5], [14.5, 15.5, -11], 0.28, GOLD, 6); k.mover(14.5, 15.2, -11.6, (q) => q.lathe([[0.3, 0], [1, -0.5], [1.5, -2], [2.3, -3.6], [2.5, -4]], 0, 0, GOLD, 18).ball(0.5, 0, -4.2, 0, '#7a5214', 8), (g, t) => { g.rotation.z = Math.sin(t * 2.4) * 0.28 * (0.5 + 0.5 * Math.sin(t * 0.4)); }); k.ball(1, 14.5, 18, -15.5, GOLD, 10);
    k.box(26, 0.8, 0.8, 1.5, 12.6, -19.5, '#5a3a24'); for (const x of [-10.5, 13.5]) k.box(0.8, 13, 0.8, x, 0, -19.5, '#5a3a24'); k.sign(k.name, 15, 26, 4, -18.6, { ...quiet, s: 1.5, back: R });
  },
  /** Six old ladies in a row, each in her best colours. */
  paintedRow(k) {
    const C = [['#f6a9b8', '#b8476a'], ['#a9d3c4', '#2f7566'], ['#f8df9a', '#b8742a'], ['#b9c3ea', '#45559c'], ['#f3bb94', '#a84d2c'], ['#d3b3e3', '#76439a']], W = 12.6; C.forEach(([c, d], i) => {
      const x = (i - 2.5) * W, b = x - 2.7, t = '#fff8ea'; k.box(W - 0.4, 11, 15, x, 0, -4, c).gable(W + 0.5, 6.4, 16.4, x, 11, -4, c).box(W, 0.6, 15.6, x, 5.4, -4, t).box(W, 0.7, 15.8, x, 10.7, -4, t);
      // The edge of the gable, a fan window in it, and a bay of three sides up two floors.
      sides((s) => k.bar([x + s * (W / 2 + 0.25), 11, 4.3], [x, 17.5, 4.3], 0.34, t, 5)); k.add(tint(new THREE.CircleGeometry(1.5, 16, 0, Math.PI).translate(x, 12.6, 4.26), GLASS), tint(new THREE.RingGeometry(1.5, 1.95, 16, 1, 0, Math.PI).translate(x, 12.6, 4.28), d)).ball(0.4, x, 17.9, 4.2, GOLD, 8).cyl(0.06, 0.3, 1.6, x, 18, 4.2, d, 6);
      k.add(tint(cut([[-3, 0], [3, 0], [1.9, 2.2], [-1.9, 2.2]], 9.6, 0, 0, 0).rotateX(-Math.PI / 2).translate(b, 5.5, -3.4).applyMatrix4(new THREE.Matrix4().makeScale(1, 1, -1)), c)); for (const y of [0.8, 6]) { k.panel(0, b, y + 0.6, 2.9, 3, 5.78, GLASS).box(4.3, 0.3, 0.5, b, y + 3.8, 5.7, d).box(4.3, 0.3, 0.5, b, y + 0.1, 5.7, t); } k.box(6.4, 0.5, 2.6, b, 10.1, 4.6, d);
      // Stairs to a door under a little porch.
      const e = x + 3.2; each(5, (n) => k.box(2.8, 0.42 * (5 - n), 0.55, e, 0, 4 + n * 0.55, '#cfc3ae')); k.box(1.7, 3.3, 0.2, e, 2.1, 3.6, d).panel(0, e, 3.6, 0.9, 1.3, 3.74, '#ffe3a8').gable(3.4, 1.4, 2, e, 5.9, 4.5, d); sides((s) => k.cyl(0.14, 0.14, 3.8, e + s * 1.4, 2.1, 5.3, t, 6)); k.panel(0, e, 7.1, 1.7, 2.4, 3.62, GLASS).box(2.3, 0.3, 0.4, e, 9.6, 3.6, d).shrub(b, 7.4, 0.8, i % 2 ? '#5b8f4b' : '#c95f86');
    });
    k.sign(k.name, 21.8, 30, 3.4, -3, { ...quiet, back: '#5b3a5e' }); sides((s) => k.box(0.7, 5, 0.7, s * 10, 15.4, -3.6, '#5b3a5e'));
  },
  /** The top of the steepest street there is: a deck, a telescope, and a sign that is not joking. */
  crestLookout(k) {
    k.box(30, 5, 14, 0, 0, -4, '#c9ab86').box(31.4, 0.5, 15.4, 0, 5, -4, '#8d6442'); each(11, (i) => { const x = -15 + i * 3; k.bar([x, 5.5, 3.2], [x, 6.8, 3.2], 0.1, '#fff3dc', 5); }); for (const y of [6.2, 6.8]) k.bar([-15.2, y, 3.2], [15.2, y, 3.2], 0.1, '#fff3dc', 5); arch(k, -9, 0, 3.1, 3, 4, '#5d4330');
    // The sign: a cab on a wedge, in a yellow diamond.
    const Y = 30; k.box(1.4, 20, 1.4, 0, 5, -6, '#59616a'); for (const q of [1, -1]) { const z = -6 + q * 0.75, D = (r, c, o) => k.add(tint(cut([[0, -r], [r, 0], [0, r], [-r, 0]], 0.3, 0, Y, z + q * o), c)); D(10.6, '#1b1d24', 0); D(10, '#ffc93f', 0.12); k.add(tint(cut([[-6, -3.4], [6, -3.4], [-6, 1.6]], 0.3, 0, Y, z + q * 0.3), '#1b1d24')); const a = -Math.atan2(5, 12), car = (g) => tint(g.rotateZ(a).translate(-0.4, Y + 0.9, z + q * 0.4), '#1b1d24'); k.add(car(new THREE.BoxGeometry(5, 1.3, 0.3)), car(new THREE.BoxGeometry(2.8, 1.3, 0.3).translate(-0.2, 1.1, 0))); for (const w of [-1.5, 1.5]) k.add(car(new THREE.CylinderGeometry(0.65, 0.65, 0.4, 12).rotateX(Math.PI / 2).translate(w, -0.8, 0))); }
    k.sign('HOLD ON', 17, 13, 3, -4.6, { ...quiet, back: '#1b1d24', c: '#ffc93f' }); k.sign(k.name, 3, 15, 2.1, 3.5, { ...quiet, s: 4.5, back: '#5d4330' });
    for (const x of [-10, 10]) { k.cyl(0.3, 0.45, 1.5, x, 5.5, 1, '#4f8296', 10); k.add(tint(new THREE.CylinderGeometry(0.34, 0.55, 2, 12).rotateX(Math.PI / 2 - 0.15).translate(x, 7.5, 1.2), '#4f8296'), tint(new THREE.CylinderGeometry(0.6, 0.6, 0.25, 12).rotateX(Math.PI / 2 - 0.15).translate(x, 7.35, 2.2), GOLD)); } k.shrub(-13, -9, 1.6, '#5b8f4b').shrub(13.4, 5, 1.3, GREEN);
  },
};
