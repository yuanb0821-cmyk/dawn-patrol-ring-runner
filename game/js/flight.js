// flight.js — arcade-but-honest flight model: throttle, energy, stall,
// ground handling, fuel burn and hull damage.
import * as THREE from 'three';
import { terrainHeight, RUNWAY } from './world.js';

export const STALL_SPEED = 28;          // m/s  (~54 kt)
const MAX_SPEED = 118;                  // m/s  (~230 kt)
const GRAV = 9.81;

export class Flight {
  constructor() {
    this.reset();
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, active: false };
  }

  reset() {
    this.pos = new THREE.Vector3(0, 4.1, 380);       // on the runway, facing -Z (rwy 36)
    this.quat = new THREE.Quaternion();
    this.speed = 0;
    this.throttle = 0;
    this.fuel = 100;
    this.hull = 100;
    this.gearDown = true;
    this.flaps = 0;                                   // 0 up, 1 half, 2 full
    this.onGround = true;
    this.crashed = false;
    this.vspeed = 0;
    this.gForce = 1;
    this.events = [];                                 // 'takeoff' | 'touchdown' | 'crash' | 'splash'
    this.touchdownQuality = null;
  }

  get forward() { return new THREE.Vector3(0, 0, -1).applyQuaternion(this.quat); }
  get up() { return new THREE.Vector3(0, 1, 0).applyQuaternion(this.quat); }
  get right() { return new THREE.Vector3(1, 0, 0).applyQuaternion(this.quat); }
  get headingDeg() {
    const f = this.forward;
    return (Math.atan2(f.x, -f.z) * 180 / Math.PI + 360) % 360;
  }
  get pitchDeg() { return Math.asin(THREE.MathUtils.clamp(this.forward.y, -1, 1)) * 180 / Math.PI; }
  get rollDeg() {
    const r = this.right;
    return Math.atan2(r.y, this.up.y) * 180 / Math.PI;
  }
  get altitudeFt() { return Math.max(0, (this.pos.y - 2) * 3.281); }
  get speedKt() { return this.speed * 1.944; }
  get agl() { return this.pos.y - terrainHeight(this.pos.x, this.pos.z); }
  get stalled() { return !this.onGround && this.speed < STALL_SPEED - this.flaps * 3; }

  groundInfo() {
    const onRunway = Math.abs(this.pos.x - RUNWAY.x) < RUNWAY.halfWidth + 4 &&
                     this.pos.z > RUNWAY.zMin - 30 && this.pos.z < RUNWAY.zMax + 30;
    const onApron = Math.abs(this.pos.x - 150) < 95 && Math.abs(this.pos.z - 180) < 130;
    const groundY = (onRunway || onApron) ? 2 : terrainHeight(this.pos.x, this.pos.z);
    return { groundY, onRunway, water: groundY < 0.6 && !onRunway };
  }

  update(dt, autopilot = null) {
    if (this.crashed) return;
    const k = this.keys;
    const has = (...codes) => codes.some(c => k.has(c));

    // --- controls -------------------------------------------------------
    let pitchIn = 0, rollIn = 0, yawIn = 0;
    if (autopilot) {
      ({ pitchIn, rollIn, yawIn } = autopilot);
      this.throttle = THREE.MathUtils.clamp(autopilot.throttle, 0, 1);
    } else {
      if (has('KeyW', 'ShiftLeft', 'ShiftRight')) this.throttle += dt * 0.55;
      if (has('KeyS', 'ControlLeft')) this.throttle -= dt * 0.7;
      this.throttle = THREE.MathUtils.clamp(this.throttle, 0, 1);
      if (has('ArrowUp')) pitchIn -= 1;               // stick forward = nose down
      if (has('ArrowDown')) pitchIn += 1;
      if (has('ArrowLeft', 'KeyA')) rollIn += 1;
      if (has('ArrowRight', 'KeyD')) rollIn -= 1;
      if (has('KeyQ')) yawIn += 1;
      if (has('KeyE')) yawIn -= 1;
      if (this.mouse.active) {                        // gentle mouse steering
        rollIn += -this.mouse.x * 0.85;
        pitchIn += -this.mouse.y * 0.7;
      }
    }
    const braking = has('KeyB') && this.onGround;

    // --- energy / speed -------------------------------------------------
    const fwd = this.forward;
    const engineOn = this.fuel > 0;
    const thrust = engineOn ? this.throttle * 26 : 0;
    const dragK = 0.00155 + (this.gearDown ? 0.00045 : 0) + this.flaps * 0.00055;
    let accel = thrust - dragK * this.speed * this.speed - GRAV * fwd.y * 0.92;
    if (this.onGround) accel -= braking ? 14 : 1.1;   // rolling friction / brakes
    this.speed = THREE.MathUtils.clamp(this.speed + accel * dt, 0, MAX_SPEED);
    if (engineOn && this.throttle > 0.02)
      this.fuel = Math.max(0, this.fuel - dt * (0.05 + this.throttle * 0.3));

    // --- rotation -------------------------------------------------------
    const authority = THREE.MathUtils.clamp(this.speed / 46, 0, 1.15);
    const stallFactor = this.stalled ? 0.35 : 1;
    const q = new THREE.Quaternion();
    const rot = (axis, angle) => {
      q.setFromAxisAngle(axis, angle);
      this.quat.multiply(q).normalize();
    };
    if (this.onGround) {
      // Steer with rudder/roll keys while rolling; rotate for takeoff.
      const steer = (yawIn + rollIn * 0.7) * THREE.MathUtils.clamp(this.speed / 22, 0, 1);
      rot(new THREE.Vector3(0, 1, 0), steer * 0.55 * dt);
      if (pitchIn > 0 && this.speed > STALL_SPEED * 0.92)
        rot(new THREE.Vector3(1, 0, 0), pitchIn * 0.5 * dt);
      // Keep wings level and nose near level on the ground.
      const e = new THREE.Euler().setFromQuaternion(this.quat, 'YXZ');
      e.z *= Math.max(0, 1 - dt * 6);
      e.x = THREE.MathUtils.clamp(e.x, -0.1, 0.32);
      if (this.speed < STALL_SPEED * 0.9) e.x *= Math.max(0, 1 - dt * 4);
      this.quat.setFromEuler(e);
    } else {
      rot(new THREE.Vector3(1, 0, 0), pitchIn * 0.85 * authority * stallFactor * dt);
      rot(new THREE.Vector3(0, 0, 1), rollIn * 1.9 * authority * stallFactor * dt);
      rot(new THREE.Vector3(0, 1, 0), yawIn * 0.38 * authority * dt);
      // Banked turn: heading follows roll, like a real aeroplane.
      const bank = THREE.MathUtils.degToRad(this.rollDeg);
      const turnRate = Math.tan(THREE.MathUtils.clamp(bank, -1.25, 1.25)) * GRAV /
                       Math.max(this.speed, 30);
      const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turnRate * dt);
      this.quat.premultiply(yawQ).normalize();
      if (this.stalled) // nose drops in a stall
        rot(new THREE.Vector3(1, 0, 0), -0.55 * dt);
      this.gForce = 1 / Math.max(Math.cos(bank), 0.35) + Math.abs(pitchIn) * authority * 0.9;
    }

    // --- translation ----------------------------------------------------
    const prevY = this.pos.y;
    const vel = this.forward.multiplyScalar(this.speed);
    // Lift shortfall: below flying speed the plane sinks.
    const liftRatio = THREE.MathUtils.clamp((this.speed + this.flaps * 4) / (STALL_SPEED * 1.35), 0, 1);
    if (!this.onGround) vel.y -= (1 - liftRatio) * 16;
    this.pos.addScaledVector(vel, dt);
    this.vspeed = dt > 0 ? (this.pos.y - prevY) / dt : 0;

    // Soft world boundary: nudge back toward the island.
    const distC = Math.hypot(this.pos.x, this.pos.z);
    if (distC > 4200) {
      const back = Math.atan2(-this.pos.x, this.pos.z);
      const e = new THREE.Euler().setFromQuaternion(this.quat, 'YXZ');
      e.y += THREE.MathUtils.clamp(((back - e.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -dt * 0.4, dt * 0.4);
      this.quat.setFromEuler(e);
    }
    this.pos.y = Math.min(this.pos.y, 1400);

    // --- ground contact -------------------------------------------------
    const { groundY, onRunway, water } = this.groundInfo();
    const gearHeight = this.gearDown ? 2.1 : 1.15;
    const contactY = groundY + gearHeight;
    if (this.pos.y <= contactY) {
      const sink = -this.vspeed;
      const wasAirborne = !this.onGround;
      this.pos.y = contactY;
      if (water) return this.crash('splash');
      if (wasAirborne) {
        const bankAbs = Math.abs(this.rollDeg);
        if (sink > 9 || bankAbs > 38 || (!this.gearDown && sink > 4.5) || this.speed > 82)
          return this.crash('crash');
        const dmg = sink > 5.5 ? (sink - 5.5) * 9 : (!this.gearDown ? 22 : 0);
        if (dmg > 0) this.hull = Math.max(0, this.hull - dmg);
        this.touchdownQuality = !onRunway ? 'off-field'
          : sink < 1.6 ? 'greased' : sink < 3.4 ? 'firm' : 'hard';
        this.events.push('touchdown');
        if (this.hull <= 0) return this.crash('crash');
      }
      this.onGround = true;
      if (!onRunway && this.speed > 26 && groundY > 8) this.hull = Math.max(0, this.hull - dt * 26);
      if (this.hull <= 0) return this.crash('crash');
    } else if (this.pos.y > contactY + 0.6) {
      if (this.onGround && this.speed > STALL_SPEED * 0.85) this.events.push('takeoff');
      this.onGround = false;
    }
  }

  crash(kind) {
    this.crashed = true;
    this.hull = 0;
    this.events.push(kind);
  }
}
