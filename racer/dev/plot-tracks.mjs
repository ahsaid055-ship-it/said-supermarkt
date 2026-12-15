import { TRACKS, buildPath } from '../src/tracks.js';
import sharp from 'sharp';
for (const t of TRACKS) {
  const p = buildPath(t);
  let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
  for (let i = 0; i < p.x.length; i++) { mnx = Math.min(mnx, p.x[i]); mxx = Math.max(mxx, p.x[i]); mnz = Math.min(mnz, p.z[i]); mxz = Math.max(mxz, p.z[i]); }
  const pad = 40, S = 700 / Math.max(mxx - mnx, mxz - mnz);
  const X = x => pad + (x - mnx) * S, Z = z => pad + (mxz - z) * S;
  let d = ''; for (let i = 0; i < p.x.length; i += 2) d += (i ? 'L' : 'M') + X(p.x[i]).toFixed(1) + ' ' + Z(p.z[i]).toFixed(1);
  // colour by elevation
  let ymin = Math.min(...p.y), ymax = Math.max(...p.y);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="780" height="780"><rect width="780" height="780" fill="#111"/>
  <path d="${d}Z" fill="none" stroke="#555" stroke-width="${(t.width * S).toFixed(1)}"/>
  <path d="${d}Z" fill="none" stroke="#ff4fb0" stroke-width="2"/>
  <circle cx="${X(p.x[0])}" cy="${Z(p.z[0])}" r="7" fill="#0f0"/>
  <circle cx="${X(p.x[30])}" cy="${Z(p.z[30])}" r="5" fill="#ff0"/>
  <text x="20" y="25" fill="#fff" font-size="18" font-family="sans-serif">${t.name}: ${(p.length/1000).toFixed(2)} km, y ${ymin.toFixed(0)}..${ymax.toFixed(0)} m</text></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(`/tmp/claude-0/s/247028826427/scratchpad/track-${t.id}.png`);
  console.log(t.id, (p.length / 1000).toFixed(2), 'km', p.x.length, 'pts');
}
