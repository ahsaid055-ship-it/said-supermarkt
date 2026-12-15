// Headless smoke test of the built game (dist/www): menus, a race with fast-forwarded physics, screenshots.
// usage: node dev/play.mjs <outdir> [track] [w h] [quality]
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
const port = srv.address().port;
const [outDir = '/tmp/play', track = 'downtown', w = 1280, h = 720, quality = 'high', phone = ''] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, ...(phone ? { hasTouch: true, isMobile: true } : {}) });
await ctx.addInitScript((q) => { localStorage.setItem('lsnights.settings.v1', JSON.stringify({ quality: q, dynamicRes: false, showFps: true })); }, quality);
const p = await ctx.newPage();
const errors = [];
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text().slice(0, 300)); console.log('[console]', m.type(), m.text().slice(0, 300)); });
p.on('pageerror', e => { errors.push('pageerror: ' + e.message); console.log('[pageerror]', e.message, e.stack?.split('\n').slice(0, 4).join(' | ')); });
const t0 = Date.now();
const shot = async (name) => { await p.screenshot({ path: path.join(outDir, name + '.png') }); console.log('shot', name, ((Date.now() - t0) / 1000).toFixed(1) + 's'); };
const frames = (n) => p.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
await p.goto(`http://localhost:${port}/`);
await p.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 180000, polling: 250 });
console.log('boot done', ((Date.now() - t0) / 1000).toFixed(1) + 's', await p.evaluate(() => JSON.stringify({ q: __game.q.name, gpu: __game.detected.gpu, stats: __game.world.stats })));
await frames(3); await shot('01-title');
if (phone) await p.touchscreen.tap(+w / 2, +h / 2); else await p.mouse.click(+w / 2, +h / 2);
await p.waitForFunction(() => __game.state === 'menu', null, { timeout: 30000 });
await frames(3); await shot('02-main');
console.log('audio', await p.evaluate(() => JSON.stringify({ ready: __game.audio.ready, state: __game.audio.ctx && __game.audio.ctx.state, worklet: __game.audio.engineNode && __game.audio.engineNode.constructor.name })));
await p.click('#main [data-a=race]'); await frames(3); await shot('03-tracks');
await p.click('#tracks [data-back]'); await p.click('#main [data-a=settings]'); await frames(2); await shot('04-settings');
await p.click('#settings [data-back]'); await p.click('#main [data-a=garage]'); await frames(3); await shot('05-garage');
await p.click('#garage [data-back]');
// race
await p.evaluate((t) => __game.startRace(t), track);
await p.waitForFunction(() => __game.state === 'intro', null, { timeout: 60000 });
await frames(2); await shot('06-intro');
// fast-forward the intro + countdown (physics only), then drive with the throttle held
const ff = (sec, keys) => p.evaluate(([sec, keys]) => { const g = __game; g.input.keys.clear(); for (const k of keys) g.input.keys.add(k); const n = Math.round(sec / 0.05); for (let i = 0; i < n && g.race; i++) { g.updateRace(0.05); } return JSON.stringify({ state: g.state, race: g.race && g.race.state, t: g.race && +g.race.t.toFixed(2), speed: g.race && +(g.race.player.speed * 3.6).toFixed(0), gear: g.race && g.race.player.gear, place: g.race && g.race.playerInfo.place, lap: g.race && g.race.playerInfo.lap }); }, [sec, keys]);
console.log('ff', await ff(2.0, []));
await frames(2); await shot('07-grid');
console.log('ff', await ff(1.5, ['ArrowUp']));
await frames(2); await shot('08-countdown');
console.log('ff', await ff(2.0, ['ArrowUp']));
await frames(2); await shot('09-launch');
// drive: let the AI steer the player car for the test (autopilot) while holding throttle
await p.evaluate(() => { const g = __game; const { race } = g; const AI = race.drivers.find(d => d); const D = new AI.constructor(race.player, race.track, { skill: 0.95 }); g._auto = D; const upd = g.input.update.bind(g.input); g.input.update = () => { D.update(0.05, race.cars, true); return { ...D.input }; }; });
for (const [sec, name] of [[6, '10-race-a'], [8, '11-race-b'], [10, '12-race-c']]) { console.log('ff', await ff(sec, [])); await frames(3); await shot(name); }
await p.evaluate(() => { __game.input.keys.add('KeyC'); });
await p.evaluate(() => __game.rig.next()); await frames(3); await shot('13-cam-near');
await p.evaluate(() => __game.rig.next()); await frames(3); await shot('14-cam-hood');
await p.evaluate(() => __game.rig.next()); await frames(3); await shot('15-cam-bumper');
await p.evaluate(() => __game.rig.next());
await p.evaluate(() => __game.pause()); await frames(2); await shot('16-pause');
await p.evaluate(() => __game.resume());
// finish the race
let st = '';
for (let i = 0; i < 40; i++) { st = await ff(10, []); if (JSON.parse(st).state === 'results') break; }
console.log('end', st);
await frames(3); await shot('17-results');
console.log('ERRORS', errors.length, JSON.stringify(errors.slice(0, 20), null, 1));
await b.close(); srv.close();
