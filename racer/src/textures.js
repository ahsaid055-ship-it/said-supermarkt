// Procedurally drawn canvas textures (no image files needed).
import * as THREE from 'three';
import { mulberry32 } from './util.js';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, { repeat = false, srgb = true, mips = true, flipY = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4; t.generateMipmaps = mips; t.flipY = flipY;
  if (!mips) t.minFilter = THREE.LinearFilter;
  return t;
}

/** Facade textures: returns [{map, emissiveMap}] for 4 building styles. Tile = 8 window columns x 16 floors. */
export function makeFacades(seed = 7) {
  const rnd = mulberry32(seed);
  const styles = [
    { bg: '#15171d', frame: '#23262e', lit: 0.34, cols: ['#ffe6b0', '#fff4dc', '#cfe3ff', '#ffd08a'], ww: 0.62, wh: 0.55, band: false },   // office
    { bg: '#1c1714', frame: '#2a221d', lit: 0.42, cols: ['#ffb45c', '#ffcf7d', '#ff9f4a', '#fff0cf', '#9fd2ff'], ww: 0.45, wh: 0.5, band: false }, // residential
    { bg: '#0d1620', frame: '#132433', lit: 0.5, cols: ['#9feaff', '#d8f6ff', '#7fc9ff', '#ffffff'], ww: 0.92, wh: 0.7, band: true },   // glass tower
    { bg: '#17140f', frame: '#211c16', lit: 0.18, cols: ['#ff9a3c', '#ffc56e', '#ff5f3c'], ww: 0.5, wh: 0.4, band: false },          // industrial / brick
  ];
  return styles.map((st) => {
    const W = 512, H = 512, cols = 8, rows = 16; const cw = W / cols, rh = H / rows;
    const cb = canvas(W, H), ce = canvas(W, H);
    const b = cb.getContext('2d'), e = ce.getContext('2d');
    b.fillStyle = st.bg; b.fillRect(0, 0, W, H);
    e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
    // subtle facade noise
    for (let i = 0; i < 1800; i++) { b.fillStyle = `rgba(255,255,255,${rnd() * 0.025})`; b.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 6, 2 + rnd() * 6); }
    for (let r = 0; r < rows; r++) {
      // lit floors come in runs so towers look inhabited, not random noise
      const floorBias = rnd() < 0.25 ? 0.15 : rnd() < 0.2 ? 1.6 : 1;
      for (let c = 0; c < cols; c++) {
        const x = c * cw + (cw * (1 - st.ww)) / 2, y = r * rh + (rh * (1 - st.wh)) / 2, w = cw * st.ww, h = rh * st.wh;
        b.fillStyle = st.frame; b.fillRect(x - 2, y - 2, w + 4, h + 4);
        const lit = rnd() < st.lit * floorBias;
        const g = b.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#0a0c10'); g.addColorStop(1, '#151a22');
        b.fillStyle = g; b.fillRect(x, y, w, h);
        if (lit) {
          const col = st.cols[(rnd() * st.cols.length) | 0];
          const k = 0.45 + rnd() * 0.55;
          e.globalAlpha = k; e.fillStyle = col; e.fillRect(x, y, w, h);
          // curtains / blinds variety
          if (rnd() < 0.35) { e.globalAlpha = 0.5; e.fillStyle = '#000'; e.fillRect(x, y, w * (0.2 + rnd() * 0.5), h); }
          if (rnd() < 0.2) { e.globalAlpha = 0.35; e.fillStyle = '#000'; for (let yy = y; yy < y + h; yy += 4) e.fillRect(x, yy, w, 1.5); }
          e.globalAlpha = 1;
          b.fillStyle = col; b.globalAlpha = 0.25; b.fillRect(x, y, w, h); b.globalAlpha = 1;
        }
      }
      if (st.band) { b.fillStyle = '#1d3346'; b.fillRect(0, r * rh, W, 3); }
    }
    const map = tex(cb, { repeat: true }); const emissiveMap = tex(ce, { repeat: true });
    return { map, emissiveMap };
  });
}

