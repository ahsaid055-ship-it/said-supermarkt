// Porsche 911 (992) model: loading, material setup, wheels, fake light rig (glows, road reflections, beam pools).
// Model: "(FREE) Porsche 911 Carrera 4S" by Karol Miklas, CC-BY-SA-4.0.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { makePlateTexture } from './textures.js';

export const HUBS = { FL: [0.7446, 0.3258, 1.2238], FR: [-0.7446, 0.3258, 1.2238], RL: [0.751, 0.3257, -1.2172], RR: [-0.751, 0.3257, -1.2172] };
export const WHEEL_R = 0.328;
// light positions in car space (nose = +z, +x = car's left)
export const LIGHTS = {
  head: [[0.6, 0.71, 1.93], [-0.6, 0.71, 1.93]],
  tail: [[0.64, 0.9, -2.08], [-0.64, 0.9, -2.08]],
  bar: [0, 0.9, -2.13],
};

let loaded = null;
export function loadCarAssets(base = 'assets/', onProgress) {
  if (loaded) return loaded;
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const get = (f) => new Promise((res, rej) => loader.load(base + f, g => res(g.scene), onProgress, rej));
  loaded = Promise.all([get('car-hi.glb'), get('car-lo.glb')]).then(([hi, lo]) => ({ hi, lo }));
  return loaded;
}

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 64, 4, 32, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.setTransform(1, 0, 0, 2, 0, -64); g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
  const t = new THREE.CanvasTexture(c); return t;
}
let shadowTex = null;
const plateCache = new Map();

/** One drivable car's visuals. */
export class CarVisual {
  constructor(assets, { detail = 'lo', color = '#bdbbb1', metal = 0.05, rough = 0.32, envMap = null, plate = 'LS·SAID 911' } = {}) {
    const src = detail === 'hi' ? assets.hi : assets.lo;
    const model = src.clone(true);
    this.root = new THREE.Group();
    this.chassis = new THREE.Group(); this.chassis.position.y = 0.5; this.root.add(this.chassis);
    const bodyHolder = new THREE.Group(); bodyHolder.position.y = -0.5; this.chassis.add(bodyHolder);
    this.mats = {};
    const envI = envMap ? 1.0 : 0.9;
    const prep = (m) => {
      const name = m.name;
      if (this.mats[name]) return this.mats[name];
      let n;
      if (name === 'paint') {
        n = new THREE.MeshPhysicalMaterial({ color, metalness: metal, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.15 });
        n.roughnessMap = m.roughnessMap || null; n.metalnessMap = m.metalnessMap || null;
      } else if (name === 'license') {
        n = m.clone();
        let t = plateCache.get(plate); if (!t) { t = makePlateTexture(plate); plateCache.set(plate, t); }
        n.map = t; n.transparent = false; n.color.setScalar(0.9);
      } else {
        n = m.clone();
        if (name === 'tex_shiny') { n.emissiveIntensity = 1.4; n.emissive = new THREE.Color(1, 1, 1); }
        if (name === 'lights') { n.emissive = new THREE.Color(1.0, 0.97, 0.92); n.emissiveIntensity = 1.6; n.opacity = 0.9; }
        if (name === 'window') { n.color.setRGB(0.004, 0.006, 0.008); n.roughness = 0.04; n.metalness = 0.6; n.opacity = 0.92; }
        if (name === 'glass') { n.roughness = 0.02; n.opacity = 0.35; }
        if (name === 'rubber') { n.metalness = 0; n.roughness = 0.75; }
        if (name === 'silver') { n.roughness = 0.22; }
        if (name === 'Material.001' || name === 'Material_001') { n.color.setRGB(0.6, 0.02, 0.01); }
      }
      if (envMap) n.envMap = envMap;
      n.envMapIntensity = (n.envMapIntensity || 1) * envI;
      this.mats[name] = n; return n;
    };
    model.traverse(o => { if (o.isMesh) { o.material = prep(o.material); o.frustumCulled = true; } });
    const body = model.getObjectByName('body');
    bodyHolder.add(body);
    this.wheels = [];
    for (const k of ['FL', 'FR', 'RL', 'RR']) {
      const w = model.getObjectByName('wheel_' + k), c = model.getObjectByName('caliper_' + k);
      const pivot = new THREE.Group(); pivot.position.set(...HUBS[k]);
      const rel = c.position.clone().sub(w.position);
      w.position.set(0, 0, 0); c.position.copy(rel);
      const spin = new THREE.Group(); spin.add(w);
      pivot.add(spin, c); this.root.add(pivot);
      this.wheels.push({ pivot, spin, base: HUBS[k][1] });
    }
    // blob shadow
    if (!shadowTex) shadowTex = shadowTexture();
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 5.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, color: 0x000000 }));
    sh.position.y = 0.03; sh.renderOrder = 1; this.root.add(sh); this.shadow = sh;
    this.brake = 0; this.headOn = true;
  }
  setColor(hex, metal, rough) { const p = this.mats.paint; p.color.set(hex); if (metal !== undefined) p.metalness = metal; if (rough !== undefined) p.roughness = rough; }
  setBrake(b) { this.brake = b; const m = this.mats.tex_shiny; if (m) m.emissiveIntensity = 1.4 + b * 5; }
  /** steer: front wheel angle (rad, + = left); spin: wheel rotation angles [4]; susp: per-wheel compression offsets (m) */
  pose(steer, spins, roll = 0, pitch = 0, susp = null) {
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      if (i < 2) w.pivot.rotation.y = steer;
      w.spin.rotation.x = spins[i];
      if (susp) w.pivot.position.y = w.base + susp[i];
    }
    this.chassis.rotation.z = roll; this.chassis.rotation.x = pitch;
  }
  dispose() { for (const m of Object.values(this.mats)) m.dispose(); this.root.removeFromParent(); }
}

