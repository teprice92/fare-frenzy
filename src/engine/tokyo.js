// What the tokyo theme adds: rain, wet asphalt, stacked vertical signs, LED screens, lantern lanes, a railway with a train, gates over the boulevard, a shrine, radio masts, the skyline.
// Looks only. Everything solid here has its box in city.js; signs, gates, poles and vending machines are drive-through.
// Every word is a plain noun (noodles, camera, hotel). No real shops, brands or logos, and the masts and gates are nobody's landmark.
import * as THREE from 'three';
import { box, merge, Quads, tint } from './geo.js';
import { hash } from './look.js';
import { BULBS, PULSE, STEADY, SWEEP, SPILL, Tubes, tubesOf } from './neon.js';

const C = (h) => new THREE.Color(h), hot = (c, k) => c.clone().multiplyScalar(k), WARM = C('#ffbd73'), PAPER = C('#fff1dc'), COOL = C('#d9ecff');
const pipe = (a, b, h, x, y, z, color, n = 7) => tint(new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), color);
const blob = (r, x, y, z, color, n = 0, sy = 0.8) => tint(new THREE.IcosahedronGeometry(r, n).scale(1, sy, 1).translate(x, y, z), color);

// ---- lettering ----
/** Katakana as pen strokes on a 10 x 10 grid, so signs never depend on the fonts of the player's machine. */
const KANA = {
  ラ: '2,1 8,1|1,4 9,4 8,7 4,9.6', メ: '8,1 6,6 1,9.5|3,3.5 8.3,8', ン: '1.5,2 4,4|1.5,9 5,8 9,3', カ: '1,3.5 9,3.5 8.5,8.5 7,9.5 6,8.6|5,.5 4.5,5 1.5,9.5', オ: '1,3 9,3|6,.5 6,9.5 4.5,8.8|6,3 4,6 1,8.5',
  ケ: '3,.5 2.5,3 1,5.5|2.7,3 9.3,3|6.5,3 6,7 3.5,9.6', ム: '5,.5 2,8.5 8.5,8|6.6,5.4 9,9.6', ホ: '1,3 9,3|5,.5 5,9.6 4,9|3,5 1.2,8|7,5 8.8,8', テ: '2.5,1 7.5,1|1,4 9,4|5.3,4 5,7 2.5,9.7', ル: '3,1.5 3,5 1,9|6,1 6,8.8 9.3,6',
  コ: '1.5,2 8.5,2 8.5,8.8|1.5,8.6 8.5,8.6', ヒ: '8.2,2 2.2,5|2.2,1 2.2,8 3,9 8.8,9', ス: '2,1.5 8,1.5 6,6 1,9.5|5.5,6 9.3,9.5', シ: '2,1.5 4,3|1,4.2 3,5.7|1.5,9.3 5.5,8 9.3,3', タ: '4,.5 3,3 1,5.5|3.5,2.3 8.8,2.3 7,7 2.5,9.8|3.5,4.5 7,7', ク: '4,.5 3,3 1,5.5|3.5,2.3 8.8,2.3 7,7 2.5,9.8',
  ハ: '3.5,2 3,5.5 1,9|6,1.5 8,5 9.3,9', キ: '1.5,3 8,2.2|1,6 9,5|4.2,.5 6,9.8', ロ: '1.8,2 8.2,2 8.2,8.8 1.8,8.8 1.8,2', レ: '2.5,1 2.5,9 9,5', ト: '4,.5 4,9.7|4,4 8,6', リ: '3,1.5 3,6|7.5,1 7.5,6 5,9.7', ソ: '2,1.5 3.3,4.5|8.5,1.5 7,6 3,9.6', ー: '5,.8 5,9.2',
  '゛': '7.9,.2 8.6,1.6|9.2,-.3 9.9,1.1', '゜': '9,0 9.7,.7 9,1.4 8.3,.7 9,0',
};
const SPLIT = { ゲ: 'ケ゛', ガ: 'カ゛', バ: 'ハ゛', パ: 'ハ゜', ド: 'ト゛', デ: 'テ゛', ズ: 'ス゛', ギ: 'キ゛', ジ: 'シ゛', ビ: 'ヒ゛' };
/** Noodles, karaoke, games, cameras, hotel, sushi, coffee, taxi, medicine, bread, buckwheat noodles, records, cake, bar, melon, guitar, radio, video, jeans, curry; then a few in English. */
const TALL = ['ラーメン', 'カラオケ', 'ゲーム', 'カメラ', 'ホテル', 'スシ', 'コーヒー', 'タクシー', 'クスリ', 'パン', 'ソバ', 'レコード', 'ケーキ', 'バー', 'メロン', 'ギター', 'ラジオ', 'ビデオ', 'ジーンズ', 'カレー', 'ARCADE', 'CURRY', 'HOTEL', 'BOOKS', 'TEA', 'MANGA', 'ROBOTS', 'DARTS', 'SPA', 'DANCE', 'NOODLE', 'PARTS'];
const WIDE = ['RADIO PARTS', 'GAME CENTER', 'KARAOKE', 'RAMEN', 'OPEN LATE', 'CAMERAS', 'CRANE GAMES', 'JEWELRY', 'WATCHES', 'TEA SALON', 'ROOFTOP BAR', 'RETRO GAMES', 'UMBRELLAS', 'FIGURES', 'SILK', 'PERFUME', 'TAKE A CAB', 'NOW PLAYING', '8F DINING', 'LAST TRAIN 0:20', 'VINYL', 'CAPSULE HOTEL', 'EYEWEAR', 'HIGH SCORE'];
const EAST = [0, 1, 2, 3, 6, 10, 11, 12, 13, 15], GINZA = [7, 8, 9, 10, 14, 15, 17, 22, 18];
class Signs {
  constructor(names) {
    const S = 2048, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = S; g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const glyph = (ch, x, y, s) => { for (const k of SPLIT[ch] || ch) for (const line of KANA[k].split('|')) { g.beginPath(); line.split(' ').forEach((p, i) => { const [a, b] = p.split(',').map(Number); g[i ? 'lineTo' : 'moveTo'](x + (a / 10) * s, y + (b / 10) * s); }); g.stroke(); } };
    this.tall = TALL.map((w, k) => {                        // 32 strips, 128 x 512 each, read from the top
      const n = w.length, x = (k % 16) * 128, y = Math.floor(k / 16) * 512, latin = /[A-Z]/.test(w), step = Math.min(124, 508 / n); g.lineWidth = 11; g.font = `800 ${Math.min(112, step * 1.08)}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`;
      for (let i = 0; i < n; i++) if (latin) g.fillText(w[i], x + 64, y + (i + 0.54) * step, 92); else glyph(w[i], x + 64 - step * 0.37, y + (i + 0.13) * step, step * 0.74);
      return { u: x / S, v: 1 - (y + n * step) / S, w: 128 / S, h: (n * step) / S, aspect: (n * step) / 128 };
    });
    this.wide = [...WIDE, ...names].slice(0, 40).map((t, k) => { const x = (k % 4) * 512, y = 1024 + Math.floor(k / 4) * 102; let size = 98; do g.font = `800 ${size -= 2}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`; while (g.measureText(t).width > 490); g.fillText(t, x + 256, y + 54); return { u: x / S, v: 1 - (y + 102) / S, w: 0.25, h: 102 / S }; });
    this.t = new THREE.CanvasTexture(cv); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8; this.p = []; this.uv = []; this.c = []; this.words = WIDE.length;
  }
  /** Bottom left, bottom right, top right, top left, as read. */
  card(a, b, c, d, s, color) { const t = [[s.u, s.v], [s.u + s.w, s.v], [s.u + s.w, s.v + s.h], [s.u, s.v + s.h]], q = [a, b, c, d]; for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...q[i]); this.uv.push(...t[i]); this.c.push(color.r, color.g, color.b); } }
  mesh() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.t, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.renderOrder = 1; return m;
  }
}

