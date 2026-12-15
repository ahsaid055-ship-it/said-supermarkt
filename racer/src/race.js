// Race state: grid, countdown, laps, positions, timing, wrong-way, respawns.
import { Vehicle, collideCars } from './vehicle.js';
import { AIDriver, AI_NAMES } from './ai.js';
import { clamp } from './util.js';

const HOLD = { steer: 0, throttle: 0, brake: 0, handbrake: 0, nitro: 0 };
const DIFF = {
  easy:   { skill: [0.80, 0.86], rubber: 0.10, power: 0.94, grip: 0.97 },
  normal: { skill: [0.88, 0.94], rubber: 0.07, power: 1.0,  grip: 1.0 },
  hard:   { skill: [0.95, 1.0],  rubber: 0.05, power: 1.04, grip: 1.03 },
  insane: { skill: [1.0, 1.04],  rubber: 0.04, power: 1.08, grip: 1.07 },
};

export class Race {
  constructor(track, { laps = 2, opponents = 5, difficulty = 'normal' } = {}) {
    this.track = track; this.laps = laps; this.diff = DIFF[difficulty] || DIFF.normal;
    this.cars = []; this.drivers = []; this.info = [];
    const n = opponents + 1;
    const playerSlot = Math.min(n - 1, Math.floor(n * 0.6));
    const names = [...AI_NAMES].sort(() => Math.random() - 0.5);
    for (let k = 0; k < n; k++) {
      const isPlayer = k === playerSlot;
      const D = this.diff;
      const car = new Vehicle(track, { isPlayer, grip: isPlayer ? 1 : D.grip, power: isPlayer ? 1 : D.power * (0.98 + Math.random() * 0.04) });
      const row = Math.floor(k / 2), col = k % 2;
      const s = track.L - 10 - row * 9 - col * 3.5;
      car.reset(s, col ? -3.0 : 3.0);
      car.gridS = s; car.gridD = col ? -3.0 : 3.0;
      this.cars.push(car);
      const name = isPlayer ? 'YOU' : names[k % names.length];
      this.drivers.push(isPlayer ? null : new AIDriver(car, track, {
        skill: D.skill[0] + Math.random() * (D.skill[1] - D.skill[0]), offset: (Math.random() - 0.5) * 0.7, aggression: Math.random(), name,
      }));
      this.info.push({ name, p: s - track.L, lastS: s, lap: 0, lapStart: 0, lapTimes: [], best: Infinity, finished: false, finishTime: 0, place: k + 1, isPlayer });
    }
    this.player = this.cars[playerSlot]; this.playerIndex = playerSlot;
    this.state = 'grid'; this.t = 0; this.count = 0; this.acc = 0; this.events = []; this.wrongT = 0; this.wrongWay = false;
    this.order = this.cars.map((_, i) => i);
  }

  startCountdown() { this.state = 'countdown'; this.count = 3.999; }

  get playerInfo() { return this.info[this.playerIndex]; }