const NEON = [
  { t: 'SAID SUPERMARKT', sub: 'OPEN 24/7', c: '#ff2a6d', c2: '#ffe14d' },
  { t: 'MOTEL', sub: 'VACANCY', c: '#ff3b3b', c2: '#38f2ff' },
  { t: 'LIQUOR', c: '#4dfcff', c2: '#ff4fd8' },
  { t: 'TACOS', sub: 'LATE NIGHT', c: '#ffb000', c2: '#ff3c7a' },
  { t: 'NOODLES', c: '#ff4fd8', c2: '#7cff6b' },
  { t: 'CLUB LS', c: '#a45bff', c2: '#38f2ff' },
  { t: 'HOTEL', c: '#38f2ff', c2: '#ffffff' },
  { t: 'ARCADE', c: '#7cff6b', c2: '#ff4fd8' },
  { t: 'PIZZA', c: '#ff7b1c', c2: '#ffe14d' },
  { t: 'BURGERS', sub: 'NO PICKLES', c: '#ffcf3a', c2: '#ff2a6d' },
  { t: 'PAWN', c: '#ffe14d', c2: '#38f2ff' },
  { t: 'DINER', c: '#ff5ea8', c2: '#4dfcff' },
  { t: 'CAR WASH', c: '#4dfcff', c2: '#ffffff' },
  { t: 'BAR', c: '#ff2a6d', c2: '#ffb000' },
  { t: 'TATTOO', c: '#ff4fd8', c2: '#a45bff' },
  { t: 'CINEMA', c: '#ffcf3a', c2: '#ff3b3b' },
];

