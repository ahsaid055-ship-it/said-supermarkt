// Buildings, neon signs, billboards, street lights, palm trees and the far skyline.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32, smoothstep, lerp } from '../util.js';

const TILE_W = 24, TILE_H = 51.2; // facade texture tile size in metres

/** Accumulates box buildings into per-style vertex arrays with metric UVs. */
class BoxBatch {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.idx = []; this.n = 0; }
  // axis-aligned box rotated by yaw around its centre; walls only (no bottom); roof optional into roofBatch
  addBox(cx, cy, cz, ex, ey, ez, yaw, uOff, roof) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const P = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
    const N = (nx, nz) => [nx * c + nz * s, 0, -nx * s + nz * c];
    const walls = [
      [[-ex, -ez], [ex, -ez], [0, -1], 2 * ex], [[ex, -ez], [ex, ez], [1, 0], 2 * ez],
      [[ex, ez], [-ex, ez], [0, 1], 2 * ex], [[-ex, ez], [-ex, -ez], [-1, 0], 2 * ez],
    ];
    let u0 = uOff;
    for (const [a, b, n, w] of walls) {
      const base = this.n; const nn = N(n[0], n[1]);
      const pts = [P(a[0], -ey, a[1]), P(b[0], -ey, b[1]), P(b[0], ey, b[1]), P(a[0], ey, a[1])];
      const u1 = u0 + w / TILE_W, v1 = (2 * ey) / TILE_H;
      const uvs = [[u0, 0], [u1, 0], [u1, v1], [u0, v1]];
      for (let k = 0; k < 4; k++) { this.pos.push(...pts[k]); this.nor.push(...nn); this.uv.push(...uvs[k]); }
      this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); this.n += 4; u0 = u1;
    }
    if (roof) {
      const base = roof.n; const pts = [P(-ex, ey, -ez), P(ex, ey, -ez), P(ex, ey, ez), P(-ex, ey, ez)];
      for (const p of pts) { roof.pos.push(...p); roof.nor.push(0, 1, 0); roof.uv.push(p[0] * 0.05, p[2] * 0.05); }
      roof.idx.push(base, base + 2, base + 1, base, base + 3, base + 2); roof.n += 4;
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx); g.computeBoundingSphere(); return g;
  }
}

export function facadeMaterials(facades, emissive = 1.2) {
  return facades.map(f => new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.emissiveMap, emissive: 0xffffff, emissiveIntensity: emissive, roughness: 0.55, metalness: 0.25, envMapIntensity: 0.7 }));
}

/**
 * Procedural blocks of buildings around the track.
 * opts: {area:'city'|'coast'|'villas', margin, block, maxH, coreBoost, density}
 */
