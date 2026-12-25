// The destination arrow. Its look comes from the map: content `city.arrow = { style, color, asset }`.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const plate = (pts, depth, color) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }), new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.35 }));
  m.geometry.translate(0, 0, -depth / 2).rotateX(Math.PI / 2); return m;       // flat, tip along +z
};
/** Built-in styles. Each returns an object pointing along +z, about 2 m long. Add one per map here, or use a GLB. */
export const STYLES = {
  chevron(color) { const g = new THREE.Group(); for (let k = 0; k < 2; k++) { const m = plate([[0, 0.7], [0.8, -0.2], [0.8, -0.65], [0, 0.2], [-0.8, -0.65], [-0.8, -0.2]], 0.2, color); m.position.z = 0.4 - k * 0.75; g.add(m); } return g; },
  kite(color) {
    const g = new THREE.Group(), dark = new THREE.Color(color).multiplyScalar(0.45).getStyle(); g.add(plate([[0, 1.3], [0.8, -0.35], [0, -0.85], [-0.8, -0.35]], 0.14, color));
    for (const p of [[[0.07, 1.05], [0.07, -0.75], [-0.07, -0.75], [-0.07, 1.05]], [[0.7, -0.28], [0.7, -0.4], [-0.7, -0.4], [-0.7, -0.28]]]) { const m = plate(p, 0.22, dark); g.add(m); }
    g.tail = [0, 1, 2].map((k) => { const m = plate([[0, 0], [0.26, 0.14], [0.26, -0.14], [0, 0], [-0.26, 0.14], [-0.26, -0.14]], 0.08, k % 2 ? color : '#ff5d8f'); m.position.z = -1.1 - k * 0.38; g.add(m); return m; });
    return g;
  },
};
const TURN = { z: 0, '-z': Math.PI, x: -Math.PI / 2, '-x': Math.PI / 2 };

export class Arrow {
  constructor(conf = {}) {
    this.group = new THREE.Group(); this.spin = new THREE.Group(); this.group.add(this.spin); this.group.visible = false; this.yaw = 0;
    this.use((STYLES[conf.style] || STYLES.chevron)(conf.color || '#ffd21f'));
    if (conf.asset) this.load(conf);
  }
  use(model) {
    this.spin.clear(); this.spin.add(model); this.tail = model.tail;
    model.traverse((o) => { if (o.isMesh) { o.renderOrder = 20; o.frustumCulled = false; } });
  }
  async load({ asset, front = 'x', color }) {
    try {
      const { scene } = await new GLTFLoader().loadAsync(asset), g = new THREE.Group(), b = new THREE.Box3().setFromObject(scene), size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      scene.position.sub(c); g.add(scene); g.rotation.y = TURN[front] ?? 0; const k = 2.2 / Math.max(size.x, size.z); g.scale.setScalar(k);
      scene.traverse((o) => { if (o.isMesh && !o.material.map) { const vc = !!o.geometry.attributes.color; o.material = new THREE.MeshLambertMaterial({ vertexColors: vc, color: vc ? '#ffffff' : color, emissive: vc ? '#333333' : color, emissiveIntensity: 0.4 }); } });
      const w = new THREE.Group(); w.add(g); this.use(w);
    } catch (e) { console.warn(`[fare-frenzy] arrow model not loaded, using the built-in one: ${e.message}`); }
  }
  /** Floats high in view, clear of the road, turned towards the target in the world. */
  update(camera, car, target, dt, time) {
    this.group.visible = !!target; if (!target) return;
    const cam = Math.atan2(-camera.matrixWorld.elements[8], -camera.matrixWorld.elements[10]);
    const want = Math.atan2(target.x - car.x, target.z - car.z) - cam;
    this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * (1 - Math.exp(-12 * dt));
    const up = Math.tan((camera.fov * Math.PI) / 360) * 9 * 0.66;
    this.group.position.set(0, up, -9).applyMatrix4(camera.matrixWorld); this.group.quaternion.copy(camera.quaternion).multiply(TILT);
    this.spin.rotation.y = this.yaw + Math.PI; this.spin.scale.setScalar(0.92 + Math.sin(time * 5) * 0.03);
    this.tail?.forEach((m, k) => { m.position.x = Math.sin(time * 7 - k * 0.9) * 0.12 * (k + 1); });
  }
}
const TILT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 1.2);
