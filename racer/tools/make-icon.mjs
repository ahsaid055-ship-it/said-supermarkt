import sharp from 'sharp'; import fs from 'node:fs';
const svg = (s) => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 512 512">
<defs>
 <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0b2e"/><stop offset="0.6" stop-color="#0b0614"/><stop offset="1" stop-color="#050308"/></linearGradient>
 <linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff2d95" stop-opacity="0"/><stop offset="1" stop-color="#ff2d95" stop-opacity="0.55"/></linearGradient>
 <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<rect width="512" height="512" rx="112" fill="url(#bg)"/>
<g stroke="#7fd8ff" stroke-opacity="0.35" stroke-width="3">${Array.from({length:26},(_,i)=>{const x=(i*53)%512, y=(i*97)%420; return `<line x1="${x}" y1="${y}" x2="${x-14}" y2="${y+46}"/>`}).join('')}</g>
<polygon points="196,512 316,512 268,300 244,300" fill="url(#road)"/>
<circle cx="256" cy="300" r="70" fill="#ff2d95" fill-opacity="0.18"/>
<text x="256" y="292" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-style="italic" font-size="190" fill="#ff4fb0" filter="url(#glow)" letter-spacing="-6">LS</text>
<text x="256" y="392" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="62" fill="#7fe3ff" filter="url(#glow)" letter-spacing="10">NIGHTS</text>
</svg>`;
const sizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [d, s] of Object.entries(sizes)) {
  fs.mkdirSync(`android/res/mipmap-${d}`, { recursive: true });
  await sharp(Buffer.from(svg(s * 4))).resize(s, s).png().toFile(`android/res/mipmap-${d}/ic_launcher.png`);
}
fs.mkdirSync('src/static', { recursive: true });
await sharp(Buffer.from(svg(1024))).resize(512, 512).png().toFile('src/static/icon-512.png');
console.log('icons done');
