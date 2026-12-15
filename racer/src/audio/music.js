// Procedural soundtrack: a small step sequencer driving Web Audio synth voices.
// Songs: "downtown" dark trap 140, "vinewood" darksynth 112, "delperro" drum & bass 172, "menu" lo-fi 84.
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Music {
  constructor(ctx, out, noiseBuf) {
    this.ctx = ctx; this.noise = noiseBuf;
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(out);
    this.drums = ctx.createGain(); this.drums.gain.value = 0.9; this.drums.connect(this.out);
    this.duckG = ctx.createGain(); this.duckG.connect(this.out);
    this.synth = ctx.createGain(); this.synth.gain.value = 0.8; this.synth.connect(this.duckG);
    // reverb + tempo delay sends
    this.rev = ctx.createConvolver(); this.rev.buffer = this.makeIR(2.6); this.revG = ctx.createGain(); this.revG.gain.value = 0.55;
    this.rev.connect(this.revG).connect(this.out);
    this.dly = ctx.createDelay(1.5); this.dlyFb = ctx.createGain(); this.dlyFb.gain.value = 0.38; this.dlyLp = ctx.createBiquadFilter(); this.dlyLp.type = 'lowpass'; this.dlyLp.frequency.value = 2600;
    this.dly.connect(this.dlyLp).connect(this.dlyFb).connect(this.dly); this.dlyOut = ctx.createGain(); this.dlyOut.gain.value = 0.5; this.dlyLp.connect(this.dlyOut).connect(this.duckG);
    this.revSend = ctx.createGain(); this.revSend.connect(this.rev);
    this.dlySend = ctx.createGain(); this.dlySend.connect(this.dly);
    // tape-ish master filter (used for menu / pause muffling)
    this.song = null; this.playing = false; this.intensity = 1; this.vol = 1;
    // gentle saturation for the 808s
    this.sat = ctx.createWaveShaper(); const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); } this.sat.curve = c;
    this.sat.connect(this.synth);
  }
  makeIR(sec) {
    const ctx = this.ctx, n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.5 - t * 0.35); d[i] = lp * Math.pow(1 - t, 2.4) * (i < 200 ? i / 200 : 1); } }
    return b;
  }
  play(id) {
    const ctx = this.ctx;
    if (this.song === id && this.playing) return;
    this.song = id; this.playing = true;
    const S = SONGS[id];
    this.bpm = S.bpm; this.step = 0; this.bar = 0; this.next = ctx.currentTime + 0.12;
    this.dly.delayTime.value = (60 / this.bpm) * 0.75;
    const g = this.out.gain; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(g.value, ctx.currentTime); g.linearRampToValueAtTime(this.vol, ctx.currentTime + 1.2);
  }
  stop(fade = 0.8) {
    const ctx = this.ctx; const g = this.out.gain; this.playing = false;
    g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(g.value, ctx.currentTime); g.linearRampToValueAtTime(0, ctx.currentTime + fade);
  }
  setVolume(v) { this.vol = v; if (this.playing) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); }
  tick() {
    if (!this.playing) return;
    const ctx = this.ctx; const S = SONGS[this.song];
    if (this.next < ctx.currentTime - 0.5) this.next = ctx.currentTime + 0.05;   // we were suspended
    const stepDur = 60 / this.bpm / 4;
    while (this.next < ctx.currentTime + 0.22) {
      const swing = (this.step % 2) ? (S.swing || 0) * stepDur : 0;
      S.fn(this, this.next + swing, this.step, this.bar, stepDur);
      this.next += stepDur; this.step++;
      if (this.step >= 16) { this.step = 0; this.bar++; }
    }
  }
  // ---------- instruments ----------
  env(g, t, a, peak, d, end = 0.0008) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
  noiseSrc(t, dur) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.start(t, Math.random() * 1.5, dur + 0.05); return s; }
  duck(t, depth = 0.45, rel = 0.24) { const g = this.duckG.gain; g.cancelScheduledValues(t); g.setValueAtTime(depth, t); g.linearRampToValueAtTime(1, t + rel); }
  kick(t, v = 1, f0 = 150, f1 = 42, dec = 0.42) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.12);
    this.env(g, t, 0.003, v, dec); o.connect(g).connect(this.drums); o.start(t); o.stop(t + dec + 0.05);
    const n = this.noiseSrc(t, 0.02), hp = ctx.createBiquadFilter(), ng = ctx.createGain(); hp.type = 'highpass'; hp.frequency.value = 3000;
    this.env(ng, t, 0.001, 0.25 * v, 0.012); n.connect(hp).connect(ng).connect(this.drums);
    this.duck(t);
  }
  snare(t, v = 1, tone = 185, dec = 0.22, rev = 0.25) {
    const ctx = this.ctx; const n = this.noiseSrc(t, dec), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 1100; this.env(g, t, 0.002, 0.55 * v, dec);
    n.connect(hp).connect(g); g.connect(this.drums);
    if (rev) { const s = ctx.createGain(); s.gain.value = rev; g.connect(s).connect(this.revSend); }
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(tone, t); o.frequency.exponentialRampToValueAtTime(tone * 0.7, t + 0.1);
    this.env(og, t, 0.002, 0.45 * v, 0.1); o.connect(og).connect(this.drums); o.start(t); o.stop(t + 0.15);
  }
  clap(t, v = 1) {
    const ctx = this.ctx; const n = this.noiseSrc(t, 0.3), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 0.9;
    g.gain.setValueAtTime(0.0001, t);
    for (let k = 0; k < 3; k++) { g.gain.setValueAtTime(0.6 * v, t + k * 0.011); g.gain.exponentialRampToValueAtTime(0.08, t + k * 0.011 + 0.009); }
    g.gain.setValueAtTime(0.5 * v, t + 0.034); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    n.connect(bp).connect(g); g.connect(this.drums); const s = ctx.createGain(); s.gain.value = 0.35; g.connect(s).connect(this.revSend);
  }
  hat(t, v = 0.5, open = false) {
    const ctx = this.ctx; const d = open ? 0.28 : 0.035; const n = this.noiseSrc(t, d), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 7600; this.env(g, t, 0.001, 0.3 * v, d);
    n.connect(hp).connect(g).connect(this.drums);
  }
  b808(t, note, dur, v = 1, slideTo = null) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(), f = mtof(note);
    o.frequency.setValueAtTime(f, t);
    if (slideTo !== null) o.frequency.setTargetAtTime(mtof(slideTo), t + dur * 0.6, 0.04);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * v, t + 0.006); g.gain.setTargetAtTime(0.0001, t + dur * 0.75, dur * 0.25);
    o.connect(g); g.connect(this.sat); o.start(t); o.stop(t + dur + 0.6);
  }
  sawBass(t, note, dur, v = 1, cut = 1800) {
    const ctx = this.ctx, o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = mtof(note); lp.type = 'lowpass'; lp.Q.value = 5;
    lp.frequency.setValueAtTime(cut, t); lp.frequency.exponentialRampToValueAtTime(220, t + Math.min(0.18, dur));
    this.env(g, t, 0.004, 0.42 * v, dur * 0.95); o.connect(lp).connect(g).connect(this.synth); o.start(t); o.stop(t + dur + 0.05);
  }
  reese(t, note, dur, v = 1) {
    const ctx = this.ctx, lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.Q.value = 3;
    lp.frequency.setValueAtTime(380, t); lp.frequency.linearRampToValueAtTime(900, t + dur * 0.5); lp.frequency.linearRampToValueAtTime(420, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32 * v, t + 0.02); g.gain.setValueAtTime(0.32 * v, t + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const det of [-14, 14]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(note); o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.02); }
    const sub = ctx.createOscillator(); sub.frequency.value = mtof(note - 12); const sg = ctx.createGain(); sg.gain.value = 0.9; sub.connect(sg).connect(g); sub.start(t); sub.stop(t + dur + 0.02);
    lp.connect(g).connect(this.synth);
  }
  pad(t, notes, dur, v = 1, cut = 1200, type = 'sawtooth') {
    const ctx = this.ctx, lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = cut; lp.Q.value = 0.7;
    const a = Math.min(0.5, dur * 0.3);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06 * v, t + a); g.gain.setValueAtTime(0.06 * v, t + dur - 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
    for (const n of notes) for (const det of [-8, 8]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = mtof(n); o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.5); }
    lp.connect(g); g.connect(this.synth); const s = ctx.createGain(); s.gain.value = 0.7; g.connect(s).connect(this.revSend);
  }
  pluck(t, note, v = 1, type = 'square', dec = 0.2, dly = 0.5) {
    const ctx = this.ctx, o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type; o.frequency.value = mtof(note); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3800, t); lp.frequency.exponentialRampToValueAtTime(700, t + dec);
    this.env(g, t, 0.003, 0.16 * v, dec); o.connect(lp).connect(g); g.connect(this.synth);
    if (dly) { const s = ctx.createGain(); s.gain.value = dly; g.connect(s).connect(this.dlySend); }
    o.start(t); o.stop(t + dec + 0.05);
  }
  bell(t, note, v = 1, dec = 1.4) {
    const ctx = this.ctx, g = ctx.createGain(); this.env(g, t, 0.003, 0.12 * v, dec);
    for (const [r, a] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) { const o = ctx.createOscillator(); o.frequency.value = mtof(note) * r; const og = ctx.createGain(); og.gain.value = a; o.connect(og).connect(g); o.start(t); o.stop(t + dec + 0.05); }
    g.connect(this.synth); const s = ctx.createGain(); s.gain.value = 0.6; g.connect(s).connect(this.revSend); const d = ctx.createGain(); d.gain.value = 0.35; g.connect(d).connect(this.dlySend);
  }
  keys(t, notes, dur, v = 1) {   // electric-piano-ish chord
    const ctx = this.ctx, g = ctx.createGain(); this.env(g, t, 0.01, 0.07 * v, dur);
    const trem = ctx.createOscillator(), tg = ctx.createGain(); trem.frequency.value = 4.2; tg.gain.value = 0.25; trem.connect(tg).connect(g.gain); trem.start(t); trem.stop(t + dur + 0.1);
    for (const n of notes) { for (const [r, a] of [[1, 1], [2, 0.18]]) { const o = ctx.createOscillator(); o.frequency.value = mtof(n) * r; o.detune.value = (Math.random() - 0.5) * 8; const og = ctx.createGain(); og.gain.value = a; o.connect(og).connect(g); o.start(t); o.stop(t + dur + 0.1); } }
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; g.connect(lp).connect(this.synth); const s = ctx.createGain(); s.gain.value = 0.5; lp.connect(s).connect(this.revSend);
  }
  crackle(t, dur) {
    const ctx = this.ctx; const n = this.noiseSrc(t, dur), bp = ctx.createBiquadFilter(), g = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = 3000; bp.Q.value = 0.6;
    g.gain.setValueAtTime(0.0001, t);
    for (let k = 0; k < 6; k++) { const tt = t + Math.random() * dur; g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(0.05 + Math.random() * 0.08, tt + 0.001); g.gain.linearRampToValueAtTime(0.0001, tt + 0.004); }
    n.connect(bp).connect(g).connect(this.out);
  }
}

