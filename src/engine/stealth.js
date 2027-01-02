// Marshall's sneaking kit: camouflage over the cab's own paint, a cardboard box on a roof rack, a red "!" that pops up over it, and green readout lettering. Looks only.
// Any cab whose content has `camo` (three patch colours over the body paint) gets it, on a model or on a body made in code. All of it is drawn here: no logos or art from any game.
import * as THREE from 'three';
import { box, merge, tint } from './geo.js';
import { canvas } from './livery.js';

const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const CARD = '#c1905a', SEAM = '#8f6538', TAPE = '#e2c48d', RACK = '#15181a', ALERT = '#ff1a1a';

// Big soft-shaped patches with hard edges, a good half metre across, so they still read as camouflage from the chase camera. `camoAt` gives the number of the patch, or -1 for plain paint.
const NOISE = `uniform vec3 camo[3];
float camoHash(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); }
float camoBlob(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
  return mix(mix(mix(camoHash(i), camoHash(i + e.yxx), f.x), mix(camoHash(i + e.xyx), camoHash(i + e.yyx), f.x), f.y), mix(mix(camoHash(i + e.xxy), camoHash(i + e.yxy), f.x), mix(camoHash(i + e.xyy), camoHash(i + e.yyy), f.x), f.y), f.z); }
int camoAt(vec3 at) { vec3 p = at * vec3(2.3, 2.9, 1.7); p += .5 * camoBlob(p * 2.1 + 7.);
  return camoBlob(p + 31.) > .63 ? 2 : camoBlob(p + 11.) > .58 ? 0 : camoBlob(p * 1.1 + 53.) > .64 ? 1 : -1; }`;
const pickCamo = (from) => `{ int n = camoAt(${from}); for (int i = 0; i < 3; i++) if (i == n) `;

/** The same deal as flagPaint() in pride.js: uniforms and shader text for sprayable() in cabs.js. Leaves `tone`. `lay` puts it on: thicker than a respray, and over
 *  neighbouring hues too, or the model's own paint would shine through the black. */
