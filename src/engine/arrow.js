// The destination arrow. Its look comes from the map: content `city.arrow = { style, color, asset }`.
import * as THREE from 'three';
import { loadModel } from './models.js';

const plate = (pts, depth, color) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }), new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.35 }));
  m.geometry.translate(0, 0, -depth / 2).rotateX(Math.PI / 2); return m;       // flat, tip along +z
};
/** Built-in styles. Each returns an object pointing along +z, about 2 m long. Add one per map here, or use a GLB. */
export const STYLES = {
  chevron(color) { const g = new THREE.Group(); g.outline = true; for (let k = 0; k < 2; k++) { const m = plate([[0, 0.7], [0.8, -0.2], [0.8, -0.65], [0, 0.2], [-0.8, -0.65], [-0.8, -0.2]], 0.2, color); m.position.z = 0.4 - k * 0.75; g.add(m); } return g; },
  kite(color) {
    const g = new THREE.Group(); g.outline = true;
    const dark = new THREE.Color(color).multiplyScalar(0.45).getStyle(); g.add(plate([[0, 1.3], [0.8, -0.35], [0, -0.85], [-0.8, -0.35]], 0.14, color));
    for (const p of [[[0.07, 1.05], [0.07, -0.75], [-0.07, -0.75], [-0.07, 1.05]], [[0.7, -0.28], [0.7, -0.4], [-0.7, -0.4], [-0.7, -0.28]]]) { const m = plate(p, 0.22, dark); m.userData.trim = true; g.add(m); }
    g.tail = [0, 1, 2].map((k) => { const m = plate([[0, 0], [0.26, 0.14], [0.26, -0.14], [0, 0], [-0.26, 0.14], [-0.26, -0.14]], 0.08, k % 2 ? color : '#ff5d8f'); m.position.z = -1.1 - k * 0.38; g.add(m); return m; });
    g.scale.setScalar(0.8); return g;
  },
  /** A street sign cut to a point, and the brass bell of a cable car that swings behind it. */
  cablecar(color) {
    const g = new THREE.Group(), trim = (m, y = 0) => { m.userData.trim = true; m.position.y = y; g.add(m); return m; }; g.outline = true;
    g.add(plate([[0, 1.35], [0.85, 0.35], [0.42, 0.35], [0.42, -0.95], [-0.42, -0.95], [-0.42, 0.35], [-0.85, 0.35]], 0.16, color));
    trim(plate([[0, 1.08], [0.55, 0.47], [0.3, 0.47], [0.3, -0.83], [-0.3, -0.83], [-0.3, 0.47], [-0.55, 0.47]], 0.24, '#a5302a')); trim(plate([[0, 0.8], [0.26, 0.5], [0.09, 0.5], [0.09, -0.7], [-0.09, -0.7], [-0.09, 0.5], [-0.26, 0.5]], 0.32, '#fff3dc'));
    const bell = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.52], [0.16, 0.5], [0.24, 0.3], [0.28, 0.08], [0.42, -0.06], [0.4, -0.12], [0, -0.1]].map(([r, y]) => new THREE.Vector2(r, y)), 16), new THREE.MeshLambertMaterial({ color: '#ffd45a', emissive: '#b97a12', emissiveIntensity: 0.6, side: THREE.DoubleSide })); bell.position.y = -1.5; g.add(bell); g.tail = [bell];
    for (const m of g.children) m.position.y += 0.3; g.scale.setScalar(0.72); return g;
  },
};
/** A dark edge round a built-in arrow, so it reads against pale sky and bright buildings alike. */
function rim(geometry) {
  geometry.computeBoundingBox(); const b = geometry.boundingBox, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  const m = new THREE.Mesh(geometry, INK), k = [s.x, s.y, s.z].map((v) => 1 + 0.2 / Math.max(v, 0.2));
  m.scale.set(...k); m.position.set(c.x * (1 - k[0]), c.y * (1 - k[1]) - 0.12, c.z * (1 - k[2])); m.renderOrder = 20; m.frustumCulled = false; return m;
}
const INK = new THREE.MeshBasicMaterial({ color: '#16181f', transparent: true, depthWrite: false, fog: false });
/** Styles that are models from the PC version, one per city there: Florence, Las Vegas, Tokyo. */
export const MODELS = { wood: 'arrow-wood', neon: 'arrow-neon', tokyo: 'arrow-tokyo' };
const TURN = { z: 0, '-z': Math.PI, x: -Math.PI / 2, '-x': Math.PI / 2 };

