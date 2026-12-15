// Functional checks of the built game: touch input, Android back button, settings changes, restart/quit.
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
await ctx.addInitScript(() => { localStorage.setItem('lsnights.settings.v1', JSON.stringify({ quality: 'low', dynamicRes: false })); });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(0, 3).join(' | ')); });
p.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text().slice(0, 300)); } });
let ok = 0, fail = 0;
const check = (name, cond, info = '') => { if (cond) { ok++; console.log('  ok  ', name, info); } else { fail++; console.log('  FAIL', name, info); } };
await p.goto(`http://localhost:${srv.address().port}/`);
await p.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 180000 });
await p.touchscreen.tap(400, 180);
await p.waitForFunction(() => __game.state === 'menu', null, { timeout: 30000 });
check('title tap -> menu', true);
check('touch device detected', await p.evaluate(() => 'ontouchstart' in window || navigator.maxTouchPoints > 0));
check('back at main menu -> exit', (await p.evaluate(() => __onAndroidBack())) === 'exit');
await p.evaluate(() => __game.ui.show('settings'));
check('back from settings -> handled', (await p.evaluate(() => __onAndroidBack())) === 'handled');
check('...and lands on main', (await p.evaluate(() => __game.ui.screen)) === 'main');
// settings changes
await p.evaluate(() => { __game.S.set('rain', 'storm'); __game.S.set('masterVol', 0.5); __game.S.set('quality', 'medium'); });
await p.waitForTimeout(3000);
check('quality switch rebuilt world', await p.evaluate(() => __game.q.name === 'medium' && !!__game.world));
// race on a different track
await p.evaluate(() => __game.startRace('delperro'));
await p.waitForFunction(() => __game.state === 'intro', null, { timeout: 60000 });
check('race started on delperro', await p.evaluate(() => __game.trackId === 'delperro' && __game.race.cars.length === 6));
check('touch controls visible', await p.evaluate(() => getComputedStyle(document.getElementById('touch')).display !== 'none'));
// intro + countdown
await p.evaluate(() => { for (let i = 0; i < 140; i++) __game.updateRace(0.05); });
check('race running after countdown', await p.evaluate(() => __game.race.state === 'racing'));
// hold GAS with a real pointer event on the button
const gas = await p.evaluate(() => { const r = document.querySelector('#touch .gas').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
await p.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' })); }, gas);
check('gas button pressed', await p.evaluate(() => __game.input.touch.gas === 1));
await p.evaluate(() => { for (let i = 0; i < 60; i++) __game.updateRace(0.05); });
const spd = await p.evaluate(() => __game.race.player.speed * 3.6);
check('car accelerates with touch gas', spd > 40, Math.round(spd) + ' km/h');
// steer left with the left button while holding gas
const left = await p.evaluate(() => { const r = document.querySelector('#touch .left').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
await p.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 8, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' })); }, left);
await p.evaluate(() => { for (let i = 0; i < 6; i++) __game.updateRace(0.05); });
check('left button steers', await p.evaluate(() => __game.input.touch.left === 1 && __game.race.player.steer > 0.05), await p.evaluate(() => __game.race.player.steer.toFixed(2)));
await p.evaluate(({ x, y }) => { document.querySelector('#touch').dispatchEvent(new PointerEvent('pointerup', { pointerId: 8, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' })); }, left);
check('left released', await p.evaluate(() => __game.input.touch.left === 0));
// pause button (HUD icon, outside #touch)
const pb = await p.evaluate(() => { const r = document.querySelector('#hud [data-ctl=pause]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
await p.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' })); }, pb);
check('pause icon pauses', await p.evaluate(() => __game.state === 'paused' && __game.ui.screen === 'pause'));
await p.evaluate(() => __game.ui.show('settings', true));
check('back from pause>settings -> pause', (await p.evaluate(() => __onAndroidBack())) === 'handled' && (await p.evaluate(() => __game.ui.screen)) === 'pause');
check('back on pause -> resume', (await p.evaluate(() => __onAndroidBack())) === 'handled' && (await p.evaluate(() => __game.state)) === 'race');
check('back in race -> pause', (await p.evaluate(() => __onAndroidBack())) === 'handled' && (await p.evaluate(() => __game.state)) === 'paused');
// android lifecycle
await p.evaluate(() => { __game.resume(); __onAndroidPause(); });
check('app pause -> game paused', await p.evaluate(() => __game.state === 'paused'));
await p.evaluate(() => __onAndroidResume());
// restart + quit
await p.evaluate(() => __game.startRace('delperro'));
check('restart', await p.evaluate(() => __game.state === 'intro' && __game.race.t === 0));
await p.evaluate(() => __game.toMenu());
check('quit to menu', await p.evaluate(() => __game.state === 'menu' && __game.ui.screen === 'main' && !__game.race));
// camera cycling via keyboard
await p.evaluate(() => __game.startRace('vinewood'));
await p.waitForFunction(() => __game.state === 'intro', null, { timeout: 60000 });
await p.keyboard.press('KeyC');
check('camera key cycles view', await p.evaluate(() => __game.rig.mode !== 0 || __game.S.get('camera') !== 'chase'));
await p.waitForTimeout(1500);
console.log(`\n${ok} passed, ${fail} failed, ${errors.length} page errors`);
await b.close(); srv.close();
