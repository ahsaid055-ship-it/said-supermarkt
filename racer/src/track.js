import { buildPath } from './tracks.js';
import { clamp, wrapAngle } from './util.js';

/**
 * Sampled closed track (every ~2 m). Left normal n = (tz, -tx); lateral offset d > 0 = left of centre.
 * Banking: road height at lateral d is y - d * tan(bank); bank > 0 in left turns (outside raised).
 */
export class Track {
  constructor(def) {
    this.def = def;
    const p = buildPath(def, 2);
    const N = this.N = p.x.length;
    this.L = p.length; this.ds = p.step;
    this.px = Float32Array.from(p.x); this.pz = Float32Array.from(p.z); this.py = Float32Array.from(p.y);
    this.hw = Float32Array.from(p.w, w => w / 2);
    this.shoulder = def.shoulder || 2;
    const tx = this.tx = new Float32Array(N), tz = this.tz = new Float32Array(N);
    this.nx = new Float32Array(N); this.nz = new Float32Array(N);
    this.slope = new Float32Array(N); this.heading = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = (i - 1 + N) % N, b = (i + 1) % N;
      let dx = this.px[b] - this.px[a], dz = this.pz[b] - this.pz[a];
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      tx[i] = dx; tz[i] = dz; this.nx[i] = dz; this.nz[i] = -dx;
      this.slope[i] = (this.py[b] - this.py[a]) / (2 * this.ds);
      this.heading[i] = Math.atan2(dx, dz);
    }
    // signed curvature (left turn > 0)
    const k = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = (i - 2 + N) % N, b = (i + 2) % N;
      k[i] = wrapAngle(this.heading[b] - this.heading[a]) / (4 * this.ds);
    }
    this.kappa = this.smoothClosed(k, 3);
    const bankScale = def.theme === 'coast' ? 1.0 : def.theme === 'hills' ? 0.7 : 0.35;
    this.bank = Float32Array.from(this.kappa, kk => clamp(kk * 22, -0.07, 0.07) * bankScale);
    this.buildGrid();
    this.buildRacingLine();
  }

  smoothClosed(arr, rad, passes = 1) {
    const N = this.N; let a = arr;
    for (let p = 0; p < passes; p++) {
      const out = new Float32Array(N); let acc = 0;
      for (let j = -rad; j <= rad; j++) acc += a[(j + N) % N];
      for (let i = 0; i < N; i++) {
        out[i] = acc / (2 * rad + 1);
        acc += a[(i + rad + 1) % N] - a[(i - rad + N) % N];
      }
      a = out;
    }
    return a;
  }

  idx(i) { const N = this.N; return ((i % N) + N) % N; }
  indexAtS(s) { return this.idx(Math.floor(s / this.ds)); }
  wrapS(s) { const L = this.L; return ((s % L) + L) % L; }

  buildGrid() {
    this.cell = 24; this.grid = new Map();
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
    for (let i = 0; i < this.N; i++) {
      const cx = Math.floor(this.px[i] / this.cell), cz = Math.floor(this.pz[i] / this.cell);
      const key = cx * 73856093 ^ cz * 19349663;
      let list = this.grid.get(key); if (!list) this.grid.set(key, list = []); list.push(i);
      mnx = Math.min(mnx, this.px[i]); mxx = Math.max(mxx, this.px[i]); mnz = Math.min(mnz, this.pz[i]); mxz = Math.max(mxz, this.pz[i]);
    }
    this.bounds = { minX: mnx, maxX: mxx, minZ: mnz, maxZ: mxz, cx: (mnx + mxx) / 2, cz: (mnz + mxz) / 2 };
  }

  /** nearest sample index (coarse) to a point, searching grid cells within radius r cells */
  nearestIndex(x, z, r = 2) {
    const cx = Math.floor(x / this.cell), cz = Math.floor(z / this.cell);
    let best = -1, bd = Infinity;
    for (let ring = 0; ring <= r || (best < 0 && ring < 40); ring++) {
      for (let gx = cx - ring; gx <= cx + ring; gx++) for (let gz = cz - ring; gz <= cz + ring; gz++) {
        if (ring > 0 && gx > cx - ring && gx < cx + ring && gz > cz - ring && gz < cz + ring) continue;
        const list = this.grid.get(gx * 73856093 ^ gz * 19349663); if (!list) continue;
        for (const i of list) { const dx = x - this.px[i], dz = z - this.pz[i]; const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
      }
      if (best >= 0 && ring >= r) break;
    }
    return best < 0 ? 0 : best;
  }

  /** distance from (x,z) to the centre line (approx) – used by world generation */
  distanceTo(x, z) {
    const i = this.nearestIndex(x, z, 2);
    return { i, dist: Math.hypot(x - this.px[i], z - this.pz[i]) };
  }

  /** precise localisation; `out` is reused. hint = previous index or -1 */
  locate(x, z, hint, out) {
    const N = this.N; let best = -1, bd = Infinity;
    if (hint >= 0) {
      for (let k = -24; k <= 24; k++) {
        const i = (hint + k + N) % N; const dx = x - this.px[i], dz = z - this.pz[i];
        const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; }
      }
      if (bd > 45 * 45) best = -1;
    }
    if (best < 0) best = this.nearestIndex(x, z, 2);
    // project on neighbouring segment
    let i0 = best, i1 = (best + 1) % N;
    let ax = this.px[i1] - this.px[i0], az = this.pz[i1] - this.pz[i0];
    let t = ((x - this.px[i0]) * ax + (z - this.pz[i0]) * az) / (ax * ax + az * az);
    if (t < 0) {
      i1 = i0; i0 = (best - 1 + N) % N;
      ax = this.px[i1] - this.px[i0]; az = this.pz[i1] - this.pz[i0];
      t = ((x - this.px[i0]) * ax + (z - this.pz[i0]) * az) / (ax * ax + az * az);
    }
    t = clamp(t, 0, 1);
    const cx = this.px[i0] + ax * t, cz = this.pz[i0] + az * t;
    let txx = this.tx[i0] + (this.tx[i1] - this.tx[i0]) * t, tzz = this.tz[i0] + (this.tz[i1] - this.tz[i0]) * t;
    const tl = Math.hypot(txx, tzz) || 1; txx /= tl; tzz /= tl;
    const nx = tzz, nz = -txx;
    const d = (x - cx) * nx + (z - cz) * nz;
    const bank = this.bank[i0] + (this.bank[i1] - this.bank[i0]) * t;
    const yc = this.py[i0] + (this.py[i1] - this.py[i0]) * t;
    out.i = i0; out.t = t;
    out.s = (i0 + t) * this.ds;
    out.d = d; out.cx = cx; out.cz = cz;
    out.tx = txx; out.tz = tzz; out.nx = nx; out.nz = nz;
    out.bank = bank; out.y = yc - d * Math.tan(bank);
    out.slope = this.slope[i0] + (this.slope[i1] - this.slope[i0]) * t;
    out.hw = this.hw[i0] + (this.hw[i1] - this.hw[i0]) * t;
    out.heading = Math.atan2(txx, tzz);
    return out;
  }

  /** world point for arc length s and lateral offset d */
  pointAt(s, d, out = {}) {
    s = this.wrapS(s);
    const f = s / this.ds; const i0 = Math.floor(f) % this.N, i1 = (i0 + 1) % this.N, t = f - Math.floor(f);
    const nx = this.nx[i0] + (this.nx[i1] - this.nx[i0]) * t, nz = this.nz[i0] + (this.nz[i1] - this.nz[i0]) * t;
    const bank = this.bank[i0] + (this.bank[i1] - this.bank[i0]) * t;
    out.x = this.px[i0] + (this.px[i1] - this.px[i0]) * t + nx * d;
    out.z = this.pz[i0] + (this.pz[i1] - this.pz[i0]) * t + nz * d;
    out.y = this.py[i0] + (this.py[i1] - this.py[i0]) * t - d * Math.tan(bank);
    out.heading = Math.atan2(this.tx[i0] + (this.tx[i1] - this.tx[i0]) * t, this.tz[i0] + (this.tz[i1] - this.tz[i0]) * t);
    out.i = i0;
    return out;
  }

  buildRacingLine() {
    const N = this.N, ds = this.ds, K = this.kappa;
    const c = Float32Array.from(K, k => clamp(k * 26, -1, 1));
    const look = Math.round(24 / ds), back = Math.round(20 / ds);
    const raw = new Float32Array(N);
    for (let i = 0; i < N; i++) raw[i] = c[i] - 0.9 * c[(i + look) % N] - 0.6 * c[(i - back + N) % N];
    const sm = this.smoothClosed(raw, Math.round(14 / ds), 3);
    this.rl = new Float32Array(N);
    for (let i = 0; i < N; i++) { const lim = this.hw[i] - 1.7; this.rl[i] = clamp(sm[i] * lim * 0.95, -lim, lim); }
    // curvature of the racing line itself (path curvature), smoothed
    const kp = new Float32Array(N); const P = {};
    const hx = new Float32Array(N), hz = new Float32Array(N);
    for (let i = 0; i < N; i++) { hx[i] = this.px[i] + this.nx[i] * this.rl[i]; hz[i] = this.pz[i] + this.nz[i] * this.rl[i]; }
    for (let i = 0; i < N; i++) {
      const a = (i - 3 + N) % N, b = (i + 3) % N, m = i;
      const h1 = Math.atan2(hx[m] - hx[a], hz[m] - hz[a]), h2 = Math.atan2(hx[b] - hx[m], hz[b] - hz[m]);
      const len = Math.hypot(hx[b] - hx[m], hz[b] - hz[m]) + Math.hypot(hx[m] - hx[a], hz[m] - hz[a]);
      kp[i] = wrapAngle(h2 - h1) / Math.max(1, len * 0.5);
    }
    this.kRL = this.smoothClosed(kp, 3, 2);
    // target speed profile: lateral grip limit + braking backward pass
    const mu = 0.98, g = 9.81, vmax = 95, decel = 8.0;
    const v = this.vt = new Float32Array(N);
    for (let i = 0; i < N; i++) v[i] = Math.min(vmax, Math.sqrt(mu * g / Math.max(Math.abs(this.kRL[i]), 1e-4)));
    for (let pass = 0; pass < 3; pass++) for (let i = N - 1; i >= 0; i--) {
      const nxt = v[(i + 1) % N];
      v[i] = Math.min(v[i], Math.sqrt(nxt * nxt + 2 * decel * ds));
    }
    void P;
  }
}