  update(dt, playerInput, assist) {
    this.events.length = 0;
    if (this.state === 'countdown') {
      const before = Math.ceil(this.count);
      this.count -= dt;
      const after = Math.ceil(this.count);
      if (after !== before && after > 0) this.events.push({ type: 'count', n: after });
      if (this.count <= 0) { this.state = 'racing'; this.t = 0; this.events.push({ type: 'go' }); for (const i of this.info) i.lapStart = 0; }
    }
    const running = this.state === 'racing' || this.state === 'finished';
    if (running) this.t += dt;
    // AI decisions once per frame
    const pInfo = this.playerInfo;
    for (let k = 0; k < this.cars.length; k++) {
      const d = this.drivers[k]; if (!d) continue;
      const gap = pInfo.p - this.info[k].p;
      d.rubber = 1 + clamp(gap / 260, -1, 1) * this.diff.rubber;
      if (this.info[k].finished) d.rubber = 0.75;
      const r = d.update(dt, this.cars, running);
      if (r === 'respawn') this.respawn(k);
    }
    // physics substeps
    const H = 1 / 120; this.acc = Math.min(this.acc + dt, 0.1);
    const pIn = running && !pInfo.finished ? playerInput : { steer: playerInput.steer, throttle: this.state === 'countdown' ? playerInput.throttle : 0, brake: 1, handbrake: 0, nitro: 0 };
    while (this.acc >= H) {
      this.acc -= H;
      for (let k = 0; k < this.cars.length; k++) {
        const c = this.cars[k]; const d = this.drivers[k];
        let inp = d ? d.input : pIn;
        if (!running) inp = d ? HOLD : { steer: 0, throttle: pIn.throttle, brake: 0, handbrake: 0, nitro: 0 };
        if (this.info[k].finished && !d) inp = { steer: playerInput.steer * 0.3, throttle: 0.15, brake: 0.2, handbrake: 0, nitro: 0 };
        c.step(H, inp, d ? 0.5 : assist);
        if (!running) { c.u = Math.min(c.u, 0); c.v = 0; c.r = 0; c.vx = c.vz = 0; c.x = c.gridX ?? c.x; c.z = c.gridZ ?? c.z; }
      }
      collideCars(this.cars);
    }
    if (!running) for (const c of this.cars) { c.gridX = c.gridX ?? c.x; c.gridZ = c.gridZ ?? c.z; }
    // progress, laps
    const L = this.track.L;
    for (let k = 0; k < this.cars.length; k++) {
      const c = this.cars[k], I = this.info[k];
      let ds = c.loc.s - I.lastS; if (ds < -L / 2) ds += L; else if (ds > L / 2) ds -= L;
      I.lastS = c.loc.s; I.p += ds;
      if (!running) continue;
      const lap = Math.floor(I.p / L) + 1;          // 0 before crossing the line the first time
      if (lap > I.lap && !I.finished) {
        if (I.lap >= 1) {
          const lt = this.t - I.lapStart; I.lapTimes.push(lt);
          const isBest = lt < I.best; if (isBest) I.best = lt;
          if (I.isPlayer) this.events.push({ type: 'lap', time: lt, best: isBest, lap: I.lap });
        }
        if (I.lap >= 1) I.lapStart = this.t;      // lap 1 is timed from the green light
        I.lap = lap;
        if (I.lap > this.laps) {
          I.finished = true; I.finishTime = this.t; I.lap = this.laps;
          if (I.isPlayer) {
            this.events.push({ type: 'finish', place: I.place }); this.state = 'finished';
            // autopilot takes over for the cool-down lap
            this.drivers[k] = new AIDriver(c, this.track, { skill: 0.82, offset: 0, aggression: 0, name: 'YOU' });
          }
        } else if (I.isPlayer && I.lap === this.laps && this.laps > 1) this.events.push({ type: 'final' });
      }
    }
    // positions
    this.order.sort((a, b) => {
      const A = this.info[a], B = this.info[b];
      if (A.finished && B.finished) return A.finishTime - B.finishTime;
      if (A.finished) return -1; if (B.finished) return 1;
      return B.p - A.p;
    });
    this.order.forEach((k, i) => { this.info[k].place = i + 1; });
    // wrong way (player)
    const pc = this.player;
    const tang = Math.sin(pc.yaw) * pc.loc.tx + Math.cos(pc.yaw) * pc.loc.tz;
    const movingBack = (pc.vx * pc.loc.tx + pc.vz * pc.loc.tz) < -3;
    this.wrongT = running && (tang < -0.35 || movingBack) ? this.wrongT + dt : 0;
    this.wrongWay = this.wrongT > 1.2;
    // player stuck detection -> auto reset
    this.playerStuckT = running && pc.speed < 1.5 && playerInput.throttle > 0.5 && pc.wallT > 0 ? (this.playerStuckT || 0) + dt : 0;
    for (const c of this.cars) c.wallT = Math.max(0, c.wallT - dt);
    if (this.playerStuckT > 2.5 || this.wrongT > 6) { this.respawn(this.playerIndex); this.playerStuckT = 0; this.wrongT = 0; }
  }

  respawn(k) {
    const c = this.cars[k]; const t = this.track;
    // put it back on the centre line slightly behind, facing forward
    let s = c.loc.s - 4; let d = t.rl[t.indexAtS(s)] * 0.5;
    // avoid landing on another car
    for (const o of this.cars) if (o !== c && Math.abs(o.loc.s - s) < 7 && Math.abs(o.loc.d - d) < 2.5) d += d > 0 ? -3 : 3;
    const keepNitro = c.nitro;
    c.reset(s, d); c.nitro = keepNitro;
    c.u = 8; c.events.push({ type: 'respawn' });
    if (this.drivers[k]) { this.drivers[k].stuckT = 0; this.drivers[k].wrongT = 0; }
  }
}
