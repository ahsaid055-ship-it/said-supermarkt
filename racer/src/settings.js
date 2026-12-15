// Persistent player settings + graphics quality presets.
const KEY = 'lsnights.settings.v1';

export const QUALITY = {
  low:    { label: 'Low',    maxPixelRatio: 0.9,  bloom: false, msaa: 0, reflections: 'static',  envEvery: 0,  rain: 1400, splashes: 0,   spray: 140, aiDetail: 0, density: 0.55, volumetrics: false, lensDrops: false, motionBlur: false, streaks: true },
  medium: { label: 'Medium', maxPixelRatio: 1.2,  bloom: true,  msaa: 0, reflections: 'static',  envEvery: 0,  rain: 2600, splashes: 120, spray: 260, aiDetail: 1, density: 0.75, volumetrics: true,  lensDrops: true,  motionBlur: true,  streaks: true },
  high:   { label: 'High',   maxPixelRatio: 1.6,  bloom: true,  msaa: 4, reflections: 'dynamic', envEvery: 8,  rain: 4200, splashes: 220, spray: 420, aiDetail: 2, density: 0.9,  volumetrics: true,  lensDrops: true,  motionBlur: true,  streaks: true },
  ultra:  { label: 'Ultra',  maxPixelRatio: 2.2,  bloom: true,  msaa: 4, reflections: 'dynamic', envEvery: 3,  rain: 7000, splashes: 360, spray: 640, aiDetail: 5, density: 1.0,  volumetrics: true,  lensDrops: true,  motionBlur: true,  streaks: true },
};

export const CAR_COLORS = [
  { id: 'chalk', name: 'Chalk', hex: '#bdbbb1', metal: 0.05, rough: 0.32 },
  { id: 'guards', name: 'Guards Red', hex: '#c8101a', metal: 0.05, rough: 0.3 },
  { id: 'yellow', name: 'Racing Yellow', hex: '#f2c40f', metal: 0.05, rough: 0.3 },
  { id: 'gentian', name: 'Gentian Blue', hex: '#16295e', metal: 0.75, rough: 0.28 },
  { id: 'shark', name: 'Shark Blue', hex: '#1f6fd1', metal: 0.2, rough: 0.28 },
  { id: 'python', name: 'Python Green', hex: '#3fb54b', metal: 0.1, rough: 0.3 },
  { id: 'jet', name: 'Jet Black', hex: '#0b0b0d', metal: 0.7, rough: 0.25 },
  { id: 'carrara', name: 'Carrara White', hex: '#e9e9e4', metal: 0.4, rough: 0.28 },
  { id: 'lava', name: 'Lava Orange', hex: '#ff4d0a', metal: 0.15, rough: 0.3 },
  { id: 'ruby', name: 'Ruby Star', hex: '#9b1748', metal: 0.2, rough: 0.3 },
];

export const DEFAULTS = {
  quality: 'auto',      // auto | low | medium | high | ultra
  resScale: 1.0,        // multiplier on the preset's pixel ratio
  dynamicRes: true,
  fpsCap: 60,           // 30 | 60 | 0 = unlimited
  bloom: true,
  motionBlur: true,
  lensDrops: true,
  rain: 'heavy',        // light | heavy | storm
  showFps: false,
  masterVol: 0.9, musicVol: 0.55, engineVol: 0.9, sfxVol: 0.8,
  steering: 'buttons',  // buttons | tilt | slider
  steerSens: 1.0,
  tiltSens: 1.0,
  autoGas: false,
  assist: true,         // drift + stability assist
  units: 'kmh',
  camera: 'chase',      // chase | near | hood | bumper
  vibration: true,
  laps: 2,
  difficulty: 'normal', // easy | normal | hard | insane
  opponents: 5,
  carColor: 'chalk',
  lastTrack: 'downtown',
};

export class Settings {
  constructor() {
    this.v = { ...DEFAULTS };
    this.listeners = [];
    try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in DEFAULTS) if (k in s) this.v[k] = s[k]; } catch (e) { /* storage unavailable */ }
  }
  get(k) { return this.v[k]; }
  set(k, val) {
    if (this.v[k] === val) return;
    this.v[k] = val; this.save();
    for (const fn of this.listeners) fn(k, val);
  }
  onChange(fn) { this.listeners.push(fn); }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.v)); } catch (e) { /* ignore */ } }
  reset() { this.v = { ...DEFAULTS }; this.save(); for (const fn of this.listeners) fn('*', null); }
}

export function detectQuality(renderer) {
  // heuristic: GPU string + core count + screen size
  let gpu = '';
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } catch (e) { /* ignore */ }
  gpu = String(gpu).toLowerCase();
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const mobile = /android|iphone|ipad|mobile/i.test(navigator.userAgent);
  let q = 'high';
  if (/swiftshader|llvmpipe|software/.test(gpu)) q = 'low';
  else if (mobile) {
    const adreno = gpu.match(/adreno[^\d]*(\d{3})/);
    const mali = /mali/.test(gpu);
    if (adreno) { const n = +adreno[1]; q = n >= 730 ? 'high' : n >= 640 ? 'medium' : 'low'; }
    else if (mali) q = /g7[1-9]|g6[1-9]|immortalis/.test(gpu) ? 'high' : /g5[2-9]|g7[0-9]/.test(gpu) ? 'medium' : 'low';
    else q = (cores >= 8 && mem >= 6) ? 'medium' : 'low';
  } else q = (cores >= 8) ? 'ultra' : 'high';
  return { quality: q, gpu };
}

const BEST_KEY = 'lsnights.best.v1';
export function loadBests() { try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); } catch (e) { return {}; } }
export function saveBest(trackId, field, value) {
  const b = loadBests(); b[trackId] = b[trackId] || {};
  if (!(b[trackId][field] > 0) || value < b[trackId][field]) { b[trackId][field] = value; try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch (e) { /* ignore */ } return true; }
  return false;
}
