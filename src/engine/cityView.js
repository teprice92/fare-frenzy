// Draws the city from city.js: streets, blocks, buildings, ramps, water and sky.
import * as THREE from 'three';
import { box, merge, Quads } from './geo.js';

const C = (h) => new THREE.Color(h);
const COL = { road: C('#565b66'), cross: C('#5f6470'), walk: C('#cfc7b6'), fill: C('#b5ab99'), park: C('#7dbb58'), plaza: C('#dcc9a8'), lot: C('#6d717b'), shore: C('#e8d29b'), line: C('#f6f1e2'), yellow: C('#ffc928'), cut: C('#7a6f66'), cliff: C('#a08a70') };
const WALLS = ['#f2b48a', '#f4e1b5', '#8fc1c9', '#e58f7b', '#c9d6df', '#f7cf7d', '#a9b7d9', '#d9a5b3', '#b8cfa4', '#eee6da'].map(C);

export class CityView {
  constructor(city) {
    this.city = city; this.group = new THREE.Group();
    this.ground(); this.markings(); this.buildings(); this.rampMeshes(); this.trees(); this.surround();
  }

  ground() {
    const { city } = this, B = city.bounds, q = new Quads();
    // Cut lines along each axis: road edges, sidewalk edges, and slices through the blocks so slopes stay smooth.
    const cuts = (roads, lo, hi) => {
      const out = [[lo, 'shore', -1]];
      roads.forEach((r, i) => {
        const a = r.at - r.width / 2, b = r.at + r.width / 2; out.push([a, 'road', i], [b, i < roads.length - 1 ? 'walk' : 'shore', i]);
        if (i === roads.length - 1) return;
        const end = roads[i + 1].at - roads[i + 1].width / 2, n = 8, s = b + 5, w = end - 5 - s;
        for (let k = 0; k < n; k++) out.push([s + (w * k) / n, 'fill', i]);
        out.push([end - 5, 'walk', i]);
      });
      out.push([hi, 'end', 0]); return out;
    };
    const X = cuts(city.X, B.x0, B.x1), Z = cuts(city.Z, B.z0, B.z1), kinds = new Map(city.kinds.map((k) => [`${k.i},${k.j}`, k.kind]));
    for (let a = 0; a < X.length - 1; a++) for (let b = 0; b < Z.length - 1; b++) {
      const [x0, kx, i] = X[a], [z0, kz, j] = Z[b], x1 = X[a + 1][0], z1 = Z[b + 1][0];
      const kind = kinds.get(`${i},${j}`);
      const col = kx === 'shore' || kz === 'shore' ? COL.shore : kx === 'road' && kz === 'road' ? COL.cross : kx === 'road' || kz === 'road' ? COL.road : kx === 'walk' || kz === 'walk' ? COL.walk : COL[kind] || COL.fill;
      const v = (x, z) => [x, city.height(x, z), z];
      q.add(v(x0, z0), v(x0, z1), v(x1, z1), v(x1, z0), col);
    }
    // Cliffs down to the water all round.
    const edge = (ax, az, bx, bz) => { const n = 60; for (let k = 0; k < n; k++) { const x0 = ax + ((bx - ax) * k) / n, z0 = az + ((bz - az) * k) / n, x1 = ax + ((bx - ax) * (k + 1)) / n, z1 = az + ((bz - az) * (k + 1)) / n; q.add([x0, city.height(x0, z0), z0], [x1, city.height(x1, z1), z1], [x1, -8, z1], [x0, -8, z0], COL.cliff); } };
    edge(B.x0, B.z0, B.x1, B.z0); edge(B.x1, B.z0, B.x1, B.z1); edge(B.x1, B.z1, B.x0, B.z1); edge(B.x0, B.z1, B.x0, B.z0);
    const m = q.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.receiveShadow = true; this.group.add(m);
  }

