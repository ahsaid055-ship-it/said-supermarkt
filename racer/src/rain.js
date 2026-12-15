// Weather + particle effects: camera-relative rain streaks, ground splashes, tyre spray / smoke / sparks, skid marks.
import * as THREE from 'three';
import { FOG_PARS, FOG_APPLY, FOG_APPLY_ADDITIVE } from './world/shaderlib.js';

function quadGeo() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]); return g;
}
const fogU = () => ({ fogColor: { value: new THREE.Color() }, fogDensity: { value: 0.002 } });

/** Falling rain streaks that wrap around the camera; streak = drop velocity relative to the camera. */
export class Rain {
  constructor(count) {
    const g = quadGeo(); const off = new Float32Array(count * 4);
    for (let i = 0; i < count * 4; i++) off[i] = Math.random();
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = count;
    this.count = count;
    this.uniforms = {
      uCam: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(36, 22, 36) }, uVel: { value: new THREE.Vector3(0, -12, 0) },
      uWind: { value: new THREE.Vector2(1.2, 0.6) }, uTime: { value: 0 }, uFall: { value: 12 }, uLen: { value: 0.045 }, uAmount: { value: 1 },
      uHeadPos: { value: new THREE.Vector3() }, uHeadDir: { value: new THREE.Vector3(0, 0, 1) }, uFlash: { value: 0 }, uTint: { value: new THREE.Color(0.55, 0.6, 0.7) },
      ...fogU(),
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec4 aOff; uniform vec3 uCam, uBox, uVel, uHeadPos, uHeadDir; uniform vec2 uWind; uniform float uTime, uFall, uLen, uAmount;
        varying vec2 vUv; varying float vA; varying float vFogDepth; varying float vLit;
        void main() {
          if (aOff.w > uAmount) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float sp = 0.85 + aOff.w * 0.3;
          vec3 p = aOff.xyz * uBox;
          p.y -= uTime * uFall * sp; p.xz += uWind * uTime * sp;
          p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
          vec3 rel = vec3(uWind.x, -uFall, uWind.y) * sp - uVel;    // drop velocity seen from the moving camera
          vec3 a = p, b = p - rel * uLen;
          vec4 va = viewMatrix * vec4(a, 1.0), vb = viewMatrix * vec4(b, 1.0);
          vec3 v = mix(va.xyz, vb.xyz, position.y);
          vec3 axis = vb.xyz - va.xyz;
          vec3 side = normalize(cross(axis, v) + vec3(1e-5, 0.0, 0.0));
          float dist = length(v);
          v += side * position.x * (0.006 + dist * 0.0016);
          gl_Position = projectionMatrix * vec4(v, 1.0);
          vUv = vec2(position.x * 2.0, position.y);
          vA = smoothstep(0.6, 2.5, dist) * (1.0 - smoothstep(12.0, 19.0, dist));
          // drops crossing the player's headlight beams light up
          vec3 hp = p - uHeadPos; float fwd = dot(hp, uHeadDir);
          float lat = length(hp - uHeadDir * fwd);
          vLit = smoothstep(0.0, 2.0, fwd) * (1.0 - smoothstep(0.0, 30.0, fwd)) * (1.0 - smoothstep(fwd * 0.28 + 0.6, fwd * 0.28 + 2.0, lat)) * step(-1.0, -hp.y + 1.5);
          vFogDepth = -v.z;
        }`,
      fragmentShader: /* glsl */`
        ${FOG_PARS}
        uniform vec3 uTint; uniform float uFlash;
        varying vec2 vUv; varying float vA; varying float vFogDepth; varying float vLit;
        void main() {
          float a = (1.0 - vUv.x * vUv.x) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.6, vUv.y) * vA;
          vec3 c = uTint * (0.22 + uFlash * 1.2) + vec3(0.9, 0.92, 1.0) * vLit * 0.9;
          gl_FragColor = vec4(c * a, 1.0);
          ${FOG_APPLY_ADDITIVE}
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  set amount(a) { this.uniforms.uAmount.value = a; }
  update(dt, camPos, camVel, headPos, headDir, flash) {
    const u = this.uniforms; u.uTime.value += dt; u.uCam.value.copy(camPos);
    u.uVel.value.copy(camVel); u.uFlash.value = flash || 0;
    if (headPos) { u.uHeadPos.value.copy(headPos); u.uHeadDir.value.copy(headDir); }
  }
}

/** Splash rings popping on the ground around the camera. Ground = plane through (cam ground) with the road's slope. */
export class Splashes {
  constructor(count) {
    const g = quadGeo(); const off = new Float32Array(count * 4);
    for (let i = 0; i < count * 4; i++) off[i] = Math.random();
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = count;
    this.uniforms = { uCam: { value: new THREE.Vector3() }, uGround: { value: new THREE.Vector3() }, uTime: { value: 0 }, uBox: { value: 26 }, uAmount: { value: 1 }, ...fogU() };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: /* glsl */`
        attribute vec4 aOff; uniform vec3 uCam, uGround; uniform float uTime, uBox, uAmount;
        varying vec2 vUv; varying float vT; varying float vFogDepth;
        void main() {
          if (aOff.w > uAmount) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float rate = 1.6 + aOff.w * 1.2;
          float cyc = uTime * rate + aOff.z * 10.0; float t = fract(cyc); float k = floor(cyc);
          vec2 base = fract(aOff.xy + vec2(k * 0.618, k * 0.382)) * uBox;
          vec2 p = mod(base - uCam.xz + uBox * 0.5, vec2(uBox)) - uBox * 0.5 + uCam.xz;
          float y = uGround.x + (p.x - uCam.x) * uGround.y + (p.y - uCam.z) * uGround.z + 0.04;
          float s = (0.05 + 0.16 * t) * (0.7 + aOff.w);
          vec2 q = vec2(position.x * 2.0, position.y * 2.0 - 1.0);
          vec4 mv = viewMatrix * vec4(p.x + q.x * s, y, p.y + q.y * s, 1.0);
          mv.xyz *= 0.995;
          gl_Position = projectionMatrix * mv;
          vUv = q; vT = t; vFogDepth = -mv.z;
        }`,
      fragmentShader: /* glsl */`
        ${FOG_PARS}
        varying vec2 vUv; varying float vT; varying float vFogDepth;
        void main() {
          float r = length(vUv);
          float ring = smoothstep(0.62, 0.82, r) * smoothstep(1.0, 0.86, r);
          float a = ring * (1.0 - vT) * 0.55 + (1.0 - smoothstep(0.0, 0.25, r)) * (1.0 - smoothstep(0.0, 0.2, vT)) * 0.6;
          gl_FragColor = vec4(vec3(0.62, 0.66, 0.75) * a, 1.0);
          ${FOG_APPLY_ADDITIVE}
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  update(dt, camPos, groundY, slopeX, slopeZ) { const u = this.uniforms; u.uTime.value += dt; u.uCam.value.copy(camPos); u.uGround.value.set(groundY, slopeX, slopeZ); }
}

/** CPU particles rendered as soft camera-facing billboards (spray, tyre smoke) or additive glints (sparks). */
export class Particles {
  constructor(max, { additive = false, texture, stretch = 0 } = {}) {
    this.max = max; this.n = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.life = new Float32Array(max); this.age = new Float32Array(max);
    this.size = new Float32Array(max); this.grow = new Float32Array(max); this.col = new Float32Array(max * 4); this.drag = new Float32Array(max); this.grav = new Float32Array(max);
    const g = quadGeo();
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aVel = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPos', this.aPos); g.setAttribute('aCol', this.aCol); g.setAttribute('aVel', this.aVel); g.instanceCount = 0;
    this.geometry = g;
    this.uniforms = { map: { value: texture }, uStretch: { value: stretch }, ...fogU() };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: /* glsl */`
        attribute vec4 aPos; attribute vec4 aCol; attribute vec3 aVel; uniform float uStretch;
        varying vec2 vUv; varying vec4 vCol; varying float vFogDepth;
        void main() {
          vec4 mv = viewMatrix * vec4(aPos.xyz, 1.0);
          vec2 q = vec2(position.x * 2.0, position.y * 2.0 - 1.0);
          if (uStretch > 0.0) {
            vec3 vv = (viewMatrix * vec4(aVel, 0.0)).xyz; vec2 d = vv.xy; float l = length(d);
            vec2 dir = l > 1e-4 ? d / l : vec2(1.0, 0.0); vec2 nrm = vec2(-dir.y, dir.x);
            mv.xy += dir * q.y * (aPos.w + l * uStretch) + nrm * q.x * aPos.w * 0.35;
          } else mv.xy += q * aPos.w;
          gl_Position = projectionMatrix * mv;
          vUv = q; vCol = aCol; vFogDepth = -mv.z;
          vCol.a *= smoothstep(0.6, 3.2, -mv.z);   // never fill the screen when the camera is inside a cloud
        }`,
      fragmentShader: /* glsl */`
        ${FOG_PARS}
        uniform sampler2D map; varying vec2 vUv; varying vec4 vCol; varying float vFogDepth;
        void main() {
          float a = texture2D(map, vUv * 0.5 + 0.5).r * vCol.a;
          ${additive ? 'gl_FragColor = vec4(vCol.rgb * a, 1.0);' : 'gl_FragColor = vec4(vCol.rgb, a);'}
          ${additive ? FOG_APPLY_ADDITIVE : FOG_APPLY}
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 7 : 5;
  }
  emit(x, y, z, vx, vy, vz, size, grow, life, r, g, b, a, drag = 1.5, grav = 0) {
    let i = this.n < this.max ? this.n++ : (Math.random() * this.max) | 0;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.size[i] = size; this.grow[i] = grow; this.life[i] = life; this.age[i] = 0;
    this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = a; this.drag[i] = drag; this.grav[i] = grav;
  }
  update(dt) {
    let n = this.n;
    for (let i = 0; i < n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {      // swap-remove
        n--; if (i !== n) this.copy(n, i); i--; continue;
      }
      const d = Math.exp(-this.drag[i] * dt);
      this.v[i * 3] *= d; this.v[i * 3 + 1] = this.v[i * 3 + 1] * d - this.grav[i] * dt; this.v[i * 3 + 2] *= d;
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      this.size[i] += this.grow[i] * dt;
    }
    this.n = n;
    const P = this.aPos.array, C = this.aCol.array, V = this.aVel.array;
    for (let i = 0; i < n; i++) {
      const t = this.age[i] / this.life[i];
      const fade = Math.min(1, t * 8) * (1 - t) * (1 - t);
      P[i * 4] = this.p[i * 3]; P[i * 4 + 1] = this.p[i * 3 + 1]; P[i * 4 + 2] = this.p[i * 3 + 2]; P[i * 4 + 3] = this.size[i];
      C[i * 4] = this.col[i * 4]; C[i * 4 + 1] = this.col[i * 4 + 1]; C[i * 4 + 2] = this.col[i * 4 + 2]; C[i * 4 + 3] = this.col[i * 4 + 3] * fade;
      V[i * 3] = this.v[i * 3]; V[i * 3 + 1] = this.v[i * 3 + 1]; V[i * 3 + 2] = this.v[i * 3 + 2];
    }
    this.geometry.instanceCount = n;
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aVel.needsUpdate = true;
    this.aPos.clearUpdateRanges(); this.aPos.addUpdateRange(0, n * 4);
    this.aCol.clearUpdateRanges(); this.aCol.addUpdateRange(0, n * 4);
    this.aVel.clearUpdateRanges(); this.aVel.addUpdateRange(0, n * 3);
  }
  copy(from, to) {
    for (let k = 0; k < 3; k++) { this.p[to * 3 + k] = this.p[from * 3 + k]; this.v[to * 3 + k] = this.v[from * 3 + k]; }
    for (let k = 0; k < 4; k++) this.col[to * 4 + k] = this.col[from * 4 + k];
    this.size[to] = this.size[from]; this.grow[to] = this.grow[from]; this.life[to] = this.life[from]; this.age[to] = this.age[from]; this.drag[to] = this.drag[from]; this.grav[to] = this.grav[from];
  }
  clear() { this.n = 0; this.geometry.instanceCount = 0; }
}

/** Skid marks: ring buffer of quads laid on the road. */
export class SkidMarks {
  constructor(max = 1200) {
    this.max = max; this.i = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 4 * 3); this.alpha = new Float32Array(max * 4);
    const idx = new Uint32Array(max * 6);
    for (let k = 0; k < max; k++) { const b = k * 4; idx.set([b, b + 1, b + 2, b, b + 2, b + 3], k * 6); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geometry = g;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      vertexShader: `attribute float aAlpha; varying float vA; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, vA); }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
    this.last = new Map();
  }
  /** key identifies the wheel; call every frame with intensity 0..1 (0 breaks the trail) */
  add(key, x, y, z, dirX, dirZ, intensity, width = 0.26) {
    const prev = this.last.get(key);
    if (intensity <= 0.02) { this.last.delete(key); return; }
    if (prev && ((x - prev.x) ** 2 + (z - prev.z) ** 2) < 0.25) return;
    const nx = -dirZ * width, nz = dirX * width;
    if (prev && ((x - prev.x) ** 2 + (z - prev.z) ** 2) < 16) {
      const k = this.i; this.i = (this.i + 1) % this.max; const o = k * 12;
      this.pos.set([prev.x + prev.nx, prev.y, prev.z + prev.nz, prev.x - prev.nx, prev.y, prev.z - prev.nz, x - nx, y, z - nz, x + nx, y, z + nz], o);
      const a = Math.min(0.55, intensity * 0.55);
      this.alpha.set([prev.a, prev.a, a, a], k * 4);
      const pa = this.geometry.getAttribute('position'), aa = this.geometry.getAttribute('aAlpha');
      pa.needsUpdate = true; aa.needsUpdate = true;
    }
    this.last.set(key, { x, y, z, nx, nz, a: Math.min(0.55, intensity * 0.55) });
  }
  clear() { this.pos.fill(0); this.alpha.fill(0); this.geometry.getAttribute('position').needsUpdate = true; this.geometry.getAttribute('aAlpha').needsUpdate = true; this.last.clear(); }
}
