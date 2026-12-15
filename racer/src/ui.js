// Menus, settings, HUD and touch controls (plain DOM).
import { TRACKS } from './tracks.js';
import { CAR_COLORS, QUALITY, loadBests } from './settings.js';
import { formatTime, ordinal } from './util.js';

const $ = (sel, root = document) => root.querySelector(sel);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

export class UI {
  constructor(root, settings, audio, H) {
    this.root = root; this.S = settings; this.audio = audio; this.H = H; this.screen = null; this.stack = [];
    this.selTrack = settings.get('lastTrack'); this.hudCache = {}; this.msgT = 0;
    this.build();
  }
  click(el, fn, snd = 'click') { el.addEventListener('click', (e) => { e.stopPropagation(); this.audio.ui(snd); fn(e); }); }

  build() {
    const R = this.root;
    R.innerHTML = '';
    R.append(h(`<div id="rotate"><div class="logo" style="font-size:40px"><span>LS</span>NIGHTS</div><div>Rotate your phone to landscape</div></div>`));
    // title
    const title = h(`<div class="screen" id="title"><div class="logo"><span>LS</span>NIGHTS</div><div class="sub">Street racing · Los Santos · Midnight rain</div><div class="tap">TAP TO START</div></div>`);
    title.addEventListener('pointerup', () => this.H.onTitleTap());
    R.append(title);
    // main
    const main = h(`<div class="screen" id="main"><div class="logo"><span>LS</span>NIGHTS</div>
      <div class="menu"><button class="btn big" data-a="race"><span>Race</span></button><button class="btn" data-a="garage"><span>Garage</span></button>
      <button class="btn" data-a="settings"><span>Settings</span></button><button class="btn alt" data-a="credits"><span>Credits</span></button>
      ${window.AndroidBridge ? '<button class="btn alt" data-a="exit"><span>Exit</span></button>' : ''}</div>
      <div class="carname"><span class="sub">Your ride</span><b>911 CARRERA 4S</b><span class="sub" id="maincolor"></span></div></div>`);
    main.querySelectorAll('[data-a]').forEach(b => this.click(b, () => {
      const a = b.dataset.a;
      if (a === 'race') this.show('tracks'); else if (a === 'garage') this.show('garage'); else if (a === 'settings') this.show('settings'); else if (a === 'credits') this.show('credits');
      else if (a === 'exit') this.H.onExit();
    }, 'select'));
    R.append(main);
    // tracks
    const tr = h(`<div class="screen" id="tracks"><div class="top"><button class="btn back" data-back><span>‹ Back</span></button><h2>SELECT TRACK</h2></div><div class="cards"></div>
      <div class="opts"><span><span class="lbl">Laps</span><span class="seg" data-k="laps"></span></span><span><span class="lbl">Rivals</span><span class="seg" data-k="opponents"></span></span>
      <span><span class="lbl">AI</span><span class="seg" data-k="difficulty"></span></span></div>
      <button class="btn big go"><span>Start ›</span></button></div>`);
    const cards = $('.cards', tr);
    for (const t of TRACKS) {
      const c = h(`<div class="card panel" data-id="${t.id}"><canvas width="320" height="120"></canvas><h3>${t.name.toUpperCase()}</h3><div class="d">${t.district}</div><p>${t.blurb}</p><div class="stats"><span class="len"></span><span class="best"></span></div></div>`);
      this.click(c, () => { this.selTrack = t.id; this.S.set('lastTrack', t.id); this.refreshTracks(); this.H.onSelectTrack(t.id); }, 'toggle');
      cards.append(c);
    }
    this.seg($('[data-k=laps]', tr), 'laps', [1, 2, 3, 5]);
    this.seg($('[data-k=opponents]', tr), 'opponents', [1, 3, 5, 7]);
    this.seg($('[data-k=difficulty]', tr), 'difficulty', ['easy', 'normal', 'hard', 'insane']);
    this.click($('.go', tr), () => this.H.onStartRace(this.selTrack), 'select');
    R.append(tr);
    // garage
    const gar = h(`<div class="screen" id="garage"><div class="top"><button class="btn back" data-back><span>‹ Back</span></button><h2>GARAGE</h2></div>
      <div class="sub" style="margin-top:calc(var(--u)*3)">Paint</div><div class="swatches"></div><div class="colname"></div>
      <div class="sub" style="margin-top:calc(var(--u)*2)">AWD · 7-speed · Nitro · Drift-tuned</div></div>`);
    const sws = $('.swatches', gar);
    for (const c of CAR_COLORS) {
      const s = h(`<div class="sw" data-id="${c.id}" style="background:${c.hex}"></div>`);
      this.click(s, () => { this.S.set('carColor', c.id); this.refreshGarage(); this.H.onColor(c.id); }, 'toggle');
      sws.append(s);
    }
    R.append(gar);
    // settings
    const st = h(`<div class="screen" id="settings"><div class="top"><button class="btn back" data-back><span>‹ Back</span></button><h2>SETTINGS</h2></div>
      <div class="wrap"><div class="tabs"></div><div class="rows panel"></div></div></div>`);
    R.append(st); this.buildSettings(st);
    // credits
    R.append(h(`<div class="screen" id="credits"><div class="top"><button class="btn back" data-back><span>‹ Back</span></button><h2>CREDITS</h2></div><div class="txt">
      <p><b>LS Nights</b> — a rainy-night street racer set in a fictional Los Santos. Built with three.js.</p>
      <p><b>Car model:</b> “(FREE) Porsche 911 Carrera 4S” by Karol Miklas — licensed CC BY-SA 4.0 (sketchfab.com/karolmiklas). Optimised and re-materialed for real-time use; this adaptation is shared under the same licence.</p>
      <p><b>Engine sound:</b> physical waveguide engine model ported from “enginesound” by DasEtwas (MIT licence), extended to a cross-plane V8 with two exhaust banks.</p>
      <p><b>Rendering:</b> three.js (MIT) — bloom, wet-road mirror streaks, volumetric light cones, dynamic reflection probes and a fake ray-traced look made of many small tricks.</p>
      <p><b>Music & sound effects:</b> generated live in Web Audio, no samples.</p>
      <p>Made for the <b>Said Supermarkt</b> crew. Burgers: chicken, no pickles.</p></div></div>`));
    // pause
    const pause = h(`<div class="screen" id="pause"><div class="menu"><div class="logo" style="font-size:calc(var(--u)*8);margin-bottom:calc(var(--u)*3)">PAUSED</div>
      <button class="btn big" data-a="resume"><span>Resume</span></button><button class="btn" data-a="restart"><span>Restart</span></button>
      <button class="btn" data-a="settings"><span>Settings</span></button><button class="btn alt" data-a="quit"><span>Quit race</span></button></div></div>`);
    pause.querySelectorAll('[data-a]').forEach(b => this.click(b, () => {
      const a = b.dataset.a; if (a === 'resume') this.H.onResume(); else if (a === 'restart') this.H.onRestart(); else if (a === 'quit') this.H.onQuit(); else if (a === 'settings') this.show('settings', true);
    }, 'select'));
    R.append(pause);
    // results
    const res = h(`<div class="screen" id="results"><div class="sub">Race result</div><div class="place"></div><div class="sub rt"></div><table></table>
      <div class="btns"><button class="btn big" data-a="next"><span>Next track ›</span></button><button class="btn" data-a="restart"><span>Race again</span></button><button class="btn alt" data-a="menu"><span>Menu</span></button></div></div>`);
    res.querySelectorAll('[data-a]').forEach(b => this.click(b, () => { const a = b.dataset.a; if (a === 'next') this.H.onNext(); else if (a === 'restart') this.H.onRestart(); else this.H.onQuit(); }, 'select'));
    R.append(res);
    // HUD + touch
    const hud = h(`<div class="screen" id="hud">
      <div class="tl"><div class="pos">1<small>/6</small></div><div class="lap">LAP 1/2</div><div class="times"><div>LAP <b class="tlap">0:00.00</b></div><div>BEST <b class="tbest">--:--</b></div><div>TOTAL <b class="ttot">0:00.00</b></div></div></div>
      <div class="board"></div>
      <div class="tr"><canvas id="minimap" width="200" height="200"></canvas><div style="display:flex;flex-direction:column;gap:calc(var(--u)*2)"><div class="icon-btn" data-ctl="pause">II</div><div class="icon-btn" data-ctl="camera">CAM</div></div></div>
      <div class="speedo"><canvas width="320" height="160"></canvas><div class="spd">0</div><div class="unit">KM/H</div><div class="gear">N</div></div>
      <div class="count"></div><div class="msg"></div><div class="fps"></div>
      <div id="touch"><div class="steer-zone"></div>
        <div class="tb left" data-ctl="left"><div class="arrow"></div></div><div class="tb right" data-ctl="right"><div class="arrow"></div></div>
        <div class="tb gas" data-ctl="gas">GAS</div><div class="tb brake" data-ctl="brake">BRAKE</div><div class="tb hand" data-ctl="hand">DRIFT</div>
        <div class="tb nitro" data-ctl="nitro"><i></i><span style="position:relative">N₂O</span></div></div></div>`);
    R.append(hud);
    this.hud = {
      el: hud, pos: $('.pos', hud), lap: $('.lap', hud), tlap: $('.tlap', hud), tbest: $('.tbest', hud), ttot: $('.ttot', hud),
      spd: $('.spd', hud), unit: $('.unit', hud), gear: $('.gear', hud), msg: $('.msg', hud), count: $('.count', hud), fps: $('.fps', hud),
      board: $('.board', hud), mini: $('#minimap', hud), dial: $('.speedo canvas', hud), touch: $('#touch', hud), nitroFill: $('.nitro i', hud),
    };
    // back buttons
    R.querySelectorAll('[data-back]').forEach(b => this.click(b, () => this.back(), 'back'));
    this.refreshTracks(); this.refreshGarage();
  }