  markings() {
    const { city } = this, q = new Quads(), h = (x, z, up) => [x, city.height(x, z) + up, z];
    const strip = (x0, x1, z0, z1, col, up = 0.035) => q.add(h(x0, z0, up), h(x0, z1, up), h(x1, z1, up), h(x1, z0, up), col);
    const lane = city.X[0].width / city.lanes, half = city.X[0].width / 2;
    for (const n of city.nodes) for (const l of n.links) {
      if (l.to.id < n.id) continue;
      const alongX = l.to.x !== n.x, a = (alongX ? n.x : n.z) + half, b = (alongX ? l.to.x : l.to.z) - half, mid = alongX ? n.z : n.x;
      const put = (s0, s1, o, w, col) => (alongX ? strip(s0, s1, mid + o - w, mid + o + w, col) : strip(mid + o - w, mid + o + w, s0, s1, col));
      for (const o of [-0.28, 0.28]) for (let s = a + 6; s < b - 6; s += 13) put(s, Math.min(b - 6, s + 13), o, 0.11, COL.yellow);
      for (let k = 1; k < city.lanes / 2; k++) for (const side of [-1, 1]) for (let s = a + 8; s < b - 9; s += 11) put(s, s + 4.5, side * k * lane, 0.12, COL.line);
      for (const s of [a + 1, b - 4]) for (let o = -half + 1.4; o < half - 1; o += 2.4) put(s, s + 3, o + 0.6, 0.6, COL.line);
    }
    // Shortcut lanes: worn dirt between chevrons, so they read as drivable.
    for (const s of city.shortcuts) {
      const len = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z), ux = (s.to.x - s.from.x) / len, uz = (s.to.z - s.from.z) / len, w = s.width / 2;
      const at = (t, o, up) => h(s.from.x + ux * t - uz * o, s.from.z + uz * t + ux * o, up);
      for (let t = 24; t < len - 24; t += 5) for (let o = -w; o < w; o += w / 2) q.add(at(t, o, 0.06), at(t, o + w / 2, 0.06), at(t + 5, o + w / 2, 0.06), at(t + 5, o, 0.06), COL.cut);
      for (let t = 30; t < len - 30; t += 18) for (const d of [-1, 1]) q.add(at(t, 0, 0.14), at(t + 1.6, 0, 0.14), at(t - 1.4, d * 3, 0.14), at(t - 3, d * 3, 0.14), COL.yellow);
    }
    const m = q.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; this.group.add(m);
  }

  buildings() {
    const list = this.city.boxes, mat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    // Window grid from world position: cheap, and it makes speed readable.
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (instanceMatrix * vec4(position, 1.)).xyz; vN = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;').replace('#include <color_fragment>', `#include <color_fragment>
        if (abs(vN.y) < .5) {
          vec2 p = vec2(abs(vN.x) > .5 ? vW.z : vW.x, vW.y) / vec2(3.6, 3.8), f = fract(p), w = fwidth(p);
          vec2 e = smoothstep(vec2(.2, .28) - w, vec2(.2, .28) + w, f) * (1. - smoothstep(vec2(.8, .82) - w, vec2(.8, .82) + w, f));
          float r = fract(sin(dot(floor(p), vec2(12.9, 78.2))) * 43758.5), k = e.x * e.y * (1. - smoothstep(.35, .9, max(w.x, w.y)));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.16, .25, .36), vec3(.5, .68, .8), r * .7), k * .82);
        }`);
    };
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, list.length), M = new THREE.Matrix4(), c = new THREE.Color();
    list.forEach((o, i) => {
      M.makeScale(o.x1 - o.x0, o.y1 - o.y0, o.z1 - o.z0).setPosition((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, (o.z0 + o.z1) / 2); mesh.setMatrixAt(i, M);
      c.copy(o.kind === 'deck' ? C('#aab0b8') : o.kind === 'monument' ? C('#fff3d6') : WALLS[Math.floor(o.tone * 9.99)]).multiplyScalar(0.86 + ((o.tone * 37) % 1) * 0.16); mesh.setColorAt(i, c);
    });
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.group.add(mesh);
  }

  rampMeshes() {
    const q = new Quads(), a = C('#ff7a1a'), b = C('#ffe9d2'), side = C('#c9551a'), { city } = this;
    for (const r of city.ramps) {
      const L = r.dx ? r.x1 - r.x0 : r.z1 - r.z0, W = r.dx ? r.z1 - r.z0 : r.x1 - r.x0, n = Math.max(3, Math.round(L / 3));
      const at = (t, o, top) => { const x = r.dx ? (r.dx > 0 ? r.x0 + t * L : r.x1 - t * L) : r.x0 + (o + 0.5) * W, z = r.dx ? r.z0 + (o + 0.5) * W : r.dz > 0 ? r.z0 + t * L : r.z1 - t * L; return [x, top ? city.rampHeight(r, x, z) + 0.02 : city.height(x, z) - 1, z]; };
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n; q.add(at(t0, -0.5, 1), at(t0, 0.5, 1), at(t1, 0.5, 1), at(t1, -0.5, 1), k % 2 ? a : b);
        for (const s of [-0.5, 0.5]) q.add(at(t0, s, 1), at(t1, s, 1), at(t1, s, 0), at(t0, s, 0), side);
      }
      q.add(at(1, -0.5, 1), at(1, 0.5, 1), at(1, 0.5, 0), at(1, -0.5, 0), side);
    }
    if (!city.ramps.length) return;
    const m = q.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; this.group.add(m);
  }

  trees() {
    const { city } = this; if (!city.trees.length) return;
    const g = merge([box(0.5, 3, 0.5, 0, 1.4, 0, '#7a5a3c'), box(3.4, 3, 3.4, 0, 4, 0, '#4f9a45', 0.75), box(2.2, 2, 2.2, 0, 6.2, 0, '#68b552', 0.6)]);
    const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), city.trees.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    city.trees.forEach((t, i) => m.setMatrixAt(i, M.compose(new THREE.Vector3(t.x, city.height(t.x, t.z), t.z), Q.setFromAxisAngle(up, t.x), new THREE.Vector3(t.s, t.s, t.s))));
    m.castShadow = true; m.frustumCulled = false; this.group.add(m);
  }

  surround() {
    const B = this.city.bounds;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshBasicMaterial({ color: '#2c9fc6' })); water.rotation.x = -Math.PI / 2; water.position.y = -5; this.group.add(water);
    // Rail along the edge of the world.
    const q = new Quads(), red = C('#e8483c'), white = C('#fff8ea');
    const rail = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 5); for (let k = 0; k < n; k++) { const p = (t) => [ax + ((bx - ax) * t) / n, az + ((bz - az) * t) / n], [x0, z0] = p(k), [x1, z1] = p(k + 1), y0 = this.city.height(x0, z0), y1 = this.city.height(x1, z1); q.add([x0, y0 + 1.2, z0], [x1, y1 + 1.2, z1], [x1, y1, z1], [x0, y0, z0], k % 2 ? red : white); } };
    rail(B.x0, B.z0, B.x1, B.z0); rail(B.x1, B.z0, B.x1, B.z1); rail(B.x1, B.z1, B.x0, B.z1); rail(B.x0, B.z1, B.x0, B.z0);
    this.group.add(q.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec3 v; void main() { float h = normalize(v).y; vec3 c = mix(vec3(.80, .91, .95), vec3(.20, .55, .90), smoothstep(-.02, .55, h)); gl_FragColor = vec4(c, 1.); }' }));
    this.group.add(this.sky);
  }

  /** Name boards on the corner of each destination. */
  signs(destinations) {
    const { city } = this, o = city.X[0].width / 2 + 3, pole = new THREE.MeshLambertMaterial({ color: '#3a3f4a' }), poles = [];
    for (const d of destinations) {
      const x = d.x + (d.x > 0 ? -o : o), z = d.z + (d.z > 0 ? -o : o), y = city.height(x, z);
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
      g.fillStyle = '#16181f'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#ffc928'; for (let k = 0; k < 32; k++) g.fillRect(k * 16, k % 2 ? 0 : 8, 16, 8);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let size = 64; do g.font = `800 ${size -= 3}px "Barlow Condensed", "Arial Narrow", sans-serif`; while (g.measureText(d.name.toUpperCase()).width > 480); g.fillText(d.name.toUpperCase(), 256, 74);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(13, 3.25, 1); s.position.set(x, y + 9, z); this.group.add(s);
      poles.push([x, y, z]);
    }
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 8, 0.4), pole, poles.length), M = new THREE.Matrix4(); poles.forEach((p, i) => m.setMatrixAt(i, M.makeTranslation(p[0], p[1] + 4, p[2]))); m.frustumCulled = false; this.group.add(m);
  }
}
