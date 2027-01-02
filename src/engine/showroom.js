// The room behind the driver and garage screens: a lit floor, the cab on it and, when picking, the cabbie beside it. Also takes the portraits.
import * as THREE from 'three';
import { box, merge, tint } from './geo.js';
import { cutout } from './bodies.js';
import { driverPerson, SEATED } from './people.js';
import { loadPerson, slotOf } from './models.js';
import { newPose, stand, wave } from './poses.js';
import { cabbie } from './roster.js';

const STYLE = { daredevil: 'double', performer: 'overhead', observer: 'small', hurried: 'beckon', regular: 'slow' };
/** A cab that is parked, as far as cabin.js can tell. */
export const PARKED = { x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, forward: 0, speed: 0, slip: 0, steer: 0, accelNow: 0, grounded: true, drifting: false };

export class Showroom {
  constructor(renderer) {
    this.renderer = renderer; const s = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 0.3, 120); this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.t = 0; this.pose = newPose(); this.shots = new Map(); this.faces = new Map();
    s.background = new THREE.Color('#14161d'); s.fog = new THREE.Fog('#14161d', 11, 24);
    s.add(new THREE.HemisphereLight('#dfe8ff', '#4a4038', 1.25)); const key = new THREE.DirectionalLight('#fff1da', 2.5); key.position.set(4.5, 7, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 }); key.shadow.normalBias = 0.03; s.add(key, key.target);
    const rim = new THREE.DirectionalLight('#9fc4ff', 1.6); rim.position.set(-6, 4, -6); s.add(rim);
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#2b2e38' })); this.floor.receiveShadow = true;
    const tiles = []; for (let k = 0; k < 48; k++) for (const r of [0, 1]) { const g = new THREE.RingGeometry(3.45 + r * 0.22, 3.67 + r * 0.22, 1, 1, (k / 48) * Math.PI * 2, Math.PI / 24).rotateX(-Math.PI / 2).translate(0, 0.012, 0); tiles.push(tint(g, (k + r) % 2 ? '#ffc928' : '#16181f')); }
    this.ring = new THREE.Mesh(merge(tiles), new THREE.MeshLambertMaterial({ vertexColors: true })); this.ring.receiveShadow = true; this.disc = new THREE.Mesh(new THREE.CircleGeometry(3.45, 48).rotateX(-Math.PI / 2).translate(0, 0.01, 0), new THREE.MeshLambertMaterial({ color: '#3a3e4b' })); this.disc.receiveShadow = true;
    s.add(this.floor, this.ring, this.disc); this.reflect();
  }
  /** Strip lights for the paint to catch. */
  reflect() {
    const room = new THREE.Scene(), lamp = (w, h, x, y, z, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
    room.background = new THREE.Color('#3c414e'); for (const x of [-4, 0, 4]) lamp(1.0, 12, x, 7, 0, 2.6); lamp(14, 2, 0, 3, 10, 1.4); lamp(14, 2, 0, 3, -10, 1); const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(room, 0.02).texture; pm.dispose(); room.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }
  /** The cabbie beside the cab, or nobody (they are at the wheel). */
  cast(driver) {
    if (this.driver === driver) return; this.driver = driver; this.t = 0; this.who?.dispose(); this.who = null; if (!driver) return;
    this.who = driverPerson(cabbie(driver)).scale(SEATED * 1.2); this.scene.add(this.who.group); this.disc.material.color.set(driver.cab.secondary).lerp(new THREE.Color('#3a3e4b'), 0.55);
  }
  /** Pose everything for this frame. @param panel how many pixels of the left side, or of the bottom, the menu covers */
  update(dt, cab, { width, height, left = 0, below = 0 }) {
    this.t += dt; const { cam, who, t } = this, sway = this.calm ? 0 : Math.sin(t * 0.45), angle = who ? 0.62 + sway * 0.16 : this.calm ? 0.7 : 0.7 + t * 0.35;
    if (cab) {
      cab.group.position.set(who ? 0.45 : 0, 0, who ? -0.25 : 0); cab.group.rotation.set(0, angle, 0, 'YXZ'); cab.body.rotation.set(0, 0, 0); cab.body.position.y = 0; cab.body.scale.y = 1;
      cab.wheels.forEach((w, i) => { w.rotation.y = i < 2 ? 0.3 : 0; w.position.y = w.radius; }); for (const m of [...cab.flames, ...cab.brakes, ...cab.eyes]) m.visible = false;
    }
    if (who) { const hello = Math.max(0, 1 - Math.max(0, t - 2.4) * 2); who.group.position.set(-1.75, 0, 2.05); who.group.rotation.y = 0.12; if (hello > 0) wave(this.pose, t, STYLE[this.driver.persona] || 'slow', 0.4); else { stand(this.pose, t); this.pose.look *= 0.5; } who.set(this.pose); }
    // Fit the ring in what the menu leaves free.
    const w = Math.max(200, width - left), h = Math.max(160, height - below), wide = w / h, d = (who ? 3.5 : 3.1) / Math.tan((cam.fov * Math.PI) / 360) / Math.min(1.25, wide * 0.92) * 0.78; this.scene.fog.near = d * 1.25; this.scene.fog.far = d * 1.25 + 14; cam.aspect = w / h; cam.position.set(0, 1.2 + d * 0.2, d * 1.12); cam.lookAt(0, 0.72, 0); cam.setViewOffset(w, h, -left, 0, width, height); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  /** A head-and-shoulders picture of a driver, as a data URL. Taken once, and again when their own model comes in; `onPortrait` says so. */
  portrait(driver, size = 176) {
    if (!this.faces.has(driver)) { this.faces.set(driver, null); loadPerson(slotOf('driver', driver.model)).then((m) => { if (m) { this.faces.set(driver, m); this.shots.delete(driver); this.onPortrait?.(); } }); }
    if (this.shots.has(driver)) return this.shots.get(driver); const { renderer: r } = this, set = new THREE.Scene(), who = driverPerson(cabbie(driver)), own = this.faces.get(driver), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20), { primary, secondary, accent, decals, stripes } = driver.cab;
    set.background = new THREE.Color(primary); const art = new THREE.Mesh(cutout(decals[0], 1.15, 0.02, accent), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); art.position.set(0.12, 1.1, -0.7); art.rotation.z = 0.12; const base = new THREE.Mesh(box(3, 0.7, 0.02, 0, 0.95, -0.75, secondary), art.material); set.add(art, base, who.group); const flag = stripes && new THREE.Mesh(merge(stripes.map((c, i) => box(3, 0.2, 0.02, 0, 2.2 - i * 0.2, -0.8, c))), art.material); if (flag) { set.add(flag); art.visible = false; }
    set.add(new THREE.HemisphereLight('#ffffff', '#b8a898', 2)); const key = new THREE.DirectionalLight('#fff4e0', 2.6); key.position.set(1.5, 2.6, 3); set.add(key);
    if (own) who.wear(own); who.scale(1 / who.size); const pose = stand(newPose(), 0); pose.look = 0.28; pose.tilt = -0.06; pose.nod = 0.03; who.set(pose); set.updateMatrixWorld(true); cam.position.set(0.05, 1.68, 2.05); cam.lookAt(0, 1.64, 0);
    const to = new THREE.WebGLRenderTarget(size, size, { samples: 4 }), px = new Uint8Array(size * size * 4), was = r.getRenderTarget(); r.setRenderTarget(to); r.render(set, cam); r.readRenderTargetPixels(to, 0, 0, size, size, px); r.setRenderTarget(was);
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size), srgb = (v) => { v /= 255; return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4, o = ((size - 1 - y) * size + x) * 4; for (let k = 0; k < 3; k++) im.data[o + k] = srgb(px[i + k]); im.data[o + 3] = 255; } g.putImageData(im, 0, 0);
    to.dispose(); who.dispose(); art.geometry.dispose(); base.geometry.dispose(); flag?.geometry.dispose(); art.material.dispose(); const url = c.toDataURL('image/png'); this.shots.set(driver, url); return url;
  }
}