  seg(el, key, values) {
    el.innerHTML = '';
    for (const v of values) {
      const b = h(`<button>${v}</button>`); b.classList.toggle('on', this.S.get(key) === v);
      this.click(b, () => { this.S.set(key, v); el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }, 'toggle');
      el.append(b);
    }
  }

  buildSettings(st) {
    const tabs = $('.tabs', st), rows = $('.rows', st);
    const S = this.S;
    const groups = {
      Graphics: [
        ['quality', 'Quality', 'seg', ['auto', 'low', 'medium', 'high', 'ultra'], 'Auto picks a preset for your GPU'],
        ['resScale', 'Resolution', 'range', [0.5, 1, 0.05], 'Render scale'],
        ['dynamicRes', 'Dynamic resolution', 'tog', null, 'Keeps the frame rate smooth'],
        ['fpsCap', 'Frame rate', 'seg', [30, 60], ''],
        ['bloom', 'Bloom', 'tog'], ['motionBlur', 'Speed blur', 'tog'], ['lensDrops', 'Rain on lens', 'tog'],
        ['rain', 'Weather', 'seg', ['light', 'heavy', 'storm'], 'Storm = lightning + downpour'],
        ['showFps', 'Show FPS', 'tog'],
      ],
      Audio: [
        ['masterVol', 'Master', 'range', [0, 1, 0.05]], ['musicVol', 'Music', 'range', [0, 1, 0.05]],
        ['engineVol', 'Engine', 'range', [0, 1, 0.05]], ['sfxVol', 'Effects', 'range', [0, 1, 0.05]],
      ],
      Controls: [
        ['steering', 'Steering', 'seg', ['buttons', 'tilt', 'slider'], 'Tilt = turn the phone like a wheel'],
        ['steerSens', 'Button steering', 'range', [0.5, 1, 0.05], 'Lower = gentler'],
        ['tiltSens', 'Tilt sensitivity', 'range', [0.5, 2, 0.05]],
        ['autoGas', 'Auto accelerate', 'tog', null, 'Gas is always on, tap brake to slow'],
        ['vibration', 'Vibration', 'tog'],
      ],
      Gameplay: [
        ['assist', 'Drift & stability assist', 'tog', null, 'Counter-steers for you and catches spins'],
        ['units', 'Speed units', 'seg', ['kmh', 'mph']],
        ['camera', 'Default camera', 'seg', ['chase', 'near', 'hood', 'bumper']],
      ],
    };
    const render = (g) => {
      tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.textContent === g));
      rows.innerHTML = '';
      for (const [key, name, type, arg, hint] of groups[g]) {
        const row = h(`<div class="row"><div class="name">${name}${hint ? `<small>${hint}</small>` : ''}</div><div class="ctl"></div></div>`);
        const ctl = $('.ctl', row);
        if (type === 'tog') {
          const b = h(`<button class="tog"></button>`); b.classList.toggle('on', !!S.get(key));
          this.click(b, () => { S.set(key, !S.get(key)); b.classList.toggle('on', !!S.get(key)); }, 'toggle'); ctl.append(b);
        } else if (type === 'seg') { const sg = h(`<span class="seg"></span>`); this.seg(sg, key, arg); ctl.append(sg); }
        else if (type === 'range') {
          const [mn, mx, stp] = arg; const r = h(`<input type="range" min="${mn}" max="${mx}" step="${stp}" value="${S.get(key)}">`);
          const v = h(`<span class="val"></span>`); const show = () => { v.textContent = Math.round(S.get(key) * 100) + '%'; }; show();
          r.addEventListener('input', () => { S.set(key, +r.value); show(); });
          ctl.style.display = 'flex'; ctl.style.alignItems = 'center'; ctl.style.gap = '10px'; ctl.append(r, v);
        }
        rows.append(row);
      }
      if (g === 'Gameplay') {
        const row = h(`<div class="row"><div class="name">Reset all settings</div><div class="ctl"><button class="btn alt back"><span>Reset</span></button></div></div>`);
        this.click($('button', row), () => { S.reset(); render(g); this.refreshTracks(); this.refreshGarage(); }, 'back'); rows.append(row);
      }
    };
    for (const g of Object.keys(groups)) { const b = h(`<button>${g}</button>`); this.click(b, () => render(g), 'toggle'); tabs.append(b); }
    render('Graphics');
  }

  refreshTracks() {
    const bests = loadBests();
    this.root.querySelectorAll('#tracks .card').forEach(c => {
      const t = TRACKS.find(x => x.id === c.dataset.id); c.classList.toggle('sel', t.id === this.selTrack);
      const b = bests[t.id] || {};
      $('.best', c).textContent = b.lap ? 'BEST LAP ' + formatTime(b.lap) : 'NO TIME SET';
      if (this.trackInfo && this.trackInfo[t.id]) { $('.len', c).textContent = (this.trackInfo[t.id].L / 1000).toFixed(2) + ' KM'; }
    });
  }
  /** draw small track maps into the cards (needs Track objects) */
  setTrackInfo(info) {
    this.trackInfo = info;
    this.root.querySelectorAll('#tracks .card').forEach(c => {
      const T = info[c.dataset.id]; if (!T) return; const cv = $('canvas', c); this.drawMap(cv, T, null, 8);
    });
    this.refreshTracks();
  }
  refreshGarage() {
    const id = this.S.get('carColor'); const c = CAR_COLORS.find(x => x.id === id) || CAR_COLORS[0];
    this.root.querySelectorAll('#garage .sw').forEach(s => s.classList.toggle('sel', s.dataset.id === id));
    const n = $('#garage .colname', this.root); if (n) n.textContent = c.name.toUpperCase();
    const m = $('#maincolor', this.root); if (m) m.textContent = c.name;
  }

  show(id, push = false) {
    if (push && this.screen) this.stack.push(this.screen); else if (!push) this.stack = [];
    this.root.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
    this.screen = id;
    if (id === 'tracks') this.refreshTracks();
    this.H.onScreen?.(id);
  }
  back() {
    if (this.stack.length) { const prev = this.stack.pop(); this.root.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === prev)); this.screen = prev; this.H.onScreen?.(prev); return true; }
    if (['tracks', 'garage', 'settings', 'credits'].includes(this.screen)) { this.show('main'); return true; }
    return false;
  }

  // ---------- HUD ----------
  setTouch(on) {
    const t = this.hud.touch; t.classList.toggle('on', on);
    const m = this.S.get('steering'); t.classList.toggle('slider', m === 'slider'); t.classList.toggle('tilt', m === 'tilt');
  }
  countdown(n) {
    const c = this.hud.count; c.textContent = n; c.style.color = n === 'GO!' ? '#38f2ff' : '#fff';
    c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
  }
  message(text, dur = 2, color = '#fff') { const m = this.hud.msg; m.textContent = text; m.style.color = color; m.classList.add('on'); this.msgT = dur; }
  set(el, key, val) { if (this.hudCache[key] !== val) { this.hudCache[key] = val; el.textContent = val; } }
  updateHUD(dt, d) {
    const H = this.hud;
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) H.msg.classList.remove('on'); }
    if (d.wrongWay) { H.msg.textContent = 'WRONG WAY'; H.msg.style.color = '#ff2a6d'; H.msg.classList.add('on'); this.msgT = 0.2; }
    const posKey = d.place + '/' + d.cars;
    if (this.hudCache.pos !== posKey) { this.hudCache.pos = posKey; H.pos.innerHTML = `${d.place}<small>${ordinal(d.place).replace(/^\d+/, '').toUpperCase()} / ${d.cars}</small>`; }
    this.set(H.lap, 'lap', `LAP ${Math.max(1, Math.min(d.lap, d.laps))}/${d.laps}`);
    this.set(H.tlap, 'tlap', formatTime(d.lapTime));
    this.set(H.tbest, 'tbest', d.best < Infinity ? formatTime(d.best) : '--:--');
    this.set(H.ttot, 'ttot', formatTime(d.total));
    const mph = this.S.get('units') === 'mph';
    this.set(H.spd, 'spd', String(Math.round(d.speed * (mph ? 2.237 : 3.6))));
    this.set(H.unit, 'unit', mph ? 'MPH' : 'KM/H');
    this.set(H.gear, 'gear', d.gear);
    this.set(H.fps, 'fps', d.fps ? `${d.fps} FPS · ${d.res}` : '');
    H.nitroFill.style.height = Math.round(d.nitro * 100) + '%';
    // rpm dial
    const cv = H.dial, g = cv.getContext('2d'); const W = cv.width, Hh = cv.height;
    g.clearRect(0, 0, W, Hh);
    const cx = W / 2, cy = Hh - 8, r = Hh - 22; const a0 = Math.PI * 1.05, a1 = Math.PI * 1.95;
    g.lineWidth = 10; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke();
    const f = Math.min(1, d.rpm / 8000); const red = 7000 / 8000;
    const grad = g.createLinearGradient(0, 0, W, 0); grad.addColorStop(0, '#38f2ff'); grad.addColorStop(0.75, '#a45bff'); grad.addColorStop(1, '#ff2a6d');
    g.strokeStyle = grad; g.beginPath(); g.arc(cx, cy, r, a0, a0 + (a1 - a0) * f); g.stroke();
    g.strokeStyle = 'rgba(255,42,109,0.7)'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, r + 9, a0 + (a1 - a0) * red, a1); g.stroke();
    if (d.nitroOn) { g.strokeStyle = 'rgba(56,242,255,0.9)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r - 12, a0, a0 + (a1 - a0) * d.nitro); g.stroke(); }
    // leaderboard (top 4 + me)
    if (d.board) {
      const html = d.board.map(b => `<div class="${b.me ? 'me' : ''}">${b.place}. ${b.name}</div>`).join('');
      if (this.hudCache.board !== html) { this.hudCache.board = html; H.board.innerHTML = html; }
    }
  }
  drawMap(cv, T, cars, pad = 10, playerIndex = -1) {
    const g = cv.getContext('2d'); const W = cv.width, Hh = cv.height;
    if (!T._map || T._mapW !== W || T._mapH !== Hh) {
      const b = T.bounds; const sx = (W - pad * 2) / (b.maxX - b.minX), sz = (Hh - pad * 2) / (b.maxZ - b.minZ); const s = Math.min(sx, sz);
      T._map = { s, ox: W / 2 - (b.minX + b.maxX) / 2 * s, oz: Hh / 2 + (b.minZ + b.maxZ) / 2 * s }; T._mapW = W; T._mapH = Hh;
      const off = document.createElement('canvas'); off.width = W; off.height = Hh; const o = off.getContext('2d');
      const P = (i) => [T._map.ox + T.px[i] * T._map.s * -1 + (b.minX + b.maxX) * T._map.s, T._map.oz - T.pz[i] * T._map.s];
      o.lineJoin = 'round'; o.lineCap = 'round';
      for (const [w, c] of [[9, 'rgba(0,0,0,0.55)'], [5, 'rgba(255,255,255,0.85)']]) {
        o.lineWidth = w; o.strokeStyle = c; o.beginPath();
        for (let i = 0; i <= T.N; i += 3) { const [x, y] = P(i % T.N); if (i === 0) o.moveTo(x, y); else o.lineTo(x, y); }
        o.closePath(); o.stroke();
      }
      const [sx0, sy0] = P(0); o.fillStyle = '#ff2a6d'; o.fillRect(sx0 - 4, sy0 - 4, 8, 8);
      T._mapImg = off; T._P = P;
    }
    g.clearRect(0, 0, W, Hh); g.drawImage(T._mapImg, 0, 0);
    if (cars) {
      cars.forEach((c, i) => {
        if (i === playerIndex) return;
        const [x, y] = T._P2 ? T._P2(c.x, c.z) : this.mapPt(T, c.x, c.z); g.fillStyle = c.color || '#ffb000'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
      });
      if (playerIndex >= 0) { const c = cars[playerIndex]; const [x, y] = this.mapPt(T, c.x, c.z); g.fillStyle = '#38f2ff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.stroke(); }
    }
  }
  mapPt(T, x, z) { const b = T.bounds; return [T._map.ox - x * T._map.s + (b.minX + b.maxX) * T._map.s, T._map.oz - z * T._map.s]; }

  showResults(rows, place, playerTime, newBest) {
    const R = $('#results', this.root);
    $('.place', R).textContent = ordinal(place).toUpperCase();
    $('.place', R).style.color = place === 1 ? '#ffb000' : place <= 3 ? '#fff' : '#8d93b8';
    $('.rt', R).textContent = `TIME ${formatTime(playerTime)}${newBest ? '  ·  NEW RECORD' : ''}`;
    $('table', R).innerHTML = rows.map(r => `<tr class="${r.me ? 'me' : ''}"><td>${r.place}</td><td>${r.name}</td><td>${r.time}</td><td>${r.best}</td></tr>`).join('');
    this.show('results');
  }
}
