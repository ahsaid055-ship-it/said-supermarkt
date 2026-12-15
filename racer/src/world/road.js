// Road surface (wet asphalt with procedural markings, puddles and rain ripples), barriers, curbs, start gantry.
import * as THREE from 'three';
import { NOISE } from './shaderlib.js';
import { makeTextTexture } from '../textures.js';

export function buildRoad(track, theme) {
  const N = track.N, sh = track.shoulder;
  // lateral columns as fraction of half width (plus shoulder beyond)
  const cols = [-1, -0.999, -0.66, -0.33, 0, 0.33, 0.66, 0.999, 1];
  const C = cols.length;
  const pos = new Float32Array((N + 1) * C * 3), road = new Float32Array((N + 1) * C * 4), nor = new Float32Array((N + 1) * C * 3);
  const curbK = 0.011;
  for (let k = 0; k <= N; k++) {
    const i = k % N;
    const hw = track.hw[i]; const outer = hw + sh;
    const kap = track.kappa[i];
    const curb = Math.abs(kap) > curbK ? Math.sign(kap) : 0;
    for (let c = 0; c < C; c++) {
      const f = cols[c];
      let d = Math.abs(f) >= 0.999 ? Math.sign(f) * (Math.abs(f) === 1 ? outer : hw) : f * hw;
      const x = track.px[i] + track.nx[i] * d, z = track.pz[i] + track.nz[i] * d;
      const y = track.py[i] - d * Math.tan(track.bank[i]);
      const o = (k * C + c) * 3; pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
      const r = (k * C + c) * 4; road[r] = d; road[r + 1] = k * track.ds; road[r + 2] = hw; road[r + 3] = curb;
    }
  }
  const idx = [];
  for (let k = 0; k < N; k++) for (let c = 0; c < C - 1; c++) {
    const a = k * C + c, b = a + 1, d = a + C, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aRoad', new THREE.BufferAttribute(road, 4));
  g.setIndex(idx); g.computeVertexNormals();
  // make sure normals point up
  const n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  void nor;
  g.computeBoundingSphere();

  const shoulderCol = { downtown: new THREE.Color(0.11, 0.11, 0.115), hills: new THREE.Color(0.07, 0.06, 0.05), coast: new THREE.Color(0.13, 0.125, 0.12) }[theme];
  const markStyle = { city: 0, country: 1, highway: 2 }[track.def.markings] ?? 0;
  const uniforms = {
    uTime: { value: 0 }, uShoulder: { value: shoulderCol }, uMarkStyle: { value: markStyle },
    uLength: { value: track.L }, uRain: { value: 1 },
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.0, envMapIntensity: 1.25 });
  mat.onBeforeCompile = (sh2) => {
    Object.assign(sh2.uniforms, uniforms);
    sh2.vertexShader = sh2.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRoad;\nvarying vec4 vRoad;\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRoad = aRoad; vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh2.fragmentShader = sh2.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vRoad; varying vec3 vWPos;
        uniform float uTime; uniform vec3 uShoulder; uniform float uMarkStyle; uniform float uLength; uniform float uRain;
        ${NOISE}
        float band(float x, float c, float w) { return 1.0 - smoothstep(w * 0.5, w * 0.5 + 0.03, abs(x - c)); }
        vec2 ripples(vec2 p, float t) {
          vec2 g = vec2(0.0); vec2 cell = floor(p);
          for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
            vec2 c = cell + vec2(float(i), float(j));
            float h = hash12(c);
            vec2 ctr = c + vec2(hash12(c + 7.3), hash12(c + 3.1));
            float ph = fract(t * 1.4 + h);
            vec2 dv = p - ctr; float r = length(dv);
            float x = (r - ph * 0.85) * 16.0;
            float amp = (1.0 - ph) * (1.0 - ph) * exp(-x * x * 0.5);
            g += amp * cos(x * 2.4) * dv / max(r, 1e-3);
          }
          return g;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float rd = vRoad.x, rs = vRoad.y, rhw = vRoad.z, rcurb = vRoad.w;
        float ad = abs(rd);
        vec2 wp = vWPos.xz;
        float grain = vnoise(wp * 3.3) * 0.6 + vnoise(wp * 13.0) * 0.4;
        float blot = vnoise(wp * 0.11 + 5.3);
        vec3 col = mix(vec3(0.030, 0.031, 0.035), vec3(0.075, 0.075, 0.08), grain) * (0.75 + 0.5 * blot);
        // darker polished line where tyres run
        float tyre = exp(-pow(rd - 1.6, 2.0) * 1.5) + exp(-pow(rd + 1.6, 2.0) * 1.5);
        col *= 1.0 - tyre * 0.18;
        float onSh = step(rhw, ad);
        col = mix(col, uShoulder * (0.75 + 0.5 * grain), onSh);
        float paint = 0.0; vec3 paintCol = vec3(0.85);
        // edge lines
        paint = max(paint, band(ad, rhw - 0.35, 0.16) * (1.0 - onSh));
        if (uMarkStyle < 0.5) {
          float yl = max(band(rd, 0.16, 0.11), band(rd, -0.16, 0.11));
          if (yl > 0.0) { paintCol = mix(paintCol, vec3(0.95, 0.62, 0.05), yl); }
          paint = max(paint, yl);
          float dash = step(0.62, fract(rs / 9.0));
          paint = max(paint, band(ad, rhw * 0.5, 0.13) * dash);
          // zebra crossings every ~260 m
          float zz = fract(rs / 260.0) * 260.0;
          if (zz > 4.0 && zz < 8.0 && ad < rhw - 0.6) paint = max(paint, step(0.5, fract(rd / 1.1)) * 0.9);
        } else if (uMarkStyle < 1.5) {
          float dash = step(0.55, fract(rs / 10.0));
          float yl = band(rd, 0.0, 0.13) * dash;
          if (yl > 0.0) paintCol = vec3(0.95, 0.7, 0.1);
          paint = max(paint, yl);
        } else {
          float dash = step(0.6, fract(rs / 12.0));
          paint = max(paint, (band(rd, 0.0, 0.14) + band(ad, rhw * 0.5, 0.14)) * dash);
        }
        paint *= 0.6 + 0.4 * grain;
        col = mix(col, paintCol, clamp(paint, 0.0, 1.0));
        // curbs on the inside of corners
        if (onSh > 0.5 && rcurb != 0.0 && sign(rd) == rcurb && ad < rhw + 1.1) {
          float st = step(0.5, fract(rs / 2.4));
          col = mix(vec3(0.6, 0.03, 0.03), vec3(0.75), st);
        }
        // start / finish chequers
        float sfin = mod(rs, uLength);
        if (sfin < 3.0 && ad < rhw) { float ch = mod(floor(rd / 0.75) + floor(rs / 0.75), 2.0); col = mix(vec3(0.02), vec3(0.8), ch); }
        // grid boxes behind the start line
        float gs = uLength - sfin;
        if (gs > 6.0 && gs < 64.0 && ad < rhw) {
          float slot = mod(gs - 6.0, 9.0);
          float lane = abs(abs(rd) - 3.2);
          float box = (step(slot, 0.25) * step(lane, 1.2)) + step(abs(lane - 1.2), 0.08) * step(slot, 3.0);
          col = mix(col, vec3(0.8), clamp(box, 0.0, 1.0) * 0.8);
        }
        // puddles
        float pud = smoothstep(0.56, 0.72, vnoise(wp * 0.05 + 3.7) * 0.65 + vnoise(wp * 0.23) * 0.35);
        pud *= (1.0 - onSh * 0.6) * (1.0 - clamp(paint, 0.0, 1.0) * 0.5);
        col = mix(col, col * 0.45, pud);
        diffuseColor.rgb = col;
        float roadPud = pud; float roadGrain = grain; float roadPaint = clamp(paint, 0.0, 1.0);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(0.5, 0.26, roadGrain * roadGrain) + roadPaint * 0.08, 0.035, roadPud);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float vd = length(vWPos - cameraPosition);
          vec2 gr = vec2(vnoise(wp * 9.0 + 1.3) - 0.5, vnoise(wp * 9.0 + 8.1) - 0.5) * 0.35 * (1.0 - roadPud);
          vec2 rp = vec2(0.0);
          if (roadPud > 0.02 && vd < 45.0) rp = ripples(wp * 2.2, uTime) * roadPud * uRain * (1.0 - vd / 45.0) * 0.9;
          vec2 gsum = gr * (1.0 - smoothstep(10.0, 60.0, vd)) + rp;
          vec3 gv = (viewMatrix * vec4(gsum.x, 0.0, gsum.y, 0.0)).xyz;
          normal = normalize(normal - gv);
        }`);
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = false;
  mesh.userData.uniforms = uniforms;
  return mesh;
}

/** Concrete jersey barriers (city/coast) or steel guardrails (hills) along both edges. Returns group. */
export function buildBarriers(track, theme) {
  const group = new THREE.Group();
  const N = track.N, sh = track.shoulder;
  const guard = theme === 'hills';
  // profile: [outward offset, height]
  const prof = guard
    ? [[0, 0.52], [0.02, 0.6], [0.0, 0.68], [0.02, 0.76], [0.0, 0.84], [0.06, 0.84], [0.06, 0.52]]
    : [[0, 0], [0.06, 0.08], [0.2, 0.32], [0.25, 0.92], [0.42, 0.92], [0.47, 0.32], [0.62, 0.08], [0.68, 0]];
  const P = prof.length;
  const pos = [], uvs = [], idx = [];
  let base = 0;
  for (const side of [1, -1]) {
    for (let k = 0; k <= N; k++) {
      const i = k % N; const hw = track.hw[i] + sh;
      for (let p = 0; p < P; p++) {
        const d = side * (hw + prof[p][0]);
        const x = track.px[i] + track.nx[i] * d, z = track.pz[i] + track.nz[i] * d;
        const y = track.py[i] - (side * hw) * Math.tan(track.bank[i]) + prof[p][1];
        pos.push(x, y, z); uvs.push(k * track.ds / 4, p / (P - 1));
      }
    }
    for (let k = 0; k < N; k++) for (let p = 0; p < P - 1; p++) {
      const a = base + k * P + p, b = a + 1, c = a + P, d = c + 1;
      if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    base += (N + 1) * P;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const mat = guard
    ? new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: 0.85, roughness: 0.3, envMapIntensity: 1.2 })
    : new THREE.MeshStandardMaterial({ color: 0x55575c, metalness: 0.0, roughness: 0.55, envMapIntensity: 0.9 });
  mat.side = THREE.DoubleSide;
  group.add(new THREE.Mesh(g, mat));

  // guardrail posts / reflector cat-eyes
  const step = guard ? 4 : 12;
  const count = Math.floor(N * track.ds / step) * 2;
  const postGeo = guard ? new THREE.BoxGeometry(0.12, 0.85, 0.12).translate(0, 0.42, 0) : new THREE.BoxGeometry(0.05, 0.1, 0.18).translate(0, 0.62, 0);
  const postMat = guard ? new THREE.MeshStandardMaterial({ color: 0x6b6f75, metalness: 0.7, roughness: 0.4 }) : new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.8, 0.15) });
  const posts = new THREE.InstancedMesh(postGeo, postMat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s1 = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  let n = 0; const reflectors = [];
  for (let k = 0; k < N && n < count; k += Math.max(1, Math.round(step / track.ds))) {
    for (const side of [1, -1]) {
      const hw = track.hw[k] + sh + (guard ? 0.1 : 0.0);
      const d = side * hw;
      v.set(track.px[k] + track.nx[k] * d, track.py[k] - d * Math.tan(track.bank[k]), track.pz[k] + track.nz[k] * d);
      e.set(0, track.heading[k], 0); q.setFromEuler(e); m.compose(v, q, s1);
      posts.setMatrixAt(n++, m);
      if (!guard) reflectors.push(v.clone());
    }
  }
  posts.count = n; group.add(posts);
  group.userData.reflectors = reflectors;
  return group;
}

/** Start / finish gantry with countdown lights; returns {group, lights:[mesh...]} */
export function buildGantry(track, accent = '#ff2a6d') {
  const group = new THREE.Group();
  const i = 0; const hw = track.hw[i] + track.shoulder + 0.8;
  const x = track.px[i], z = track.pz[i], y = track.py[i];
  const yaw = track.heading[i];
  const H = 7.2;
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2d33, metalness: 0.8, roughness: 0.35 });
  const legGeo = new THREE.BoxGeometry(0.7, H, 0.7);
  for (const side of [1, -1]) {
    const leg = new THREE.Mesh(legGeo, steel);
    leg.position.set(x + track.nx[i] * hw * side, y + H / 2, z + track.nz[i] * hw * side);
    group.add(leg);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.7, 1.6, 0.9), steel);
  beam.position.set(x, y + H, z); beam.rotation.y = yaw; group.add(beam);
  const signTex = makeTextTexture('START · FINISH', '#ffffff', 1024, 128);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, color: new THREE.Color(1.6, 1.6, 1.6) });
  for (const f of [1, -1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(hw * 1.2, hw * 0.15), signMat);
    sign.position.set(x - Math.sin(yaw) * 0.47 * f, y + H + 0.1, z - Math.cos(yaw) * 0.47 * f);
    sign.rotation.y = yaw + (f > 0 ? Math.PI : 0); group.add(sign);
  }
  // 5 countdown light pods facing approaching cars
  const lights = [];
  const podGeo = new THREE.CircleGeometry(0.32, 20);
  for (let k = 0; k < 5; k++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x220000 });
    const pod = new THREE.Mesh(podGeo, mat);
    const off = (k - 2) * 0.95;
    pod.position.set(x + track.nx[i] * off - Math.sin(yaw) * 0.48, y + H - 0.25, z + track.nz[i] * off - Math.cos(yaw) * 0.48);
    pod.rotation.y = yaw + Math.PI; group.add(pod); lights.push(pod);
  }
  // accent strip under the beam
  const strip = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.08, 0.95), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(2.5) }));
  strip.position.set(x, y + H - 0.82, z); strip.rotation.y = yaw; group.add(strip);
  return { group, lights, pos: new THREE.Vector3(x, y + H, z) };
}
