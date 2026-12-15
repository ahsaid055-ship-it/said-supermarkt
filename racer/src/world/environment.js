// Sky, terrain, ocean, pier + ferris wheel, hillside sign, distant city lights and the reflection environment.
import * as THREE from 'three';
import { NOISE } from './shaderlib.js';
import { makeNoise2D, mulberry32, smoothstep, lerp } from '../util.js';
import { makeLetterTexture, makeGlowTexture } from '../textures.js';

export const THEMES = {
  downtown: { fog: 0x1a1726, density: 0.0021, top: 0x05060c, horizon: 0x1d1828, glow: 0x6b3a2a, hemiSky: 0x3a3f66, hemiGround: 0x16110f, hemi: 0.55, accent: '#ff2a6d' },
  hills:    { fog: 0x141826, density: 0.0016, top: 0x04050b, horizon: 0x181b2a, glow: 0x5a3626, hemiSky: 0x343a60, hemiGround: 0x0f0d0b, hemi: 0.5, accent: '#ffb000' },
  coast:    { fog: 0x161b28, density: 0.0017, top: 0x04060c, horizon: 0x1b2131, glow: 0x4b3a3a, hemiSky: 0x3a4466, hemiGround: 0x0e1012, hemi: 0.55, accent: '#38f2ff' },
};

export function makeSky(theme) {
  const T = THEMES[theme];
  const uniforms = {
    uTop: { value: new THREE.Color(T.top) }, uHorizon: { value: new THREE.Color(T.horizon) }, uGlow: { value: new THREE.Color(T.glow) },
    uTime: { value: 0 }, uFlash: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop, uHorizon, uGlow; uniform float uTime, uFlash; varying vec3 vDir;
      ${NOISE}
      void main() {
        vec3 d = normalize(vDir); float h = d.y;
        vec3 col = mix(uHorizon, uTop, smoothstep(-0.05, 0.5, h));
        col += uGlow * exp(-max(h, 0.0) * 8.0) * 0.55;
        vec2 uv = d.xz / (max(h, 0.0) + 0.12) * 1.3 + vec2(uTime * 0.006, uTime * 0.003);
        float c = fbm3(uv * 0.9) * 0.7 + fbm3(uv * 2.7 + 4.0) * 0.3;
        float cl = smoothstep(0.38, 0.8, c) * smoothstep(0.0, 0.15, h);
        vec3 cloudCol = mix(uTop * 2.2 + vec3(0.01), uGlow * 0.75, exp(-max(h, 0.0) * 3.0));
        col = mix(col, cloudCol, cl * 0.85);
        col += uFlash * vec3(0.5, 0.56, 0.75) * (0.25 + cl * 1.2) * smoothstep(-0.1, 0.3, h);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  mesh.userData.uniforms = uniforms;
  return mesh;
}

/** returns heightAt(x,z) for the theme; also used to place props. */
export function makeHeightFn(track, theme) {
  const noise = makeNoise2D(theme.length * 31 + 7);
  const N = track.N; const stride = 4; const pts = [];
  for (let i = 0; i < N; i += stride) pts.push(i);
  const b = track.bounds; const sh = track.shoulder;
  // nearest road sample: brute force over decimated samples + local refine (fast enough for a few 10k queries)
  function road(x, z) {
    let best = 0, bd = Infinity;
    for (let k = 0; k < pts.length; k++) { const i = pts[k]; const dx = x - track.px[i], dz = z - track.pz[i]; const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
    for (let j = -stride; j <= stride; j++) { const i = (best + j + N) % N; const dx = x - track.px[i], dz = z - track.pz[i]; const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
    return { i: best, dist: Math.sqrt(bd), y: track.py[best], hw: track.hw[best] };
  }
  let base;
  if (theme === 'downtown') base = (x, z, r) => r.y * smoothstep(400, 80, r.dist) - 0.2;
  else if (theme === 'hills') {
    const avgY = 26;
    base = (x, z) => {
      let h = avgY + 18 + (noise.fbm(x * 0.0035, z * 0.0035, 4) - 0.45) * 130;
      const city = smoothstep(b.minZ - 60, b.minZ - 620, z);
      return lerp(h, -95, city);
    };
  } else {
    const coastX = b.minX - 55;
    base = (x, z) => {
      const inland = x - coastX;
      if (inland < 0) return lerp(1.2, -7, smoothstep(0, -170, inland));
      return 1.6 + inland * 0.012 + (noise.fbm(x * 0.004, z * 0.004, 3) - 0.3) * 55 * smoothstep(160, 650, inland);
    };
  }
  const heightAt = (x, z) => {
    const r = road(x, z);
    const near = r.hw + sh + 7;
    const t = smoothstep(near, near + 45, r.dist);
    return lerp(r.y - 0.18, base(x, z, r), t);
  };
  heightAt.road = road;
  return heightAt;
}

export function buildTerrain(track, theme, heightAt, cell = 10, margin = 650) {
  const b = track.bounds;
  const x0 = b.minX - margin, x1 = b.maxX + margin, z0 = b.minZ - margin, z1 = b.maxZ + margin;
  const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell);
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz);
  g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = g.getAttribute('position');
  const col = new Float32Array(p.count * 3);
  const noise = makeNoise2D(99);
  const tint = { downtown: [0.06, 0.06, 0.065], hills: [0.05, 0.055, 0.035], coast: [0.07, 0.065, 0.055] }[theme];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); const y = heightAt(x, z); p.setY(i, y);
    const n = 0.7 + noise(x * 0.05, z * 0.05) * 0.6;
    let r = tint[0] * n, gg = tint[1] * n, bb = tint[2] * n;
    if (theme === 'coast' && y < 2.2) { const sand = smoothstep(2.2, 0.5, y); r = lerp(r, 0.16, sand); gg = lerp(gg, 0.14, sand); bb = lerp(bb, 0.11, sand); }
    if (theme === 'hills') { const dry = noise(x * 0.01 + 3, z * 0.01) ; r *= 0.8 + dry * 0.5; gg *= 0.8 + dry * 0.3; }
    col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = bb;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: theme === 'downtown' ? 0.45 : 0.85, metalness: 0, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2, envMapIntensity: 0.6 });
  const mesh = new THREE.Mesh(g, mat);
  return mesh;
}

