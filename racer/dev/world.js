import * as THREE from 'three';
import { TRACKS } from '../src/tracks.js';
import { Track } from '../src/track.js';
import { World } from '../src/world/world.js';
import { FX } from '../src/fx.js';
import { QUALITY } from '../src/settings.js';
const P = new URLSearchParams(location.search);
const W = +(P.get('w') || 1200), H = +(P.get('h') || 700);
const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = +(P.get('exp') || 1);
document.body.style.margin = 0; document.body.appendChild(r.domElement);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(+(P.get('fov') || 62), W / H, 0.1, 4000);
const def = TRACKS.find(t => t.id === (P.get('track') || 'downtown'));
const t0 = performance.now();
const track = new Track(def);
const q = QUALITY[P.get('q') || 'high'];
const world = new World(r, track, q, P.get('rain') || 'heavy');
world.attach(scene);
console.log('world built ms', (performance.now() - t0) | 0, JSON.stringify(world.stats));
const fx = new FX(r, scene, cam, q); fx.setBasePixelRatio(1); fx.resize(W, H);
// camera
const s = +(P.get('s') || 0), d = +(P.get('d') || 0), back = +(P.get('back') || 9), up = +(P.get('up') || 3.2), look = +(P.get('look') || 30);
const a = track.pointAt(s - back, d), b2 = track.pointAt(s + look, d * 0.5);
cam.position.set(a.x, a.y + up, a.z); cam.lookAt(b2.x, b2.y + +(P.get('ly') || 1.2), b2.z);
if (P.get('cam')) { const c = P.get('cam').split(',').map(Number); cam.position.set(c[0], c[1], c[2]); cam.lookAt(c[3], c[4], c[5]); }
let frames = 0;
function loop() {
  world.update(1 / 60, cam);
  if (P.get('nofx')) { r.setPixelRatio(1); r.setSize(W, H, false); r.render(scene, cam); } else fx.render(1 / 60, { speed: +(P.get('speed') || 0), flash: +(P.get('flash') || 0), lens: +(P.get('lens') || 1) });
  if (++frames === 3) { console.log('info', r.info.render.calls, 'calls', r.info.render.triangles, 'tris'); window.__done = true; }
  else requestAnimationFrame(loop);
}
loop();
