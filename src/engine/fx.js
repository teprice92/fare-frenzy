// Smoke, sparks, skid marks and speed lines.
import * as THREE from 'three';

const MAX = 420, SKIDS = 700;
export class Fx {
  constructor(scene, camera) {
    const g = this.geo = new THREE.BufferGeometry(); this.p = new Float32Array(MAX * 3); this.c = new Float32Array(MAX * 4); this.s = new Float32Array(MAX); this.n = 0;
    this.live = Array.from({ length: MAX }, () => ({ t: 1, life: 1, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, size: 0, grow: 0, r: 1, g: 1, b: 1, a: 0, fall: 0 }));
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('tint', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 } },
      vertexShader: 'attribute vec4 tint; attribute float size; uniform float h; varying vec4 v; void main() { v = tint; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = min(size * h / max(1., -p.z), h * .3); }',
      fragmentShader: 'varying vec4 v; void main() { float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(v.rgb * v.rgb, v.a * smoothstep(.5, .25, d));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.points.frustumCulled = false; scene.add(this.points);
    this.skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.26, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#15161a', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), SKIDS);
    this.skid.frustumCulled = false; this.skid.count = 0; this.k = 0; this.last = [null, null]; scene.add(this.skid);
    const n = 70, L = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 2.6 + Math.random() * 3.5, z = -4 - Math.random() * 16; L.set([Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(a) * r, Math.sin(a) * r, z - 2.2], i * 6); }
    this.lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(L, 3)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthTest: false, fog: false })); this.lines.frustumCulled = false; camera.add(this.lines);
  }
  emit(o) { Object.assign(this.live[this.n = (this.n + 1) % MAX], { t: 0, life: 0.6, vx: 0, vy: 0.6, vz: 0, size: 0.6, grow: 2, r: 1, g: 1, b: 1, a: 0.5, fall: 0 }, o); }
  burst(x, y, z, n, o, spread) { for (let i = 0; i < n; i++) this.emit({ x, y, z, ...o, vx: (Math.random() - 0.5) * spread, vy: Math.random() * spread * 0.6, vz: (Math.random() - 0.5) * spread }); }
  /** One stretch of tyre mark for wheel i, or null to lift it. */
  mark(i, p) {
    const l = this.last[i]; if (!p) { this.last[i] = null; return; }
    if (l) { const d = Math.hypot(p.x - l.x, p.z - l.z); if (d < 0.5) return; if (d < 4) { const o = MARK; o.position.set((p.x + l.x) / 2, (p.y + l.y) / 2 + 0.05, (p.z + l.z) / 2); o.rotation.set(-Math.atan2(p.y - l.y, d), Math.atan2(p.x - l.x, p.z - l.z), 0, 'YXZ'); o.scale.set(1, 1, d * 1.05); o.updateMatrix(); this.skid.setMatrixAt(this.k, o.matrix); this.k = (this.k + 1) % SKIDS; this.skid.count = Math.max(this.skid.count, this.k); this.skid.instanceMatrix.needsUpdate = true; } }
    this.last[i] = { ...p };
  }
  /** A new map: nothing left over from the old streets. */
  clear() { this.skid.count = this.k = 0; this.last = [null, null]; for (const o of this.live) o.t = 1; }
  update(dt, rush, height) {
    // Written number by number: small arrays here used to be most of the garbage of a frame.
    const { live, p, c, s } = this;
    for (let i = 0; i < MAX; i++) {
      const o = live[i], a = i * 3, b = i * 4; if (o.t >= 1) { if (p[a + 1] !== -999) { p[a + 1] = -999; c[b + 3] = 0; } continue; }
      o.t += dt / o.life; o.vy -= o.fall * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const on = o.t < 1;
      p[a] = o.x; p[a + 1] = on ? o.y : -999; p[a + 2] = o.z; c[b] = o.r; c[b + 1] = o.g; c[b + 2] = o.b; c[b + 3] = on ? o.a * (1 - o.t) : 0; s[i] = o.size * (1 + o.grow * o.t);
    }
    for (const k of ['position', 'tint', 'size']) this.geo.attributes[k].needsUpdate = true;
    this.points.material.uniforms.h.value = height;
    this.lines.material.opacity = rush * 0.4; this.lines.visible = rush > 0.02; if (this.lines.visible) { const p = this.lines.geometry.attributes.position; for (let i = 0; i < p.count; i += 2) { let z = p.getZ(i) + 60 * dt * (0.5 + rush); if (z > -2) z = -20; p.setZ(i, z); p.setZ(i + 1, z - 2.2); } p.needsUpdate = true; }
  }
}
const MARK = new THREE.Object3D();
