// Audio: V8 engine (AudioWorklet), AI engines (pre-rendered loop + doppler), ambience loops, one-shot SFX, music.
import { EngineDSP } from './engine-dsp.js';
import { Music } from './music.js';

function noiseBuffer(ctx, sec, color = 'white') {
  const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (color === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
    else d[i] = w;
  }
  // crossfade the ends so the loop is seamless
  const f = Math.min(2000, n >> 3); for (let i = 0; i < f; i++) { const a = i / f; d[i] = d[i] * a + d[n - f + i] * (1 - a); }
  return b;
}

export class AudioSys {
  constructor(settings) { this.settings = settings; this.ready = false; this.aiVoices = []; this.loops = {}; this.nitroOn = false; }

  async init(onStep) {
    if (this.ctx) { await this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC({ latencyHint: 'interactive' });
    const master = this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.25;
    master.connect(comp).connect(ctx.destination);
    this.musicBus = ctx.createGain(); this.engineBus = ctx.createGain(); this.sfxBus = ctx.createGain();
    for (const b of [this.musicBus, this.engineBus, this.sfxBus]) b.connect(master);
    this.noise = noiseBuffer(ctx, 2.2); this.pink = noiseBuffer(ctx, 3.1, 'pink');
    // shared reverb for sfx
    this.music = new Music(ctx, this.musicBus, this.noise);
    this.rev = ctx.createConvolver(); this.rev.buffer = this.music.makeIR(3.2); this.rev.connect(this.sfxBus);
    onStep?.('engine');
    // ---- player engine ----
    const dspSrc = EngineDSP.toString();
    const src = `const EngineDSP = ${dspSrc};\nclass V8Proc extends AudioWorkletProcessor {\n constructor(){ super(); this.dsp = new EngineDSP(sampleRate, {}); this.port.onmessage = (e) => this.dsp.set(e.data); }\n process(i, outputs){ const o = outputs[0]; if (!o || !o[0]) return true; this.dsp.render(o[0], o[1] || o[0], o[0].length); return true; }\n}\nregisterProcessor('v8-engine', V8Proc);`;
    try {
      const url = URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
      await ctx.audioWorklet.addModule(url);
      this.engineNode = new AudioWorkletNode(ctx, 'v8-engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
      this.send = (m) => this.engineNode.port.postMessage(m);
    } catch (e) {
      console.warn('AudioWorklet unavailable, using ScriptProcessor', e);
      const dsp = new EngineDSP(ctx.sampleRate, {}); const sp = ctx.createScriptProcessor(1024, 0, 2);
      sp.onaudioprocess = (ev) => dsp.render(ev.outputBuffer.getChannelData(0), ev.outputBuffer.getChannelData(1), ev.outputBuffer.length);
      this.engineNode = sp; this.send = (m) => dsp.set(m);
    }
    const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 140; low.gain.value = 5;
    const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 2400; mid.Q.value = 0.8; mid.gain.value = 2;
    this.engLP = ctx.createBiquadFilter(); this.engLP.type = 'lowpass'; this.engLP.frequency.value = 3000; this.engLP.Q.value = 0.5;
    this.engGain = ctx.createGain(); this.engGain.gain.value = 0;
    this.engineNode.connect(low).connect(mid).connect(this.engLP).connect(this.engGain).connect(this.engineBus);
    // ---- AI engine loop (rendered offline with the same model) ----
    onStep?.('ai');
    await new Promise(r => setTimeout(r, 0));
    this.aiLoop = this.renderLoop();
    this.aiBus = ctx.createGain(); this.aiBus.gain.value = 0.9; this.aiBus.connect(this.engineBus);
    // ---- ambience / continuous loops ----
    const mkLoop = (buf, filters, gain = 0, rate = 1) => {
      const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate;
      let node = s; for (const f of filters) { node.connect(f); node = f; }
      const g = ctx.createGain(); g.gain.value = gain; node.connect(g).connect(this.sfxBus);
      s.start(0, Math.random() * buf.duration); return { src: s, gain: g, filters };
    };
    const bq = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    this.loops.rain = mkLoop(this.pink, [bq('highpass', 500), bq('lowpass', 7000)], 0);
    this.loops.rainHi = mkLoop(this.noise, [bq('bandpass', 5200, 0.5)], 0, 0.93);
    this.loops.wind = mkLoop(this.pink, [bq('bandpass', 500, 0.6)], 0, 1.07);
    this.loops.hiss = mkLoop(this.noise, [bq('highpass', 1400), bq('peaking', 3500, 0.8)], 0, 0.97);
    this.loops.squeal = mkLoop(this.noise, [bq('bandpass', 1150, 9), bq('peaking', 2300, 4)], 0, 1.02);
    this.loops.scrape = mkLoop(this.noise, [bq('bandpass', 2600, 1.6), bq('lowshelf', 400)], 0, 0.9);
    this.loops.rumble = mkLoop(this.pink, [bq('lowpass', 160)], 0, 0.8);
    this.loops.nitro = mkLoop(this.noise, [bq('bandpass', 900, 1.2)], 0, 1.0);
    this.applyVolumes();
    this.ready = true;
  }

  /** seamless loop of an AI V8 at a fixed rpm; played back faster/slower for other rpms */
  renderLoop() {
    const sr = this.ctx.sampleRate; const cyc = Math.round(sr * 120 / 2900); const rpm = sr * 120 / cyc; this.aiLoopRpm = rpm;
    const cycles = 36, fade = 4, warm = 12; const n = cyc * (cycles + fade), w = cyc * warm;
    const dsp = new EngineDSP(sr, { gain: 1.1 }); dsp.rpm = rpm; dsp.set({ rpm, throttle: 0.85 }); dsp.thr = 0.85;
    const L = new Float32Array(n + w), R = new Float32Array(n + w);
    for (let o = 0; o < n + w; o += 256) dsp.render(L.subarray(o, o + 256), R.subarray(o, o + 256), Math.min(256, n + w - o));
    const len = cyc * cycles, F = cyc * fade;
    const b = this.ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (L[w + i] + R[w + i]) * 0.5;
    for (let i = 0; i < F; i++) { const a = i / F; d[i] = d[i] * a + ((L[w + len + i] + R[w + len + i]) * 0.5) * (1 - a); }
    return b;
  }

  applyVolumes() {
    if (!this.ctx) return; const S = this.settings, t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(S.get('masterVol'), t, 0.05);
    this.musicBus.gain.setTargetAtTime(S.get('musicVol') * 0.8, t, 0.05);
    this.engineBus.gain.setTargetAtTime(S.get('engineVol'), t, 0.05);
    this.sfxBus.gain.setTargetAtTime(S.get('sfxVol'), t, 0.05);
  }
  async resume() { if (this.ctx && this.ctx.state !== 'running') { try { await this.ctx.resume(); } catch (e) { /* */ } } }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }

  set(name, v, tc = 0.06) { const L = this.loops[name]; if (L) L.gain.gain.setTargetAtTime(v, this.ctx.currentTime, tc); }

  /** called every frame while driving. e: {rpm, load, limiter, shift, overrun, speed, skid, wheelspin, scrape, nitro, onShoulder, inCar, rain} */
  update(e) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    if (e.engineOn) {
      this.send({ rpm: e.rpm, throttle: e.load, limiter: e.limiter ? 1 : 0, overrun: e.overrun, cut: e.shift ? 0.085 : 0 });
      this.engLP.frequency.setTargetAtTime(1300 + e.load * 6500 + e.rpm * 0.35, t, 0.04);
      this.engGain.gain.setTargetAtTime((0.42 + e.load * 0.45 + (e.rpm / 7500) * 0.25) * (e.hood ? 1.15 : 1), t, 0.05);
    } else this.engGain.gain.setTargetAtTime(0, t, 0.3);
    const sp = e.speed || 0; const rain = e.rain === 'storm' ? 1 : e.rain === 'light' ? 0.45 : 0.75;
    this.set('rain', (e.menu ? 0.5 : 0.22) * rain);
    this.set('rainHi', (e.menu ? 0.18 : 0.08) * rain);
    this.set('wind', Math.min(0.5, sp * sp * 0.00007));
    this.loops.wind.filters[0].frequency.setTargetAtTime(300 + sp * 9, t, 0.1);
    this.set('hiss', Math.min(0.55, sp * 0.0075) * (0.7 + rain * 0.4));
    this.set('squeal', Math.min(0.42, (e.skid || 0) * 0.42 * Math.min(1, sp / 8)), 0.04);
    this.loops.squeal.src.playbackRate.setTargetAtTime(0.9 + (e.skid || 0) * 0.25, t, 0.1);
    this.set('scrape', e.scrape ? Math.min(0.6, 0.15 + sp * 0.012) : 0, 0.03);
    this.set('rumble', e.onShoulder ? Math.min(0.7, sp * 0.02) : 0, 0.05);
    this.set('nitro', e.nitro ? 0.35 : 0, 0.08);
    if (e.nitro && !this.nitroOn) this.whoosh(0, 0.9, 0.7);
    this.nitroOn = !!e.nitro;
    this.music.tick();
  }