export function buildOcean() {
  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ color: 0x020507, roughness: 0.08, metalness: 0.0, envMapIntensity: 1.6 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uniforms.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos2;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos2 = (modelMatrix * vec4(transformed,1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos2; uniform float uTime;\n${NOISE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 p = vWPos2.xz; float t = uTime;
          float e = 0.6;
          float h0 = fbm3(p * 0.06 + vec2(t * 0.05, t * 0.03)) + 0.5 * vnoise(p * 0.35 - vec2(t * 0.4, 0.0));
          float hx = fbm3((p + vec2(e, 0.)) * 0.06 + vec2(t * 0.05, t * 0.03)) + 0.5 * vnoise((p + vec2(e, 0.)) * 0.35 - vec2(t * 0.4, 0.0));
          float hz = fbm3((p + vec2(0., e)) * 0.06 + vec2(t * 0.05, t * 0.03)) + 0.5 * vnoise((p + vec2(0., e)) * 0.35 - vec2(t * 0.4, 0.0));
          float dist = length(vWPos2 - cameraPosition);
          vec2 gsum = vec2(hx - h0, hz - h0) / e * 2.2 * (1.0 - smoothstep(200.0, 900.0, dist));
          vec3 gv = (viewMatrix * vec4(gsum.x, 0.0, gsum.y, 0.0)).xyz; normal = normalize(normal - gv); }`);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000, 1, 1).rotateX(-Math.PI / 2), mat);
  mesh.position.y = 0.0; mesh.userData.uniforms = uniforms;
  return mesh;
}

/** Del Perro pier with lamp posts and a slowly rotating ferris wheel. */
export function buildPier(x0, z, y, glows, streaks, pools) {
  const g = new THREE.Group();
  const len = 300, w = 14; const deckY = y;
  const wood = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.6, envMapIntensity: 0.8 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 0.8, w), wood); deck.position.set(x0 - len / 2, deckY, z); g.add(deck);
  const pil = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.35, deckY + 8, 6), wood, Math.ceil(len / 12) * 2);
  const m = new THREE.Matrix4(); let k = 0;
  for (let xx = 0; xx < len; xx += 12) for (const s of [-1, 1]) { m.makeTranslation(x0 - xx, (deckY - 8) / 2, z + s * (w / 2 - 0.6)); pil.setMatrixAt(k++, m); }
  pil.count = k; g.add(pil);
  const warm = new THREE.Color(1.0, 0.72, 0.4);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0.6, roughness: 0.4 });
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.1, 4, 6), poleMat, 60); k = 0;
  for (let xx = 10; xx < len - 30; xx += 20) for (const s of [-1, 1]) {
    const px = x0 - xx, pz = z + s * (w / 2 - 0.8);
    m.makeTranslation(px, deckY + 2.4, pz); poles.setMatrixAt(k++, m);
    glows.add(px, deckY + 4.5, pz, 0.9, warm, 3.5);
    streaks.add(px, deckY + 4.5, pz, 0.0, warm, 1.3, 1.0);
  }
  poles.count = k; g.add(poles);
  // ferris wheel
  const wheel = new THREE.Group(); const R = 24;
  const cx = x0 - len + 40, cy = deckY + R + 4;
  wheel.position.set(cx, cy, z);
  const rimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.2, 0.9) });
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.35, 6, 64), rimMat));
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R * 0.62, 0.22, 6, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.1, 1.4) })));
  const spokeMat = new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.8, roughness: 0.3 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.BoxGeometry(0.18, R * 2, 0.18), spokeMat); sp.rotation.z = a; if (i < 8) wheel.add(sp); }
  const bulbGeo = new THREE.SphereGeometry(0.45, 6, 4);
  const bulbs = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), 48);
  const col = new THREE.Color();
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; m.makeTranslation(Math.cos(a) * R, Math.sin(a) * R, 0); bulbs.setMatrixAt(i, m); col.setHSL((i / 48 + 0.8) % 1, 1, 0.6).multiplyScalar(2.2); bulbs.setColorAt(i, col); }
  wheel.add(bulbs);
  g.add(wheel);
  const supportMat = spokeMat;
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, R + 4, 0.5), supportMat); leg.position.set(cx + s * 6, deckY + (R + 4) / 2, z); leg.rotation.z = s * 0.22; g.add(leg); }
  // reflections of the wheel on the water
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; streaks.add(cx + Math.cos(a) * R, cy + Math.sin(a) * R, z, 0, new THREE.Color().setHSL(i / 6, 1, 0.6), 1.2, 2.2); }
  pools.add(x0 - len / 2, deckY + 0.45, z, 0, warm, 0.25, 14, 10);
  g.userData.wheel = wheel;
  return g;
}

/** "LOS SANTOS" letters on a hillside, lit from below. */
export function buildHillSign(x, y, z, yaw, glows) {
  const g = new THREE.Group(); const text = 'LOS SANTOS'; const H = 14, W = 10.5;
  const bar = new THREE.MeshStandardMaterial({ color: 0x333333 });
  let k = 0;
  for (const ch of text) {
    const off = (k - (text.length - 1) / 2) * W; k++;
    if (ch === ' ') continue;
    const mat = new THREE.MeshBasicMaterial({ map: makeLetterTexture(ch), transparent: true, alphaTest: 0.4, color: new THREE.Color(1.5, 1.45, 1.35), side: THREE.DoubleSide });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.95, H), mat);
    q.position.set(x + Math.cos(yaw) * off, y + H / 2 + (k % 2) * 0.8, z - Math.sin(yaw) * off);
    q.rotation.y = yaw; g.add(q);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 6, 0.3), bar); leg.position.copy(q.position); leg.position.y -= H / 2 + 1; g.add(leg);
    glows.add(q.position.x, y + 0.6, q.position.z, 3.5, new THREE.Color(1, 0.9, 0.7), 0.6);
  }
  return g;
}

/** distant city: thousands of street-light dots laid out on a street grid */
export function buildCityLights(cx, cz, width, depth, y, seed = 3, density = 1) {
  const rnd = mulberry32(seed); const pos = [], col = [];
  const block = 110, step = 14;
  const c = new THREE.Color();
  for (let gx = -width / 2; gx <= width / 2; gx += block) for (let t = -depth / 2; t <= depth / 2; t += step) {
    if (rnd() > 0.82 * density) continue;
    pos.push(cx + gx + (rnd() - 0.5) * 2, y + rnd() * 2, cz + t);
    c.setHSL(rnd() < 0.75 ? 0.08 : 0.58, rnd() < 0.75 ? 0.9 : 0.3, 0.6); col.push(c.r, c.g, c.b);
  }
  for (let gz = -depth / 2; gz <= depth / 2; gz += block) for (let t = -width / 2; t <= width / 2; t += step) {
    if (rnd() > 0.82 * density) continue;
    pos.push(cx + t, y + rnd() * 2, cz + gz + (rnd() - 0.5) * 2);
    c.setHSL(rnd() < 0.75 ? 0.08 : 0.58, rnd() < 0.75 ? 0.9 : 0.3, 0.6); col.push(c.r, c.g, c.b);
  }
  // scattered windows / signs
  for (let i = 0; i < 2500 * density; i++) { pos.push(cx + (rnd() - 0.5) * width, y + rnd() * 25, cz + (rnd() - 0.5) * depth); c.setHSL(rnd(), 0.7, 0.6); col.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 3.2, map: makeGlowTexture(64), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false });
  mat.color.setScalar(1.6);
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false;
  return pts;
}

/** Static reflection environment: night sky + glowing city panels, prefiltered with PMREM. */
export function makeEnvironment(renderer, theme) {
  const T = THEMES[theme];
  const scene = new THREE.Scene();
  const sky = makeSky(theme); sky.scale.setScalar(0.02); scene.add(sky);
  const rnd = mulberry32(11);
  const colors = [0xffb46b, 0xff9a3c, 0xcfe3ff, 0xff2a6d, 0x38f2ff, 0xffe6b0, 0xa45bff];
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2, r = 30 + rnd() * 10, h = 2 + rnd() * 14;
    const w = 2 + rnd() * 6, hh = 1 + rnd() * 8;
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colors[(rnd() * colors.length) | 0]).multiplyScalar(0.22 + rnd() * 0.7), side: THREE.DoubleSide });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), mat);
    q.position.set(Math.cos(a) * r, h - 3, Math.sin(a) * r); q.lookAt(0, h - 3, 0); scene.add(q);
  }
  // overhead street lights
  for (let i = 0; i < 6; i++) {
    const q = new THREE.Mesh(new THREE.CircleGeometry(1.2, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(T === THEMES.coast ? 0xcfe3ff : 0xffc080).multiplyScalar(2.6) }));
    q.position.set(Math.cos(i) * 12, 14, Math.sin(i * 1.7) * 12); q.lookAt(0, 0, 0); scene.add(q);
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x050506 }));
  ground.position.y = -3; scene.add(ground);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.03);
  pm.dispose();
  scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { o.material.map?.dispose?.(); o.material.dispose(); } });
  return rt.texture;
}