export function buildBuildings(track, heightAt, facades, opts, rnd) {
  const b = track.bounds; const sh = track.shoulder;
  const batches = [new BoxBatch(), new BoxBatch(), new BoxBatch(), new BoxBatch()];
  const roof = new BoxBatch();
  const signSpots = [], roofLights = [];
  const clearance = opts.clearance ?? 7;
  const tryLot = (cx, cz, ex, ez, maxClear) => {
    // sample the footprint perimeter every <= 6 m (+ centre): every sample must keep clear of the road
    let minClear = Infinity, nearest = null;
    const nx = Math.max(2, Math.ceil((2 * ex) / 6)), nz = Math.max(2, Math.ceil((2 * ez) / 6));
    const test = (x, z) => { const r = heightAt.road(x, z); const cl = r.dist - (r.hw + sh); if (cl < minClear) { minClear = cl; nearest = r; } return cl >= clearance; };
    if (!test(cx, cz)) return null;
    for (let k = 0; k <= nx; k++) { const x = cx - ex + (2 * ex * k) / nx; if (!test(x, cz - ez) || !test(x, cz + ez)) return null; }
    for (let k = 1; k < nz; k++) { const z = cz - ez + (2 * ez * k) / nz; if (!test(cx - ex, z) || !test(cx + ex, z)) return null; }
    if (maxClear !== undefined && minClear > maxClear) return null;
    return { minClear, nearest };
  };
  const center = { x: b.cx + (opts.coreOffset?.[0] || 0), z: b.cz + (opts.coreOffset?.[1] || 0) };
  const pitch = opts.block + opts.street;
  const x0 = b.minX - opts.margin, x1 = b.maxX + opts.margin, z0 = b.minZ - opts.margin, z1 = b.maxZ + opts.margin;
  for (let gx = x0; gx < x1; gx += pitch) for (let gz = z0; gz < z1; gz += pitch) {
    if (opts.filter && !opts.filter(gx + opts.block / 2, gz + opts.block / 2)) continue;
    if (rnd() > opts.density) continue;
    const split = rnd();
    const lots = [];
    const B = opts.block;
    if (split < 0.35) lots.push([gx + B / 2, gz + B / 2, B / 2, B / 2]);
    else if (split < 0.65) { lots.push([gx + B / 4, gz + B / 2, B / 4, B / 2]); lots.push([gx + 3 * B / 4, gz + B / 2, B / 4, B / 2]); }
    else { for (const ox of [1, 3]) for (const oz of [1, 3]) lots.push([gx + ox * B / 4, gz + oz * B / 4, B / 4, B / 4]); }
    for (const [lx, lz, hx, hz] of lots) {
      const inset = 1.5 + rnd() * 3;
      let ex = hx - inset, ez = hz - inset; if (ex < 4 || ez < 4) continue;
      let ok = tryLot(lx, lz, ex, ez, opts.maxClear);
      if (!ok) { ex *= 0.6; ez *= 0.6; if (ex < 3.5 || ez < 3.5) continue; ok = tryLot(lx, lz, ex, ez, opts.maxClear); if (!ok) continue; }
      const dC = Math.hypot(lx - center.x, lz - center.z);
      const core = Math.exp(-(dC * dC) / (2 * opts.coreRadius * opts.coreRadius));
      let h = opts.minH + rnd() * opts.varH + core * opts.coreBoost * (0.3 + rnd() * 0.9);
      if (rnd() < 0.06 * core) h += 90 + rnd() * 80;
      h = Math.min(h, opts.maxH);
      const gy = Math.min(heightAt(lx - ex, lz - ez), heightAt(lx + ex, lz + ez), heightAt(lx + ex, lz - ez), heightAt(lx - ex, lz + ez)) - 0.5;
      const style = h > 90 ? (rnd() < 0.6 ? 2 : 0) : h > 35 ? (rnd() < 0.55 ? 0 : 1) : (rnd() < 0.55 ? 1 : 3);
      const uOff = Math.floor(rnd() * 8) / 8;
      // tiered skyscrapers
      if (h > 70 && rnd() < 0.7) {
        const h1 = h * (0.55 + rnd() * 0.15);
        batches[style].addBox(lx, gy + h1 / 2, lz, ex, h1 / 2, ez, 0, uOff, roof);
        const ex2 = ex * (0.65 + rnd() * 0.15), ez2 = ez * (0.65 + rnd() * 0.15);
        batches[style].addBox(lx, gy + h1 + (h - h1) / 2, lz, ex2, (h - h1) / 2, ez2, 0, uOff, roof);
        roofLights.push([lx, gy + h + 1.5, lz]);
      } else {
        batches[style].addBox(lx, gy + h / 2, lz, ex, h / 2, ez, 0, uOff, roof);
        if (h > 45) roofLights.push([lx + ex * 0.7, gy + h + 1, lz + ez * 0.7]);
      }
      // neon signs on buildings that face the road
      if (ok.minClear < 34 && rnd() < (opts.signChance ?? 0.75)) {
        const r = ok.nearest; const tx = track.px[r.i] - lx, tz = track.pz[r.i] - lz;
        let face;
        if (Math.abs(tx) / ex > Math.abs(tz) / ez) face = tx > 0 ? [1, 0, ex] : [-1, 0, ex]; else face = tz > 0 ? [0, 1, ez] : [0, -1, ez];
        const along = face[0] !== 0 ? ez : ex;
        const sw = Math.min(along * 1.6, 7 + rnd() * 5);
        const sy = gy + 4.5 + rnd() * Math.min(10, h * 0.25);
        const off = (rnd() - 0.5) * Math.max(0, along * 2 - sw) * 0.8;
        const px = lx + face[0] * (face[2] + 0.3) + (face[0] === 0 ? off : 0);
        const pz = lz + face[1] * (face[2] + 0.3) + (face[1] === 0 ? off : 0);
        signSpots.push({ x: px, y: sy, z: pz, nx: face[0], nz: face[1], w: sw, blade: rnd() < 0.3, groundY: r.y + 0.05 });
      }
    }
  }
  const meshes = [];
  batches.forEach((bt, i) => { if (bt.n) meshes.push({ geometry: bt.geometry(), style: i }); });
  return { meshes, roof: roof.n ? roof.geometry() : null, signSpots, roofLights };
}

