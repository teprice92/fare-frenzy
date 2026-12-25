// The cab: a kinematic arcade model. Velocity is independent of heading and is pulled back in line by grip. No Three.js.
import { approach, clamp, wrap } from './util.js';

/** Everything that decides how the cab feels. Units: metres, seconds, radians. */
export const TUNING = {
  accel: 21, topSpeed: 42, brake: 42, coast: 4, overspeedDrag: 9,
  reverseAccel: 18, reverseTop: 12, reverseDelay: 0.18,
  steerAttack: 7, steerRelease: 11,
  turnRate: 2.2, latAccel: 24, grip: 9,
  driftMinSpeed: 12, driftGrip: 1.35, driftRelease: 4, driftTurn: 1.65, handbrakeTurn: 1.95, driftKick: 0.16, driftBrake: 5, driftStop: 30, driftAccel: 0.8, slideScrub: 0.25, handbrakeDrag: 13,
  boostAccel: 26, boostTop: 58, boostDrain: 0.36, boostRegen: 0.035, boostMin: 0.06, airBoost: 0.4,
  gravity: 26, hop: 9.6, hopPerSpeed: 0.05, hopCooldown: 1.4, airYaw: 1.1, slopePull: 0.3, stickSlope: 0.6, stickGap: 0.02,
  radius: 1.05, axle: 1.3, height: 1.6, restitution: 0.2, wallFriction: 0.12,
};

