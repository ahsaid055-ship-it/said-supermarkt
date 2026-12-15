// Cross-plane V8 engine sound: a JavaScript port of the physical waveguide model from
// "enginesound" by DasEtwas (MIT licence, https://github.com/DasEtwas/enginesound), extended with
// two exhaust banks (uneven firing per bank = V8 burble), throttle-dependent combustion,
// overrun crackles, ignition cut for the rev limiter / gear shifts and stereo output.
// The class is self-contained (no outside references) so it can be stringified into an AudioWorklet.
export class EngineDSP {
  constructor(sr, opt) {
    opt = opt || {};
    this.sr = sr;
    const lenOf = (sec) => Math.max(2, Math.round(sec * sr) + 1);
    const wg = (sec, alpha, beta) => {
      const n = lenOf(sec);
      return { a: new Float32Array(n), b: new Float32Array(n), n, pos: 0, alpha, beta, c0o: 0, c1o: 0, r0: 0, r1: 0 };
    };
    const lp = (freq) => { const k = 2 * Math.PI / sr * freq; return { alpha: k / (k + 1), last: 0 }; };
    this.lp = lp;
    const exLen = opt.exhaust || 0.00105, pipe = opt.pipe || 0.0082;
    // firing order 1-8-4-3-6-5-7-2 with odd cylinders on the left bank -> bank per firing slot
    const bankOfSlot = [0, 1, 1, 0, 1, 0, 0, 1];
    this.cyl = [];
    for (let k = 0; k < 8; k++) {
      this.cyl.push({
        off: k / 8, bank: bankOfSlot[k],
        ex: wg(exLen * (0.97 + 0.06 * ((k * 7) % 8) / 8), 0.7145, 0.06),
        inn: wg(0.0001458, 1.0, -0.7576),
        extr: wg(0.000583 * (0.95 + 0.1 * ((k * 3) % 8) / 8), 0.0, -0.00081),
        iOpen: 0.00607, iClosed: 1.0, eOpen: -0.0007, eClosed: 0.7145,
        pmf: 2.43, ign: 5.0, igt: 0.069, snd: 0, extrEx: 0, lastCrank: 0, cutCycle: false,
      });
    }
    this.banks = [0, 1].map((b) => ({
      collector: 0, last: 0,
      pipe: wg(pipe * (b ? 1.06 : 1.0), 0.061727524, 0.0016502142),
      muff: [0.00014583333, 0.0001875, 0.00020833334, 0.00025].map((d) => wg(d * 1.6, 0.0, -0.14208126)),
      pop: 0, out: 0,
    }));
    this.intakeCollector = 0;
    this.intakeNoiseLp = lp(1 / 0.0000914); this.vibLp = lp(1 / 0.01083); this.crankLp = lp(1 / 0.017471258);
    this.dcL = lp(8); this.dcR = lp(8); this.toneL = lp(5200); this.toneR = lp(5200);
    this.ivs = -0.042887926; this.evs = -0.0035128295; this.crankFluct = 0.33130914;
    this.volIntake = 0.325; this.volExhaust = 0.639; this.volVib = 0.036;
    this.crank = 0; this.rpm = 900; this.targetRpm = 900; this.thr = 0; this.targetThr = 0;
    this.cut = 0; this.limiter = 0; this.overrun = 0; this.gain = opt.gain || 1.25; this.seed = 22222;
    this.popRate = 0.32;
  }
  set(p) {
    if (p.rpm !== undefined) this.targetRpm = p.rpm;
    if (p.throttle !== undefined) this.targetThr = p.throttle;
    if (p.limiter !== undefined) this.limiter = p.limiter;
    if (p.cut !== undefined) this.cut = Math.max(this.cut, p.cut);
    if (p.overrun !== undefined) this.overrun = p.overrun;
    if (p.gain !== undefined) this.gain = p.gain;
  }
  noise() { let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.seed = x >>> 0; return (this.seed / 2147483648) - 1; }
  filt(f, x) { f.last = f.last + (x - f.last) * f.alpha; return f.last; }
  wgPop(w) {
    const i = (w.pos + 1) % w.n;
    let c1 = w.b[i], c0 = w.a[i];
    if (c1 > 20 || c1 < -20) c1 = Math.sign(c1) * (-1 / (Math.abs(c1) - 20 + 1) + 1 + 20);
    if (c0 > 20 || c0 < -20) c0 = Math.sign(c0) * (-1 / (Math.abs(c0) - 20 + 1) + 1 + 20);
    w.c1o = c1; w.c0o = c0;
    w.r0 = c1 * (1 - Math.abs(w.alpha)); w.r1 = c0 * (1 - Math.abs(w.beta));
  }
  wgPush(w, x0, x1) {
    const p = w.pos % w.n;
    w.a[p] = w.c1o * w.alpha + x0; w.b[p] = w.c0o * w.beta + x1;
    w.pos++;
    if (w.pos > 1e9) w.pos = w.pos % w.n;
  }
  render(outL, outR, n) {
    const sr = this.sr; const TAU = 6.283185307179586, PI4 = 12.566370614359172;
    for (let s = 0; s < n; s++) {
      this.rpm += (this.targetRpm - this.rpm) * 0.0016;
      this.thr += (this.targetThr - this.thr) * 0.004;
      if (this.cut > 0) this.cut -= 1 / sr;
      const inc = this.rpm / (sr * 120);
      this.crank += inc; if (this.crank >= 1) this.crank -= 1;
      const intakeNoise = this.filt(this.intakeNoiseLp, this.noise()) * 0.181;
      const crankOff = this.filt(this.crankLp, this.noise()) * this.crankFluct;
      const cp = this.crank + crankOff * 0.02;
      const B0 = this.banks[0], B1 = this.banks[1];
      B0.last = B0.collector / 4; B1.last = B1.collector / 4; B0.collector = 0; B1.collector = 0;
      this.intakeCollector = 0;
      let vib = 0;
      const ignScale = 0.16 + 0.84 * this.thr;
      for (let k = 0; k < 8; k++) {
        const c = this.cyl[k];
        let crank = cp + c.off; crank -= Math.floor(crank);
        // new combustion cycle: decide ignition cut / afterfire
        if (crank < c.lastCrank) {
          c.cutCycle = this.cut > 0 || (this.limiter > 0 && this.noise() > -0.2);
          if (this.overrun > 0 && this.rpm > 2600 && this.noise() > 1 - this.popRate * this.overrun * 2) this.banks[c.bank].pop = 0.5 + (this.noise() + 1) * 0.8;
          c.igMul = 1 + 0.32 * this.noise() * Math.max(0, 1 - this.rpm / 3600);   // lumpy cam: cycle-to-cycle variation at low rpm
        }
        c.lastCrank = crank;
        let ig = 0;
        if (crank > 0.5 && crank < 0.5 + c.igt / 2 && !c.cutCycle) ig = Math.sin(TAU * ((crank - 0.5) / c.igt)) * c.ign * ignScale * (c.igMul || 1);
        c.snd = Math.cos(crank * PI4) * c.pmf + ig;
        let ev = (crank + this.evs) % 1; if (ev < 0) ev += 1;
        let iv = (crank + this.ivs) % 1; if (iv < 0) iv += 1;
        const exV = ev > 0.75 ? -Math.sin(ev * PI4) : 0;
        const inV = iv < 0.25 ? Math.sin(iv * PI4) : 0;
        c.ex.alpha = c.eClosed + (c.eOpen - c.eClosed) * exV;
        c.inn.alpha = c.iClosed + (c.iOpen - c.iClosed) * inV;
        this.wgPop(c.ex); this.wgPop(c.inn); this.wgPop(c.extr);
        c.extrEx = c.extr.r0;
        const bank = this.banks[c.bank];
        this.wgPush(c.extr, c.ex.r1, bank.last);
        this.intakeCollector += c.inn.r1;
        bank.collector += c.extr.r1;
        vib += c.snd;
      }
      // per-bank straight pipe + muffler
      for (let b = 0; b < 2; b++) {
        const B = this.banks[b];
        this.wgPop(B.pipe);
        let m0 = 0, m1 = 0;
        for (let j = 0; j < 4; j++) { this.wgPop(B.muff[j]); m0 += B.muff[j].r0; m1 += B.muff[j].r1; }
        B.m0 = m0; B.out = m1;
      }
      for (let k = 0; k < 8; k++) {
        const c = this.cyl[k];
        let crank = cp + c.off; crank -= Math.floor(crank);
        const inV = crank < 0.25 && crank > 0 ? Math.sin(crank * PI4) : 0;
        const intake = this.intakeCollector / 8 + intakeNoise * inV;
        this.wgPush(c.ex, (1 - Math.abs(c.ex.alpha)) * c.snd * 0.5, c.extrEx);
        this.wgPush(c.inn, (1 - Math.abs(c.inn.alpha)) * c.snd * 0.5, intake);
      }
      for (let b = 0; b < 2; b++) {
        const B = this.banks[b];
        if (B.pop > 0.01) { B.collector += B.pop * this.noise() * 2.0; B.pop *= 0.993; }
        this.wgPush(B.pipe, B.collector, B.m0);
        B.collector += B.pipe.r0;
        for (let j = 0; j < 4; j++) this.wgPush(B.muff[j], B.pipe.r1 / 4, 0);
      }
      vib = this.filt(this.vibLp, vib);
      const inMix = this.intakeCollector * this.volIntake * (0.35 + 0.65 * this.thr);
      const exL = B0.out * this.volExhaust, exR = B1.out * this.volExhaust;
      let l = (exL * 1.0 + exR * 0.45 + inMix * 0.6 + vib * this.volVib) * this.gain;
      let r = (exR * 1.0 + exL * 0.45 + inMix * 0.6 + vib * this.volVib) * this.gain;
      l -= this.filt(this.dcL, l); r -= this.filt(this.dcR, r);
      l = this.filt(this.toneL, l) * 0.6 + l * 0.4; r = this.filt(this.toneR, r) * 0.6 + r * 0.4;
      outL[s] = Math.tanh(l); outR[s] = Math.tanh(r);
    }
  }
}
