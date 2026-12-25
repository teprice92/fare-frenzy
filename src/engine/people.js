// Low-poly people. Riders are one mesh each plus a waving arm; the crowd on the sidewalks is instanced.
import * as THREE from 'three';
import { box, merge, tint } from './geo.js';
import { lookOf } from './look.js';

const at = (g, x, y, z, color) => tint(g.translate(x, y, z), color);
const ball = (r, x, y, z, color, sy = 1) => at(new THREE.SphereGeometry(r, 9, 7).scale(1, sy, 1), x, y, z, color);
const dome = (r, x, y, z, color, sy = 1) => at(new THREE.SphereGeometry(r, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, sy, 1), x, y, z, color);
const tube = (a, b, h, x, y, z, color, flat = 1) => at(new THREE.CylinderGeometry(a, b, h, 9).scale(1, 1, flat), x, y, z, color);
const dark = (c, k) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;

/** Facing +z, feet on y = 0, about 1.8 m. */
function bodyGeo(l) {
  const { coat, skin, hair, hat, legs } = l, trim = dark(coat, 0.55), bare = l.body === 'dress', p = [];
  for (const s of [-1, 1]) p.push(box(0.17, 0.78, 0.2, s * 0.12, 0.47, 0, bare ? skin : legs), box(0.18, 0.11, 0.32, s * 0.12, 0.055, 0.05, '#23222a'));
  p.push(tube(0.25, 0.21, 0.55, 0, 1.12, 0, coat, 0.68), tube(0.1, 0.25, 0.09, 0, 1.43, 0, coat, 0.75), tube(0.08, 0.08, 0.1, 0, 1.49, 0, skin));
  if (l.body === 'jacket') p.push(tube(0.225, 0.23, 0.1, 0, 0.86, 0, trim, 0.7), box(0.05, 0.5, 0.02, 0, 1.13, 0.165, trim));
  if (l.body === 'long') p.push(tube(0.22, 0.3, 0.5, 0, 0.66, 0, coat, 0.75), tube(0.228, 0.232, 0.07, 0, 0.9, 0, trim, 0.72));
  if (l.body === 'dress') p.push(tube(0.2, 0.36, 0.45, 0, 0.7, 0, coat, 0.85), tube(0.215, 0.215, 0.06, 0, 0.9, 0, trim, 0.72));
  p.push(ball(0.165, 0, 1.64, 0, skin, 1.12), box(0.04, 0.05, 0.05, 0, 1.63, 0.17, dark(skin, 0.85)));
  for (const s of [-1, 1]) p.push(box(0.032, 0.045, 0.02, s * 0.06, 1.675, 0.155, '#1b1a20'));
  p.push(dome(0.182, 0, 1.68, -0.018, hair, 1), ball(0.15, 0, 1.64, -0.05, hair, 1.05));
  if (l.cut === 'bob') p.push(tube(0.18, 0.2, 0.2, 0, 1.58, -0.06, hair, 0.75)); if (l.cut === 'bun' && !hat) p.push(ball(0.085, 0, 1.88, -0.06, hair)); if (l.cut === 'long') p.push(box(0.27, 0.46, 0.09, 0, 1.46, -0.13, hair, 0.85));
  if (hat) {
    const band = dark(hat, 0.5);
    if (l.hatShape === 'cap') p.push(dome(0.195, 0, 1.72, -0.01, hat, 0.85), box(0.24, 0.025, 0.2, 0, 1.735, 0.22, band));
    if (l.hatShape === 'brim') p.push(tube(0.34, 0.34, 0.025, 0, 1.75, 0, hat), tube(0.15, 0.19, 0.17, 0, 1.84, 0, hat), tube(0.193, 0.196, 0.05, 0, 1.785, 0, band));
    if (l.hatShape === 'beanie') p.push(dome(0.195, 0, 1.7, -0.01, hat, 1.15), tube(0.2, 0.2, 0.07, 0, 1.73, -0.01, band), ball(0.05, 0, 1.94, -0.01, band));
    if (l.hatShape === 'topper') p.push(tube(0.27, 0.27, 0.025, 0, 1.76, 0, hat), tube(0.175, 0.165, 0.27, 0, 1.9, 0, hat), tube(0.17, 0.17, 0.05, 0, 1.8, 0, band));
  }
  p.push(tube(0.06, 0.055, 0.56, -0.3, 1.12, 0, coat), ball(0.062, -0.3, 0.81, 0, skin));
  if (l.bag) p.push(box(0.3, 0.24, 0.12, -0.33, 0.62, 0.02, trim), box(0.03, 0.12, 0.03, -0.33, 0.78, 0.02, trim));
  return merge(p);
}
const armGeo = (l) => merge([tube(0.055, 0.062, 0.56, 0, 0.28, 0, l.coat), ball(0.065, 0, 0.6, 0, l.skin)]);

const cache = new Map(), MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
/** A rider. `arm` turns about the shoulder to wave. */
export function person(who) {
  const key = who?.id || 'rider'; if (!cache.has(key)) { const l = lookOf(who); cache.set(key, { l, body: bodyGeo(l), arm: armGeo(l) }); }
  const { l, body, arm } = cache.get(key), g = new THREE.Group(), b = new THREE.Mesh(body, MAT), a = new THREE.Mesh(arm, MAT);
  a.position.set(0.28, 1.36, 0); b.castShadow = a.castShadow = true; g.add(b, a); g.arm = a; g.scale.setScalar(1.28 * l.size); return g;
}

/** Crowd parts, each its own instanced mesh so it can take its own colour. `leg` hangs from the hip and swings. */
export const crowd = () => ({
  top: merge([tube(0.25, 0.21, 0.55, 0, 1.12, 0, '#ffffff', 0.68), tube(0.1, 0.25, 0.09, 0, 1.43, 0, '#ffffff', 0.75), tube(0.06, 0.055, 0.56, -0.3, 1.12, 0, '#ffffff'), tube(0.06, 0.055, 0.56, 0.3, 1.12, 0, '#ffffff')]),
  skin: merge([ball(0.165, 0, 1.64, 0, '#ffffff', 1.12), ball(0.062, -0.3, 0.81, 0, '#ffffff'), ball(0.062, 0.3, 0.81, 0, '#ffffff')]),
  hair: merge([dome(0.185, 0, 1.68, -0.018, '#ffffff'), ball(0.15, 0, 1.63, -0.05, '#ffffff', 1.05)]),
  leg: merge([box(0.17, 0.82, 0.2, 0, -0.41, 0, '#ffffff'), box(0.18, 0.1, 0.31, 0, -0.81, 0.05, '#555555')]),
});