/** neon signs from atlas cells; adds coloured road reflections */
export function buildSigns(spots, atlas, streaks, rnd, glows) {
  const pos = [], uv = [], idx = []; let n = 0;
  for (const sp of spots) {
    const cell = atlas.cells[(rnd() * atlas.cells.length) | 0];
    const col = new THREE.Color(cell.color);
    if (sp.blade) {
      // vertical blade sign sticking out of the wall, text running top->bottom
      const h = sp.w * 0.9, w = h / 4;
      const tx = -sp.nz, tz = sp.nx; // along-wall tangent
      const cx = sp.x + sp.nx * (w / 2 + 0.2), cz = sp.z + sp.nz * (w / 2 + 0.2), cy = sp.y + h / 2;
      void tx; void tz;
      const pts = [[cx - sp.nx * w / 2, cy - h / 2, cz - sp.nz * w / 2], [cx + sp.nx * w / 2, cy - h / 2, cz + sp.nz * w / 2], [cx + sp.nx * w / 2, cy + h / 2, cz + sp.nz * w / 2], [cx - sp.nx * w / 2, cy + h / 2, cz - sp.nz * w / 2]];
      const uvs = [[cell.u0, cell.v0], [cell.u0, cell.v1], [cell.u1, cell.v1], [cell.u1, cell.v0]];
      for (let k = 0; k < 4; k++) { pos.push(...pts[k]); uv.push(...uvs[k]); }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3, n, n + 2, n + 1, n, n + 3, n + 2); n += 4;
      streaks.add(cx, cy, cz, sp.groundY, col, 0.55, 1.2);
    } else {
      const w = sp.w, h = w / 4;
      const tx = sp.nz, tz = -sp.nx; // tangent so the quad faces +normal
      const pts = [[sp.x - tx * w / 2, sp.y, sp.z - tz * w / 2], [sp.x + tx * w / 2, sp.y, sp.z + tz * w / 2], [sp.x + tx * w / 2, sp.y + h, sp.z + tz * w / 2], [sp.x - tx * w / 2, sp.y + h, sp.z - tz * w / 2]];
      const uvs = [[cell.u0, cell.v0], [cell.u1, cell.v0], [cell.u1, cell.v1], [cell.u0, cell.v1]];
      for (let k = 0; k < 4; k++) { pos.push(...pts[k]); uv.push(...uvs[k]); }
      // face the normal direction: wind CCW seen from +normal
      idx.push(n, n + 2, n + 1, n, n + 3, n + 2); n += 4;
      streaks.add(sp.x, sp.y + h / 2, sp.z, sp.groundY, col, 0.6, Math.min(2.5, w * 0.22));
      if (glows && rnd() < 0.3) glows.add(sp.x + sp.nx * 0.5, sp.y + h / 2, sp.z + sp.nz * 0.5, w * 0.35, col, 0.25);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeBoundingSphere();
  const mat = new THREE.MeshBasicMaterial({ map: atlas.texture, color: new THREE.Color(2.4, 2.4, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 2; return m;
}

/** street lights along the track; returns {group, count} and fills light systems */
export function buildStreetLights(track, theme, sys, rnd) {
  const spacing = { downtown: 34, hills: 64, coast: 42 }[theme];
  const height = { downtown: 9, hills: 7.5, coast: 11 }[theme];
  const color = new THREE.Color(track.def.lightColor);
  const sh = track.shoulder;
  const steps = Math.max(1, Math.round(spacing / track.ds));
  const poleGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.11, 0.17, height, 8).translate(0, height / 2, 0),
    new THREE.BoxGeometry(0.12, 0.12, 2.9).translate(0, height - 0.1, -1.35),
  ]);
  const headGeo = new THREE.BoxGeometry(0.42, 0.12, 0.9).translate(0, height - 0.22, -2.6);
  const max = Math.ceil(track.N / steps) + 2;
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0x1b1d22, metalness: 0.7, roughness: 0.45 }), max);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(5) }), max);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  let n = 0, side = 1;
  for (let i = 0; i < track.N; i += steps) {
    if (theme === 'hills') side = track.kappa[i] > 0 ? -1 : 1; else side = -side;
    const d = side * (track.hw[i] + sh + 1.2);
    const x = track.px[i] + track.nx[i] * d, z = track.pz[i] + track.nz[i] * d;
    const y = track.py[i] - d * Math.tan(track.bank[i]);
    // arm points toward the road: local -Z must map to -side*normal
    const yaw = Math.atan2(side * track.nx[i], side * track.nz[i]);
    e.set(0, yaw, 0); q.setFromEuler(e); v.set(x, y, z); m.compose(v, q, one);
    poles.setMatrixAt(n, m); heads.setMatrixAt(n, m); n++;
    const hx = x - side * track.nx[i] * 2.6, hz = z - side * track.nz[i] * 2.6, hy = y + height - 0.3;
    const roadY = track.py[i] - (d - side * 2.6) * Math.tan(track.bank[i]);
    sys.glows.add(hx, hy - 0.1, hz, 1.3, color, 2.2, 0);
    sys.pools.add(hx, roadY, hz, 0, color, 0.3, 9.5);
    if (sys.cones) sys.cones.add(hx, hy - 0.2, hz, height - 0.4, height * 0.45, color, 0.9);
    sys.streaks.add(hx, hy, hz, roadY, color, 0.85, 0.65);
    void rnd;
  }
  poles.count = heads.count = n;
  const group = new THREE.Group(); group.add(poles, heads);
  return group;
}