const _v = new THREE.Vector3();
const facing = (m, cam, x, y, z, sign) => {
  // how much a light that points along the car's +z (sign 1) or -z (sign -1) faces the camera
  if (!cam) return 1;
  const dx = cam.x - x, dy = cam.y - y, dz = cam.z - z; const l = Math.hypot(dx, dy, dz) || 1;
  const d = (m.elements[8] * dx + m.elements[9] * dy + m.elements[10] * dz) / l * sign;
  const t = Math.min(1, Math.max(0, (d + 0.15) / 0.6)); return t * t * (3 - 2 * t);
};
/** Pushes a car's fake lights into the shared dynamic light systems. opts.cam = camera position (directional fade). */
export function emitCarLights(car, sys, roadY, opts = {}) {
  const m = car.root.matrixWorld; const headCol = opts.headColor || HEAD_COL; const cam = opts.cam;
  const brake = car.brake;
  for (const p of LIGHTS.head) {
    _v.set(p[0], p[1], p[2]).applyMatrix4(m);
    const f = opts.noHead ? 0 : facing(m, cam, _v.x, _v.y, _v.z, 1);
    if (f > 0.01) {
      sys.glows.add(_v.x, _v.y, _v.z, 0.3, headCol, 1.8 * f, 0.4 * f);
      if (opts.streaks !== false) sys.streaks.add(_v.x, _v.y, _v.z, roadY + 0.04, headCol, 0.7 * f, 0.55);
    }
    if (!opts.noHead) sys.glows.add(_v.x, _v.y, _v.z, 0.12, headCol, 1.2, 0);   // the lamp itself, seen from any side
  }
  const tailI = 1.3 + brake * 1.8;
  for (const p of LIGHTS.tail) {
    _v.set(p[0], p[1], p[2]).applyMatrix4(m);
    const f = facing(m, cam, _v.x, _v.y, _v.z, -1);
    if (f > 0.01) {
      sys.glows.add(_v.x, _v.y, _v.z, 0.24 + brake * 0.08, TAIL_COL, tailI * f, brake * 0.15 * f);
      if (opts.streaks !== false) sys.streaks.add(_v.x, _v.y, _v.z, roadY + 0.04, TAIL_COL, (0.3 + brake * 0.5) * f, 0.4);
    }
  }
  // headlight beam on the road
  _v.set(0, 0, 2.2).applyMatrix4(m);
  const yaw = Math.atan2(m.elements[8], m.elements[10]);
  if (opts.beam !== false) sys.pools.add(_v.x, roadY + 0.03, _v.z, yaw, headCol, opts.beamI ?? 0.5, 3.6, 3.4, 1.0);
}
const HEAD_COL = new THREE.Color(0.95, 0.97, 1.0);
const TAIL_COL = new THREE.Color(1.0, 0.04, 0.02);
