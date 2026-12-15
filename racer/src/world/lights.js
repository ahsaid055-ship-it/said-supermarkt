// Fake lighting for the wet night look: light pools on the road, volumetric cones with rain,
// mirror-streak reflections of every light on the wet asphalt and glow sprites with anamorphic flares.
import * as THREE from 'three';
import { NOISE, FOG_PARS, FOG_APPLY_ADDITIVE } from './shaderlib.js';

const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};

function fogUniforms() { return { fogColor: { value: new THREE.Color() }, fogDensity: { value: 0.002 } }; }

/**
 * Reflection streaks: for a light at height h above the ground, the specular reflection on a wet road
 * is a long vertical smear that starts near the mirror point and runs toward the viewer.
 */
export class Streaks {
  constructor(max, dynamic = false) {
    this.max = max; this.count = 0;
    const g = quad();
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // xyz + ground y
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // rgb + width
    if (dynamic) { this.aPos.setUsage(THREE.DynamicDrawUsage); this.aCol.setUsage(THREE.DynamicDrawUsage); }
    g.setAttribute('aPos', this.aPos); g.setAttribute('aCol', this.aCol);
    g.instanceCount = 0;
    this.uniforms = { uTime: { value: 0 }, uIntensity: { value: 1 }, ...fogUniforms() };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: /* glsl */`
        attribute vec4 aPos; attribute vec4 aCol;
        varying vec2 vUv; varying vec3 vCol; varying float vFogDepth; varying float vSeed; varying float vCamD;
        void main() {
          vec3 L = aPos.xyz; float gy = aPos.w;
          vec2 toCam = cameraPosition.xz - L.xz; float D = length(toCam); toCam /= max(D, 0.001);
          float h = max(L.y - gy, 0.2); float c = max(cameraPosition.y - gy, 0.4);
          float rp = D * h / (h + c);                // mirror point distance from the light's foot
          float len = clamp(D * 0.42 + h * 1.2, 3.0, 70.0);
          vec2 side = vec2(-toCam.y, toCam.x);
          float w = aCol.w * (1.0 + D * 0.012);
          // from slightly behind the mirror point toward the viewer, but never under / past the camera
          float far = rp - len * 0.18, near = min(rp + len * 0.82, D - 2.5);
          float along = mix(far, near, position.y);
          vCamD = D - along;
          vec2 p = L.xz + toCam * along + side * position.x * w;
          vec4 mv = viewMatrix * vec4(p.x, gy + 0.06, p.y, 1.0);
          mv.xyz *= 0.992;   // depth bias toward the eye (keeps the projected position) so banked roads don't swallow it
          gl_Position = projectionMatrix * mv;
          vUv = vec2(position.x * 2.0, position.y);
          float fade = smoothstep(2.5, 13.0, D) * (1.0 - smoothstep(180.0, 320.0, D)) * step(far + 0.5, near);   // lights right next to the camera: no giant smear
          vCol = aCol.rgb * fade;
          vFogDepth = -mv.z; vSeed = L.x * 0.37 + L.z * 0.11;
        }`,
      fragmentShader: /* glsl */`
        ${FOG_PARS}
        uniform float uTime; uniform float uIntensity;
        varying vec2 vUv; varying vec3 vCol; varying float vFogDepth; varying float vSeed; varying float vCamD;
        ${NOISE}
        void main() {
          float x = vUv.x; float y = vUv.y;
          float across = exp(-x * x * 5.0);
          float along = smoothstep(0.0, 0.16, y) * pow(max(0.0, 1.0 - y), 1.6);
          float brk = 0.6 + 0.6 * vnoise(vec2(x * 3.0 + vSeed, y * 26.0 - uTime * 2.0));   // rain ripples break the smear up
          float core = exp(-x * x * 60.0) * smoothstep(0.08, 0.2, y) * (1.0 - y) * 0.9;
          gl_FragColor = vec4(vCol * (across * along * brk + core) * uIntensity * smoothstep(2.5, 11.0, vCamD), 1.0);
          ${FOG_APPLY_ADDITIVE}
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    this.geometry = g;
  }
  add(x, y, z, groundY, color, intensity = 1, width = 0.7) {
    if (this.count >= this.max) return -1;
    const i = this.count++;
    this.aPos.setXYZW(i, x, y, z, groundY);
    this.aCol.setXYZW(i, color.r * intensity, color.g * intensity, color.b * intensity, width);
    this.geometry.instanceCount = this.count; this.aPos.needsUpdate = this.aCol.needsUpdate = true;
    return i;
  }
  set(i, x, y, z, groundY, r, g, b, width) { this.aPos.setXYZW(i, x, y, z, groundY); this.aCol.setXYZW(i, r, g, b, width); }
  commit(count) { this.count = count; this.geometry.instanceCount = count; this.aPos.needsUpdate = this.aCol.needsUpdate = true; this.aPos.clearUpdateRanges?.(); }
}

/** Light pools: soft additive ellipses lying on the road (static or dynamic). */
export class Pools {
  constructor(max, dynamic = false) {
    this.max = max; this.count = 0;
    const g = quad();
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);   // xyz + yaw
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);   // rgb + radius
    this.aShape = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); // length scale, forward offset
    for (const a of [this.aPos, this.aCol, this.aShape]) if (dynamic) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPos', this.aPos); g.setAttribute('aCol', this.aCol); g.setAttribute('aShape', this.aShape);
    g.instanceCount = 0;
    this.uniforms = { ...fogUniforms() };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: /* glsl */`
        attribute vec4 aPos; attribute vec4 aCol; attribute vec2 aShape;
        varying vec2 vUv; varying vec3 vCol; varying float vFogDepth; varying float vCone;
        void main() {
          float r = aCol.w; float c = cos(aPos.w), s = sin(aPos.w);
          vec2 q = vec2(position.x * 2.0, position.y * 2.0 - 1.0);          // -1..1
          vec2 local = vec2(q.x * r, (q.y * aShape.x + aShape.y) * r);        // x lateral, y forward
          vec2 w = vec2(local.x * c + local.y * s, -local.x * s + local.y * c);
          vec4 mv = viewMatrix * vec4(aPos.x + w.x, aPos.y + 0.05, aPos.z + w.y, 1.0);
          mv.xyz *= 0.995;
          gl_Position = projectionMatrix * mv;
          vUv = q; vCol = aCol.rgb; vFogDepth = -mv.z; vCone = step(1.5, aShape.x);
        }`,
      fragmentShader: /* glsl */`
        ${FOG_PARS}
        varying vec2 vUv; varying vec3 vCol; varying float vFogDepth; varying float vCone;
        void main() {
          float d = length(vUv);
          float a = pow(max(0.0, 1.0 - d), 2.2);
          // headlight beam pools: brighter in the middle-far, narrow near the car
          if (vCone > 0.5) { float y = vUv.y * 0.5 + 0.5; a = pow(max(0.0, 1.0 - abs(vUv.x) / (0.25 + y * 0.75)), 1.6) * smoothstep(0.0, 0.25, y) * (1.0 - smoothstep(0.55, 1.0, y)); }
          gl_FragColor = vec4(vCol * a, 1.0);
          ${FOG_APPLY_ADDITIVE}
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
    this.geometry = g;
  }
  add(x, y, z, yaw, color, intensity, radius, lengthScale = 1, fwdOffset = 0) {
    if (this.count >= this.max) return -1; const i = this.count++;
    this.set(i, x, y, z, yaw, color.r * intensity, color.g * intensity, color.b * intensity, radius, lengthScale, fwdOffset);
    this.geometry.instanceCount = this.count; return i;
  }
  set(i, x, y, z, yaw, r, g, b, radius, ls = 1, fo = 0) {
    this.aPos.setXYZW(i, x, y, z, yaw); this.aCol.setXYZW(i, r, g, b, radius); this.aShape.setXY(i, ls, fo);
  }
  commit(count = this.count) { this.count = count; this.geometry.instanceCount = count; this.aPos.needsUpdate = this.aCol.needsUpdate = this.aShape.needsUpdate = true; }
}

/** Volumetric light cones with falling rain inside (streetlights). */
export class Cones {
  constructor(max) {
    this.max = max; this.count = 0;
    const base = new THREE.ConeGeometry(1, 1, 18, 1, true);
    base.translate(0, -0.5, 0); // apex at origin, opening downwards
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.setAttribute('position', base.getAttribute('position')); g.setAttribute('uv', base.getAttribute('uv'));
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // apex xyz + height
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // rgb + radius
    this.aDir = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); // axis direction (unit)
    g.setAttribute('aPos', this.aPos); g.setAttribute('aCol', this.aCol); g.setAttribute('aDir', this.aDir);
    g.instanceCount = 0;
    this.uniforms = { uTime: { value: 0 }, uRain: { value: 1 }, ...fogUniforms() };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        attribute vec4 aPos; attribute vec4 aCol; attribute vec3 aDir;
        varying vec3 vCol; varying float vH; varying vec3 vW; varying float vFogDepth; varying float vFres; varying vec2 vRainUv;
        void main() {
          vec3 dir = normalize(aDir);
          vec3 up = abs(dir.y) > 0.99 ? vec3(1.,0.,0.) : vec3(0.,1.,0.);
          vec3 t1 = normalize(cross(up, dir)); vec3 t2 = cross(dir, t1);
          float h = aPos.w; float r = aCol.w;
          float along = -position.y;                 // 0 at apex .. 1 at base
          vec3 w = aPos.xyz + dir * along * h + (t1 * position.x + t2 * position.z) * r;
          vec4 mv = viewMatrix * vec4(w, 1.0);
          gl_Position = projectionMatrix * mv;
          vCol = aCol.rgb; vH = along; vW = w; vFogDepth = -mv.z;
          float th = uv.x * 6.2831853;                 // CylinderGeometry: x = r sin(theta), z = r cos(theta)
          vec3 n = t1 * sin(th) + t2 * cos(th);        // (the apex ring has radius 0, so derive the normal from the angle)
          vec3 v = normalize(cameraPosition - w);
          vFres = abs(dot(n, v));
          vRainUv = vec2(th * 2.0, along * h);
        }`,
      fragmentShader: /* glsl */`
        ${FOG_PARS}
        uniform float uTime; uniform float uRain;
        varying vec3 vCol; varying float vH; varying vec3 vW; varying float vFogDepth; varying float vFres; varying vec2 vRainUv;
        ${NOISE}
        void main() {
          float a = pow(max(0.0, 1.0 - vH), 1.3) * smoothstep(0.0, 0.08, vH) * pow(clamp(vFres, 0.0, 1.0), 1.6);
          // rain streaks falling through the beam
          vec2 ruv = vec2(vRainUv.x * 6.0, vRainUv.y * 0.9 + uTime * 9.0);
          float rain = smoothstep(0.82, 1.0, vnoise(vec2(ruv.x * 3.0, ruv.y * 0.35)) ) * uRain;
          float sparkle = rain * 1.6 * (1.0 - vH * 0.6);
          gl_FragColor = vec4(vCol * a * (0.16 + sparkle), 1.0);
          ${FOG_APPLY_ADDITIVE}
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3;
    this.geometry = g;
  }
  add(x, y, z, height, radius, color, intensity = 1, dir = [0, -1, 0]) {
    if (this.count >= this.max) return -1; const i = this.count++;
    this.aPos.setXYZW(i, x, y, z, height); this.aCol.setXYZW(i, color.r * intensity, color.g * intensity, color.b * intensity, radius); this.aDir.setXYZ(i, dir[0], dir[1], dir[2]);
    this.geometry.instanceCount = this.count; this.aPos.needsUpdate = this.aCol.needsUpdate = this.aDir.needsUpdate = true; return i;
  }
}

/** Camera-facing glow sprites with optional horizontal anamorphic streak. */
export class Glows {
  constructor(max, texture, dynamic = false) {
    this.max = max; this.count = 0;
    const g = quad();
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);   // xyz + size
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);   // rgb + flare amount
    if (dynamic) { this.aPos.setUsage(THREE.DynamicDrawUsage); this.aCol.setUsage(THREE.DynamicDrawUsage); }
    g.setAttribute('aPos', this.aPos); g.setAttribute('aCol', this.aCol);
    g.instanceCount = 0;
    this.uniforms = { map: { value: texture }, uAspect: { value: 1 }, ...fogUniforms() };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec4 aPos; attribute vec4 aCol; uniform float uAspect;
        varying vec2 vUv; varying vec3 vCol; varying float vFogDepth; varying float vFlare;
        void main() {
          vec4 mv = viewMatrix * vec4(aPos.xyz, 1.0);
          // pull slightly toward the camera so the glow isn't swallowed by the lamp geometry
          mv.xyz += normalize(-mv.xyz) * min(aPos.w * 0.6, 0.6);
          vec2 q = vec2(position.x * 2.0, position.y * 2.0 - 1.0);
          float flare = aCol.w;
          vec2 sz = vec2(aPos.w * (1.0 + flare * 5.0), aPos.w);
          mv.xy += q * sz;
          gl_Position = projectionMatrix * mv;
          vUv = q; vCol = aCol.rgb; vFogDepth = -mv.z; vFlare = flare;
        }`,
      fragmentShader: /* glsl */`
        ${FOG_PARS}
        uniform sampler2D map;
        varying vec2 vUv; varying vec3 vCol; varying float vFogDepth; varying float vFlare;
        void main() {
          vec2 uv = vUv;
          float gx = uv.x * (1.0 + vFlare * 5.0);
          float glow = texture2D(map, vec2(gx, uv.y) * 0.5 + 0.5).r;
          float streak = vFlare > 0.0 ? exp(-uv.y * uv.y * 140.0) * (1.0 - abs(uv.x)) * 0.8 : 0.0;
          gl_FragColor = vec4(vCol * (glow + streak), 1.0);
          ${FOG_APPLY_ADDITIVE}
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
    this.geometry = g;
  }
  add(x, y, z, size, color, intensity = 1, flare = 0) {
    if (this.count >= this.max) return -1; const i = this.count++;
    this.set(i, x, y, z, size, color.r * intensity, color.g * intensity, color.b * intensity, flare);
    this.geometry.instanceCount = this.count; this.aPos.needsUpdate = this.aCol.needsUpdate = true; return i;
  }
  set(i, x, y, z, size, r, g, b, flare = 0) { this.aPos.setXYZW(i, x, y, z, size); this.aCol.setXYZW(i, r, g, b, flare); }
  commit(count = this.count) { this.count = count; this.geometry.instanceCount = count; this.aPos.needsUpdate = this.aCol.needsUpdate = true; }
}

export function syncFog(materialUniforms, fog) {
  if (!fog) return;
  materialUniforms.fogColor.value.copy(fog.color); materialUniforms.fogDensity.value = fog.density;
}
