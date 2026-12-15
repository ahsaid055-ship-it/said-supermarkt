// Visual diagnostics: freeze a race moment and screenshot it with individual effects toggled.
// usage: node dev/diag.mjs <outdir> [track] [seconds] [quality] [cam]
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
const [outDir, track = 'downtown', secsArg = '12', quality = 'high', cam = '0', toggles = 'all'] = process.argv.slice(2);
const grid = secsArg.startsWith('g'); const secs = grid ? 0.001 : secsArg; const gridT = grid ? +secsArg.slice(1) : 0;
fs.mkdirSync(outDir, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 960, height: 540 } });
await ctx.addInitScript((q) => { localStorage.setItem('lsnights.settings.v1', JSON.stringify({ quality: q, dynamicRes: false })); let a = 1234567; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, quality);
const p = await ctx.newPage();
p.on('pageerror', e => console.log('[pageerror]', e.message));
p.on('console', m => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)); });
await p.goto(`http://localhost:${srv.address().port}/`);
await p.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 180000, polling: 250 });
const frames = (n) => p.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
if (+secs > 0) {
  await p.evaluate(async ([t, secs, cam, gridT]) => {
    const g = __game; g.state = 'menu'; await g.startRace(t);
    const race = g.race; const AI = race.drivers.find(d => d); const D = new AI.constructor(race.player, race.track, { skill: 0.95 });
    g.input.update = () => { D.update(0.05, race.cars, race.state === 'racing'); return { ...D.input }; };
    if (gridT) { for (let i = 0; i < gridT * 20; i++) g.updateRace(0.05); } else {
    for (let i = 0; i < 120; i++) g.updateRace(0.05);
    for (let i = 0; i < secs * 20; i++) g.updateRace(0.05);
    g.rig.setMode(cam); }
    for (let i = 0; i < 4; i++) g.updateRace(0.016);
    g.state = 'paused'; g.ui.show('hud');
  }, [track, +secs, +cam, gridT]);
} else {
  await p.evaluate(() => { __game.state = 'menu'; __game.ui.show('main'); });
}
await frames(3);
const T = {
  base: '',
  nospray: 'g.spray.mesh.visible=false',
  nolens: 'g.S.v.lensDrops=false',
  norain: 'g.rain.mesh.visible=false; g.splashes.mesh.visible=false',
  nocarlights: 'Object.values(g.carLights).forEach(s=>s.mesh.visible=false)',
  noprobe: 'Object.values(g.playerVis.mats).forEach(m=>{m.envMap=null; m.needsUpdate=true})',
  nohead: 'if(g.headlight) g.headlight.visible=false',
  noworldlights: 'g.world.glows.mesh.visible=false; g.world.streaks.mesh.visible=false; g.world.pools.mesh.visible=false; if(g.world.cones) g.world.cones.mesh.visible=false',
  nobloom: 'if(g.fx.bloom) g.fx.bloom.enabled=false',
  nofinal: 'g.fx.final.enabled=false',
  noplayer: 'g.playerVis.root.visible=false',
  noai: 'g.aiVis.forEach(v=>v.root.visible=false)',
  nocarpools: 'g.carLights.pools.mesh.visible=false',
  nocarglows: 'g.carLights.glows.mesh.visible=false',
  nocarstreaks: 'g.carLights.streaks.mesh.visible=false',
  nocones: 'if(g.world.cones) g.world.cones.mesh.visible=false',
  nowpools: 'g.world.pools.mesh.visible=false',
  nowstreaks: 'g.world.streaks.mesh.visible=false',
  nowglows: 'g.world.glows.mesh.visible=false',
  norainonly: 'g.rain.mesh.visible=false',
  nosky: 'g.world.sky.visible=false',
  noterrain: 'g.world.terrain.visible=false',
  noroad: 'g.world.road.visible=false',
  nosplash: 'g.splashes.mesh.visible=false',
  clean: 'g.spray.mesh.visible=false; g.S.v.lensDrops=false; g.rain.mesh.visible=false; g.splashes.mesh.visible=false; Object.values(g.carLights).forEach(s=>s.mesh.visible=false); if(g.headlight) g.headlight.visible=false; Object.values(g.playerVis.mats).forEach(m=>{m.envMap=null; m.needsUpdate=true})',
};
const list = toggles === 'all' ? Object.keys(T) : toggles.split(',');
for (const name of list) {
  await p.evaluate((code) => { const g = __game; (new Function('g', code))(g); }, T[name]);
  await frames(3);
  await p.screenshot({ path: path.join(outDir, name + '.png') });
  console.log('shot', name);
  await p.reload(); // reset state for the next toggle
  await p.waitForFunction(() => window.__game && window.__game.state === 'title', null, { timeout: 180000, polling: 250 });
  if (+secs > 0) {
    await p.evaluate(async ([t, secs, cam, gridT]) => {
      const g = __game; g.state = 'menu'; await g.startRace(t);
      const race = g.race; const AI = race.drivers.find(d => d); const D = new AI.constructor(race.player, race.track, { skill: 0.95 });
      g.input.update = () => { D.update(0.05, race.cars, race.state === 'racing'); return { ...D.input }; };
      if (gridT) { for (let i = 0; i < gridT * 20; i++) g.updateRace(0.05); } else { for (let i = 0; i < 120 + secs * 20; i++) g.updateRace(0.05); g.rig.setMode(cam); }
      for (let i = 0; i < 4; i++) g.updateRace(0.016);
      g.state = 'paused'; g.ui.show('hud');
    }, [track, +secs, +cam, gridT]);
  } else await p.evaluate(() => { __game.state = 'menu'; __game.ui.show('main'); });
  await frames(3);
}
await b.close(); srv.close();