// ---- LED screens ----
/** Big animated panels, one draw call: lamps in a grid, one of five slow pictures each. No text and no hard flashes. */
export class Screens {
  constructor() { this.p = []; this.u = []; this.a = []; this.b = []; }
  add(a, b, c, d, w, h, seed, one, two) { const t = [[0, 0], [w, 0], [w, h], [0, h]], q = [a, b, c, d]; for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...q[i]); this.u.push(...t[i], w, h); this.a.push(one.r, one.g, one.b, seed); this.b.push(two.r, two.g, two.b); } }
  mesh(uTime, haze) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(this.u, 4)); g.setAttribute('one', new THREE.Float32BufferAttribute(this.a, 4)); g.setAttribute('two', new THREE.Float32BufferAttribute(this.b, 3));
    return new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime, uHaze: haze }, vertexShader: 'attribute vec4 at, one; attribute vec3 two; varying vec4 vAt; varying vec3 vB, vP; flat varying vec4 vA; void main() { vAt = at; vA = one; vB = two; vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }', fragmentShader: `
      varying vec4 vAt; varying vec3 vB, vP; flat varying vec4 vA; uniform float uTime; uniform vec3 uHaze;
      void main() {
        vec2 cell = vAt.xy / .24, i = (floor(cell) + .5) * .24, size = vAt.zw, p = (i - size * .5) / size.y, f = fract(cell) - .5; float t = uTime * .5 + vA.w * 40., k, far = smoothstep(.35, .9, fwidth(cell.x)); int pick = int(vA.w * 4.999); vec3 A = vA.rgb, B = vB, c;
        if (pick == 0) { k = sin((p.x + p.y) * 7. - t * 2.2); c = mix(A, B, smoothstep(-.15, .15, k)) + smoothstep(.93, 1., k) * .5; }
        else if (pick == 1) { float d = length(p - vec2(sin(t * .5) * .3, 0.)); k = sin(d * 16. - t * 3.); c = mix(B * .35, A, smoothstep(-.2, .2, k)) + exp(-d * 9.) * .9; }
        else if (pick == 2) { float n = floor((p.x + 4.) * 9.), h = .5 + .42 * sin(n * 1.7 + t * 2.3) * sin(n * .6 - t * 1.1); c = p.y + .5 < h ? mix(B, A, (p.y + .5) / h) : A * .07; }
        else if (pick == 3) { float d = length(p - vec2(0., .05)), ray = step(0., sin(atan(p.y - .05, p.x) * 12. + t * .7)); c = d < .24 ? vec3(1., .95, .88) : mix(A, B, ray) * smoothstep(1.4, .1, d); }
        else { float wave = sin(p.x * 5. + t * 1.4) * .16 + sin(p.x * 11. - t) * .05; c = mix(A * .22, B * .5, p.y + .5); c += A * smoothstep(.09, .0, abs(p.y - wave)) * 1.2; c += B * smoothstep(.05, .0, abs(p.y + .18 - wave * .7)); }
        c *= mix(smoothstep(.5, .3, length(f)) * 1.75, 1., far); c *= smoothstep(0., .2, min(min(vAt.x, size.x - vAt.x), min(vAt.y, size.y - vAt.y)));
        gl_FragColor = vec4(mix(c * 1.05, uHaze, smoothstep(160., 1000., distance(vP, cameraPosition))), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  }
}

// ---- the dressing ----
/** @param many `Street.many`: copies of one shape, split into patches
 *  @returns what CityView adds, and `update(time)` for the parts that move */
export function tokyoDress(city, visual, light, time, still, haze, many) {
  const group = new THREE.Group(), glow = new Tubes(), screens = new Screens(), solid = [], moving = [], cols = tubesOf(visual), DARK = '#10141f', dests = city.def.destinations || [];
  const pickC = (r) => cols[Math.floor(r * 0.9999 * cols.length)], strip = city.X[city.strip], onStrip = dests.filter((d) => d.x === strip.at).sort((a, b) => a.z - b.z), text = new Signs(onStrip.slice(0, 16).map((d) => d.name.toUpperCase()));
  const ginza = (z) => (z - city.Z[0].at) / (city.Z.at(-1).at - city.Z[0].at) > 0.6;

  // Signs on every wall that meets a sidewalk: thick on the boulevard, thinner away from it.
  let boards = 0;
  for (const o of city.boxes) {
    if (o.kind !== 'building') continue; const tall = o.y1 - o.y0 - 1;
    (o.fronts ? [0, 0, 0, 0] : city.faces(o)).forEach((on, f) => {
      if (!on) return; const alongZ = f < 2, out = f % 2 ? 1 : -1, wall = [o.x0, o.x1, o.z0, o.z1][f], a0 = alongZ ? o.z0 : o.x0, a1 = alongZ ? o.z1 : o.x1, len = a1 - a0, r = (k) => hash(`${Math.round(o.x0)},${Math.round(o.z0)},${f}`, k), grand = alongZ && Math.abs(wall - strip.at) < 30, lux = ginza((o.z0 + o.z1) / 2), y0 = city.height((o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2);
      const at = (s, e, y) => (alongZ ? [wall + out * e, y, s] : [s, y, wall + out * e]), dir = alongZ ? -out : out;      // dir: the way text runs along this wall
      const flat = (s, y, w, h, e, use) => use(at(s - dir * w / 2, e, y), at(s + dir * w / 2, e, y), at(s + dir * w / 2, e, y + h), at(s - dir * w / 2, e, y + h));
      const shine = (s, e, reach, c, power) => { const p = at(s, e, 0), q = at(s, 1, 0); light.add(p[0], p[2], reach, c, power * 0.3); light.mirror.add(q[0], q[2], 2 + reach * 0.16, c, power * 1.5); };
      const slab = (s, y, w, h, e0, e1, color) => { const p = at(s, (e0 + e1) / 2, y + h / 2), d = e1 - e0; solid.push(box(alongZ ? d : w, h, alongZ ? w : d, ...p, color)); };
      // A blade sign: tenants stacked one over the other, read from the road both ways.
      const blades = grand ? (len > 24 ? 2 : 1) : r(1) < 0.5 ? 1 : 0;
      for (let b = 0; b < blades && tall > 11; b++) {
        const w = grand ? 1.5 + r(2 + b) * 0.9 : 1.1 + r(2 + b) * 0.5, s = (b ? a1 - 1 : a0 + 1), e0 = 0.35, top = Math.min(tall - 1, grand ? 27 : 17); let y = 5.4 + r(4) * 1.5, n = 0;
        const from = y; while (n < 6) {
          const id = Math.floor(r(20 + n + b * 9) * TALL.length), word = text.tall[id], h = w * word.aspect * 0.94; if (y + h + 0.3 > top) break;
          const c = pickC(r(30 + n + b * 9)), box1 = r(40 + n + b * 9) < 0.5, face = r(50 + n + b) < 0.6 ? PAPER : COOL;
          for (const side of [-1, 1]) { const q = s + side * 0.17, [near, far] = ((side > 0) === (out > 0)) === alongZ ? [e0, e0 + w] : [e0 + w, e0], L = [at(q, near, y + 0.06), at(q, far, y + 0.06), at(q, far, y + h - 0.06), at(q, near, y + h - 0.06)];
            glow.quad(...L, box1 ? hot(face, 0.86) : hot(c, 0.16), STEADY); text.card(...L.map((p) => { const v = [...p]; v[alongZ ? 2 : 0] += side * 0.02; return v; }), word, box1 ? hot(c, 0.42) : hot(c, 1.75)); }
          y += h + 0.12; n++;
        }
        if (!n) continue; { const p = at(s, e0 + w / 2, (from + y) / 2); solid.push(box(alongZ ? w + 0.16 : 0.3, y - from + 0.2, alongZ ? 0.3 : w + 0.16, ...p, DARK)); }
        const edge = pickC(r(60 + b)); for (const side of [-0.17, 0.17]) glow.line(at(s + side, e0 + w + 0.1, from), at(s + side, e0 + w + 0.1, y), 0.13, hot(edge, 1.7), r(61) < 0.4 ? SWEEP : STEADY);
        shine(s, 3, grand ? 8 : 6, edge, grand ? 1.5 : 1);
      }
      // A wide sign over the shop, on bigger walls and in the shopping district.
      if (len > 13 && tall > 10 && r(7) < (grand ? 0.85 : 0.4)) {
        const list = lux ? GINZA : EAST, id = list[Math.floor(r(8) * list.length)], w = Math.min(len * 0.6, 13), h = w * 0.2, y = y0 + 5.2, c = pickC(r(9)), s = (a0 + a1) / 2; slab(s, y - 0.15, w + 0.5, h + 0.3, 0.02, 0.4, DARK); flat(s, y, w, h, 0.42, (...q) => text.card(...q, text.wide[id], lux ? hot(PAPER, 1.35) : hot(c, 1.75)));
        for (const e of [y - 0.1, y + h + 0.1]) glow.line(at(s - w / 2 - 0.2, 0.46, e), at(s + w / 2 + 0.2, 0.46, e), 0.12, hot(c, 1.6), STEADY); shine(s, 3.5, 10, c, 1.1);
      }
      // LED screens on the boulevard and at a few corners behind it.
      if (len > 14 && tall > 21 && boards < 46 && r(10) < (grand ? 0.62 : 0.1)) {
        boards++; const w = Math.min(len * 0.74, 17), h = Math.min(w * (r(11) < 0.4 ? 1.15 : 0.56), tall - 14), y = y0 + 10.5 + r(12) * Math.max(0, Math.min(tall - h - 13, 8)), s = (a0 + a1) / 2, i = Math.floor(r(13) * cols.length), one = cols[i], two = cols[(i + 1 + Math.floor(r(14) * (cols.length - 1))) % cols.length];
        slab(s, y - 0.35, w + 0.7, h + 0.7, 0.02, 0.5, '#0b0d14'); flat(s, y, w, h, 0.54, (...q) => screens.add(...q, w, h, r(15), hot(one, 1.1), hot(two, 1.1))); shine(s, 7, 20, one, 1); shine(s, 14, 24, two, 0.5);
      } else if (grand && lux && tall > 20) {                 // the shopping district prefers fine lines of light to loud screens
        const c = r(16) < 0.6 ? WARM : pickC(r(17)); for (let s = a0 + 1.4; s < a1 - 0.6; s += 3.1) glow.line(at(s, 0.12, y0 + 9), at(s, 0.12, o.y1 - 1), 0.12, hot(c, 1.15), PULSE, s * 0.12); shine((a0 + a1) / 2, 4, 15, c, 0.9);
      }
      if (grand && r(18) < 0.5) { const c = pickC(r(19)); glow.line(at(a0, 0.4, o.y1 - 0.4), at(a1, 0.4, o.y1 - 0.4), 0.3, hot(c, 1.7), SWEEP); }
    });
    if (tall > 78) for (const [x, z] of [[o.x0 + 0.5, o.z0 + 0.5], [o.x1 - 0.5, o.z1 - 0.5]]) glow.line([x, o.y1 + 0.4, z], [x, o.y1 + 1.3, z], 0.9, C('#ff3a2c').multiplyScalar(1.8), PULSE, x);   // aircraft lamps, breathing slowly
  }

  // Lanes of paper lanterns.
  const lamps = [], wire = new Quads(), black = C('#0b0d13');
  for (const a of city.alleys) {
    const z = (a.z0 + a.z1) / 2; for (let x = a.x0 + 3; x < a.x1 - 1; x += 4) for (const s of [-1, 1]) lamps.push([x + (s > 0 ? 2 : 0), city.height(x, z) + 4.4 - 0.25 * Math.cos(x), z + s * 2.6]);
    for (const s of [-1, 1]) wire.add([a.x0, city.height(a.x0, z) + 5, z + s * 2.6], [a.x1, city.height(a.x1, z) + 5, z + s * 2.6], [a.x1, city.height(a.x1, z) + 4.96, z + s * 2.6], [a.x0, city.height(a.x0, z) + 4.96, z + s * 2.6], black);
    for (let x = a.x0 + 5; x < a.x1; x += 10) { light.add(x, z, 9, WARM, 0.8); light.mirror.add(x, z, 2.4, WARM, 1.6); }
  }
  const lantern = merge([tint(new THREE.SphereGeometry(0.34, 8, 6).scale(1, 1.25, 1), '#ffffff'), pipe(0.14, 0.14, 0.1, 0, 0.44, 0, '#332218'), pipe(0.14, 0.14, 0.1, 0, -0.44, 0, '#332218')]), paper = new THREE.MeshBasicMaterial({ vertexColors: true, color: C('#ffa45c').multiplyScalar(1.45) });

  // The railway: a deck on legs with a lit train.
  if (city.rail) {
    const { x, half, legs } = city.rail, z0 = city.bounds.z0 - 500, z1 = city.bounds.z1 + 500, up = (z) => city.height(x, Math.min(city.bounds.z1, Math.max(city.bounds.z0, z))) + 9, n = Math.round((z1 - z0) / 20), c = cols[0], q = new Quads(), grey = C('#454c5c'), dark = C('#272c39'), side = C('#58627a');
    for (let k = 0; k < n; k++) {
      const a = z0 + ((z1 - z0) * k) / n, b = z0 + ((z1 - z0) * (k + 1)) / n, ya = up(a), yb = up(b), p = (o, h, e) => (e ? [x + o, yb + h, b] : [x + o, ya + h, a]);
      q.add(p(-half, 0, 0), p(half, 0, 0), p(half, 0, 1), p(-half, 0, 1), dark); q.add(p(-half, 1.1, 0), p(-half, 1.1, 1), p(half, 1.1, 1), p(half, 1.1, 0), grey);
      for (const s of [-1, 1]) { q.add(p(s * half, 0, 0), p(s * half, 0, 1), p(s * half, 2.1, 1), p(s * half, 2.1, 0), side); glow.line(p(s * (half + 0.08), 0.25, 0), p(s * (half + 0.08), 0.25, 1), 0.16, hot(c, 1.5), SWEEP, k * 20); }
    }
    const deck = q.mesh(light.light(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 30, false)); deck.castShadow = true; group.add(deck);
    for (const [a, b] of legs) { const y = city.height(a, b); solid.push(box(1.2, 9.4, 1.2, a, y + 4.6, b, '#59617a')); if (a > x) solid.push(box(half * 2 + 2.4, 0.9, 1.3, x, y + 8.6, b, '#4a5168')); } for (let k = 0; k < legs.length; k += 4) light.add(x, legs[k][1], 14, k % 8 ? c : WARM, 0.8);
    const cars = [], T = new Tubes(), L = 19, count = 6; for (let k = 0; k < count; k++) { const m = (k - (count - 1) / 2) * (L + 0.8); cars.push(box(2.9, 2.9, L, 0, 2.9, m, '#cfd6e4'), box(2.5, 0.3, L - 1, 0, 4.45, m, '#8992a6'), box(2.94, 0.34, L, 0, 1.95, m, '#2f8fd0')); for (const s of [-1, 1]) for (let w = 0; w < 6; w++) { const e = m - L / 2 + 1.5 + w * 2.9; T.quad([s * 1.48, 2.5, e], [s * 1.48, 2.5, e + 2.1], [s * 1.48, 3.8, e + 2.1], [s * 1.48, 3.8, e], C('#fff0cf').multiplyScalar(1.2)); } }
    const train = new THREE.Group(), end = count * (L + 0.8) / 2; for (const s of [-1, 1]) for (const e of [-0.8, 0.8]) T.quad([e - 0.2, 2.1, s * end], [e + 0.2, 2.1, s * end], [e + 0.2, 2.4, s * end], [e - 0.2, 2.4, s * end], s > 0 ? hot(PAPER, 3) : C('#ff2a1c').multiplyScalar(2)); train.add(new THREE.Mesh(merge(cars), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#1c2540' })), T.mesh(time)); group.add(train);
    const run = (t) => { const span = z1 - z0 - 200, z = z0 + 100 + ((t * 21 + span * 0.42) % span); train.position.set(x, (up(z - 40) + up(z + 40)) / 2 + 0.6, z); train.rotation.x = -Math.atan2(up(z + 40) - up(z - 40), 80); }; run(0); moving.push(run);
  }

  // Lit gates over the boulevard, one at each end.
  [onStrip[0], onStrip.at(-1)].forEach((d, k) => {
    if (!d || (k && onStrip.length < 2)) return; const into = d.z < (city.Z[0].at + city.Z.at(-1).at) / 2 ? 1 : -1, z = d.z + into * (city.Z[0].width / 2 + 24), h = strip.width / 2 + 2.2, y = city.height(strip.at, z), c = cols[k % cols.length], b = cols[(k + 2) % cols.length], name = text.wide[text.words + onStrip.indexOf(d)] || text.wide[4];
    for (const s of [-1, 1]) { solid.push(box(0.9, 12, 0.9, strip.at + s * h, y + 6, z, '#39425a')); for (const e of [-0.5, 0.5]) glow.line([strip.at + s * (h - 0.5), y + 0.5, z + e], [strip.at + s * (h - 0.5), y + 12, z + e], 0.2, hot(c, 1.7), SWEEP); light.add(strip.at + s * h, z, 9, c, 0.7); light.mirror.add(strip.at + s * h, z, 2, c, 3); }
    solid.push(box(h * 2 + 1.4, 3.6, 1, strip.at, y + 11.6, z, '#111726')); for (const s of [-1, 1]) { const f = z + s * 0.56, w = 23; text.card([strip.at - s * w / 2, y + 9.4, f], [strip.at + s * w / 2, y + 9.4, f], [strip.at + s * w / 2, y + 14, f], [strip.at - s * w / 2, y + 14, f], name, hot(PAPER, 1.5)); glow.path([[strip.at - h, y + 9.9, f], [strip.at + h, y + 9.9, f], [strip.at + h, y + 13.3, f], [strip.at - h, y + 13.3, f], [strip.at - h, y + 9.9, f]], 0.26, hot(c, 1.9), SWEEP); for (let q = 0; q < 2; q++) { const e = q ? 1 : -1; for (let m = 0; m < 3; m++) glow.path([[strip.at + e * (h - 1.4 - m * 1.3), y + 10.5, f], [strip.at + e * (h - 2.4 - m * 1.3), y + 11.6, f], [strip.at + e * (h - 1.4 - m * 1.3), y + 12.7, f]], 0.2, hot(b, 1.7), PULSE, m); } }
    light.add(strip.at, z, 20, c, 0.8);
  });

  for (const l of city.landmarks) BUILD[l.kind]?.({ l, x: (l.x0 + l.x1) / 2, z: (l.z0 + l.z1) / 2, y: city.height((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2), glow, solid, light, text, screens, cols, lamps });

  // Vending machines along the walls: two bright shelves of cans. And poles with cables down the smaller streets.
  const vend = [[], []], poles = [];
  for (let j = 0; j < city.Z.length - 1; j++) for (let i = 0; i < city.X.length - 1; i++) {
    const b = city.blockRect(i, j); [[b.x0 + 4.3, 0, 1, -Math.PI / 2], [b.x1 - 4.3, 0, 1, Math.PI / 2], [b.z0 + 4.3, 1, 0, Math.PI], [b.z1 - 4.3, 1, 0, 0]].forEach(([e, dx, dz, yaw], k) => { for (let n = 0; n < 5; n++) { const r = (m) => hash(`v${i},${j},${k},${n}`, m); if (r(1) > 0.34) continue; const s = (dx ? b.x0 : b.z0) + 14 + n * 29 + r(2) * 9, x = dx ? s : e, z = dx ? e : s; if (city.taken(x, z) || city.blocksShortcut(x - 2, x + 2, z - 2, z + 2) || city.landmarks.some((l) => x > l.x0 - 2 && x < l.x1 + 2 && z > l.z0 - 2 && z < l.z1 + 2)) continue; for (let m = 0; m < (r(3) < 0.5 ? 2 : 1); m++) vend[r(4 + m) < 0.5 ? 0 : 1].push([x + dx * m * 1.15, city.height(x, z), z + dz * m * 1.15, yaw]); light.add(x + Math.sin(yaw) * 1.4, z + Math.cos(yaw) * 1.4, 4.5, COOL, 0.6); light.mirror.add(x, z, 1.9, COOL, 1.6); } });
  }
  const cans = []; for (let row = 0; row < 3; row++) for (let k = 0; k < 6; k++) cans.push(tint(new THREE.PlaneGeometry(0.09, 0.17).translate(-0.34 + k * 0.135, 1.6 - row * 0.3, 0.392), ['#2b6cff', '#c02f8a', '#18a0c8', '#6a3fd0'][(k * 5 + row * 3) % 4]));
  const face = merge([tint(new THREE.PlaneGeometry(0.86, 1.0).translate(0, 1.28, 0.386), '#eef6ff'), tint(new THREE.PlaneGeometry(0.5, 0.14).translate(0, 0.35, 0.386), '#1a2030'), ...cans]), bright = new THREE.MeshBasicMaterial({ vertexColors: true, color: C('#ffffff').multiplyScalar(1.12) });
  ['#d9e2ee', '#28508f'].forEach((c, k) => { if (!vend[k].length) return; many(box(1.02, 1.9, 0.76, 0, 0.95, 0, c), vend[k], undefined, false); many(face, vend[k], bright, false); });
  city.X.forEach((r, i) => {
    if (i === city.strip || i === 0) return; const x = r.at - r.width / 2 - 0.9, a0 = city.Z[0].at + 26, n = Math.floor((city.Z.at(-1).at - a0) / 40), foot = (k) => { const z = a0 + k * 40; return [x, city.height(x, z), z]; };
    for (let k = 0; k < n; k++) { const a = foot(k); poles.push([...a, 0]); if (k === n - 1) continue; const b = foot(k + 1); for (const [o, h, sag] of [[-0.7, 9.3, 0.8], [0.7, 9.3, 1], [0, 8.5, 1.2], [0.25, 7.2, 1.5]]) { const p = (t, w) => [x + o, a[1] + (b[1] - a[1]) * t + h - 4 * sag * t * (1 - t) + w, a[2] + (b[2] - a[2]) * t]; for (let s = 0; s < 4; s++) wire.add(p(s / 4, 0), p((s + 1) / 4, 0), p((s + 1) / 4, 0.055), p(s / 4, 0.055), black); } }
  });
  many(merge([pipe(0.13, 0.19, 10, 0, 5, 0, '#8c93a3', 7), box(1.9, 0.12, 0.12, 0, 9.2, 0, '#5c6474'), pipe(0.34, 0.34, 0.95, 0.42, 7.9, 0, '#7b8394', 9), box(0.36, 0.6, 0.3, -0.24, 3.4, 0, '#6a7282')]), poles, undefined, false);
  if (lamps.length) many(lantern, lamps, paper, false);

  group.add(wire.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), skyline(city, visual, haze));
  const tubes = glow.mesh(time); group.add(tubes, text.mesh()); if (screens.p.length) group.add(screens.mesh(time, haze));
  const m = new THREE.Mesh(merge(solid.map((g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); return f; })), light.light(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), 9, false)); m.castShadow = true; group.add(m);
  return { group, update(t) { if (!still) for (const f of moving) f(t); } };
}

/** A picture in square lamps: a little creature of our own, two feelers and a grin. */
const CRITTER = ['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.##...##.#', '...##.##...'];
const BUILD = {
  /** Hall under a wide curved roof, a pair of vermilion gates in front, stone lanterns. Solid only where the hall is. */
  shrine({ l, x, z, y, glow, solid, light, lamps }) {
    const w = l.x1 - l.x0, d = l.z1 - l.z0, f = l.sz < 0 ? 1 : -1, V = '#b5402f', D = '#2b1f27', hz = z - f * d * 0.2, front = z + f * d / 2, W = '#d8cdb8';
    solid.push(box(w * 0.86, 1, d * 0.56, x, y + 0.5, hz, '#6e7484'), box(w * 0.68, 4.2, d * 0.4, x, y + 3.1, hz, W)); for (let k = 0; k < 6; k++) solid.push(pipe(0.24, 0.26, 4.6, x - w * 0.36 + k * w * 0.144, y + 3.2, hz + f * d * 0.23, V, 8));
    const roof = (cy, a, b, h) => { const q = new Quads(), c = C('#2e4550'), c2 = C('#3b5661'), n = 8, edge = (t, s) => [x + (t - 0.5) * a, y + cy + Math.abs(t - 0.5) ** 2.4 * 5, hz + s * b / 2], top = (t) => [x + (t - 0.5) * a * 0.62, y + cy + h, hz]; for (let k = 0; k < n; k++) for (const s of [-1, 1]) { q.add(edge(k / n, s), edge((k + 1) / n, s), top((k + 1) / n), top(k / n), k % 2 ? c : c2); } for (const t of [0, 1]) q.add(edge(t, -1), edge(t, 1), top(t), top(t), c); const g = q.mesh(new THREE.MeshBasicMaterial()).geometry; g.deleteAttribute('kind'); solid.push(g); solid.push(box(a * 0.62, 0.5, 0.7, x, y + cy + h, hz, '#1d2c33')); };
    roof(5.4, w * 1.02, d * 0.74, 4.4); for (const e of [-1, 1]) glow.quad([x + e * 2 - 1.3, y + 1.2, hz + f * d * 0.202], [x + e * 2 + 1.3, y + 1.2, hz + f * d * 0.202], [x + e * 2 + 1.3, y + 4.2, hz + f * d * 0.202], [x + e * 2 - 1.3, y + 4.2, hz + f * d * 0.202], C('#ffb866'));
    for (const [q, s] of [[front - f * 1, 1.15], [front - f * 8, 0.9]]) { for (const e of [-1, 1]) solid.push(pipe(0.34 * s, 0.42 * s, 7 * s, x + e * 3.5 * s, y + 3.5 * s, q, V, 9), box(1.1 * s, 0.7 * s, 1.1 * s, x + e * 3.5 * s, y + 0.35 * s, q, D)); solid.push(box(9.4 * s, 0.5 * s, 0.55 * s, x, y + 5.5 * s, q, V), box(11.4 * s, 0.6 * s, 0.8 * s, x, y + 7.1 * s, q, V), box(12 * s, 0.35 * s, 1 * s, x, y + 7.55 * s, q, D), box(0.9 * s, 1.2 * s, 0.3 * s, x, y + 6.3 * s, q, D)); glow.line([x - 5 * s, y + 5.15 * s, q], [x + 5 * s, y + 5.15 * s, q], 0.12, C('#ffb866').multiplyScalar(1.5), STEADY); light.add(x, q, 13, C('#ff9a5a'), 1.1); }
    for (const e of [-1, 1]) for (let k = 0; k < 4; k++) { const a = x + e * 5.8, q = front - f * (3 + k * 3.4); solid.push(pipe(0.22, 0.3, 1.3, a, y + 0.65, q, '#8b8f9c', 6), box(0.9, 0.16, 0.9, a, y + 2, q, '#8b8f9c'), box(0.46, 0.5, 0.46, a, y + 1.6, q, '#ffd9a0')); glow.rim({ x0: a - 0.2, x1: a + 0.2, z0: q - 0.2, z1: q + 0.2 }, y + 1.6, 0.3, C('#ffc27a').multiplyScalar(1.6), STEADY, 0.06); light.add(a, q, 5, WARM, 0.9); }
    for (let k = 0; k < 9; k++) lamps.push([x - w * 0.36 + k * w * 0.09, y + 5, hz + f * d * 0.3]);
  },
  /** A lattice radio mast on splayed legs, lit from its foot. */
  mast({ x, z, y, glow, solid, light, cols, l }) {
    const H = 118, R = (t) => 12.5 * (1 - t) ** 1.9 + 0.7, n = 14, A = '#c3506a', B = '#dfe4f2', bar = (a, b, t, c) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); solid.push(tint(new THREE.CylinderGeometry(t, t, d.length(), 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), c)); }, at = (t, k) => { const [a, b] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][k % 4]; return [x + a * R(t), y + t * H, z + b * R(t)]; };
    for (let k = 0; k < n; k++) { const a = (k / n) ** 0.85, b = ((k + 1) / n) ** 0.85, c = k % 4 < 2 ? A : B; for (let q = 0; q < 4; q++) { bar(at(a, q), at(b, q), 0.42 - a * 0.2, c); bar(at(a, q), at(b, q + 1), 0.16, c); bar(at(b, q), at(b, q + 1), 0.2, c); } }
    for (const [t, r] of [[0.42, 6.4], [0.72, 3.4]]) { const o = { x0: x - r, x1: x + r, z0: z - r, z1: z + r }; solid.push(box(r * 2, 3, r * 2, x, y + t * H, z, '#3a4256')); glow.rim(o, y + t * H, 1.1, C('#ffdca0'), STEADY); glow.rim(o, y + t * H + 1.7, 0.3, hot(cols[0], 1.8), SWEEP); }
    for (let q = 0; q < 4; q++) for (let k = 0; k < 7; k++) glow.line(at((k / 7) ** 0.85, q), at(((k + 1) / 7) ** 0.85, q), 0.26, k % 2 ? hot(cols[q % cols.length], 1.2) : hot(COOL, 1), PULSE, k * 0.8);
    solid.push(pipe(0.12, 0.5, 20, x, y + H + 9, z, B, 6), box(l.x1 - l.x0, l.h, l.z1 - l.z0, x, y + l.h / 2, z, '#2c3448')); glow.line([x, y + H + 18, z], [x, y + H + 19.6, z], 1.4, C('#ff3a2c').multiplyScalar(2), PULSE); glow.rim(l, y + l.h, 0.4, hot(cols[1 % cols.length], 1.7), SWEEP); for (const s of [-1, 1]) for (const e of [-1, 1]) light.add(x + s * 17, z + e * 17, 16, cols[0], 1);
  },
  /** Five floors of games: a screen each side, a creature on the corner. */
  arcade({ l, x, z, y, glow, solid, light, text, screens, cols }) {
    const top = y + l.h; solid.push(box(l.x1 - l.x0, l.h, l.z1 - l.z0, x, y + l.h / 2, z, '#1a2036')); [0, 6, 11, 16, 21].forEach((h, k) => glow.rim(l, y + h + 5.2, 0.34, hot(cols[k % cols.length], 1.9), k % 2 ? BULBS : SWEEP));
    const sides = [[0, 1, l.z1, l.x1 - l.x0], [0, -1, l.z0, l.x1 - l.x0], [1, 0, l.x1, l.z1 - l.z0], [-1, 0, l.x0, l.z1 - l.z0]];
    sides.forEach(([dx, dz, wall, len], k) => {
      const P = (s, up, e) => (dz ? [x + dz * s, y + up, wall + dz * e] : [wall + dx * e, y + up, z - dx * s]), quad = (s, up, w, h, e) => [P(s - w / 2, up, e), P(s + w / 2, up, e), P(s + w / 2, up + h, e), P(s - w / 2, up + h, e)];
      glow.quad(...quad(0, 0.3, len - 2, 3.7, 0.08), C('#d8ecff').multiplyScalar(0.95)); for (let s = -len / 2 + 2; s < len / 2 - 1; s += 2.4) { const p = P(s, 1.5, 0.2); solid.push(box(1, 2.6, 1, ...p, k % 2 ? '#33205a' : '#1e2f5e')); glow.quad(...quad(s, 1.5, 0.7, 0.7, 0.8), hot(cols[Math.abs(Math.floor(s * 3)) % cols.length], 1.2)); }
      text.card(...quad(0, 5.4, len * 0.86, len * 0.172, 0.3), text.wide[k % 2 ? 6 : 1], hot(PAPER, 1.7)); screens.add(...quad(0, 12, len * 0.8, 11, 0.2), len * 0.8, 11, (k * 0.23 + 0.1) % 1, hot(cols[k % cols.length], 1.15), hot(cols[(k + 1) % cols.length], 1.15)); const p = P(0, 0, 6); light.add(p[0], p[2], 22, cols[k % cols.length], 1.2);
    });
    const u = 0.95, X = x - 5.5 * u, Y = top + 1.5; CRITTER.forEach((row, r) => [...row].forEach((ch, k) => { if (ch === '#') for (const e of [-0.4, 0.4]) glow.quad([X + k * u + 0.06, Y + (7 - r) * u, z + e], [X + (k + 0.94) * u, Y + (7 - r) * u, z + e], [X + (k + 0.94) * u, Y + (7.88 - r) * u, z + e], [X + k * u + 0.06, Y + (7.88 - r) * u, z + e], hot(cols[1 % cols.length], 1.7), PULSE, r * 0.3); })); for (const s of [-3, 3]) solid.push(box(0.3, 2, 0.3, x + s, top + 0.8, z, '#39425a'));
  },
};

/** The rest of the city: towers past the edge of the map, windows lit, paling into the rain. */
function skyline(city, visual, uHaze) {
  const B = city.bounds, list = [], cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, hw = (B.x1 - B.x0) / 2, hd = (B.z1 - B.z0) / 2;
  for (const [d, step, lo, hi] of [[26, 27, 16, 44], [72, 36, 26, 80], [150, 52, 40, 120], [270, 74, 60, 170]]) for (const [ax, az, n] of [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([a, b]) => [a, b, Math.ceil(((a ? hd : hw) + d) * 2 / step)])) for (let k = 0; k <= n; k++) {
    const r = (m) => hash(`sky${d},${ax},${az},${k}`, m); if (r(0) < 0.1) continue; const s = -((ax ? hd : hw) + d) + k * step + (r(1) - 0.5) * 8, w = step * (0.55 + r(2) * 0.38), D = 18 + r(3) * 16, x = cx + (ax ? ax * (hw + d + D / 2) : s), z = cz + (az ? az * (hd + d + D / 2) : s); if (city.rail && Math.abs(x - city.rail.x) < w / 2 + 9 && az) continue;
    list.push([x, z, ax ? D : w, ax ? w : D, lo + r(4) ** 1.6 * (hi - lo), r(5)]);
  }
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), tones = visual.buildingPalette.map(C), M = new THREE.Matrix4(), mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: { uHaze }, vertexShader: 'varying vec3 vP, vN, vC; varying float vS; void main() { vec4 p = instanceMatrix * vec4(position, 1.); vP = p.xyz; vN = normal; vC = instanceColor; vS = instanceMatrix[3].x * .37 + instanceMatrix[3].z; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 vP, vN, vC; varying float vS; uniform vec3 uHaze; float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() { vec3 c = vC * .16; if (vN.y < .5) { vec2 p = vec2(abs(vN.x) > .5 ? vP.z : vP.x, vP.y) / vec2(3., 3.7), f = fract(p), w = fwidth(p); float id = rnd(floor(p) + floor(vS)), pane = step(.18, f.x) * step(f.x, .82) * step(.3, f.y) * step(f.y, .8), sharp = 1. - smoothstep(.35, .9, max(w.x, w.y)); c += mix(.13, pane * step(.6, id), sharp) * mix(vec3(1., .74, .45), vec3(.66, .84, 1.), step(.8, id)) * .8; }
      gl_FragColor = vec4(mix(c, uHaze, smoothstep(40., 1000., distance(vP, cameraPosition))), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), list.length);
  list.forEach(([x, z, w, d, h, t], i) => { const y = city.height(Math.min(B.x1, Math.max(B.x0, x)), Math.min(B.z1, Math.max(B.z0, z))) - 2; mesh.setMatrixAt(i, M.makeScale(w, h, d).setPosition(x, y, z)); mesh.setColorAt(i, tones[Math.floor(t * tones.length * 0.999)]); }); mesh.frustumCulled = false; return mesh;
}

/** Street trees with a few lights in them, and blossom for the gardens. */
export const TREES = {
  street() { return merge([pipe(0.1, 0.17, 3, 0, 1.5, 0, '#4a4350', 6), blob(1.35, 0, 4.1, 0, '#2f6b5c', 1), blob(1, 0.75, 3.6, 0.35, '#37796a'), blob(0.95, -0.6, 3.8, -0.4, '#285c52'), blob(0.85, 0.05, 5, 0.1, '#418a76')]); },
  blossom() { return merge([pipe(0.13, 0.24, 2.6, 0, 1.3, 0, '#4d3d48', 6), blob(1.7, 0, 3.9, 0, '#d98bb4', 1, 0.62), blob(1.2, 1.2, 3.5, 0.5, '#e7a5c6', 0, 0.62), blob(1.2, -1.1, 3.7, -0.4, '#c97aa5', 0, 0.62)]); },
};

// ---- rain ----
const BOX = [46, 24, 46], FALL = [2.4, -27, 1.1];
/** Streaks in a box that travels with the camera, wrapped so that each drop falls straight through the world. One draw call, moved on the graphics card. */
export class Rain {
  constructor(light, count = 2600) {
    const p = new Float32Array(count * 6), e = new Float32Array(count * 2); for (let k = 0; k < count; k++) { const s = [hash('rx', k), hash('ry', k), hash('rz', k)]; p.set([...s, ...s], k * 6); e[k * 2 + 1] = 0.6 + hash('rl', k) * 0.7; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1)); this.shift = { value: new THREE.Vector3() }; this.streak = { value: new THREE.Vector3() }; this.last = null; this.vel = new THREE.Vector3();
    this.mesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uShift: this.shift, uStreak: this.streak, ...light.uniforms() },
      vertexShader: `attribute float end; uniform vec3 uShift, uStreak; varying vec4 v; ${SPILL}
      void main() { vec3 size = vec3(${BOX.map((n) => n.toFixed(1)).join()}), q = (fract(position + uShift) - .5) * size; vec3 w = cameraPosition + q - uStreak * end; float d = length(q); vec3 s = spill(w.xz);
        v = vec4(vec3(.36, .46, .6) + s * .3, smoothstep(23., 12., d) * smoothstep(1.2, 4., d) * (end > 0. ? .06 : .42)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: 'varying vec4 v; void main() { gl_FragColor = v; }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
  }
  update(time, camera) {
    const c = camera.position, dt = this.last ? time - this.last.t : 0; if (this.last && dt > 0) { const x = (c.x - this.last.x) / dt, y = (c.y - this.last.y) / dt, z = (c.z - this.last.z) / dt; if (Math.hypot(x, y, z) < 90) this.vel.lerp(TMP.set(x, y, z), 1 - Math.exp(-8 * dt)); }
    if (!this.last || dt !== 0) this.last = { t: time, x: c.x, y: c.y, z: c.z };
    const at = [c.x, c.y, c.z], u = this.shift.value, s = [0, 1, 2].map((k) => { const v = ((FALL[k] * time) - at[k]) / BOX[k]; return v - Math.floor(v); }); u.set(...s); this.streak.value.set(FALL[0] - this.vel.x, FALL[1] - this.vel.y, FALL[2] - this.vel.z).multiplyScalar(0.034);
  }
}
const TMP = new THREE.Vector3();