/** Neon sign atlas: 2 columns x 8 rows of 512x128 cells, black background (use additive blending). */
export function makeNeonAtlas() {
  const W = 1024, H = 1024, cw = 512, ch = 128;
  const c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const cells = [];
  NEON.forEach((s, i) => {
    const cx = (i % 2) * cw, cy = Math.floor(i / 2) * ch;
    g.save(); g.translate(cx, cy);
    g.beginPath(); g.rect(0, 0, cw, ch); g.clip();
    // frame tube
    g.lineWidth = 5; g.strokeStyle = s.c2; g.shadowColor = s.c2; g.shadowBlur = 18;
    g.strokeRect(14, 12, cw - 28, ch - 24);
    g.shadowColor = s.c; g.shadowBlur = 24; g.fillStyle = s.c;
    const size = s.sub ? 54 : 70;
    g.font = `italic 900 ${size}px "Arial Black", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = size; while (g.measureText(s.t).width > cw - 70 && fs > 20) { fs -= 4; g.font = `italic 900 ${fs}px "Arial Black", Impact, sans-serif`; }
    g.fillText(s.t, cw / 2, s.sub ? ch * 0.42 : ch / 2);
    g.shadowBlur = 8; g.fillStyle = '#fff'; g.globalAlpha = 0.55; g.fillText(s.t, cw / 2, s.sub ? ch * 0.42 : ch / 2); g.globalAlpha = 1;
    if (s.sub) { g.font = 'bold 24px Arial, sans-serif'; g.fillStyle = s.c2; g.shadowColor = s.c2; g.shadowBlur = 14; g.fillText(s.sub, cw / 2, ch * 0.78); }
    g.restore();
    cells.push({ u0: cx / W, v0: 1 - (cy + ch) / H, u1: (cx + cw) / W, v1: 1 - cy / H, color: s.c });
  });
  return { texture: tex(c), cells };
}

/** Big billboard ads (4 designs, 2x2 of 512x256) */
export function makeBillboards() {
  const W = 1024, H = 512; const c = canvas(W, H), g = c.getContext('2d');
  const ads = [
    (x, y) => { const gr = g.createLinearGradient(x, y, x, y + 256); gr.addColorStop(0, '#ff2a6d'); gr.addColorStop(1, '#4a0d2c'); g.fillStyle = gr; g.fillRect(x, y, 512, 256);
      g.fillStyle = '#fff'; g.font = 'italic 900 62px "Arial Black", Impact, sans-serif'; g.textAlign = 'left'; g.fillText('SAID', x + 30, y + 92); g.fillText('SUPERMARKT', x + 30, y + 160);
      g.font = 'bold 26px Arial'; g.fillStyle = '#ffe14d'; g.fillText('CHICKEN BURGERS · NO PICKLES', x + 32, y + 214);
      g.font = '120px serif'; g.fillText('🍔', x + 370, y + 150); },
    (x, y) => { g.fillStyle = '#0d1b2a'; g.fillRect(x, y, 512, 256); g.fillStyle = '#38f2ff'; g.font = 'italic 900 70px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.fillText('LS NIGHTS', x + 256, y + 110);
      g.fillStyle = '#ff4fd8'; g.font = 'bold 32px Arial'; g.fillText('RADIO 101.9 · BEATS ALL NIGHT', x + 256, y + 175); g.fillStyle = '#ffffff22'; for (let i = 0; i < 20; i++) g.fillRect(x + 20 + i * 24, y + 210, 12, 18 + (i * 37 % 26)); },
    (x, y) => { const gr = g.createLinearGradient(x, y, x + 512, y); gr.addColorStop(0, '#ffb000'); gr.addColorStop(1, '#ff3c3c'); g.fillStyle = gr; g.fillRect(x, y, 512, 256);
      g.fillStyle = '#1a0a00'; g.font = 'italic 900 64px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.fillText('NEON COLA', x + 256, y + 120); g.font = 'bold 30px Arial'; g.fillText('TASTE THE STATIC', x + 256, y + 180); },
    (x, y) => { g.fillStyle = '#111'; g.fillRect(x, y, 512, 256); g.strokeStyle = '#7cff6b'; g.lineWidth = 6; g.strokeRect(x + 14, y + 14, 484, 228);
      g.fillStyle = '#7cff6b'; g.font = 'italic 900 54px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.fillText('VINEWOOD', x + 256, y + 105); g.fillText('TOURS', x + 256, y + 165); g.font = 'bold 22px Arial'; g.fillStyle = '#fff'; g.fillText('SEE THE STARS · TONIGHT', x + 256, y + 215); },
  ];
  ads.forEach((fn, i) => fn((i % 2) * 512, Math.floor(i / 2) * 256));
  const cells = ads.map((_, i) => ({ u0: (i % 2) * 0.5, v0: 1 - (Math.floor(i / 2) + 1) * 0.5, u1: (i % 2) * 0.5 + 0.5, v1: 1 - Math.floor(i / 2) * 0.5 }));
  return { texture: tex(c), cells };
}

export function makeGlowTexture(size = 128, hard = 0.0) {
  // light falloff: small hot core + soft halo + faint wide skirt (reads as light, not as a flat disc)
  const c = canvas(size, size), g = c.getContext('2d');
  const img = g.createImageData(size, size), d = img.data;
  const k = 0.07 + hard * 0.1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (x + 0.5) / size * 2 - 1, dy = (y + 0.5) / size * 2 - 1, r = Math.sqrt(dx * dx + dy * dy);
    const e = Math.max(0, Math.min(1, (1 - r) / 0.18)); const edge = e * e * (3 - 2 * e);
    let v = Math.exp(-(r / k) * (r / k)) + 0.3 * Math.exp(-(r / 0.26) * (r / 0.26)) + 0.08 * Math.pow(Math.max(0, 1 - r), 3);
    v = Math.min(1, v / 1.38) * edge;
    const i = (y * size + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.round(v * 255); d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c, { srgb: false });
}

/** palm frond card with alpha */
export function makeFrondTexture() {
  const W = 256, H = 64; const c = canvas(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.strokeStyle = '#1d2a14'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, H / 2); g.quadraticCurveTo(W / 2, H / 2 - 6, W, H / 2 + 8); g.stroke();
  g.strokeStyle = '#18240f'; g.lineWidth = 2;
  for (let i = 4; i < W - 6; i += 5) {
    const y0 = H / 2 - 3 + (i / W) * 8; const len = (1 - Math.abs(i / W - 0.45) * 1.4) * 28;
    g.beginPath(); g.moveTo(i, y0); g.lineTo(i + 10, y0 - len); g.stroke();
    g.beginPath(); g.moveTo(i, y0); g.lineTo(i + 10, y0 + len); g.stroke();
  }
  const t = tex(c); t.premultiplyAlpha = false; return t;
}

/** licence plate drawn the way the car's UVs expect it (mirrored, flipY=false) */
export function makePlateTexture(text = 'LS·SAID 911') {
  const W = 1024, H = 256; const c = canvas(W, H), g = c.getContext('2d');
  g.translate(W, 0); g.scale(-1, 1);
  const r = 26; g.fillStyle = '#e9e9e9'; g.beginPath(); g.roundRect ? g.roundRect(8, 8, W - 16, H - 16, r) : g.rect(8, 8, W - 16, H - 16); g.fill();
  g.strokeStyle = '#222'; g.lineWidth = 10; g.stroke();
  g.fillStyle = '#1440a8'; g.fillRect(16, 16, 110, H - 32);
  g.fillStyle = '#ffd700'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.arc(71 + Math.cos(a) * 30, 90 + Math.sin(a) * 30, 5, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; g.font = 'bold 54px Arial'; g.textAlign = 'center'; g.fillText('LS', 71, 205);
  g.fillStyle = '#111'; g.font = 'bold 150px "DIN Alternate", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 575, H / 2 + 8);
  return tex(c, { flipY: false });
}

/** hillside sign letters (white boards) */
export function makeLetterTexture(ch) {
  const c = canvas(128, 160), g = c.getContext('2d');
  g.clearRect(0, 0, 128, 160);
  g.fillStyle = '#f4f1ea'; g.font = '900 150px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(ch, 64, 86);
  return tex(c);
}

/** gantry sign text (emissive) */
export function makeTextTexture(text, color = '#ffffff', w = 1024, h = 128, font = 'italic 900 84px "Arial Black", Impact, sans-serif', bg = '#000') {
  const c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 16; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 4);
  return tex(c);
}
