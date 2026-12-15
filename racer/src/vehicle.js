// Arcade-sim car physics: bicycle model with Pacejka-style tyres, load transfer, friction circle, AWD,
// 7-speed PDK-like gearbox, nitro, handbrake drifts and drift assist. Cars are glued to the road surface.
import { clamp, lerp, wrapAngle } from './util.js';

const G = 9.81;
export const GEAR_TOP = [21, 33, 45, 57, 69, 81, 95];        // m/s at redline per gear
export const REDLINE = 7500, IDLE = 900, LIMIT = 7650;
const WHEEL_R = 0.328;
const RPM_PER_MS = 60 / (2 * Math.PI * WHEEL_R);              // wheel rpm per m/s
export const RATIOS = GEAR_TOP.map(v => REDLINE / (v * RPM_PER_MS));
const REV_RATIO = RATIOS[0] * 1.1;

function torqueAt(rpm) {                                       // Nm, crank
  const pts = [[800, 360], [2000, 610], [2600, 700], [5200, 700], [6600, 660], [7500, 570], [8000, 450]];
  if (rpm <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (rpm <= pts[i][0]) { const [r0, t0] = pts[i - 1], [r1, t1] = pts[i]; return t0 + (t1 - t0) * (rpm - r0) / (r1 - r0); }
  return pts[pts.length - 1][1];
}

const tyre = (alpha, B = 11.5, C = 1.6) => Math.sin(C * Math.atan(B * alpha));

export class Vehicle {
  constructor(track, { isPlayer = false, grip = 1, power = 1 } = {}) {
    this.track = track; this.isPlayer = isPlayer;
    this.m = 1580; this.Iz = 2400; this.a = 1.30; this.b = 1.14; this.h = 0.34; this.L = this.a + this.b;
    this.gripMul = grip; this.powerMul = power;
    this.loc = {}; this.reset(0, 0);
  }

  reset(s, d, heading = null) {
    const t = this.track; const p = t.pointAt(s, d);
    this.x = p.x; this.z = p.z; this.y = p.y; this.yaw = heading ?? p.heading;
    this.u = 0; this.v = 0; this.r = 0;              // forward, lateral(left) velocity; yaw rate (+ = left)
    this.vx = 0; this.vz = 0;
    this.steer = 0; this.delta = 0; this.throttle = 0; this.brake = 0; this.hand = 0;
    this.gear = 1; this.rpm = IDLE; this.shiftT = 0; this.limiter = false; this.clutch = 1;
    this.nitro = 1; this.nitroOn = false; this.ax = 0; this.ay = 0;
    this.spin = [0, 0, 0, 0]; this.wheelW = [0, 0, 0, 0]; this.susp = [0, 0, 0, 0];
    this.slipF = 0; this.slipR = 0; this.skid = 0; this.drift = 0; this.beta = 0; this.onShoulder = 0;
    this.hint = -1; this.track.locate(this.x, this.z, -1, this.loc); this.hint = this.loc.i;
    this.events = []; this.scrape = 0; this.reverseHold = 0; this.reversing = false; this.engineLoad = 0;
    this.overrun = 0; this.shiftEvent = 0; this.roll = 0; this.pitch = 0; this.speed = 0; this.wallT = 0;
    this.y = this.loc.y; this.pitchRoad = 0; this.rollRoad = 0;
  }

  get kmh() { return Math.abs(this.u) * 3.6; }

  /** input: {steer -1..1 (+ = left), throttle 0..1, brake 0..1, handbrake 0/1, nitro 0/1}, assist 0..1 */
  step(dt, input, assist = 0.6) {
    const t = this.track;
    // ---- steering (rate limited, speed sensitive) ----
    const spd = Math.hypot(this.u, this.v);
    const maxSteer = 0.56 / (1 + spd / 16) + 0.07;
    const target = clamp(input.steer, -1, 1);
    const rate = (Math.sign(target) !== Math.sign(this.steer) || Math.abs(target) < Math.abs(this.steer)) ? 6.5 : 3.6;
    this.steer += clamp(target - this.steer, -rate * dt, rate * dt);
    // slip angle of the whole car (beta) for counter-steer assist
    this.beta = spd > 3 ? Math.atan2(this.v, Math.abs(this.u)) : 0;
    let delta = this.steer * maxSteer;
    if (assist > 0 && this.u > 4) delta += clamp(this.beta * 0.85 * assist, -0.5, 0.5);   // auto counter-steer
    delta = clamp(delta, -0.75, 0.75);
    this.delta = delta;

    // ---- gearbox / engine ----
    let thr = clamp(input.throttle, 0, 1), brk = clamp(input.brake, 0, 1);
    // reverse: hold brake at standstill
    if (!this.reversing && brk > 0.5 && this.u < 0.8 && thr < 0.1) { this.reverseHold += dt; if (this.reverseHold > 0.35) this.reversing = true; }
    else if (this.reversing && (thr > 0.1 || this.u > 1.5)) { this.reversing = false; this.reverseHold = 0; }
    else if (brk < 0.1) this.reverseHold = 0;
    let driveThr = thr, brakeIn = brk;
    if (this.reversing) { driveThr = brk; brakeIn = thr; }
    this.brakeIn = brakeIn; this.throttle = driveThr;

    const ratio = this.reversing ? REV_RATIO : RATIOS[this.gear - 1];
    const wheelRpm = Math.abs(this.u) * RPM_PER_MS;
    let rpm = wheelRpm * ratio;
    // launch / clutch slip at low speed: engine revs freely up to ~4500 with throttle
    const launchRpm = IDLE + driveThr * 3600;
    if (rpm < launchRpm && (this.gear === 1 || this.reversing)) { this.clutch = clamp(rpm / launchRpm, 0, 1); rpm = lerp(launchRpm, rpm, this.clutch * this.clutch); } else this.clutch = 1;
    rpm = Math.max(rpm, IDLE * (0.9 + 0.1 * driveThr));
    this.shiftEvent = 0;
    if (this.shiftT > 0) this.shiftT -= dt;
    else if (!this.reversing) {
      if (rpm > 7250 && this.gear < 7 && driveThr > 0.05) { this.gear++; this.shiftT = 0.12; this.shiftEvent = 1; this.shifts = (this.shifts || 0) + 1; }
      else if (this.gear > 1) {
        const down = wheelRpm * RATIOS[this.gear - 2];
        if ((rpm < 3600 && down < 6600) || (brakeIn > 0.3 && down < 6200 && rpm < 5200)) { this.gear--; this.shiftT = 0.1; this.shiftEvent = -1; this.shifts = (this.shifts || 0) + 1; }
      }
    }
    this.limiter = rpm > LIMIT;
    this.rpm = lerp(this.rpm, Math.min(rpm, LIMIT + 120), 1 - Math.exp(-dt * 30));
    let engT = 0;
    const shifting = this.shiftT > 0;
    if (!shifting && !this.limiter) engT = torqueAt(this.rpm) * driveThr * this.powerMul;
    // engine braking / overrun when off throttle
    if (driveThr < 0.05 && !shifting) engT -= 55 + this.rpm * 0.012;
    this.overrun = driveThr < 0.05 && this.rpm > 3000 ? 1 : 0;
    this.engineLoad = shifting ? 0 : this.limiter ? 0.1 : driveThr;
    // nitro
    this.nitroOn = !!input.nitro && this.nitro > 0.01 && driveThr > 0.2 && !this.reversing;
    if (this.nitroOn) this.nitro = Math.max(0, this.nitro - dt * 0.24);
    else this.nitro = Math.min(1, this.nitro + dt * (0.018 + this.drift * 0.08));
    let Fdrive = engT * ratio * 0.9 / WHEEL_R * (this.reversing ? -1 : 1);
    if (this.nitroOn) Fdrive += 5200 * (1 - this.u / 110);
    if (this.u < 0 && !this.reversing) Fdrive = Math.max(Fdrive, 0);

    // ---- loads ----
    const m = this.m, a = this.a, b = this.b, L = this.L;
    const down = 1.15 * this.u * this.u;                       // aero downforce (N)
    const Wt = m * G + down;
    const dFz = clamp(m * this.ax * this.h / L, -0.35 * m * G, 0.35 * m * G);
    const Fzf = Math.max(400, m * G * b / L + down * 0.45 - dFz);
    const Fzr = Math.max(400, m * G * a / L + down * 0.55 + dFz);
    void Wt;
    // grip: wet asphalt, shoulder, handbrake
    const loc = this.loc;
    const offRoad = Math.max(0, Math.abs(loc.d) - loc.hw);
    this.onShoulder = offRoad > 0.2 ? 1 : 0;
    const surf = this.onShoulder ? 0.78 : 1;
    const mu = 1.06 * this.gripMul * surf;

    // ---- longitudinal forces ----
    const sgnU = this.u >= 0 ? 1 : -1;
    let Fxf = Fdrive * 0.38, Fxr = Fdrive * 0.62;
    const brakeF = brakeIn * 14800;
    if (Math.abs(this.u) > 0.3) { Fxf -= brakeF * 0.68 * sgnU; Fxr -= brakeF * 0.32 * sgnU; }
    else if (brakeIn > 0) { this.u *= Math.exp(-dt * 8); }
    this.hand = input.handbrake ? 1 : 0;
    if (this.hand && Math.abs(this.u) > 0.5) Fxr = -sgnU * mu * Fzr * 0.75;
    // ---- lateral (slip angles) ----
    const uu = Math.max(Math.abs(this.u), 1.5);
    const vf = this.v + a * this.r, vr = this.v - b * this.r;
    const af = Math.atan2(vf, uu) - delta * sgnU;
    const ar = Math.atan2(vr, uu);
    this.slipF = af; this.slipR = ar;
    const muR = mu * 1.07;                                   // slight understeer bias keeps it catchable
    let Fyf = -mu * Fzf * tyre(af, 11.5, 1.45);
    let Fyr = -muR * Fzr * tyre(ar, 10.5, 1.35) * (this.hand ? 0.5 : 1);
    // friction circle per axle (longitudinal first)
    const capF = mu * Fzf, capR = muR * Fzr;
    Fxf = clamp(Fxf, -capF, capF); Fxr = clamp(Fxr, -capR, capR);
    const yf = Math.sqrt(Math.max(0, capF * capF - Fxf * Fxf)), yr = Math.sqrt(Math.max(0, capR * capR - Fxr * Fxr));
    Fyf = clamp(Fyf, -yf, yf); Fyr = clamp(Fyr, -yr, yr);
    // wheelspin indicator (rear) for visuals / audio
    const wsp = Math.abs(Fdrive * 0.62) > capR * 0.98 ? clamp((Math.abs(Fdrive * 0.62) - capR) / capR + 0.3, 0, 1) : 0;

    // ---- resistances + slope ----
    const drag = 0.40 * this.u * Math.abs(this.u) + 14 * this.u + (this.onShoulder ? 900 * sgnU * Math.min(1, Math.abs(this.u)) : 0);
    // gravity along the slope; banking pushes down-slope laterally
    const hx = Math.sin(this.yaw), hz = Math.cos(this.yaw);
    const along = hx * loc.tx + hz * loc.tz;           // cos(angle between heading and track tangent)
    const lat = -hx * loc.nx - hz * loc.nz;            // car's left vs track normal (car left = (cos,-sin))
    const Fslope = -m * G * loc.slope * along;
    const Fbank = m * G * Math.sin(loc.bank) * (Math.cos(this.yaw) * loc.nx - Math.sin(this.yaw) * loc.nz);   // pulls toward the low (inside) edge
    void lat;

    // ---- equations of motion (car frame) ----
    const cd = Math.cos(delta), sd = Math.sin(delta);
    const Fx = Fxf * cd - Fyf * sd + Fxr - drag + Fslope;
    const Fy = Fxf * sd + Fyf * cd + Fyr + Fbank;
    const Mz = a * (Fxf * sd + Fyf * cd) - b * Fyr;
    let du = Fx / m + this.v * this.r;
    let dv = Fy / m - this.u * this.r;
    let dr = Mz / this.Iz;
    // drift assist: damp spins, keep speed in a slide
    const absBeta = Math.abs(this.beta);
    this.handT = this.hand ? 0.9 : Math.max(0, (this.handT || 0) - dt);
    if (assist > 0 && spd > 6) {
      // stability: pull the yaw rate toward what the steering asks for, except while the player is drifting on purpose
      const rRef = clamp(this.u * Math.tan(delta) / L, -mu * G / Math.max(this.u, 6) * 1.15, mu * G / Math.max(this.u, 6) * 1.15);
      const intent = Math.max(this.handT > 0 ? 1 : 0, absBeta > 0.12 && driveThr > 0.5 ? 0.75 : 0);
      dr -= (this.r - rRef) * 2.2 * assist * (1 - intent);
      // spin catcher: rotating further into a big slide (r and beta have opposite signs)
      if (absBeta > 0.62 && this.r * this.beta < 0) dr -= this.r * (absBeta - 0.62) * 14 * assist;
      if (absBeta > 0.15 && driveThr > 0.3) du += Math.min(absBeta, 0.6) * 4.0 * assist * driveThr;  // drift push
    }
    this.u += du * dt; this.v += dv * dt; this.r += dr * dt;
    // low-speed: blend to kinematic steering to avoid jitter
    if (spd < 4) {
      const k = 1 - spd / 4;
      const rKin = this.u * Math.tan(delta) / L;
      this.r = lerp(this.r, rKin, Math.min(1, dt * 12 * k));
      this.v *= Math.exp(-dt * 10 * k);
      if (driveThr < 0.05 && brakeIn < 0.05 && Math.abs(this.u) < 0.4) this.u *= Math.exp(-dt * 4);
    }
    const rMax = 3.2; this.r = clamp(this.r, -rMax, rMax);
    this.ax = lerp(this.ax, du - this.v * this.r, 1 - Math.exp(-dt * 10));
    this.ay = lerp(this.ay, dv + this.u * this.r, 1 - Math.exp(-dt * 10));

    // ---- integrate pose ----
    this.yaw = wrapAngle(this.yaw + this.r * dt);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    this.vx = this.u * s + this.v * c; this.vz = this.u * c - this.v * s;
    this.x += this.vx * dt; this.z += this.vz * dt;
    t.locate(this.x, this.z, this.hint, loc); this.hint = loc.i;
    this.walls(dt);
    // ride height / attitude from the road surface
    this.y = loc.y;
    this.speed = Math.hypot(this.vx, this.vz);

    // ---- wheels / effects ----
    const rollW = this.u / WHEEL_R;
    for (let i = 0; i < 4; i++) {
      let w = rollW;
      if (i >= 2) { if (this.hand) w = 0; else if (wsp > 0) w = rollW + wsp * 40 * sgnU; }
      if (brakeIn > 0.9 && Math.abs(this.u) > 20 && i < 2) w *= 0.85;
      this.wheelW[i] = w; this.spin[i] = (this.spin[i] + w * dt) % (Math.PI * 2);
    }
    const slideF = Math.max(0, Math.abs(af) - 0.08), slideR = Math.max(0, Math.abs(ar) - 0.08);
    this.skid = clamp(Math.max(slideF, slideR) * 3 + wsp * 0.8 + (this.hand && spd > 5 ? 0.6 : 0) + (brakeIn > 0.8 && spd > 12 ? 0.25 : 0), 0, 1);
    this.drift = clamp((absBeta - 0.12) * 2.5, 0, 1) * clamp(spd / 15, 0, 1);
    this.wheelspin = wsp;
    // body attitude (visual): roll from lateral accel, pitch from longitudinal
    this.roll = lerp(this.roll, clamp(this.ay * 0.0065, -0.07, 0.07), 1 - Math.exp(-dt * 8));
    this.pitch = lerp(this.pitch, clamp(-this.ax * 0.0045, -0.05, 0.05), 1 - Math.exp(-dt * 8));
    this.rollRoad = -Math.atan(Math.tan(loc.bank) * (Math.cos(this.yaw) * loc.nx - Math.sin(this.yaw) * loc.nz));
    this.pitchRoad = -Math.atan(loc.slope * along);
  }

  walls(dt) {
    const loc = this.loc; const lim = loc.hw + this.track.shoulder - 1.0;
    // corners of the car stick out when it's at an angle to the wall
    const rel = wrapAngle(this.yaw - loc.heading);
    const ext = Math.abs(Math.sin(rel)) * 2.0 + Math.abs(Math.cos(rel)) * 0.0;
    const limit = lim - ext * 0.9;
    const over = Math.abs(loc.d) - limit;
    this.scrape = Math.max(0, this.scrape - dt * 4);
    if (over <= 0) return;
    const side = Math.sign(loc.d);
    // push back inside
    this.x -= loc.nx * side * over; this.z -= loc.nz * side * over;
    loc.d -= side * over;
    // velocity: normal component outward = side * (v . n)
    const vn = this.vx * loc.nx + this.vz * loc.nz;
    const outward = vn * side;
    if (outward > 0) {
      const e = 0.18;
      const jn = (1 + e) * outward;
      // tangential friction from the scrape
      const vt = this.vx * loc.tx + this.vz * loc.tz;
      const fr = Math.min(Math.abs(vt), jn * 0.35 + 0.6 * dt * 9.8);
      const vtn = vt - Math.sign(vt) * fr;
      const newVn = vn - side * jn;
      this.vx = loc.nx * newVn + loc.tx * vtn; this.vz = loc.nz * newVn + loc.tz * vtn;
      // back to car frame
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
      this.u = this.vx * s + this.vz * c; this.v = this.vx * c - this.vz * s;
      // yaw: align with the wall a bit
      const align = wrapAngle(loc.heading + (vt < 0 ? Math.PI : 0) - this.yaw);
      this.r = this.r * 0.5 + clamp(align, -0.6, 0.6) * Math.min(2.5, jn * 0.25);
      if (outward > 1.5) this.events.push({ type: 'impact', power: outward, x: this.x, z: this.z, side });
      this.wallT = 0.25;
    }
    if (Math.abs(this.vx * loc.tx + this.vz * loc.tz) > 3) this.scrape = 1;
    this.scrapeSide = side;
  }
}

/** Resolve car-to-car contacts with three circles per car. */
export function collideCars(cars) {
  const R = 0.98, offs = [1.35, 0, -1.35];
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const A = cars[i], B = cars[j];
    const dx0 = B.x - A.x, dz0 = B.z - A.z;
    if (dx0 * dx0 + dz0 * dz0 > 36) continue;
    const sa = Math.sin(A.yaw), ca = Math.cos(A.yaw), sb = Math.sin(B.yaw), cb = Math.cos(B.yaw);
    let best = null;
    for (const oa of offs) for (const ob of offs) {
      const ax = A.x + sa * oa, az = A.z + ca * oa, bx = B.x + sb * ob, bz = B.z + cb * ob;
      const dx = bx - ax, dz = bz - az; const d2 = dx * dx + dz * dz;
      if (d2 < 4 * R * R && (!best || d2 < best.d2)) best = { d2, dx, dz, ax, az, bx, bz };
    }
    if (!best) continue;
    const d = Math.sqrt(best.d2) || 0.01; const nx = best.dx / d, nz = best.dz / d;
    const pen = 2 * R - d;
    A.x -= nx * pen * 0.5; A.z -= nz * pen * 0.5; B.x += nx * pen * 0.5; B.z += nz * pen * 0.5;
    const rvx = B.vx - A.vx, rvz = B.vz - A.vz; const vn = rvx * nx + rvz * nz;
    if (vn < 0) {
      const e = 0.3; const j = -(1 + e) * vn / 2;             // equal masses
      A.vx -= nx * j; A.vz -= nz * j; B.vx += nx * j; B.vz += nz * j;
      // friction along contact
      const tx = -nz, tz = nx; const vt = rvx * tx + rvz * tz; const jt = clamp(-vt / 2, -j * 0.3, j * 0.3);
      A.vx -= tx * jt; A.vz -= tz * jt; B.vx += tx * jt; B.vz += tz * jt;
      // yaw kick from off-centre hits
      const cxA = (best.ax + best.bx) / 2 - A.x, czA = (best.az + best.bz) / 2 - A.z;
      const cxB = (best.ax + best.bx) / 2 - B.x, czB = (best.az + best.bz) / 2 - B.z;
      A.r += clamp((cxA * (-nz) - czA * (-nx)) * j * 0.08, -1.2, 1.2);
      B.r += clamp((cxB * nz - czB * nx) * j * 0.08, -1.2, 1.2);
      for (const C of [A, B]) { const s = Math.sin(C.yaw), c = Math.cos(C.yaw); C.u = C.vx * s + C.vz * c; C.v = C.vx * c - C.vz * s; }
      if (j > 1) { A.events.push({ type: 'bump', power: j, other: B }); B.events.push({ type: 'bump', power: j, other: A }); }
    }
  }
}