/** Wet ground for the shader in cityView.js. Light that leaves a wall h metres up reaches the eye off the road at a point set by h alone, so six heights along the
 *  mirrored ray, looked up in the map of bright things, stretch every sign into a streak towards the camera. Standing water mirrors harder; near by, drops make rings. */
export const WET = (road, paint) => `
          vec3 sp = spill(p); totalEmissiveRadiance += (diffuseColor.rgb + .004) * sp;
          { vec3 e = vW - cameraPosition; float run = max(length(e.xz), .1), up = max(-e.y, .4), len = length(e), slope = run / up; vec2 to = e.xz / run, side = vec2(-to.y, to.x); float hard = k == ${road} || k == ${paint} ? 1. : .45;
            float pool = smoothstep(.5, .62, noise(p * .11) * .6 + noise(p * .43) * .4), close = 1. - smoothstep(10., 38., len);
            float wob = (noise(p * 1.9 + uTime * .8) - .5) * .05 + (noise(p * 7. - uTime * 2.1) - .5) * .09 * close; wob *= 1. - pool * .6; vec3 r = vec3(0.);
            float grain = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
            for (int i = 0; i < 6; i++) { float d = .7 * pow(1.95, float(i) + grain * .45) * slope; if (d > 260.) break; r += smear(p + (to + side * wob) * d, log2(1. + d * .13)) * exp(-d / 80.) * 1.33; }
            float f = .03 + .97 * pow(1. - up / len, 3.6); r *= f * mix(.62, 1.5, pool); totalEmissiveRadiance += (r + uHaze * f * mix(.05, .24, pool)) * hard; diffuseColor.rgb *= 1. - .45 * pool;
            if (close > .01) { vec2 g = p / .46, c = floor(g), q = fract(g) - .5; float a = rnd(c), t = fract(uTime * (.9 + a * .5) + a * 7.), d = length(q - (vec2(rnd(c + 3.1), rnd(c + 8.7)) - .5) * .4); totalEmissiveRadiance += step(.55, rnd(c + floor(uTime * (.9 + a * .5) + a * 7.))) * smoothstep(.05, 0., abs(d - t * .3)) * (1. - t) * close * hard * (r * .8 + .03); } }`;
