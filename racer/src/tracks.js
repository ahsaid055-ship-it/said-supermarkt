// Track layouts for LS Nights. Each layout is a closed polyline of corner nodes;
// corners are rounded with circular fillets of radius r and the path is resampled every metre.
// node: [x, z, y(elevation), r(fillet radius), w(road width)]

export const TRACKS = [
  {
    id: 'downtown',
    name: 'Downtown Rush',
    district: 'Downtown Los Santos',
    blurb: 'Neon canyons, 90° corners and a 700 m boulevard straight under the skyscrapers.',
    scale: 1.22,
    width: 14,
    shoulder: 2.5,
    theme: 'downtown',
    lightColor: 0xffb46b,
    markings: 'city',
    nodes: [
      [0, 0, 0, 0, 17],
      [0, 600, 0, 30, 17],
      [240, 600, 1, 24, 14],
      [240, 380, 3, 28, 14],
      [420, 380, 4, 22, 14],
      [420, 60, 2, 60, 15],
      [300, -60, 0, 50, 15],
      [300, -240, -2, 24, 14],
      [60, -240, -2, 30, 14],
      [60, -120, -1, 16, 13],
      [0, -80, 0, 18, 15],
    ],
  },
  {
    id: 'vinewood',
    name: 'Vinewood Hills',
    district: 'Vinewood Hills',
    blurb: 'Twisting canyon road, hairpins and 50 m of climb with the whole city glowing below.',
    scale: 1.1,
    width: 11,
    shoulder: 1.6,
    theme: 'hills',
    lightColor: 0xffd9a0,
    markings: 'country',
    nodes: [
      [0, 0, 0, 0, 12],
      [0, 200, 5, 45, 12],
      [-40, 300, 10, 30, 11],
      [30, 400, 18, 28, 11],
      [-10, 520, 27, 22, 11],
      [120, 600, 38, 18, 11],
      [230, 560, 44, 30, 11],
      [300, 640, 49, 26, 11],
      [400, 560, 53, 30, 11],
      [360, 420, 52, 22, 11],
      [262, 330, 50, 14, 11],
      [390, 250, 44, 30, 11],
      [470, 110, 34, 55, 12],
      [420, -60, 24, 36, 11],
      [300, -130, 15, 24, 11],
      [205, -40, 9, 20, 11],
      [110, -160, 4, 30, 11],
      [0, -130, 0, 34, 12],
    ],
  },
  {
    id: 'delperro',
    name: 'Del Perro Coast',
    district: 'Del Perro Beach',
    blurb: 'Flat-out coastal highway past the pier and the ferris wheel. Pure top speed.',
    scale: 1.0,
    width: 16,
    shoulder: 3,
    theme: 'coast',
    lightColor: 0xcfe3ff,
    markings: 'highway',
    nodes: [
      [0, 0, 3, 0, 18],
      [0, 700, 4, 170, 18],
      [160, 1010, 7, 120, 17],
      [430, 1060, 14, 90, 16],
      [630, 900, 20, 75, 16],
      [610, 600, 17, 120, 16],
      [420, 420, 11, 60, 16],
      [470, 190, 9, 80, 16],
      [380, -90, 6, 58, 16],
      [180, -230, 4, 55, 16],
      [30, -190, 3, 65, 17],
    ],
  },
];

