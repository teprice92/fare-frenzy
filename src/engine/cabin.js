// Inside the cab: seats, dash, a wheel that turns, the driver, and whoever is riding. Looks only: it follows the car and never moves it.
import * as THREE from 'three';
import { box, merge, tint } from './geo.js';
import { cornerLoad } from './lean.js';
import { Person, SEATED } from './people.js';
import { drive, feel, newRide, react, sit } from './poses.js';

/** Hip positions in the cab body's own metres: nose +z, left +x. The back seat fills from the kerb side, then the middle, the far side and the front. */
const SEATS = [[-0.4, 0.47, -0.6], [0.4, 0.47, -0.6], [0, 0.47, -0.6], [-0.38, 0.47, 0.28]];
const WHEEL = [0.38, 0.79, 0.74];

function furniture(shelf) {
  const S = '#5a2a2c', D = '#7a3b3a', K = '#17181d', list = [
    box(1.4, 0.16, 0.5, 0, 0.42, -0.6, S), box(1.4, 0.42, 0.14, 0, 0.68, -0.9, D), ...(shelf ? [box(1.42, 0.09, 0.5, 0, 0.86, -1.18, K)] : []),              // back bench and shelf
    box(1.36, 0.16, 0.5, 0, 0.42, 0.3, S), box(1.36, 0.46, 0.13, 0, 0.68, 0.02, D), box(1.5, 0.3, 0.3, 0, 0.72, 1.06, K), box(1.46, 0.05, 0.42, 0, 0.88, 1.12, '#24262e'),   // front bench and dash
    box(1.5, 0.06, 2.4, 0, 0.27, 0.05, '#0f1014'), box(0.22, 0.13, 0.1, 0, 0.96, 0.98, '#2c2f38'), box(0.17, 0.07, 0.02, 0, 0.965, 0.925, '#ff5b2e'),   // floor, and the meter on the dash
  ];
  for (const s of [-1, 1]) list.push(tint(new THREE.CapsuleGeometry(0.05, 0.16, 3, 8).rotateZ(Math.PI / 2).translate(s * 0.38, 0.95, 0.0), D));
  return merge(list);
}
const rim = () => merge([tint(new THREE.TorusGeometry(0.17, 0.019, 6, 18), '#15161b'), box(0.32, 0.03, 0.02, 0, 0, 0, '#2c2e36'), box(0.03, 0.17, 0.02, 0, -0.08, 0, '#2c2e36'), box(0.08, 0.08, 0.05, 0, 0, 0, '#3a3d47')]);

export class Cabin {
  /** @param who the driver, as cabbie() in roster.js describes them */
  constructor(who) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); this.group = new THREE.Group(); this.inside = [false, true].map((shelf) => new THREE.Mesh(furniture(shelf), mat)); this.group.add(...this.inside);
    this.wheel = new THREE.Group(); this.wheel.position.set(...WHEEL); this.wheel.rotation.x = 0.45; this.turn = new THREE.Mesh(rim(), mat); this.wheel.add(this.turn); this.group.add(this.wheel);
    this.ride = newRide(); this.riders = []; this.steer = 0; this.hire(who);
  }
  /** Someone else takes the wheel. */
  hire(who) { if (this.driver?.who.id === who.id) return; this.driver?.dispose(); this.driver = new Person(who).scale(SEATED); this.driver.mesh.castShadow = false; this.place(this.driver, [0.38, 0.47, 0.24]); }
  place(p, [x, y, z]) { const k = p.group.scale.x; p.group.position.set(x, y - 0.92 * k, z); p.group.rotation.set(0, 0, 0); this.group.add(p.group); }
  /** Follows the cab from model to model. Models without open windows keep everyone out of sight. */
  attach(cab) { if (cab && this.group.parent !== cab.body) cab.body.add(this.group); this.group.visible = !!cab?.windows; const bare = cab?.shelf === false; this.inside[0].visible = bare; this.inside[1].visible = !bare; }
  /** Someone sits down in the first free seat. */
  board(p) { const seat = SEATS.findIndex((_, i) => !this.riders.some((r) => r.seat === i)), r = { p, seat: Math.max(0, seat) }; this.riders.push(r); p.scale(SEATED).hat(false); p.mesh.castShadow = false; this.place(p, SEATS[r.seat]); }
  /** Where the seat for rider number `i` is, in the world. */
  seatAt(i, out) { return this.group.localToWorld(out.set(...SEATS[Math.min(i, SEATS.length - 1)])); }
  /** The person playing this rider leaves the cab, or null if they are not in it. */
  leave(rider) { const i = this.riders.findIndex((r) => r.p.who === rider); if (i < 0) return null; const [{ p }] = this.riders.splice(i, 1); p.hat(true); p.mesh.castShadow = true; p.group.removeFromParent(); return p; }
  clear() { for (const { p } of this.riders) p.dispose(); this.riders = []; }
  /** Something happened that people in a cab would notice. */
  jolt(kind, k = 1) { this.ride[kind] = Math.min(1.2, this.ride[kind] + k); }

  update(dt, car, time) {
    if (!this.group.visible) return; const { ride } = this;
    if (dt) { feel(ride, { load: cornerLoad(car), accel: car.accelNow, grounded: car.grounded }, dt); this.steer += (car.steer - this.steer) * (1 - Math.exp(-14 * dt)); }
    this.turn.rotation.z = this.steer * 1.9; this.driver.set(drive(this.driver.pose, ride, { steer: this.steer, slip: car.slip, back: car.forward < -1 }, time));
    for (const { p, seat } of this.riders) { sit(p.pose, time + seat); p.set(react(p.pose, ride, time, seat)); }
  }
}
