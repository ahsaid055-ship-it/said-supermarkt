// Checks the code paths that only run inside the Android app, with a stand-in for its
// native window.AndroidBridge: the Exit button, haptics on touch buttons, GO and crashes.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve('dist/www');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true });
await ctx.addInitScript(() => {
  localStorage.setItem('lsnights.settings.v1', JSON.stringify({ quality: 'low', dynamicRes: false }));
  window.__bridgeCalls = [];
  window.AndroidBridge = { vibrate: ms => __bridgeCalls.push('vibrate:' + ms), exit: () => __bridgeCalls.push('exit'), isApp: () => true };
});
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
p.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text().slice(0, 300)); } });
let ok = 0, fail = 0;
const check = (name, cond, info = '') => { if (cond) { ok++; console.log('  ok  ', name, info); } else { fail++; console.log('  FAIL', name, info); } };
const calls = () => p.evaluate(() => __bridgeCalls.splice(0));
await p.goto(`http://localhost:${srv.address().port}/`);
await p.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 180000 });
await p.touchscreen.tap(400, 180);
await p.waitForFunction(() => __game.state === 'menu', null, { timeout: 30000 });
const exitBtn = await p.$('[data-a="exit"]');
check('Exit button shown in the app', !!exitBtn && await exitBtn.isVisible());
await p.evaluate(() => __game.startRace('downtown'));
await p.waitForFunction(() => __game.state === 'race' && __game.race.state === 'racing', null, { timeout: 90000 });
await p.waitForTimeout(500);
check('vibrate on GO', (await calls()).some(c => c === 'vibrate:70'));
const gas = await p.evaluate(() => { const r = document.querySelector('[data-ctl="gas"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
await p.touchscreen.tap(gas[0], gas[1]);
await p.waitForTimeout(200);
check('haptic tick on a touch button', (await calls()).includes('vibrate:8'));
// drive into the barrier: full gas, half lock, until the car reports an impact
await p.evaluate(() => { const i = __game.input; const u = i.update.bind(i); i.update = (...a) => { const r = u(...a); r.throttle = 1; r.steer = 0.5; return r; }; });
await p.waitForFunction(() => __bridgeCalls.some(c => /^vibrate:(2[5-9]|[3-9]\d|1[01]\d|120)$/.test(c)), null, { timeout: 60000 }).catch(() => {});
check('vibrate on a crash', (await calls()).some(c => /^vibrate:(2[5-9]|[3-9]\d|1[01]\d|120)$/.test(c)));
await p.evaluate(() => { __game.toMenu(); });
await p.waitForFunction(() => __game.state === 'menu', null, { timeout: 30000 });
await p.click('[data-a="exit"]');
check('Exit button calls the app', (await calls()).includes('exit'));
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`${ok} passed, ${fail} failed`);
await b.close(); srv.close(); process.exit(fail ? 1 : 0);
