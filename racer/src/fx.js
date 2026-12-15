// Post-processing (bloom, speed blur, chromatic aberration, lens rain, grading, grain) + reflection probe.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const SCRUB = 'if (!(texel.r >= 0.0 && texel.r < 6.0e4 && texel.g >= 0.0 && texel.g < 6.0e4 && texel.b >= 0.0 && texel.b < 6.0e4)) texel = vec4(0.0, 0.0, 0.0, 1.0);';

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 },
    uSpeed: { value: 0 }, uMotion: { value: 1 }, uFlash: { value: 0 }, uLens: { value: 1 }, uAberr: { value: 1 },
    uGrain: { value: 0.035 }, uVignette: { value: 0.55 }, uNitro: { value: 0 }, uHit: { value: 0 }, uCenter: { value: new THREE.Vector2(0.5, 0.56) },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime, uSpeed, uMotion, uFlash, uLens, uAberr, uGrain, uVignette, uNitro, uHit; uniform vec2 uCenter;
    varying vec2 vUv;
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    // raindrops sitting on the lens: offset (xy) + coverage (z)
    vec3 drops(vec2 uv, float t, float scale, float seed) {
      vec2 p = uv * vec2(uRes.x / uRes.y, 1.0) * scale;
      vec2 id = floor(p); vec2 f = fract(p) - 0.5;
      float r1 = h21(id + seed), r2 = h21(id * 1.7 + seed + 3.1), r3 = h21(id * 2.3 + seed + 7.7);
      float life = fract(t * (0.05 + r1 * 0.12) + r2);
      vec2 c = vec2(r1 - 0.5, r3 - 0.5) * 0.55;
      c.y -= life * life * 0.35 * r3;                    // heavy drops slide down
      float r = 0.1 + 0.16 * r2;
      vec2 d = f - c; d.y *= 1.0 + 0.6 * r3;
      float dist = length(d);
      float m = smoothstep(r, r * 0.65, dist) * smoothstep(0.0, 0.04, life) * (1.0 - smoothstep(0.75, 1.0, life));
      m *= step(0.78, r3);
      return vec3(d / r * m, m);
    }
    void main() {
      vec2 dir = vUv - uCenter; float dist = length(dir * vec2(uRes.x / uRes.y, 1.0)) * 0.75;
      // lens drops: fewer at speed (airflow clears them)
      float lensAmt = uLens * (1.0 - smoothstep(0.35, 0.9, uSpeed) * 0.8);
      vec3 d1 = drops(vUv, uTime, 7.0, 1.0), d2 = drops(vUv, uTime * 1.3, 13.0, 9.0);
      vec2 off = (d1.xy * 0.014 + d2.xy * 0.008) * lensAmt;
      float dm = max(d1.z, d2.z) * lensAmt;
      vec2 uv = vUv - off;
      // radial speed blur toward the vanishing point
      float amt = (uSpeed * uMotion * 0.055 + uNitro * 0.03) * smoothstep(0.12, 0.85, dist);
      vec3 col = texture2D(tDiffuse, uv).rgb; float wsum = 1.0;
      int n = int(clamp(amt * 260.0, 0.0, 9.0));
      for (int i = 1; i <= 9; i++) {
        if (i > n) break;
        float k = float(i) / 9.0;
        float w = 1.0 - k * 0.6;
        col += texture2D(tDiffuse, uv - dir * amt * k).rgb * w; wsum += w;
      }
      col /= wsum;
      // chromatic aberration grows toward the edges and with speed / impacts
      float ca = (0.001 + uSpeed * 0.0028 + uHit * 0.012 + uNitro * 0.003) * uAberr * dist * dist * 2.2;
      vec3 cr = vec3(texture2D(tDiffuse, uv + dir * ca).r, 0.0, texture2D(tDiffuse, uv - dir * ca).b);
      col.r = mix(col.r, cr.r, 0.65); col.b = mix(col.b, cr.b, 0.65);
      // drop highlight / darker rim
      col = mix(col, col * 1.04 + 0.008, dm);   // water lifts the image a touch (never darkens: that reads as dirt)
      // grading: teal shadows, warm highlights, a little extra saturation
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col += vec3(-0.004, 0.006, 0.018) * (1.0 - smoothstep(0.0, 0.5, l));
      col *= mix(vec3(1.0), vec3(1.05, 1.0, 0.94), smoothstep(0.4, 1.0, l));
      col = mix(vec3(l), col, 1.12);
      // lightning, nitro tint, impact flash
      col += uFlash * vec3(0.06, 0.065, 0.08);
      col += uNitro * vec3(0.05, 0.12, 0.35) * smoothstep(0.35, 1.0, dist) * 0.35;
      col += uHit * vec3(0.25, 0.04, 0.02) * smoothstep(0.3, 1.0, dist);
      // vignette + grain
      col *= mix(1.0, smoothstep(1.05, 0.25, dist), uVignette);
      col += (h21(vUv * uRes + fract(uTime * 7.31) * 100.0) - 0.5) * uGrain;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

export class FX {
  constructor(renderer, scene, camera, q) {
    this.renderer = renderer; this.scene = scene; this.camera = camera; this.q = q;
    this.basePR = 1; this.scale = 1; this.w = 1; this.h = 1;
    this.build();
  }
  build() {
    const r = this.renderer, q = this.q;
    if (this.composer) { this.composer.renderTarget1.dispose(); this.composer.renderTarget2.dispose(); this.bloom?.dispose(); }
    // MSAA on a half-float target needs driver support for multisampled RGBA16F renderbuffers
    let samples = q.msaa || 0;
    if (samples) {
      try {
        const gl = r.getContext(); const s = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES);
        const mx = s && s.length ? Math.max(...s) : 0; samples = mx >= 2 ? Math.min(samples, mx) : 0;
      } catch (e) { samples = 0; }
    }
    this.samples = samples;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = null;
    if (q.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.35, 1.35);
      // a single NaN/Inf pixel would be blurred into a big dark blob by the bloom mips: scrub them, and clamp fireflies
      const hp = this.bloom.materialHighPassFilter;
      hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); ' + SCRUB + ' texel.rgb = min(texel.rgb, vec3(10.0));');
      this.composer.addPass(this.bloom);
    }
    const out = new OutputPass();
    out.material.fragmentShader = out.material.fragmentShader.replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); ' + SCRUB + ' gl_FragColor = texel;');
    this.composer.addPass(out);
    this.final = new ShaderPass(FinalShader); this.composer.addPass(this.final);
    this.u = this.final.uniforms;
    this.u.uGrain.value = q.grain ?? 0.03;
    this.resize(this.w, this.h);
  }
  setQuality(q) { this.q = q; this.build(); }
  setBasePixelRatio(pr) { this.basePR = pr; this.applySize(); }
  resize(w, h) { this.w = w; this.h = h; this.applySize(); }
  applySize() {
    const pr = Math.max(0.35, this.basePR * this.scale);
    this.renderer.setPixelRatio(pr); this.renderer.setSize(this.w, this.h, false);
    this.composer.setPixelRatio(pr); this.composer.setSize(this.w, this.h);
    this.u.uRes.value.set(this.w * pr, this.h * pr);
  }
  /** state: {speed 0..1, flash, nitro, hit, lens(0..1), motion(0..1)} */
  render(dt, state) {
    const u = this.u; u.uTime.value += dt;
    u.uSpeed.value = state.speed || 0; u.uFlash.value = state.flash || 0; u.uNitro.value = state.nitro || 0;
    u.uHit.value = state.hit || 0; u.uLens.value = state.lens ?? 1; u.uMotion.value = state.motion ?? 1;
    if (this.bloom) this.bloom.strength = 0.42 + (state.flash || 0) * 0.45 + (state.nitro || 0) * 0.15;
    this.composer.render(dt);
  }
  dispose() { this.composer.renderTarget1.dispose(); this.composer.renderTarget2.dispose(); this.bloom?.dispose(); }
}

/** Dynamic reflection probe: renders the world (layer 1) around a point, one cube face per call. */
export class ReflectionProbe {
  constructor(renderer, scene, size = 128) {
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    this.cam = new THREE.CubeCamera(0.3, 1200, this.rt);
    this.cam.layers.set(1);
    this.scene = scene; this.renderer = renderer; this.face = 0;
    this.cam.update(renderer, scene);   // sets up the coordinate system + first full render
    for (const c of this.cam.children) c.layers.set(1);
    this.texture = this.rt.texture;
  }
  update(pos, faces = 1) {
    const r = this.renderer; const prev = r.getRenderTarget();
    if (this.face === 0) { this.cam.position.copy(pos); this.cam.updateMatrixWorld(true); }
    for (let k = 0; k < faces; k++) {
      r.setRenderTarget(this.rt, this.face); r.render(this.scene, this.cam.children[this.face]);
      this.face = (this.face + 1) % 6;
      if (this.face === 0) { this.rt.texture.needsPMREMUpdate = true; break; }
    }
    r.setRenderTarget(prev);
  }
  dispose() { this.rt.dispose(); }
}