export function camoPaint(camo, from) {
  return { key: 'camo', uniforms: { under: { value: new THREE.Vector3(from.r, from.g, from.b) }, camo: { value: camo.map((c) => { const k = new THREE.Color(c); return new THREE.Vector3(k.r - from.r, k.g - from.g, k.b - from.b); }) } }, declare: `uniform vec3 under;\n${NOISE}`, pick: `vec3 tone = spray; ${pickCamo('vCab')}tone = camo[i]; }`,
    lay: 'diffuseColor.rgb = mix(c, (tone + under) * (top / bright), smoothstep(.1, .6, n / top / coat.w) * smoothstep(.8, .93, dot(d / n, coat.xyz)));', matte: true };
}
/** Camouflage for a plain material, on a body made in code. Its own colour shows between the patches, so a paint still works. */
export function camoCoat(material, camo) {
  material.roughness = 0.85; material.envMapIntensity = 0.2; const value = camo.map((c) => new THREE.Color(c)); material.customProgramCacheKey = () => 'camo-coat';
  material.onBeforeCompile = (s) => {
    s.uniforms.camo = { value }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCamo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCamo = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCamo;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\n${pickCamo('vCamo')}diffuseColor.rgb = camo[i]; }`);
  };
  return material;
}

/** Words as large as fit on lines of equal height. */
function lines(g, words, x, y, w, h) {
  const row = h / words.length; let size = row * 0.98; g.textAlign = 'center'; g.textBaseline = 'middle';
  do g.font = `800 ${size -= 2}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`; while (size > 8 && words.some((t) => g.measureText(t).width > w));
  words.forEach((t, i) => g.fillText(t, x + w / 2, y + row * (i + 0.54)));
}
/** A line of text in two halves, as even as the words allow. */
export function halves(text) {
  const words = text.trim().split(/\s+/); if (words.length < 2) return words;
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]); return cuts.reduce((a, b) => (Math.max(b[0].length, b[1].length) < Math.max(a[0].length, a[1].length) ? b : a));
}
/** One face of the box: tape down the middle, the tagline stencilled on, and a slot to peep out of. */
const boxArt = (text, w, h) => canvas(w, h, (g) => {
  g.fillStyle = CARD; g.fillRect(0, 0, w, h); g.fillStyle = TAPE; g.fillRect(w * 0.44, 0, w * 0.12, h * 0.2); g.strokeStyle = SEAM; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
  g.fillStyle = '#1a120a'; g.fillRect(w * 0.37, h * 0.1, w * 0.26, h * 0.13); g.fillStyle = '#2b2118'; lines(g, halves(text), w * 0.06, h * 0.28, w * 0.88, h * 0.66);
});
/** The tagline in green on a dark screen, for the tail. */
export function readout({ tagline = '', accent }, w, h) {
  const art = canvas(1024, Math.round((1024 * h) / w), (g, W, H) => {
    g.fillStyle = '#06130e'; g.fillRect(0, 0, W, H); g.strokeStyle = accent; g.lineWidth = 8; g.strokeRect(10, 10, W - 20, H - 20); g.fillStyle = accent; lines(g, [tagline], 40, H * 0.14, W - 80, H * 0.74);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: art })); m.rotation.y = Math.PI; return m;
}

/** An exclamation mark that looks the same from every side: a bar wider at the top, and a dot. `grow` fattens it, for the outline. */
function bang(h, color, grow = 0) {
  const bar = new THREE.CylinderGeometry(h * 0.15 + grow, h * 0.085 + grow, h * 0.66 + grow * 2, 10).translate(0, h * 0.67, 0), dot = new THREE.SphereGeometry(h * 0.115 + grow, 12, 8).translate(0, h * 0.115, 0); return merge([tint(bar, color), tint(dot, color)]);
}
/** What stands on the roof instead of a lit sign: rack, box and "!". `y` is the roof under it. Every few seconds the "!" jumps, unless motion is turned down. */
export function lookout({ accent, tagline = 'TAXI' }, y, z, tall = 0.5) {
  const g = new THREE.Group(), W = 0.96, H = 0.38, D = 0.64, up = 0.09, solid = (list) => { const m = new THREE.Mesh(merge(list), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = true; g.add(m); };
  solid([
    ...[-1, 1].flatMap((s) => [box(0.05, 0.05, D + 0.22, s * (W / 2 + 0.07), up - 0.02, 0, RACK), box(W + 0.18, 0.05, 0.05, 0, up - 0.02, s * (D / 2 + 0.09), RACK), ...[-1, 1].map((t) => box(0.05, 0.1, 0.05, s * (W / 2 + 0.07), 0.02, t * (D / 2 + 0.02), RACK))]),
    box(W, H, D, 0, up + H / 2, 0, CARD), box(0.11, 0.008, D + 0.006, 0, up + H + 0.002, 0, TAPE), ...[-1, 1].map((s) => box(W / 2 - 0.01, 0.012, 0.02, (s * W) / 4, up + H + 0.002, 0, SEAM)),
    ...[-1, 1].map((s) => box(0.03, H + 0.03, D + 0.03, s * W * 0.43, up + H / 2, 0, '#2f3628')),                  // straps
  ]);
  const glow = new THREE.Mesh(merge([-1, 1].flatMap((s) => [box(0.025, 0.022, D + 0.2, s * (W / 2 + 0.1), up - 0.02, 0, accent), box(W + 0.16, 0.022, 0.02, 0, up - 0.02, s * (D / 2 + 0.118), accent)])), new THREE.MeshBasicMaterial({ vertexColors: true })); g.add(glow);
  const long = new THREE.MeshLambertMaterial({ map: boxArt(tagline, 512, 224) }), short = new THREE.MeshLambertMaterial({ map: boxArt(tagline, 384, 224) });
  for (const k of [0, 1, 2, 3]) { const end = k % 2, m = new THREE.Mesh(new THREE.PlaneGeometry(end ? D : W * 0.82, H), end ? short : long), a = (k * Math.PI) / 2, out = (end ? W : D) / 2 + 0.004; m.position.set(Math.sin(a) * out, up + H / 2, Math.cos(a) * out); m.rotation.y = a; g.add(m); }
  const sign = new THREE.Group(), red = new THREE.Mesh(bang(tall, ALERT), new THREE.MeshBasicMaterial({ vertexColors: true })), rim = new THREE.Mesh(bang(tall, '#1a0404', 0.022), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  red.castShadow = true; sign.add(red, rim); sign.position.y = up + H + 0.025; g.add(sign);
  const calm = still(); red.onBeforeRender = () => { if (calm) return; const t = (performance.now() / 1000) % 3.2, hop = t < 0.45 ? Math.sin((t / 0.45) * Math.PI) : 0; sign.scale.set(1 + hop * 0.12, 1 + hop * 0.3, 1 + hop * 0.12); };
  g.position.set(0, y, z); return g;
}