/** Vertex-coloured arrows are lit signs: part of their own colour shines whatever the sun does. */
const glowOwn = (m, power) => { m.customProgramCacheKey = () => `arrow ${power}`; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${power.toFixed(2)};`); }; };
/** The Tokyo arrow is an LED billboard: its white lamps show chevrons running to the tip (model +x) in the map's colour, the two neon borders stay on. */
const ledFace = (m, color, time) => {
  m.customProgramCacheKey = () => 'arrow led'; m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time; s.uniforms.uTint = { value: new THREE.Color(color) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLed;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLed = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLed; uniform float uTime; uniform vec3 uTint;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float lamp = step(.95, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))), f = fract((vLed.x + abs(vLed.z) * .8) * 1.5 - uTime * 1.1), on = smoothstep(0., .08, f) * (1. - smoothstep(.5, .58, f));
        vec3 c = mix(diffuseColor.rgb * 1.35, mix(uTint * .32, vec3(1.) + uTint * 1.1, on), lamp); totalEmissiveRadiance += c; diffuseColor.rgb *= .25; }`);
  };
};

export class Arrow {
  constructor(conf = {}) {
    this.group = new THREE.Group(); this.spin = new THREE.Group(); this.group.add(this.spin); this.group.visible = false; this.yaw = 0; this.clock = { value: 0 }; this.still = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // Drawn after the world on a cleared depth buffer, so no building, beam or hill ever covers it.
    const first = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: false, depthTest: false }));
    first.renderOrder = 19; first.frustumCulled = false; first.onBeforeRender = (r) => r.clearDepth(); this.group.add(first);
    this.use((STYLES[conf.style] || STYLES.chevron)(conf.color || '#ffd21f'));
    const asset = conf.asset || MODELS[conf.style]; if (asset) this.load({ ...conf, asset });
  }
  use(model) {
    this.spin.clear(); this.spin.add(model); this.tail = model.tail;
    const parts = []; model.traverse((o) => { if (o.isMesh) parts.push(o); });
    for (const o of parts) {
      o.renderOrder = 21; o.frustumCulled = false; for (const m of [o.material].flat()) { m.transparent = true; m.fog = false; }
      if (model.outline && !o.userData.trim) o.add(rim(o.geometry));
    }
  }
  async load({ asset, front = 'x', color, style }) {
    try {
      const scene = await loadModel(asset); if (this.gone) return; const g = new THREE.Group(), b = new THREE.Box3().setFromObject(scene), size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      scene.position.sub(c); g.add(scene); g.rotation.y = TURN[front] ?? 0; const k = 2.2 / Math.max(size.x, size.z); g.scale.setScalar(k);
      scene.traverse((o) => { if (o.isMesh && !o.material.map) { const vc = !!o.geometry.attributes.color; o.material = new THREE.MeshLambertMaterial({ vertexColors: vc, color: vc ? '#ffffff' : color, emissive: vc ? '#000000' : color, emissiveIntensity: 0.4 }); if (vc && style === 'tokyo') ledFace(o.material, color || '#65dbff', this.clock); else if (vc) glowOwn(o.material, style === 'neon' ? 1.7 : 0.45); } });
      const w = new THREE.Group(); w.add(g); this.use(w);
    } catch (e) { console.warn(`[fare-frenzy] arrow model not loaded, using the built-in one: ${e.message}`); }
  }
  dispose() { this.gone = true; this.group.traverse((o) => o.geometry?.dispose()); }
  /** Floats just over the horizon, above the cab, lying almost flat like a sign on an unseen table, so the tip reads as left, right, ahead or behind and never as up. */
  update(camera, car, target, dt, time) {
    // Inside the zone a bearing means nothing and would only spin: the HUD says STOP HERE instead.
    const on = !!target && Math.hypot(target.x - car.x, target.z - car.z) > (target.radius || 0);
    this.group.visible = on; if (!on) return; if (!this.still) this.clock.value = time;
    const cam = Math.atan2(-camera.matrixWorld.elements[8], -camera.matrixWorld.elements[10]);
    const want = Math.atan2(target.x - car.x, target.z - car.z) - cam;
    this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * (1 - Math.exp(-12 * dt));
    const height = camera.aspect < 1 ? HEIGHT_TALL : HEIGHT, half = Math.tan((camera.fov * Math.PI) / 360), size = Math.min(1, camera.aspect) * half * AWAY * 0.26;   // as big on a wide lens as on a long one
    this.group.position.set(0, half * AWAY * height, -AWAY).applyMatrix4(camera.matrixWorld); this.group.quaternion.copy(camera.quaternion).multiply(TILT.setFromAxisAngle(SIDE, Math.atan(half * height) + LEAN));
    this.spin.rotation.y = this.yaw + Math.PI; this.spin.scale.setScalar(size * (1 + (this.still ? 0 : Math.sin(time * 5) * 0.03)));
    this.tail?.forEach((m, k) => { m.position.x = Math.sin(time * 7 - k * 0.9) * 0.12 * (k + 1); });
  }
}
/** Metres ahead of the lens, height in view (0 the middle, 1 the top edge; lower on a phone held upright, where the HUD fills the top third), and how far its top face turns up to meet the eye, in radians: 0 is edge-on, a quarter turn points at the sky. */
export const AWAY = 9, HEIGHT = 0.47, HEIGHT_TALL = 0.22, LEAN = 0.44;
const TILT = new THREE.Quaternion(), SIDE = new THREE.Vector3(1, 0, 0);