// ---------- songs ----------
const SONGS = {
  // dark trap, C minor, half-time feel
  downtown: {
    bpm: 140,
    fn(m, t, st, bar, sd) {
      const prog = [[48, 51, 55], [44, 48, 51], [51, 55, 58], [46, 50, 53]];
      const roots = [36, 32, 39, 34];
      const ci = bar % 4; const I = m.intensity; const phrase = bar % 16;
      const breakdown = phrase >= 12 && phrase < 14;
      if (st === 0) m.pad(t, prog[ci].map(n => n + 12), sd * 16, 0.9, 900);
      if (!breakdown) {
        if ([0, 7, 10].includes(st) || (bar % 2 && st === 14)) m.kick(t, 1, 160, 40, 0.5);
        if (st === 8) m.clap(t, 1);
        // hats: 8ths, rolls at the end of bars
        if (st % 2 === 0) m.hat(t, st % 4 === 0 ? 0.55 : 0.4);
        if (st >= 12 && bar % 2 === 1) { m.hat(t + sd / 2, 0.35); if (st >= 14) { m.hat(t + sd / 3, 0.3); m.hat(t + 2 * sd / 3, 0.3); } }
        if (st === 6 && bar % 4 === 3) m.hat(t, 0.4, true);
        if (st === 0 || st === 7 || st === 10) m.b808(t, roots[ci], st === 0 ? sd * 6.5 : sd * 3, 1, st === 10 ? roots[(ci + 1) % 4] : null);
      }
      // bell melody (C minor pentatonic) once things are rolling
      const mel = [72, null, 75, null, 79, null, 77, 75, null, 72, null, 70, 72, null, null, null];
      const mel2 = [79, null, 77, null, 75, null, 72, null, 75, 77, null, 75, 72, null, 70, null];
      if (I > 0.5 && phrase >= 4) { const n = (bar % 2 ? mel2 : mel)[st]; if (n) m.bell(t, n, 0.9); }
      if (breakdown && st % 4 === 0) m.bell(t, prog[ci][st / 4 % 3] + 24, 0.6, 1.8);
    },
  },
  // darksynth, F# minor, four on the floor
  vinewood: {
    bpm: 112,
    fn(m, t, st, bar, sd) {
      const prog = [[54, 57, 61], [50, 54, 57], [57, 61, 64], [52, 56, 59]];
      const roots = [42, 38, 45, 40];
      const ci = bar % 4; const I = m.intensity; const phrase = bar % 16;
      if (st === 0) m.pad(t, prog[ci].concat(prog[ci][0] + 12), sd * 16, 1, 1500);
      if (phrase < 15) {
        if (st % 4 === 0) m.kick(t, 1, 140, 45, 0.38);
        if (st === 4 || st === 12) m.snare(t, 1, 180, 0.3, 0.5);
      }
      if (st % 2 === 1) m.hat(t, 0.45); else m.hat(t, 0.2);
      // driving 16th bass
      const r = roots[ci]; const pat = [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 0, 12, 7, 12];
      m.sawBass(t, r + pat[st], sd * 0.9, st % 4 === 0 ? 1 : 0.75, 1400 + (st % 4 === 2 ? 600 : 0));
      // arpeggio lead
      if (I > 0.5 && phrase >= 4) { const ch = prog[ci]; const arp = [0, 1, 2, 1]; m.pluck(t, ch[arp[st % 4]] + 24 + (st >= 8 ? 12 : 0) * (bar % 2), 0.8, 'square', 0.16, 0.45); }
    },
  },
  // drum & bass, D minor
  delperro: {
    bpm: 172,
    fn(m, t, st, bar, sd) {
      const prog = [[62, 65, 69], [58, 62, 65], [65, 69, 72], [60, 64, 67]];
      const roots = [38, 34, 41, 36];
      const ci = Math.floor(bar / 2) % 4; const I = m.intensity; const phrase = bar % 16;
      if (st === 0 && bar % 2 === 0) m.pad(t, prog[ci], sd * 32, 1, 2200, 'triangle');
      if (phrase < 14 || phrase === 15) {
        if (st === 0 || st === 10 || (bar % 2 && st === 2)) m.kick(t, 1, 170, 48, 0.3);
        if (st === 4 || st === 12) m.snare(t, 1.1, 200, 0.2, 0.3);
        if (st === 7 || st === 15) m.snare(t, 0.25, 220, 0.08, 0);
        if (st % 2 === 0) m.hat(t, st % 4 === 2 ? 0.55 : 0.35);
        else if (Math.random() < 0.35) m.hat(t, 0.2);
      }
      if (st === 0 && bar % 2 === 0) m.reese(t, roots[ci], sd * 14, 1);
      if (st === 14 && bar % 2 === 1) m.reese(t, roots[(ci + 1) % 4] + (Math.random() < 0.5 ? 12 : 0), sd * 2, 0.7);
      if (I > 0.5 && phrase >= 4 && (st === 3 || st === 6 || st === 11)) m.pluck(t, prog[ci][st % 3] + 12, 0.7, 'sawtooth', 0.12, 0.4);
    },
  },
  // lo-fi menu beat, A minor-ish with 7th/9th chords
  menu: {
    bpm: 84, swing: 0.14,
    fn(m, t, st, bar, sd) {
      const prog = [[57, 60, 64, 67, 71], [53, 57, 60, 64], [50, 53, 57, 60, 64], [52, 56, 59, 62]];
      const roots = [45, 41, 38, 40];
      const ci = bar % 4;
      if (st === 0) { m.keys(t, prog[ci], sd * 15, 1); m.crackle(t, sd * 16); }
      if (st === 8 && bar % 2) m.keys(t, prog[ci].slice(1).map(n => n + 12), sd * 7, 0.5);
      if (st === 0 || st === 10 || (st === 7 && bar % 2)) m.kick(t, 0.75, 110, 45, 0.35);
      if (st === 4 || st === 12) m.snare(t, 0.45, 170, 0.18, 0.3);
      if (st % 2 === 0) m.hat(t, 0.22);
      if (st === 0) m.b808(t, roots[ci], sd * 8, 0.55);
      if (st === 10) m.b808(t, roots[ci] + (bar % 2 ? 7 : 12), sd * 4, 0.4);
    },
  },
};
export const SONG_IDS = Object.keys(SONGS);