  /** AI engines with distance attenuation, panning and doppler. cars: [{x,y,z,vx,vz,rpm,load}], L: listener {pos, fwd, vel} */
  updateAI(cars, L) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    while (this.aiVoices.length < cars.length) {
      const s = ctx.createBufferSource(); s.buffer = this.aiLoop; s.loop = true;
      const g = ctx.createGain(); g.gain.value = 0;
      const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 7; p.maxDistance = 400; p.rolloffFactor = 1.3;
      s.connect(g).connect(p).connect(this.aiBus); s.start(0, Math.random() * this.aiLoop.duration);
      this.aiVoices.push({ s, g, p });
    }
    const li = ctx.listener;
    if (li.positionX) { li.positionX.value = L.pos.x; li.positionY.value = L.pos.y; li.positionZ.value = L.pos.z; li.forwardX.value = L.fwd.x; li.forwardY.value = L.fwd.y; li.forwardZ.value = L.fwd.z; li.upX.value = 0; li.upY.value = 1; li.upZ.value = 0; }
    else { li.setPosition(L.pos.x, L.pos.y, L.pos.z); li.setOrientation(L.fwd.x, L.fwd.y, L.fwd.z, 0, 1, 0); }
    this.aiVoices.forEach((v, i) => {
      const c = cars[i];
      if (!c) { v.g.gain.setTargetAtTime(0, t, 0.1); return; }
      const dx = c.x - L.pos.x, dy = c.y - L.pos.y, dz = c.z - L.pos.z; const d = Math.hypot(dx, dy, dz) || 1;
      const vr = ((c.vx - L.vel.x) * dx + (c.vz - L.vel.z) * dz) / d;   // + = moving away
      const dop = Math.min(1.35, Math.max(0.72, 343 / (343 + vr)));
      if (v.p.positionX) { v.p.positionX.setTargetAtTime(c.x, t, 0.02); v.p.positionY.setTargetAtTime(c.y + 0.6, t, 0.02); v.p.positionZ.setTargetAtTime(c.z, t, 0.02); }
      else v.p.setPosition(c.x, c.y + 0.6, c.z);
      v.s.playbackRate.setTargetAtTime(Math.max(0.3, c.rpm / this.aiLoopRpm) * dop, t, 0.05);
      v.g.gain.setTargetAtTime(d > 250 ? 0 : 0.5 + c.load * 0.5, t, 0.1);
      // close fly-by whoosh
      if (d < 9 && vr > 8 && !(v.wT > t)) { v.wT = t + 1.2; this.whoosh(Math.sign(dx * L.fwd.z - dz * L.fwd.x), 0.35 + Math.min(0.5, vr * 0.012), 0.5); }
    });
  }
  stopAI() { if (!this.ready) return; for (const v of this.aiVoices) v.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); }

  // ---------- one-shots ----------
  _out(pan = 0, rev = 0.15) {
    const ctx = this.ctx; const g = ctx.createGain(); let node = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); node = p; }
    node.connect(this.sfxBus); if (rev) { const r = ctx.createGain(); r.gain.value = rev; node.connect(r).connect(this.rev); }
    return g;
  }
  _noise(t, dur, rate = 1) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = rate; s.start(t, Math.random() * 1.5, dur + 0.05); return s; }
  impact(power, pan = 0) {
    if (!this.ready) return; const ctx = this.ctx, t = ctx.currentTime, v = Math.min(1, power / 14);
    const out = this._out(pan, 0.2);
    const n = this._noise(t, 0.4), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700 + v * 1800;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * v + 0.1, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    n.connect(lp).connect(g).connect(out);
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.2);
    const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(v, t + 0.005); og.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(og).connect(out); o.start(t); o.stop(t + 0.35);
    // metallic clank
    const m = this._noise(t, 0.25, 1.3), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700 + Math.random() * 900; bp.Q.value = 12;
    const mg = ctx.createGain(); mg.gain.setValueAtTime(0.5 * v, t); mg.gain.exponentialRampToValueAtTime(0.001, t + 0.25); m.connect(bp).connect(mg).connect(out);
  }
  beep(freq = 660, dur = 0.16, vol = 0.35) {
    if (!this.ready) return; const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = freq; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.setValueAtTime(vol, t + dur - 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(lp).connect(g).connect(this._out(0, 0.3)); o.start(t); o.stop(t + dur + 0.02);
  }
  whoosh(pan = 0, vol = 0.5, dur = 0.6) {
    if (!this.ready) return; const ctx = this.ctx, t = ctx.currentTime;
    const n = this._noise(t, dur), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.45); bp.frequency.exponentialRampToValueAtTime(500, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(bp).connect(g).connect(this._out(pan, 0.1));
  }
  thunder(delay = 1, strength = 1) {
    if (!this.ready) return; const ctx = this.ctx, t = ctx.currentTime + delay;
    const out = this._out(0, 0.6);
    const c = this._noise(t, 0.3), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
    const cg = ctx.createGain(); cg.gain.setValueAtTime(0.0001, t); cg.gain.exponentialRampToValueAtTime(0.35 * strength * (delay < 1 ? 1 : 0.4), t + 0.01); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    c.connect(hp).connect(cg).connect(out);
    const r = ctx.createBufferSource(); r.buffer = this.pink; r.playbackRate.value = 0.5; r.start(t, Math.random(), 6);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140; lp.Q.value = 0.8;
    const rg = ctx.createGain(); rg.gain.setValueAtTime(0.0001, t); rg.gain.exponentialRampToValueAtTime(1.6 * strength, t + 0.25);
    for (let k = 1; k < 6; k++) rg.gain.linearRampToValueAtTime((1.4 - k * 0.22) * strength * (0.6 + Math.random() * 0.4), t + 0.25 + k * 0.6);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 5.5);
    r.connect(lp).connect(rg).connect(out);
  }
  ui(kind = 'click') {
    if (!this.ready) return; const ctx = this.ctx, t = ctx.currentTime;
    const f = kind === 'back' ? [520, 390] : kind === 'select' ? [660, 990] : kind === 'toggle' ? [880] : [1200];
    f.forEach((fr, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = fr;
      const tt = t + i * 0.055; g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.18, tt + 0.005); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.09);
      o.connect(g).connect(this._out(0, 0.1)); o.start(tt); o.stop(tt + 0.1);
    });
  }
  chime(kind = 'lap') {
    if (!this.ready) return; const ctx = this.ctx, t = ctx.currentTime;
    const seqs = { lap: [76, 83], best: [76, 81, 88], final: [72, 76, 79, 84], finish: [60, 64, 67, 72, 76, 79], lose: [64, 60, 55] };
    (seqs[kind] || seqs.lap).forEach((m, i) => {
      const fr = 440 * Math.pow(2, (m - 69) / 12); const tt = t + i * (kind === 'finish' ? 0.09 : 0.11);
      for (const type of ['sawtooth', 'triangle']) {
        const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
        o.type = type; o.frequency.value = fr * (type === 'sawtooth' ? 1.003 : 1);
        g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.09, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.001, tt + (kind === 'finish' ? 1.6 : 0.5));
        o.connect(lp).connect(g).connect(this._out(0, 0.5)); o.start(tt); o.stop(tt + 1.7);
      }
    });
  }
  shiftClick() {
    if (!this.ready) return; const ctx = this.ctx, t = ctx.currentTime;
    const n = this._noise(t, 0.05), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 3;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); n.connect(bp).connect(g).connect(this._out(0, 0));
  }
}