export class Car {
  constructor(spawn, city, tuning = TUNING) {
    this.T = tuning; this.city = city; this.events = [];
    this.place(spawn.x, spawn.z, spawn.heading);
    this.boost = 0.6;
  }
  place(x, z, yaw) {
    Object.assign(this, { x, z, yaw, y: this.city.height(x, z), vx: 0, vz: 0, vy: 0, steer: 0, yawRate: 0, grounded: true, airTime: 0, drifting: false, driftDir: 0, driftTime: 0, boosting: false, hopWait: 0, hopped: false, stopTime: 0, accelNow: 0, braking: false });
  }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get forward() { return this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); }
  /** Angle from the nose to the direction of travel. */
  get slip() { return this.speed < 1 ? 0 : wrap(Math.atan2(this.vx, this.vz) - this.yaw); }

  step(inp, dt) {
    const T = this.T, before = this.speed;
    this.steer = approach(this.steer, inp.steer, (Math.abs(inp.steer) > Math.abs(this.steer) || inp.steer * this.steer < 0 ? T.steerAttack : T.steerRelease) * dt);
    this.hopWait = Math.max(0, this.hopWait - dt);
    this.stepBoost(inp, dt);
    if (this.grounded) this.drive(inp, dt); else this.fly(inp, dt);
    this.x += this.vx * dt; this.z += this.vz * dt; this.yaw = wrap(this.yaw + this.yawRate * dt);
    this.collide();
    this.settle(dt);
    this.accelNow = (this.speed - before) / dt;
  }

  stepBoost(inp, dt) {
    const T = this.T;
    if (inp.boost && this.boost > (this.boosting ? 0 : T.boostMin)) {
      if (!this.boosting) this.events.push({ type: 'boost' });
      this.boosting = true; this.boost = Math.max(0, this.boost - T.boostDrain * dt);
    } else { this.boosting = false; this.boost = Math.min(1, this.boost + T.boostRegen * dt); }
  }

  drive(inp, dt) {
    const T = this.T, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    let vf = this.vx * s + this.vz * c, vr = -this.vx * c + this.vz * s;      // along the nose, and to its right
    const speed = Math.hypot(vf, vr), slip = Math.atan2(vr, Math.abs(vf)), steering = Math.abs(inp.steer) > 0.35;

    // Drift: handbrake or brake while steering at speed. Lasts while the slide is held by steering or a button.
    let held = true;
    const ask = (inp.handbrake || inp.brake > 0.3) && steering;
    if (!this.drifting && ask && vf > T.driftMinSpeed) {
      this.drifting = true; this.driftTime = 0; this.driftDir = Math.sign(inp.steer);
      this.yaw -= this.driftDir * T.driftKick; this.events.push({ type: 'driftStart' });
    } else if (this.drifting) {
      this.driftTime += dt;
      held = inp.handbrake || (inp.brake > 0.3 && steering) || inp.steer * this.driftDir > 0.2;
      if (speed < T.driftMinSpeed * 0.55 || (!held && Math.abs(slip) < 0.3) || (this.driftTime > 0.4 && Math.abs(slip) < 0.1)) this.endDrift();
    }

    // Along the nose.
    const top = this.boosting ? T.boostTop : T.topSpeed;
    // Brake with the gas on feeds the slide. Off the gas it soon becomes a real stop, tail out.
    const slideBrake = inp.throttle > 0 ? T.driftBrake : T.driftBrake + (T.driftStop - T.driftBrake) * clamp(this.driftTime / 0.45, 0, 1);
    this.braking = false;
    if (this.boosting && vf < top) vf += T.boostAccel * (1 - (Math.max(0, vf) / top) ** 4 * 0.9) * dt;
    if (inp.throttle > 0 && vf < T.topSpeed) vf += inp.throttle * T.accel * (this.drifting ? T.driftAccel : 1) * (vf < 0 ? 2.2 : 1.15 * (1 - (vf / T.topSpeed) ** 3 * 0.92)) * dt;
    if (inp.brake > 0) {
      if (vf > 0.6) { this.braking = true; this.stopTime = 0; vf = Math.max(0, vf - inp.brake * (this.drifting ? slideBrake : T.brake) * dt); }
      else if (!inp.hold && (this.stopTime += dt) > T.reverseDelay && inp.throttle === 0) vf = Math.max(-T.reverseTop, vf - inp.brake * T.reverseAccel * dt);
      else if (vf > 0) vf = 0;
    } else {
      this.stopTime = 0;
      if (inp.throttle === 0 && !this.boosting) vf = approach(vf, 0, T.coast * dt);
    }
    if (inp.handbrake && !this.drifting) { vf = approach(vf, 0, T.handbrakeDrag * dt); this.braking = true; }
    if (vf > top) vf = Math.max(top, vf - T.overspeedDrag * dt);

    // Turning: limited by yaw rate when slow and by sideways grip when fast.
    let turn = Math.min(T.turnRate, T.latAccel / Math.max(speed, 1)) * clamp(Math.abs(vf) / 7, 0, 1) * (vf < 0 ? -1 : 1);
    if (this.drifting) turn *= inp.handbrake ? T.handbrakeTurn : T.driftTurn;
    if (this.drifting && Math.abs(slip) > 1.05 && slip * this.steer < 0) turn *= 0.15;    // no spinning out
    this.yawRate = -this.steer * turn;

    // Grip swings the velocity back towards the nose. Speed is kept, less some scrub.
    let total = Math.hypot(vf, vr);
    if (total > top + 0.5 && this.drifting) total -= T.overspeedDrag * dt;                    // a slide is no way past the limiter
    vr *= Math.exp(-(!this.drifting ? T.grip : held ? T.driftGrip : T.driftRelease) * dt);
    if (vf > 1) vf = Math.sqrt(Math.max(0, total * total - vr * vr)) * (1 - T.slideScrub * Math.abs(Math.sin(slip)) * dt);

    const slope = this.slope ?? 0;
    if (Math.abs(vf) > 2) vf -= slope * T.gravity * T.slopePull * dt;
    this.vx = s * vf - c * vr; this.vz = c * vf + s * vr;

    if (inp.hop && this.hopWait === 0) {
      this.vy = Math.max(0, this.vy) + T.hop + speed * T.hopPerSpeed; this.takeoff(true); this.hopWait = T.hopCooldown; this.events.push({ type: 'hop' });
    }
  }
  endDrift() { if (this.drifting) { this.drifting = false; this.events.push({ type: 'driftEnd', time: this.driftTime }); } }
  takeoff(hopped) { this.grounded = false; this.airTime = 0; this.hopped = hopped; }

  fly(inp, dt) {
    this.yawRate = -this.steer * this.T.airYaw;
    if (this.boosting && this.speed < this.T.boostTop) { const a = this.T.boostAccel * this.T.airBoost * dt; this.vx += Math.sin(this.yaw) * a; this.vz += Math.cos(this.yaw) * a; }
  }

  /**
   * Height. The tyres hold any road, over crests and down hills, at any speed. The cab leaves the ground only at an edge:
   * a drop in one step deeper than a `stickSlope` hill could make, such as a ramp lip or a roof edge. Hops go through takeoff().
   */
  settle(dt) {
    const T = this.T, g = this.city.support(this.x, this.z, this.y), fall = this.vy - T.gravity * dt, next = this.y + fall * dt;
    if (this.grounded) {
      if (next > g + 0.015 && this.y - g > this.speed * dt * T.stickSlope + T.stickGap) { this.vy = fall; this.y = next; this.takeoff(false); }
      else { this.vy = clamp((g - this.y) / dt, -30, 22); this.y = g; }
      const v = this.speed; this.slope = v > 1 ? clamp((this.vy / v) * Math.sign(this.forward || 1), -0.6, 0.6) : 0;
      if (this.grounded) return;
    } else { this.vy = fall; this.y = next; }
    this.airTime += dt;
    if (this.y <= g) {
      this.y = g; this.grounded = true; this.events.push({ type: 'land', air: this.airTime, hopped: this.hopped, impact: -this.vy });
      if (this.airTime > 0.15) this.endDrift();
      this.vy = 0; this.airTime = 0; this.slope = 0;
    }
  }

  collide() {
    const T = this.T;
    for (const e of [1, -1]) {                             // nose and tail circles
      const ox = Math.sin(this.yaw) * T.axle * e, oz = Math.cos(this.yaw) * T.axle * e, p = { x: this.x + ox, z: this.z + oz };
      this.city.collide(p, T.radius, this.y, T.height, (nx, nz) => {
        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          const speed = this.speed, tx = -nz, tz = nx, vt = this.vx * tx + this.vz * tz, keep = 1 - T.wallFriction * Math.min(1, -vn / Math.max(speed, 1));
          this.vx = tx * vt * keep - nx * vn * T.restitution; this.vz = tz * vt * keep - nz * vn * T.restitution;
          if (-vn > 3) this.events.push({ type: 'wall', power: -vn, x: p.x - nx * T.radius, z: p.z - nz * T.radius });
          if (-vn > 8) this.endDrift();
        }
        // Swing the nose along the wall so holding the gas slides away from it instead of sticking.
        if (e === 1 && this.forward >= -0.5) {
          const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), into = -(fx * nx + fz * nz);
          if (into > 0.05) { const side = fx * -nz + fz * nx >= 0 ? 1 : -1, want = Math.atan2(-nz * side, nx * side); this.yaw = wrap(this.yaw + clamp(wrap(want - this.yaw), -0.05, 0.05)); }
        }
      });
      this.x = p.x - ox; this.z = p.z - oz;
    }
  }
}
