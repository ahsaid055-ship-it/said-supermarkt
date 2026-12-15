// LS Nights — game orchestrator: boot, menus, race flow and the per-frame update of
// physics, visuals, effects, audio and HUD.
import * as THREE from 'three';
import { TRACKS } from './tracks.js';
import { Track } from './track.js';
import { World } from './world/world.js';
import { FX, ReflectionProbe } from './fx.js';
import { Settings, QUALITY, CAR_COLORS, detectQuality, saveBest } from './settings.js';
import { loadCarAssets, CarVisual, emitCarLights, HUBS } from './car-model.js';
import { Streaks, Pools, Glows, syncFog } from './world/lights.js';
import { Rain, Splashes, Particles, SkidMarks } from './rain.js';
import { Race } from './race.js';
import { CameraRig, CAM_MODES } from './camera.js';
import { Input } from './input.js';
import { AudioSys } from './audio/audio.js';
import { UI } from './ui.js';
import { clamp, isTouch, vibrate, formatTime } from './util.js';
import { makeGlowTexture } from './textures.js';

const bootEl = () => document.getElementById('boot');
const bootMsg = (t, f) => {
  const m = document.getElementById('bootmsg'), b = document.getElementById('bootbar');
  if (m) m.textContent = t; if (b && f !== undefined) b.style.width = Math.round(f * 100) + '%';
};
const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const RACE_STATES = new Set(['intro', 'race', 'finished', 'results']);
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

