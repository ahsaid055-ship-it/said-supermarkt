// Cameras: speed-reactive chase cam (FOV + distance + shake), hood/bumper cams, menu orbit and the race intro sweep.
import * as THREE from 'three';
import { clamp, lerp, damp, wrapAngle } from './util.js';

export const CAM_MODES = ['chase', 'near', 'hood', 'bumper'];

export class CameraRig {
  constructor(camera, track) {
    this.cam = camera; this.track = track;
    this.mode = 0; this.yaw = 0; this.pos = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.fov = 60; this.shakeA = 0; this.t = 0; this.init = false; this.intro = 0; this.roll = 0;
    this.vel = new THREE.Vector3(); this.prev = new THREE.Vector3(); this._loc = {};
  }
  setMode(m) { this.mode = ((m % CAM_MODES.length) + CAM_MODES.length) % CAM_MODES.length; this.init = false; }
  next() { this.setMode(this.mode + 1); }
  shake(a) { this.shakeA = Math.min(1.5, this.shakeA + a); }
  startIntro(d = 3.2) { this.intro = d; this.introD = d; this.init = false; }

  /** car: Vehicle; vis: CarVisual (for world matrix) */
  update(dt, car, { nitro = 0 } = {}) {
    this.t += dt;
    const cam = this.cam; const spd = car.speed;
    const fwdX = Math.sin(car.yaw), fwdZ = Math.cos(car.yaw);
    const m = CAM_MODES[this.mode];
    let fovT;
    if (m === 'chase' || m === 'near') {
      // follow a blend of heading and velocity direction so drifts show the car's angle
      const velYaw = spd > 4 ? Math.atan2(car.vx, car.vz) : car.yaw;
      const want = car.yaw + clamp(wrapAngle(velYaw - car.yaw), -0.7, 0.7) * 0.55;
      if (!this.init) this.yaw = want;
      this.yaw += wrapAngle(want - this.yaw) * (1 - Math.exp(-dt * (4.5 + spd * 0.02)));
      const near = m === 'near';
      const dist = (near ? 4.3 : 5.5) + spd * (near ? 0.016 : 0.026) + nitro * 0.6;
      const h = (near ? 1.45 : 1.85) + spd * 0.005;
      const tx = car.x - Math.sin(this.yaw) * dist, tz = car.z - Math.cos(this.yaw) * dist;
      // keep the camera inside the barriers
      const L = this.track.locate(tx, tz, car.loc.i, this._loc);
      const lim = L.hw + this.track.shoulder - 0.4;
      let cx = tx, cz = tz;
      if (Math.abs(L.d) > lim) { const o = Math.abs(L.d) - lim; cx -= L.nx * Math.sign(L.d) * o; cz -= L.nz * Math.sign(L.d) * o; }
      const cy = Math.max(L.y, car.y - 1) + h;
      const target = new THREE.Vector3(cx, cy, cz);
      if (!this.init) this.pos.copy(target);
      const k = 1 - Math.exp(-dt * (near ? 14 : 10));
      this.pos.lerp(target, k);
      // never fall too far behind at very high speed
      const dx = this.pos.x - car.x, dz = this.pos.z - car.z; const dd = Math.hypot(dx, dz);
      if (dd > dist * 1.35) { this.pos.x = car.x + dx / dd * dist * 1.35; this.pos.z = car.z + dz / dd * dist * 1.35; }
      const ahead = 3 + spd * 0.06;
      this.look.set(car.x + fwdX * ahead, car.y + 0.95 + spd * 0.002, car.z + fwdZ * ahead);
      fovT = 56 + clamp(spd, 0, 95) * 0.23 + nitro * 7;
    } else {
      const off = m === 'hood' ? [0, 1.18, 0.35] : [0, 0.62, 2.25];
      const s = Math.sin(car.yaw), c = Math.cos(car.yaw);
      // car space: +x left, +z forward
      this.pos.set(car.x + off[0] * c + off[2] * s, car.y + off[1], car.z - off[0] * s + off[2] * c);
      this.look.set(this.pos.x + s * 30, this.pos.y - 0.3 - car.pitchRoad * 30, this.pos.z + c * 30);
      fovT = 62 + clamp(spd, 0, 95) * 0.2 + nitro * 7;
    }
    this.init = true;
    // intro sweep: start low in front of the car looking back at it, swing round to the chase position
    if (this.intro > 0) {
      this.intro = Math.max(0, this.intro - dt);
      const u = 1 - this.intro / this.introD; const e = u * u * (3 - 2 * u);
      // front-left quarter -> side -> behind (never straight into the headlights)
      const ang = car.yaw + 0.95 + (Math.PI - 0.95) * e;
      const r = lerp(6.2, 5.5, e);
      const p = new THREE.Vector3(car.x + Math.sin(ang) * r, car.y + lerp(0.9, 1.85, e), car.z + Math.cos(ang) * r);
      this.pos.lerp(p, 1 - e * e * 0.0);
      this.pos.copy(p.lerp(this.pos, e * e));
      this.look.set(car.x, car.y + 0.6, car.z);
      fovT = lerp(42, fovT, e);
    }
    this.fov = damp(this.fov, fovT, 3, dt);
    cam.fov = this.fov; cam.updateProjectionMatrix();
    cam.position.copy(this.pos);
    // shake: impacts + high-speed buzz
    this.shakeA = Math.max(0, this.shakeA - dt * 3);
    const buzz = Math.max(0, spd - 45) * 0.0007 + nitro * 0.012;
    const sh = this.shakeA * 0.09 + buzz;
    if (sh > 0) {
      const t = this.t * 31;
      cam.position.x += (Math.sin(t * 1.3) + Math.sin(t * 2.7)) * sh * 0.5;
      cam.position.y += (Math.sin(t * 1.7 + 1) + Math.sin(t * 3.1)) * sh * 0.5;
    }
    cam.lookAt(this.look);
    this.roll = damp(this.roll, clamp(-car.ay * 0.0035, -0.05, 0.05), 5, dt);
    cam.rotateZ(this.roll);
    // camera velocity (for rain streaks)
    this.vel.copy(cam.position).sub(this.prev).divideScalar(Math.max(dt, 1e-3));
    if (this.vel.lengthSq() > 120 * 120) this.vel.setLength(120);
    this.prev.copy(cam.position);
  }

  /** slow orbit around a point (menu / garage) */
  orbit(dt, center, radius = 6.2, height = 1.5, speed = 0.12) {
    this.t += dt;
    const a = this.t * speed + 0.6;
    this.cam.position.set(center.x + Math.sin(a) * radius, center.y + height + Math.sin(this.t * 0.3) * 0.25, center.z + Math.cos(a) * radius);
    this.cam.fov = 40; this.cam.updateProjectionMatrix();
    this.cam.lookAt(center.x, center.y + 0.55, center.z);
    this.vel.set(0, 0, 0); this.prev.copy(this.cam.position);
    this.init = false;
  }
}
