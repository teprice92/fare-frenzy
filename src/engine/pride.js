// The Pride Ride's finery: six clean stripes over the cab's own paint, a mirror ball that turns, and confetti that stays put. Looks only.
// Any cab whose content has `stripes` (six colours, top to bottom) gets it, on a model or on a body made in code.
import * as THREE from 'three';
import { merge, tint } from './geo.js';

const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Uniforms and shader text for sprayable() in cabs.js. The sides wear the flag lying down, by height; everything else wears it lengthwise, across the cab, so it runs
 *  over the boot and straight down the tail, where the chase camera sees all six. Bands are wide and hard-edged: nothing blends, so nothing turns to mud at a distance. Body paint shows either side, sprinkled with confetti.
 *  @param from the model's own paint @param half half the cab's width @param low @param high where the flag starts and ends on the sides, in metres */
export function flagPaint(stripes, { from, half, low, high }) {
  const shift = (c) => { const k = new THREE.Color(c); return new THREE.Vector3(k.r - from.r, k.g - from.g, k.b - from.b); };
  return {
    key: 'flag', uniforms: { flag: { value: stripes.map(shift) }, flagBox: { value: new THREE.Vector3(half, low, high) } },
    declare: 'uniform vec3 flag[6]; uniform vec3 flagBox;',
    // Leaves `tone`: the paint for this spot, as a shift from the model's own, like `spray`.
    pick: `vec3 tone = spray; { float flat_ = 1. - step(.7, abs(vUp.x)), u = mix((flagBox.z - vCab.y) / (flagBox.z - flagBox.y), vCab.x / (flagBox.x * 1.5) + .5, flat_);
      if (u >= 0. && u < 1.) { int n = int(floor(u * 6.)); for (int i = 0; i < 6; i++) if (i == n) tone = flag[i]; }
      else { vec2 p = mix(vCab.zy, vCab.zx, flat_) * 9., c = floor(p); float h = fract(sin(dot(c, vec2(12.99, 78.23))) * 43758.5);
        if (h > .45 && length(fract(p) - .5 - .2 * vec2(fract(h * 31.) - .5, fract(h * 57.) - .5)) < .2) { int n = int(floor(fract(h * 91.) * 6.)); for (int i = 0; i < 6; i++) if (i == n) tone = flag[i]; } } }`,
  };
}

/** Six bars across a canvas. */
export const bars = (g, stripes, x, y, w, h) => stripes.forEach((c, i) => { g.fillStyle = c; g.fillRect(x, y + (h * i) / 6, w, h / 6 + 1); });

/** A mirror ball on a stalk: flat facets, mostly silver with some in the flag's colours, turning unless motion is turned down. */
export function mirrorBall(stripes, radius = 0.2) {
  const g = new THREE.Group(), cols = 18, rows = 11, tiles = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = ((r + 0.5) / rows) * Math.PI, w = ((Math.PI * 2 * radius) / cols) * Math.sin(a) * 0.9, n = (r * 7 + c * 5) % 12;
    tiles.push(tint(new THREE.PlaneGeometry(w, ((Math.PI * radius) / rows) * 0.9).translate(0, 0, radius).rotateX(a - Math.PI / 2).rotateY((c / cols) * Math.PI * 2), n < 6 && (r + c) % 2 ? stripes[n] : (r + c) % 3 ? '#e9eef5' : '#ffffff'));
  }
  const core = tint(new THREE.SphereGeometry(radius * 0.975, 16, 12), '#59606e'), ball = new THREE.Mesh(merge([core, ...tiles]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.55, envMapIntensity: 1.9, flatShading: true }));
  ball.castShadow = true; ball.position.y = radius + 0.09; g.add(ball);
  const stalk = new THREE.Mesh(merge([tint(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 8).translate(0, 0.05, 0), '#d3d8de'), tint(new THREE.CylinderGeometry(0.06, 0.075, 0.03, 12), '#d3d8de')]), new THREE.MeshLambertMaterial({ vertexColors: true })); g.add(stalk);
  // Four-pointed glints that flash in turn, as the light comes round.
  const star = new THREE.Shape(); for (let k = 0; k < 8; k++) { const r = k % 2 ? 0.16 : 1, a = (k / 8) * Math.PI * 2; star[k ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } star.closePath();
  const shape = new THREE.ShapeGeometry(star), shine = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6), side: THREE.DoubleSide, depthWrite: false, transparent: true });
  const glints = [[0.8, 0.75], [2.9, 0.35], [4.6, 0.85], [5.9, 0.1]].map(([a, up]) => { const m = new THREE.Mesh(shape, shine), r = radius * 1.12, flat = Math.cos(Math.asin(up)); m.position.set(Math.sin(a) * r * flat, ball.position.y + up * r, Math.cos(a) * r * flat); m.scale.setScalar(0.075); g.add(m); return m; });
  const calm = still(); ball.onBeforeRender = () => { if (calm) return; const t = performance.now() / 1000; ball.rotation.y = t * 1.1; glints.forEach((m, i) => m.scale.setScalar(0.001 + 0.11 * Math.max(0, Math.sin(t * 2.6 + i * 1.7)) ** 3)); };
  return g;
}