class Game {
  constructor() {
    this.S = new Settings();
    const canvas = document.getElementById('gl');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.detected = detectQuality(this.renderer);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 3600);
    this.audio = new AudioSys(this.S);
    this.input = new Input(this.S);
    this.tracks = {}; for (const d of TRACKS) this.tracks[d.id] = new Track(d);
    this.state = 'boot'; this.frameN = 0; this.time = 0; this.hit = 0; this.dynScale = 1;
    this.ftAcc = 0; this.ftN = 0; this.fpsShow = 0; this.lastShift = 0; this.vis = []; this.aiVis = []; this.aiAudio = [];
    this.ui = new UI(document.getElementById('ui'), this.S, this.audio, {
      onTitleTap: () => this.titleTap(),
      onSelectTrack: (id) => this.previewTrack(id),
      onStartRace: (id) => this.startRace(id),
      onColor: (id) => this.applyColor(id),
      onResume: () => this.resume(),
      onRestart: () => this.startRace(this.trackId),
      onQuit: () => this.toMenu(),
      onNext: () => { const i = TRACKS.findIndex(t => t.id === this.trackId); this.startRace(TRACKS[(i + 1) % TRACKS.length].id); },
      onExit: () => { try { window.AndroidBridge?.exit(); } catch (e) { /* not in the app */ } },
    });
    this.ui.setTrackInfo(this.tracks);
    this.input.bindTouch(this.ui.hud.el);
    this.input.on('pause', () => { if (this.state === 'race' || this.state === 'intro') this.pause(); else if (this.state === 'paused' && this.ui.screen === 'pause') this.resume(); });
    this.input.on('camera', () => { if (RACE_STATES.has(this.state)) { this.rig.next(); this.S.set('camera', CAM_MODES[this.rig.mode]); } });
    this.input.on('reset', () => { if (this.state === 'race' && this.race && !this.race.playerInfo.finished) this.race.respawn(this.race.playerIndex); });
    this.S.onChange((k) => this.onSetting(k));
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.onHide(); else this.onShow(); });
    // hooks called by the Android wrapper
    window.__onAndroidBack = () => this.androidBack();
    window.__onAndroidPause = () => { this.onHide(); return 'ok'; };
    window.__onAndroidResume = () => { this.onShow(); return 'ok'; };
  }

  quality() {
    const name = this.S.get('quality') === 'auto' ? this.detected.quality : this.S.get('quality');
    const q = { ...QUALITY[name], name };
    q.bloom = q.bloom && this.S.get('bloom');
    return q;
  }

  async boot() {
    bootMsg('Loading car', 0.08); await frame();
    let got = 0;
    this.assets = await loadCarAssets('assets/', (e) => { if (e.total) { got = Math.max(got, e.loaded / e.total); bootMsg('Loading car', 0.08 + 0.4 * got); } });
    this.q = this.quality();
    this.glowTex = makeGlowTexture(128);
    // dynamic light systems shared by all cars: head/tail glows, wet-road streaks, headlight pools
    this.carLights = { glows: new Glows(260, this.glowTex, true), streaks: new Streaks(140, true), pools: new Pools(40, true) };
    for (const sys of Object.values(this.carLights)) this.scene.add(sys.mesh);
    // weather + particles
    this.rain = new Rain(this.q.rain); this.scene.add(this.rain.mesh);
    this.splashes = new Splashes(Math.max(60, this.q.splashes)); this.scene.add(this.splashes.mesh);
    this.spray = new Particles(Math.max(160, this.q.spray), { texture: this.glowTex }); this.scene.add(this.spray.mesh);
    this.sparks = new Particles(320, { additive: true, texture: this.glowTex, stretch: 0.045 }); this.scene.add(this.sparks.mesh);
    this.skids = new SkidMarks(1400); this.scene.add(this.skids.mesh);
    this.fx = new FX(this.renderer, this.scene, this.camera, this.q);
    this.rig = new CameraRig(this.camera, null);
    this.rig.setMode(Math.max(0, CAM_MODES.indexOf(this.S.get('camera'))));
    this.resize();
    bootMsg('Building Los Santos', 0.55); await frame();
    await this.loadTrack(this.S.get('lastTrack') || 'downtown');
    bootMsg('Warming up shaders', 0.85); await frame();
    this.setupMenuScene();
    // compile the AI car materials too, so the first race doesn't hitch
    const tmp = new CarVisual(this.assets, { detail: 'lo' }); tmp.root.position.copy(this.playerVis.root.position); this.scene.add(tmp.root);
    this.updateMenu(0.016);
    this.renderer.compile(this.scene, this.camera);
    this.fx.render(0.016, {});
    tmp.dispose();
    this.state = 'title'; this.ui.show('title');
    bootEl().classList.add('hide');
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  async loadTrack(id) {
    if (this.world && this.trackId === id) return;
    if (this.world) { this.world.dispose(); this.world = null; }
    this.trackId = id; this.track = this.tracks[id];
    this.world = new World(this.renderer, this.track, this.q, this.S.get('rain'));
    this.world.attach(this.scene);
    this.world.onThunder = (delay, s) => this.audio.thunder(delay, s);
    this.syncAllFog();
    this.rig.track = this.track;
    this.skids.clear(); this.spray.clear(); this.sparks.clear();
    // dynamic reflections on the player's car (high / ultra)
    if (this.q.reflections === 'dynamic') { if (!this.probe) this.probe = new ReflectionProbe(this.renderer, this.scene, this.q.name === 'ultra' ? 192 : 128); }
    else if (this.probe) { this.probe.dispose(); this.probe = null; }
    this.makePlayerVisual();
  }

  syncAllFog() {
    const fog = this.scene.fog; if (!fog) return;
    for (const sys of Object.values(this.carLights)) syncFog(sys.uniforms, fog);
    for (const o of [this.rain, this.splashes, this.spray, this.sparks]) if (o?.uniforms?.fogColor) syncFog(o.uniforms, fog);
  }

  makePlayerVisual() {
    if (this.playerVis) this.playerVis.dispose();
    const col = CAR_COLORS.find(c => c.id === this.S.get('carColor')) || CAR_COLORS[0];
    this.playerVis = new CarVisual(this.assets, { detail: 'hi', color: col.hex, metal: col.metal, rough: col.rough, envMap: this.probe ? this.probe.texture : null, plate: 'S GO 4090' });
    this.scene.add(this.playerVis.root);
    this.headlight = null;
    if (this.q.name !== 'low') {
      // one real light: the player's headlights, so the road, barriers and cars ahead light up
      const sp = new THREE.SpotLight(0xf2f5ff, 55, 110, 0.44, 0.6, 1.2);
      sp.position.set(0, 0.72, 2.0); sp.target.position.set(0, -0.4, 24);
      sp.layers.enable(1);
      this.playerVis.root.add(sp, sp.target); this.headlight = sp;
    }
    if (this.race) this.vis[this.race.playerIndex] = this.playerVis;
  }

  applyColor(id) { const c = CAR_COLORS.find(x => x.id === id); if (c && this.playerVis) this.playerVis.setColor(c.hex, c.metal, c.rough); }

  setupMenuScene() {
    this.clearRace();
    const t = this.track; const p = t.pointAt(t.L - 16, 0);
    this.menuCar = { x: p.x, y: p.y, z: p.z, yaw: p.heading };
    const v = this.playerVis;
    v.root.position.set(p.x, p.y, p.z); v.root.rotation.set(0, p.heading, 0, 'YXZ');
    v.pose(0.3, [0, 0, 0, 0]); v.setBrake(0); v.root.visible = true; v.root.updateMatrixWorld(true);
    this.world.gantry.lights.forEach(l => l.material.color.setRGB(0.13, 0, 0));
  }

  clearRace() {
    for (const v of this.aiVis) v.dispose();
    this.aiVis = []; this.vis = []; this.race = null; this.audio.stopAI();
    this.skids.clear(); this.spray.clear(); this.sparks.clear();
  }

  async titleTap() {
    if (this.state !== 'title') return;
    this.state = 'menu';
    this.ui.show('main');
    await this.audio.init();
    this.audio.applyVolumes();
    this.audio.music.play('menu');
  }

  async showBuilding(id) {
    bootEl().classList.remove('hide'); bootMsg('Building ' + TRACKS.find(t => t.id === id).name, 0.5);
    await frame(); await frame();
    await this.loadTrack(id);
    bootEl().classList.add('hide');
  }

  async previewTrack(id) {
    if (id === this.trackId || this.busy) return;
    this.busy = true;
    await this.showBuilding(id); this.setupMenuScene();
    this.busy = false;
  }

  async startRace(id) {
    if (this.busy) return; this.busy = true;
    if (id !== this.trackId) await this.showBuilding(id);
    this.busy = false;
    this.S.set('lastTrack', id); this.ui.selTrack = id;
    this.clearRace();
    const S = this.S;
    const race = this.race = new Race(this.track, { laps: S.get('laps'), opponents: S.get('opponents'), difficulty: S.get('difficulty') });
    // AI cars in distinct paint colours
    const pcol = S.get('carColor');
    const cols = CAR_COLORS.filter(c => c.id !== pcol).sort(() => Math.random() - 0.5);
    let ai = 0;
    race.cars.forEach((c, k) => {
      if (k === race.playerIndex) { this.vis.push(this.playerVis); c.color = '#38f2ff'; return; }
      const col = cols[ai++ % cols.length];
      const plate = String.fromCharCode(65 + (Math.random() * 26 | 0), 65 + (Math.random() * 26 | 0)) + ' ' + (1000 + Math.floor(Math.random() * 9000));
      const v = new CarVisual(this.assets, { detail: 'lo', color: col.hex, metal: col.metal, rough: col.rough, plate });
      this.scene.add(v.root); this.vis.push(v); this.aiVis.push(v); c.color = col.hex;
    });
    this.world.gantry.lights.forEach(l => l.material.color.setRGB(0.13, 0, 0));
    this.state = 'intro'; this.introT = 2.4; this.finishT = 0; this.hit = 0; this.lastShift = 0;
    this.rig.setMode(Math.max(0, CAM_MODES.indexOf(S.get('camera'))));
    this.rig.startIntro(2.4);
    this.ui.show('hud'); this.ui.hudCache = {}; this.ui.setTouch(isTouch());
    this.ui.hud.count.classList.remove('pop'); this.ui.hud.msg.classList.remove('on'); this.ui.msgT = 0;
    this.input.calibrate();
    await this.audio.resume();
    if (this.audio.ready) { this.audio.music.play(this.trackId); this.audio.music.setVolume(1); this.audio.music.intensity = 0.5; }
    this.syncVisuals();
  }

  pause() {
    if (!(this.state === 'race' || this.state === 'intro')) return;
    this.prevState = this.state; this.state = 'paused'; this.ui.show('pause');
    this.audio.stopAI(); if (this.audio.ready) this.audio.music.setVolume(0.4);
  }
  resume() {
    if (this.state !== 'paused') return;
    this.state = this.prevState || 'race'; this.ui.show('hud'); this.ui.hudCache = {}; this.ui.setTouch(isTouch());
    if (this.audio.ready) this.audio.music.setVolume(1);
    this.input.calibrate(); this.last = performance.now();
  }
  toMenu() {
    this.clearRace(); this.state = 'menu'; this.setupMenuScene();
    this.ui.show('main');
    if (this.audio.ready) { this.audio.music.play('menu'); this.audio.music.setVolume(1); }
  }
  onHide() { if (this.state === 'race' || this.state === 'intro') this.pause(); this.hidden = true; this.audio.suspend(); }
  onShow() { this.hidden = false; this.last = performance.now(); if (this.state !== 'title' && this.state !== 'boot') this.audio.resume(); }
  androidBack() {
    if (this.state === 'race' || this.state === 'intro') { this.pause(); return 'handled'; }
    if (this.state === 'paused') { if (this.ui.screen !== 'pause') this.ui.back(); else this.resume(); return 'handled'; }
    if (this.state === 'results' || this.state === 'finished') { this.toMenu(); return 'handled'; }
    if (this.ui.back()) return 'handled';
    return 'exit';
  }

  onSetting(k) {
    const all = k === '*';
    if (all || ['masterVol', 'musicVol', 'engineVol', 'sfxVol'].includes(k)) this.audio.applyVolumes();
    if (all || ['quality', 'bloom', 'resScale'].includes(k)) {
      const q = this.quality(); const rebuild = q.name !== this.q.name;
      this.q = q; this.fx.setQuality(q); this.resize();
      if (rebuild && this.world) {
        const id = this.trackId; this.world.dispose(); this.world = null;
        this.loadTrack(id).then(() => { if (!this.race) this.setupMenuScene(); });
      }
    }
    if ((all || k === 'rain') && this.world) { this.world.setRain(this.S.get('rain')); this.syncAllFog(); }
    if (all || k === 'steering') this.ui.setTouch(isTouch() && RACE_STATES.has(this.prevState || this.state));
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.fx) {
      this.fx.scale = this.dynScale;
      this.fx.setBasePixelRatio(Math.min(devicePixelRatio || 1, this.q.maxPixelRatio) * this.S.get('resScale'));
      this.fx.resize(w, h);
    }
  }

  // ------------------------------------------------------------------ frame loop
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    if (this.hidden) return;
    let dt = (now - this.last) / 1000;
    const cap = this.S.get('fpsCap');
    if (cap === 30 && dt < 1 / 30 - 0.004) return;
    this.last = now; dt = Math.min(Math.max(dt, 0), 0.05); this.time += dt; this.frameN++;
    this.dynamicRes(dt, cap);
    if (RACE_STATES.has(this.state)) this.updateRace(dt);
    else if (this.state === 'paused') this.updatePaused(dt);
    else this.updateMenu(dt);
    this.render(dt);
  }

  dynamicRes(dt, cap) {
    this.ftAcc += dt; this.ftN++;
    if (this.ftAcc < 1.5) return;
    const avg = this.ftAcc / this.ftN; const target = 1 / (cap === 30 ? 30 : 60);
    this.fpsShow = Math.round(1 / avg); this.ftAcc = 0; this.ftN = 0;
    let s = this.dynScale;
    if (this.S.get('dynamicRes')) {
      if (avg > target * 1.18) s = Math.max(0.55, s - 0.08); else if (avg < target * 1.04) s = Math.min(1, s + 0.04);
    } else s = 1;
    if (s !== this.dynScale) { this.dynScale = s; this.resize(); }
  }

  updateMenu(dt) {
    const c = this.menuCar; if (!c) return;
    const scr = this.ui.screen;
    _v1.set(c.x, c.y, c.z);
    this.rig.orbit(dt, _v1, scr === 'garage' ? 5.0 : 6.6, scr === 'garage' ? 1.0 : 1.55, scr === 'title' ? 0.07 : 0.11);
    const L = this.carLights; L.glows.count = L.streaks.count = L.pools.count = 0;
    emitCarLights(this.playerVis, L, c.y, { cam: this.camera.position, beamI: 0.65 });
    this.commitLights();
    this.audio.update({ engineOn: this.state === 'menu', rpm: 900 + Math.sin(this.time * 1.7) * 25, load: 0.04, speed: 0, menu: true, rain: this.S.get('rain') });
    _v1.y += 0.9; this.probeUpdate(_v1);
  }

  updatePaused() {
    this.audio.update({ engineOn: false, speed: 0, menu: true, rain: this.S.get('rain') });
  }

  updateRace(dt) {
    const race = this.race, S = this.S;
    const inp = this.state === 'results' || this.state === 'finished' ? { steer: 0, throttle: 0, brake: 0, handbrake: 0, nitro: 0 } : this.input.update();
    if (this.state === 'intro') {
      this.introT -= dt;
      if (this.introT <= 0) { this.state = 'race'; race.startCountdown(); }
    }
    race.update(dt, inp, S.get('assist') ? 0.65 : 0);
    const P = race.player;
    this.raceEvents(dt);
    this.syncVisuals();
    this.effects(dt);
    this.rig.update(dt, P, { nitro: P.nitroOn ? 1 : 0 });
    _v1.set(P.x, P.y + 0.9, P.z); this.probeUpdate(_v1);
    // audio
    if (this.audio.ready) {
      if (P.shifts !== this.lastShift) { this.lastShift = P.shifts; this.audio.shiftClick(); }
      this.audio.update({
        engineOn: true, rpm: P.rpm, load: P.engineLoad, limiter: P.limiter, shift: P.shiftT > 0, overrun: P.overrun, speed: P.speed,
        skid: Math.max(P.skid, P.wheelspin || 0), scrape: P.scrape > 0, nitro: P.nitroOn, onShoulder: P.onShoulder, rain: S.get('rain'), hood: this.rig.mode >= 2,
      });
      const A = this.aiAudio; A.length = 0;
      race.cars.forEach((c, k) => { if (k !== race.playerIndex) A.push({ x: c.x, y: c.y, z: c.z, vx: c.vx, vz: c.vz, rpm: c.rpm, load: c.engineLoad }); });
      this.camera.getWorldDirection(_v2);
      this.audio.updateAI(A, { pos: this.camera.position, fwd: _v2, vel: this.rig.vel });
    }
    // HUD
    if (this.state !== 'results') this.updateHUD(dt);
    this.hit = Math.max(0, this.hit - dt * 2.5);
  }

  raceEvents(dt) {
    const race = this.race, P = race.player, S = this.S;
    for (const e of race.events) {
      if (e.type === 'count') {
        this.ui.countdown(e.n); this.audio.beep(660, 0.18);
        const lit = e.n === 3 ? 2 : e.n === 2 ? 4 : 5;
        this.world.gantry.lights.forEach((l, i) => l.material.color.setRGB(i < lit ? 5 : 0.13, 0.03, 0.02));
      } else if (e.type === 'go') {
        this.ui.countdown('GO!'); this.audio.beep(1320, 0.5, 0.4); if (S.get('vibration')) vibrate(70);
        this.world.gantry.lights.forEach(l => l.material.color.setRGB(0.1, 5, 0.6));
        if (this.audio.ready) this.audio.music.intensity = 1;
      } else if (e.type === 'lap') {
        if (e.best && e.lap > 1) { this.ui.message('BEST LAP  ' + formatTime(e.time), 2.4, '#38f2ff'); this.audio.chime('best'); }
        else { this.ui.message('LAP  ' + formatTime(e.time), 2, '#ffffff'); this.audio.chime('lap'); }
      } else if (e.type === 'final') {
        setTimeout(() => { if (this.race === race && this.state === 'race') { this.ui.message('FINAL LAP', 2.2, '#ffb000'); this.audio.chime('final'); } }, 2100);
        if (this.audio.ready) this.audio.music.intensity = 1.25;
      } else if (e.type === 'finish') {
        this.state = 'finished'; this.finishT = 0;
        const pl = race.playerInfo.place;
        this.ui.message(pl === 1 ? 'YOU WIN!' : 'FINISHED ' + pl + (['ST', 'ND', 'RD'][pl - 1] || 'TH'), 3.6, pl === 1 ? '#ffb000' : '#ffffff');
        this.audio.chime(pl <= 3 ? 'finish' : 'lose'); if (S.get('vibration')) vibrate(140);
        this.ui.setTouch(false);
      }
    }
    for (const e of P.events) {
      if (e.type === 'impact') {
        this.rig.shake(Math.min(1, e.power / 10)); this.audio.impact(e.power, 0); this.hit = Math.min(1, this.hit + e.power / 14);
        if (S.get('vibration')) vibrate(Math.min(120, 20 + e.power * 6));
        this.burstSparks(P, 14 + e.power * 2, e.side || 1);
      } else if (e.type === 'bump') {
        this.rig.shake(Math.min(0.5, e.power / 12)); this.audio.impact(e.power * 0.6, 0); if (S.get('vibration')) vibrate(25);
      } else if (e.type === 'respawn') {
        this.ui.message('RESET', 1, '#ffffff'); this.audio.whoosh(0, 0.5, 0.5); this.skids.last.clear();
      }
    }
    for (const c of race.cars) c.events.length = 0;
    if (this.state === 'finished') {
      this.finishT += dt;
      if (this.finishT > 3.8) this.showResults();
    }
  }

  updateHUD(dt) {
    const race = this.race, P = race.player, I = race.playerInfo;
    const board = [];
    for (let i = 0; i < Math.min(4, race.order.length); i++) { const k = race.order[i]; board.push({ place: i + 1, name: race.info[k].name, me: k === race.playerIndex }); }
    if (I.place > 4) board.push({ place: I.place, name: 'YOU', me: true });
    const live = race.state === 'racing' || race.state === 'finished';
    this.ui.updateHUD(dt, {
      place: I.place, cars: race.cars.length, lap: Math.max(1, I.lap), laps: race.laps,
      lapTime: live ? (I.finished ? (I.lapTimes[I.lapTimes.length - 1] || 0) : race.t - I.lapStart) : 0,
      best: I.best, total: I.finished ? I.finishTime : race.t, speed: P.speed, gear: P.reversing ? 'R' : String(P.gear),
      rpm: P.rpm, nitro: P.nitro, nitroOn: P.nitroOn, wrongWay: race.wrongWay && this.state === 'race',
      fps: this.S.get('showFps') ? this.fpsShow : 0, res: Math.round(this.renderer.getPixelRatio() * 100) + '%', board,
    });
    if (this.frameN % 2 === 0) this.ui.drawMap(this.ui.hud.mini, this.track, race.cars, 10, race.playerIndex);
  }

  syncVisuals() {
    const race = this.race; if (!race) return;
    const cam = this.camera.position;
    race.cars.forEach((c, k) => {
      const v = this.vis[k]; if (!v) return;
      v.root.position.set(c.x, c.y, c.z);
      v.root.rotation.set(c.pitchRoad, c.yaw, c.rollRoad, 'YXZ');
      v.pose(c.delta, c.spin, c.roll, c.pitch, c.susp);
      v.setBrake(c.brakeIn > 0.1 || (c.hand && c.speed > 2) ? 1 : 0);
      const dc = Math.hypot(c.x - cam.x, c.z - cam.z);
      v.root.visible = dc < 280 && (k === race.playerIndex || dc > 2.7 || Math.abs(c.y + 0.7 - cam.y) > 1.6);   // never render a rival around the camera
      v.root.updateMatrixWorld(true);
    });
    this.emitLights();
  }

  emitLights() {
    const L = this.carLights; L.glows.count = L.streaks.count = L.pools.count = 0;
    const race = this.race; const cam = this.camera.position;
    if (race) race.cars.forEach((c, k) => {
      const v = this.vis[k]; if (!v || !v.root.visible) return;
      const d = Math.hypot(c.x - cam.x, c.z - cam.z);
      emitCarLights(v, L, c.y, { cam, streaks: d < 170, beam: d < 130, beamI: k === race.playerIndex ? 0.55 : 0.32, noHead: k === race.playerIndex && this.rig.mode >= 2 });
    });
    this.commitLights();
  }
  commitLights() { const L = this.carLights; L.glows.commit(L.glows.count); L.streaks.commit(L.streaks.count); L.pools.commit(L.pools.count); }

  effects(dt) {
    const race = this.race, cam = this.camera.position, q = this.q;
    race.cars.forEach((c, k) => {
      const d = Math.hypot(c.x - cam.x, c.z - cam.z); if (d > 80) return;
      const me = k === race.playerIndex, near = me || d < 35;
      const s = Math.sin(c.yaw), co = Math.cos(c.yaw);
      const vl = Math.hypot(c.vx, c.vz) || 1, dX = c.vx / vl, dZ = c.vz / vl;
      const sk = Math.max(c.skid, c.wheelspin || 0);
      for (let w = 2; w < 4; w++) {
        const h = HUBS[w === 2 ? 'RL' : 'RR'];
        const wx = c.x + h[0] * co + (h[2] - 0.3) * s, wz = c.z - h[0] * s + (h[2] - 0.3) * co;
        // wet road spray thrown up by the tyres (lit red by the tail lights)
        const rate = Math.max(0, c.speed - 8) * (me ? 0.7 : 0.3) * (q.spray / 420);
        c._spray = (c._spray || 0) + rate * dt;
        while (c._spray > 1) {
          c._spray -= 1;
          const red = c.brakeIn > 0.1 ? 0.22 : 0.06;
          this.spray.emit(wx + (Math.random() - 0.5) * 0.35, c.y + 0.12, wz + (Math.random() - 0.5) * 0.35,
            c.vx * 0.6 + (Math.random() - 0.5) * 2.4, 0.6 + Math.random() * 1.4, c.vz * 0.6 + (Math.random() - 0.5) * 2.4,
            0.25, 1.5 + Math.random() * 0.9, 0.4 + Math.random() * 0.35, 0.13 + red, 0.13, 0.15, 0.05 + Math.min(0.05, c.speed * 0.0008), 2.4, 0.6);
        }
        // tyre smoke / steam while sliding + skid marks
        if (sk > 0.3 && c.speed > 3) {
          if (Math.random() < sk * (me ? 1.0 : 0.4)) this.spray.emit(wx, c.y + 0.25, wz, c.vx * 0.3 + (Math.random() - 0.5) * 2, 0.5 + Math.random(), c.vz * 0.3 + (Math.random() - 0.5) * 2,
            0.5, 2.6, 0.9 + Math.random() * 0.6, 0.3, 0.31, 0.34, 0.09 * sk, 1.4, 0);
          if (near) this.skids.add(k * 4 + w, wx, c.y + 0.03, wz, dX, dZ, sk);
        } else if (near) this.skids.add(k * 4 + w, 0, 0, 0, 0, 0, 0);
      }
      // sparks while grinding along a wall
      if (c.scrape > 0 && c.speed > 4 && near) {
        const side = c.scrapeSide || 1, nx = c.loc.nx * side, nz = c.loc.nz * side;
        for (let i = 0; i < 3; i++) this.sparks.emit(c.x + nx * 0.95 + (Math.random() - 0.5) * 2, c.y + 0.35, c.z + nz * 0.95 + (Math.random() - 0.5) * 2,
          c.vx * 0.5 + (Math.random() - 0.5) * 4 - nx * 2, 1.5 + Math.random() * 3, c.vz * 0.5 + (Math.random() - 0.5) * 4 - nz * 2,
          0.05, 0, 0.25 + Math.random() * 0.3, 4, 1.7, 0.5, 1, 0.5, 12);
      }
    });
    this.spray.update(dt); this.sparks.update(dt);
  }

  burstSparks(c, n, side) {
    const nx = c.loc.nx * side, nz = c.loc.nz * side;
    for (let i = 0; i < n; i++) this.sparks.emit(c.x + nx, c.y + 0.4, c.z + nz,
      c.vx * 0.4 + (Math.random() - 0.5) * 9 - nx * 3, 1 + Math.random() * 5, c.vz * 0.4 + (Math.random() - 0.5) * 9 - nz * 3,
      0.06, 0, 0.3 + Math.random() * 0.4, 4, 1.6, 0.45, 1, 0.4, 12);
  }

  probeUpdate(pos) {
    if (!this.probe) return;
    if (this.q.name === 'ultra') this.probe.update(pos, 2);
    else if (this.frameN % 2 === 0) this.probe.update(pos, 1);
  }

  showResults() {
    if (this.state === 'results') return;
    this.state = 'results';
    const race = this.race, I = race.playerInfo, L = this.track.L;
    const rows = race.order.map((k, i) => {
      const R = race.info[k], c = race.cars[k];
      const t = R.finished ? formatTime(R.finishTime) : '~' + formatTime(race.t + Math.max(0, race.laps * L - R.p) / Math.max(25, c.speed));
      return { place: i + 1, name: R.name, time: t, best: R.best < Infinity ? formatTime(R.best) : '--', me: R.isPlayer };
    });
    const nb1 = I.best < Infinity ? saveBest(this.trackId, 'lap', I.best) : false;
    const nb2 = saveBest(this.trackId, 'race' + race.laps, I.finishTime);
    this.ui.showResults(rows, I.place, I.finishTime, nb1 || nb2);
    this.ui.refreshTracks();
    if (this.audio.ready) this.audio.music.intensity = 0.5;
  }

  render(dt) {
    const P = this.race ? this.race.player : null;
    if (this.headlight) {
      const m = this.playerVis.root.matrixWorld.elements, cp = this.camera.position;
      const dx = cp.x - m[12], dz = cp.z - m[14], l = Math.hypot(dx, dz) || 1;
      const front = clamp(((m[8] * dx + m[10] * dz) / l - 0.1) / 0.6, 0, 1);
      this.headlight.intensity = 55 * (1 - 0.9 * front);
    }
    this.world.update(dt, this.camera);
    // rain + splashes around the camera; drops light up in the player's headlight beams
    const m = this.playerVis.root.matrixWorld;
    _v1.set(0, 0.72, 2.0).applyMatrix4(m);
    _v3.set(m.elements[8], m.elements[9] - 0.04, m.elements[10]).normalize();
    this.rain.amount = { light: 0.45, heavy: 0.8, storm: 1 }[this.S.get('rain')] || 0.8;
    this.rain.update(dt, this.camera.position, this.rig.vel, _v1, _v3, this.world.flash);
    const L = P ? P.loc : null;
    const gy = L ? L.y : (this.menuCar ? this.menuCar.y : 0);
    this.splashes.update(dt, this.camera.position, gy, L ? L.slope * L.tx : 0, L ? L.slope * L.tz : 0);
    const spd = P && this.state !== 'paused' ? clamp((P.speed - 8) / 80, 0, 1) : 0;
    this.fx.render(dt, {
      speed: spd, flash: this.world.flash, nitro: P && P.nitroOn ? 1 : 0, hit: this.hit,
      lens: this.S.get('lensDrops') && this.q.lensDrops && this.rig.mode < 2 ? 1 : 0, motion: this.S.get('motionBlur') && this.q.motionBlur ? 1 : 0,
    });
  }
}

const game = new Game();
window.__game = game;
game.boot().catch((e) => { console.error(e); bootMsg('Error: ' + (e && e.message || e)); });
