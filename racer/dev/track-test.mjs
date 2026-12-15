import { TRACKS } from '../src/tracks.js';
import { Track } from '../src/track.js';
for (const def of TRACKS) {
  const t = new Track(def);
  const vt = Array.from(t.vt); const min = Math.min(...vt), avg = vt.reduce((a, b) => a + b) / vt.length;
  let lapTime = 0; for (let i = 0; i < t.N; i++) lapTime += t.ds / t.vt[i];
  const o = {}; t.locate(t.px[100] + t.nx[100] * 3, t.pz[100] + t.nz[100] * 3, -1, o);
  console.log(def.id, 'N', t.N, 'L', t.L.toFixed(0), 'vt min', (min * 3.6).toFixed(0), 'avg', (avg * 3.6).toFixed(0), 'km/h  ideal lap', lapTime.toFixed(1), 's  locate d', o.d.toFixed(2), 's', o.s.toFixed(1), 'rl range', Math.min(...t.rl).toFixed(1), Math.max(...t.rl).toFixed(1), 'kmax', Math.max(...t.kappa.map(Math.abs)).toFixed(3));
}