export function buildPalms(spots, frondTex) {
  const group = new THREE.Group(); if (!spots.length) return group;
  // unit-height trunk (scaled in y only), gently curved toward +x
  const trunk = new THREE.CylinderGeometry(0.17, 0.3, 1, 7, 10, true).translate(0, 0.5, 0);
  const p = trunk.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + y * y * 0.9); }
  trunk.computeVertexNormals();
  // crown: drooping frond cards (unit size, scaled per palm)
  const fronds = [];
  for (let i = 0; i < 11; i++) {
    const g = new THREE.PlaneGeometry(1, 0.26, 6, 1);
    const pp = g.getAttribute('position');
    for (let k = 0; k < pp.count; k++) { const x = pp.getX(k) + 0.5; pp.setX(k, x); pp.setY(k, pp.getY(k)); pp.setZ(k, 0); }
    g.rotateX(-Math.PI / 2);
    const q = g.getAttribute('position');
    for (let k = 0; k < q.count; k++) { const x = q.getX(k); q.setY(k, q.getY(k) - x * x * 0.55 + x * 0.12); }
    g.rotateY(i / 11 * Math.PI * 2 + (i % 2) * 0.2);
    fronds.push(g);
  }
  const crown = mergeGeometries(fronds); crown.computeVertexNormals();
  const tMat = new THREE.MeshStandardMaterial({ color: 0x2a2219, roughness: 0.9 });
  const cMat = new THREE.MeshStandardMaterial({ map: frondTex, color: 0x6f8a55, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 });
  const ti = new THREE.InstancedMesh(trunk, tMat, spots.length), ci = new THREE.InstancedMesh(crown, cMat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3();
  spots.forEach((sp, i) => {
    const h = sp.h; e.set(0, sp.yaw, 0); q.setFromEuler(e);
    v.set(sp.x, sp.y, sp.z); s.set(1, h, 1); m.compose(v, q, s); ti.setMatrixAt(i, m);
    // top of the trunk: local (0.9, h, 0) rotated by yaw
    v.set(sp.x + 0.9 * Math.cos(sp.yaw), sp.y + h, sp.z - 0.9 * Math.sin(sp.yaw));
    const c = 3.6 + h * 0.08; s.set(c, c, c); m.compose(v, q, s); ci.setMatrixAt(i, m);
  });
  group.add(ti, ci);
  return group;
}

