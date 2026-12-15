// AI driver: pure pursuit on the racing line + personal line offset + overtaking avoidance, speed from the
// track's target-speed profile, rubber-banding, nitro on straights, stuck recovery.
import { clamp, lerp, wrapAngle } from './util.js';

export const AI_NAMES = ['VEGA', 'KATO', 'NOVA', 'ROOK', 'BLAZE', 'JINX', 'ORTIZ', 'MAKO', 'SABLE'];

export class AIDriver {
  constructor(car, track, { skill = 0.93, offset = 0, aggression = 0.5, name = 'AI' } = {}) {
    this.car = car; this.track = track; this.skill = skill; this.offset = offset; this.aggr = aggression; this.name = name;
    this.avoid = 0; this.stuckT = 0; this.wrongT = 0; this.rubber = 1; this.nitroT = 0; this.lineWander = Math.random() * 100;
    this.input = { steer: 0, throttle: 0, brake: 0, handbrake: 0, nitro: 0 };
    this.mistakeT = 3 + Math.random() * 10;
  }
  update(dt, cars, running) {
    const c = this.car, t = this.track, loc = c.loc, inp = this.input;
    const v = c.speed;
    const s = loc.s;
    // -- avoidance: find the closest car ahead in our lane --
    let want = 0, close = Infinity;
    for (const o of cars) {
      if (o === c) continue;
      let ds = o.loc.s - s; if (ds < -t.L / 2) ds += t.L; if (ds > t.L / 2) ds -= t.L;
      const dd = o.loc.d - loc.d;
      if (ds > -1 && ds < 22 + v * 0.35 && Math.abs(dd) < 2.7) {
        if (ds < close) { close = ds; const room = o.loc.d > 0 ? -1 : 1; want = clamp(o.loc.d + room * 3.1, -(loc.hw - 1.4), loc.hw - 1.4) - loc.d; }
      }
    }
    this.avoid = lerp(this.avoid, close < Infinity ? want : 0, 1 - Math.exp(-dt * (close < Infinity ? 2.5 : 0.8)));
    // -- target point --
    const look = clamp(7 + v * 0.42, 7, 42);
    const st = s + look; const it = t.indexAtS(st);
    const hw = t.hw[it];
    const wander = Math.sin(this.lineWander + s * 0.004) * 0.25;
    let d = t.rl[it] + (this.offset + wander) * Math.max(0, hw - 2.4) + this.avoid;
    d = clamp(d, -(hw - 1.3), hw - 1.3);
    const p = t.pointAt(st, d, this._p || (this._p = {}));
    const dx = p.x - c.x, dz = p.z - c.z;
    const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
    const fwd = dx * sy + dz * cy, lat = dx * cy - dz * sy;
    const kappa = 2 * lat / Math.max(lat * lat + fwd * fwd, 1);
    const delta = Math.atan(kappa * c.L);
    const maxSteer = 0.56 / (1 + v / 16) + 0.07;
    inp.steer = clamp(delta / maxSteer, -1, 1);
    // -- speed --
    const i0 = loc.i; const span = Math.round((4 + v * 0.25) / t.ds);
    let vt = 1e9; for (let k = 0; k <= span; k += 2) vt = Math.min(vt, t.vt[(i0 + k) % t.N]);
    vt *= this.skill * this.rubber;
    if (this.mistakeT < 0) { vt *= 0.8; if (this.mistakeT < -1.2) this.mistakeT = 6 + Math.random() * 14; }
    this.mistakeT -= dt;
    const err = vt - v;
    inp.throttle = clamp(0.55 + err * 0.35, 0, 1) * (Math.abs(c.beta) > 0.25 ? 0.6 : 1);
    inp.brake = err < -1.2 ? clamp(-err * 0.22, 0, 1) : 0;
    inp.handbrake = 0;
    // -- nitro on long straights --
    this.nitroT -= dt;
    if (this.nitroT <= 0) {
      this.nitroT = 0.5;
      let minAhead = 1e9; const far = Math.round(160 / t.ds);
      for (let k = 0; k < far; k += 6) minAhead = Math.min(minAhead, t.vt[(i0 + k) % t.N]);
      inp.nitro = (running && c.nitro > 0.25 && minAhead > v + 12 && v > 25 && Math.random() < 0.5 + this.aggr * 0.4) ? 1 : 0;
    }
    if (!running) { inp.throttle = 0; inp.brake = 1; inp.nitro = 0; }
    // -- stuck / wrong-way recovery --
    if (running) {
      this.stuckT = v < 2 ? this.stuckT + dt : 0;
      const tang = Math.sin(c.yaw) * loc.tx + Math.cos(c.yaw) * loc.tz;
      this.wrongT = tang < -0.2 ? this.wrongT + dt : 0;
      if (this.stuckT > 2.5 || this.wrongT > 2) return 'respawn';
    }
    return null;
  }
}
