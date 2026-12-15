// usage: node dev/shot.mjs <url-path> <out.png> [width height] [waitExpr]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve('.');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.css': 'text/css', '.wasm': 'application/wasm' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0);
const port = srv.address().port;
const [url, out, w = 1200, h = 700, waitExpr = 'window.__done', timeout = 120000] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', m => console.log('[console]', m.type(), m.text().slice(0, 500)));
p.on('pageerror', e => console.log('[pageerror]', e.message, e.stack?.split('\n').slice(0, 3).join(' | ')));
await p.goto(`http://localhost:${port}${url}`);
await p.waitForFunction(waitExpr, null, { timeout: +timeout, polling: 250 });
await p.screenshot({ path: out });
await b.close(); srv.close();