/** Far skyline: unlit boxes with lit windows, hazed with a much thinner fog than the scene so they read through the rain. */
export function skylineMaterial(map, fogColor, haze = 0.0011, bright = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uFog: { value: new THREE.Color(fogColor) }, uHaze: { value: haze }, uBright: { value: bright }, uFlash: { value: 0 } },
    vertexShader: /* glsl */`varying vec2 vUv; varying float vDist; varying float vH;
      void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vDist = length(wp.xyz - cameraPosition); vH = wp.y;
        gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */`uniform sampler2D map; uniform vec3 uFog; uniform float uHaze, uBright, uFlash; varying vec2 vUv; varying float vDist; varying float vH;
      void main(){
        vec3 c = texture2D(map, vUv).rgb * uBright;
        float f = 1.0 - exp(-vDist * uHaze);
        vec3 base = uFog * (0.45 + uFlash * 1.5);
        gl_FragColor = vec4(mix(base + c, uFog * (1.0 + uFlash), f), 1.0);
      }`,
  });
}

export function buildSkyline(cx, cz, rMin, rMax, count, facades, rnd, fogColor, groundY = 0, arc = [0, Math.PI * 2], tall = 1, haze = 0.0011) {
  const batches = [new BoxBatch(), new BoxBatch(), new BoxBatch(), new BoxBatch()];
  const tops = [];
  for (let i = 0; i < count; i++) {
    const a = lerp(arc[0], arc[1], rnd()); const r = lerp(rMin, rMax, Math.sqrt(rnd()));
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    const h = (30 + rnd() * 110 + (rnd() < 0.15 ? 150 : 0)) * tall;
    const ex = 10 + rnd() * 22, ez = 10 + rnd() * 22;
    const st = h > 110 ? 2 : (rnd() * 4) | 0;
    batches[st].addBox(x, groundY + h / 2, z, ex, h / 2, ez, rnd() * 3, rnd());
    if (h > 120) tops.push([x, groundY + h + 2, z]);
  }
  const group = new THREE.Group(); const mats = [];
  batches.forEach((bt, i) => {
    if (!bt.n) return;
    const mat = skylineMaterial(facades[i].emissiveMap, fogColor, haze, 1.4); mats.push(mat);
    group.add(new THREE.Mesh(bt.geometry(), mat));
  });
  group.userData.materials = mats; group.userData.tops = tops;
  return group;
}

export function buildBillboards(track, heightAt, atlas, sys, rnd, count = 3) {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ map: atlas.texture, color: new THREE.Color(1.5, 1.5, 1.5) });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x111317, metalness: 0.6, roughness: 0.5 });
  // choose spots on long straights (low curvature) spread around the lap
  const picks = [];
  for (let k = 0; k < count; k++) {
    let best = -1, bestK = 1;
    for (let t = 0; t < 40; t++) {
      const i = Math.floor(((k + rnd() * 0.8) / count) * track.N) % track.N;
      const kk = Math.abs(track.kappa[i]); if (kk < bestK) { bestK = kk; best = i; }
    }
    picks.push(best);
  }
  picks.forEach((i, k) => {
    const side = k % 2 ? 1 : -1;
    const d = side * (track.hw[i] + track.shoulder + 9);
    const x = track.px[i] + track.nx[i] * d, z = track.pz[i] + track.nz[i] * d;
    const y = heightAt(x, z);
    const W = 16, H = 8, post = 9;
    const cell = atlas.cells[k % atlas.cells.length];
    const g = new THREE.PlaneGeometry(W, H);
    const uv = g.getAttribute('uv');
    for (let j = 0; j < uv.count; j++) uv.setXY(j, lerp(cell.u0, cell.u1, uv.getX(j)), lerp(cell.v0, cell.v1, uv.getY(j)));
    const board = new THREE.Mesh(g, mat);
    // face oncoming cars (they travel along +tangent) and angle slightly toward the road
    const yaw = track.heading[i] + Math.PI + side * 0.35;
    board.position.set(x, y + post + H / 2, z); board.rotation.y = yaw;
    const back = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, H + 0.6, 0.4), frameMat);
    back.position.copy(board.position); back.rotation.y = yaw; back.translateZ(-0.25);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, post, 8), frameMat); leg.position.set(x, y + post / 2, z);
    group.add(board, back, leg);
    const col = new THREE.Color(1, 0.9, 0.8);
    sys.streaks.add(x, y + post + H / 2, z, track.py[i], col, 0.55, 3.0);
    for (const f of [-0.33, 0.33]) { const v = new THREE.Vector3(f * W, -H / 2 - 0.4, 1.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw); sys.glows.add(x + v.x, y + post + H / 2 + v.y, z + v.z, 0.7, col, 2); }
  });
  return group;
}

export function makeRoofLights(list, glows) {
  const red = new THREE.Color(1, 0.1, 0.05);
  for (const p of list) glows.add(p[0], p[1], p[2], 1.6, red, 2.5);
}

export { smoothstep };