/** Build a dense closed path (arrays of x,y,z,w sampled every `step` metres). */
export function buildPath(def, step = 1) {
  const sc = def.scale || 1;
  const nodes = def.nodes.map(([x, z, y, r, w]) => ({ x: x * sc, z: z * sc, y: y || 0, r: (r || 0) * Math.sqrt(sc), w: w || def.width }));
  const n = nodes.length;
  // 1) fillet every corner -> list of 2D points with elevation / width tags
  const pts = [];
  for (let i = 0; i < n; i++) {
    const A = nodes[(i - 1 + n) % n], B = nodes[i], C = nodes[(i + 1) % n];
    const u1x = A.x - B.x, u1z = A.z - B.z, l1 = Math.hypot(u1x, u1z);
    const u2x = C.x - B.x, u2z = C.z - B.z, l2 = Math.hypot(u2x, u2z);
    const ax = u1x / l1, az = u1z / l1, bx = u2x / l2, bz = u2z / l2;
    const cos = Math.max(-1, Math.min(1, ax * bx + az * bz));
    const theta = Math.acos(cos); // interior angle
    if (B.r <= 0 || theta > Math.PI - 0.01) { pts.push({ x: B.x, z: B.z, y: B.y, w: B.w, node: i }); continue; }
    let r = B.r;
    let t = r / Math.tan(theta / 2);
    const tMax = Math.min(l1, l2) * 0.48;
    if (t > tMax) { t = tMax; r = t * Math.tan(theta / 2); }
    const T1x = B.x + ax * t, T1z = B.z + az * t, T2x = B.x + bx * t, T2z = B.z + bz * t;
    let bisx = ax + bx, bisz = az + bz; const bl = Math.hypot(bisx, bisz); bisx /= bl; bisz /= bl;
    const dO = r / Math.sin(theta / 2);
    const Ox = B.x + bisx * dO, Oz = B.z + bisz * dO;
    let a0 = Math.atan2(T1z - Oz, T1x - Ox), a1 = Math.atan2(T2z - Oz, T2x - Ox);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const segs = Math.max(4, Math.ceil(Math.abs(da) * r / 3));
    for (let k = 0; k <= segs; k++) {
      const a = a0 + da * (k / segs);
      pts.push({ x: Ox + Math.cos(a) * r, z: Oz + Math.sin(a) * r, y: B.y, w: B.w, node: k === Math.round(segs / 2) ? i : -1 });
    }
  }
  // 2) resample at uniform spacing along the closed polyline
  const m = pts.length; const cum = [0];
  for (let i = 1; i <= m; i++) { const a = pts[i - 1], b = pts[i % m]; cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.z - a.z)); }
  const L = cum[m];
  const count = Math.round(L / step);
  const xs = new Float64Array(count), zs = new Float64Array(count), ws = new Float64Array(count);
  // elevation keyed at node mid-points
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const s = (k / count) * L;
    while (cum[seg + 1] < s) seg++;
    const a = pts[seg], b = pts[(seg + 1) % m];
    const f = (s - cum[seg]) / Math.max(1e-6, cum[seg + 1] - cum[seg]);
    xs[k] = a.x + (b.x - a.x) * f; zs[k] = a.z + (b.z - a.z) * f;
  }
  // node positions along the resampled path for elevation / width interpolation
  const keyS = []; seg = 0;
  for (let i = 0; i < m; i++) if (pts[i].node >= 0) keyS.push({ s: cum[i], y: pts[i].y, w: pts[i].w });
  keyS.sort((p, q) => p.s - q.s);
  const ys = new Float64Array(count);
  for (let k = 0; k < count; k++) {
    const s = (k / count) * L;
    let j = keyS.findIndex(q => q.s > s); if (j < 0) j = 0;
    const p1 = keyS[j], p0 = keyS[(j - 1 + keyS.length) % keyS.length];
    let span = p1.s - p0.s; if (span <= 0) span += L;
    let ds = s - p0.s; if (ds < 0) ds += L;
    const f = Math.min(1, ds / span); const e = f * f * (3 - 2 * f);
    ys[k] = p0.y + (p1.y - p0.y) * e;
    ws[k] = p0.w + (p1.w - p0.w) * e;
  }
  // smooth elevation & width (closed moving average)
  const smooth = (arr, rad) => { const out = new Float64Array(count); for (let k = 0; k < count; k++) { let acc = 0; for (let j = -rad; j <= rad; j++) acc += arr[(k + j + count) % count]; out[k] = acc / (2 * rad + 1); } return out; };
  return { x: xs, z: zs, y: smooth(smooth(ys, 25), 25), w: smooth(ws, 30), length: L, step: L / count };
}
