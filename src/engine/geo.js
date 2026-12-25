// Small helpers for building coloured low-poly geometry.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function tint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
}
export const box = (w, h, d, x, y, z, color, taper = 1) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (taper !== 1) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * taper); p.setZ(i, p.getZ(i) * taper); } g.computeVertexNormals(); }
  return tint(g.translate(x, y, z), color);
};
export const merge = (list) => { const g = mergeGeometries(list); g.computeVertexNormals(); return g; };

/** Collects coloured quads into one mesh. */
export class Quads {
  constructor() { this.p = []; this.c = []; this.k = []; }
  /** @param kind surface number for the ground shader in cityView.js */
  add(a, b, c, d, color, kind = 0) { for (const v of [a, b, c, a, c, d]) { this.p.push(...v); this.c.push(color.r, color.g, color.b); this.k.push(kind); } }
  mesh(material) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(this.k, 1)); g.computeVertexNormals();
    return new THREE.Mesh(g, material);
  }
}
