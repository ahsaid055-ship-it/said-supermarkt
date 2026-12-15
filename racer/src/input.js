// Controls: keyboard, on-screen touch buttons, tilt steering, steering slider, gamepad.
import { clamp } from './util.js';

export class Input {
  constructor(settings) {
    this.settings = settings;
    this.keys = new Set(); this.touch = { left: 0, right: 0, gas: 0, brake: 0, hand: 0, nitro: 0 };
    this.state = { steer: 0, throttle: 0, brake: 0, handbrake: 0, nitro: 0 };
    this.tilt = 0; this.tiltCenter = null; this.slider = null; this.sliderSteer = 0;
    this.handlers = {}; this.enabled = true;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return; this.keys.add(e.code);
      if (e.code === 'KeyC') this.emit('camera');
      if (e.code === 'Escape' || e.code === 'KeyP') this.emit('pause');
      if (e.code === 'KeyR') this.emit('reset');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); for (const k in this.touch) this.touch[k] = 0; });
    window.addEventListener('devicemotion', (e) => {
      const g = e.accelerationIncludingGravity; if (!g || g.y == null) return;
      const ang = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 90;
      // landscape: rotating the phone like a steering wheel moves gravity along the device y axis
      const sgn = ang === 270 || ang === -90 ? -1 : 1;
      this.tilt = clamp((g.y / 9.81) * sgn, -1, 1);
    });
  }
  on(name, fn) { (this.handlers[name] ||= []).push(fn); }
  emit(name) { for (const fn of this.handlers[name] || []) fn(); }
  calibrate() { this.tiltCenter = this.tilt; }

  /** bind touch controls inside root: elements with data-ctl="left|right|gas|brake|hand|nitro|camera|pause" and a .steer-zone for the slider */
  bindTouch(root) {
    const press = (el, on) => {
      const k = el.dataset.ctl; if (!k) return;
      if (k in this.touch) { this.touch[k] = on ? 1 : 0; el.classList.toggle('on', !!on); if (on && navigator.vibrate && this.settings.get('vibration')) try { navigator.vibrate(8); } catch (e) { /* */ } }
      else if (on) this.emit(k);
    };
    const active = new Map();   // pointerId -> element
    const find = (x, y) => { const el = document.elementFromPoint(x, y); return el ? el.closest('[data-ctl]') : null; };
    root.addEventListener('pointerdown', (e) => {
      const zone = e.target.closest('.steer-zone');
      if (zone && this.settings.get('steering') === 'slider') { this.slider = { id: e.pointerId, x0: e.clientX }; e.preventDefault(); return; }
      const el = find(e.clientX, e.clientY); if (!el) return;
      e.preventDefault(); active.set(e.pointerId, el); press(el, true);
      try { root.setPointerCapture(e.pointerId); } catch (err) { /* */ }
    });
    root.addEventListener('pointermove', (e) => {
      if (this.slider && this.slider.id === e.pointerId) { this.sliderSteer = clamp(-(e.clientX - this.slider.x0) / 70, -1, 1); return; }
      if (!active.has(e.pointerId)) return;
      const prev = active.get(e.pointerId); const el = find(e.clientX, e.clientY);
      // allow sliding a finger between left/right and gas/brake
      if (el && el !== prev && ['left', 'right', 'gas', 'brake'].includes(el.dataset.ctl) && ['left', 'right', 'gas', 'brake'].includes(prev.dataset.ctl)) {
        press(prev, false); press(el, true); active.set(e.pointerId, el);
      }
    });
    const up = (e) => {
      if (this.slider && this.slider.id === e.pointerId) { this.slider = null; this.sliderSteer = 0; return; }
      const el = active.get(e.pointerId); if (el) { press(el, false); active.delete(e.pointerId); }
    };
    root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up); root.addEventListener('lostpointercapture', up);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  update() {
    const k = this.keys, T = this.touch, S = this.settings;
    let steer = 0, gas = 0, brake = 0, hand = 0, nitro = 0;
    if (k.has('ArrowLeft') || k.has('KeyA')) steer += 1;
    if (k.has('ArrowRight') || k.has('KeyD')) steer -= 1;
    if (k.has('ArrowUp') || k.has('KeyW')) gas = 1;
    if (k.has('ArrowDown') || k.has('KeyS')) brake = 1;
    if (k.has('Space')) hand = 1;
    if (k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyN')) nitro = 1;
    const mode = S.get('steering');
    if (mode === 'buttons') steer += (T.left - T.right);
    else if (mode === 'tilt') { if (this.tiltCenter === null) this.tiltCenter = 0; steer += clamp(-(this.tilt - this.tiltCenter) * 2.6 * S.get('tiltSens'), -1, 1); }
    else if (mode === 'slider') steer += this.sliderSteer;
    gas = Math.max(gas, T.gas); brake = Math.max(brake, T.brake); hand = Math.max(hand, T.hand); nitro = Math.max(nitro, T.nitro);
    // gamepad
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const ax = p.axes[0] || 0; if (Math.abs(ax) > 0.12) steer -= ax;
      const b = (i) => (p.buttons[i] ? p.buttons[i].value || (p.buttons[i].pressed ? 1 : 0) : 0);
      gas = Math.max(gas, b(7), b(0)); brake = Math.max(brake, b(6)); hand = Math.max(hand, b(2), b(5)); nitro = Math.max(nitro, b(1), b(4));
      if (p.buttons[9]?.pressed && !this._padStart) this.emit('pause'); this._padStart = p.buttons[9]?.pressed;
      if (p.buttons[3]?.pressed && !this._padCam) this.emit('camera'); this._padCam = p.buttons[3]?.pressed;
      if (Math.abs(ax) > 0.12) break;
    }
    if (S.get('autoGas') && brake < 0.5) gas = Math.max(gas, 1);
    steer = clamp(steer * (mode === 'buttons' ? S.get('steerSens') : 1), -1, 1);
    const st = this.state;
    st.steer = this.enabled ? steer : 0; st.throttle = this.enabled ? gas : 0; st.brake = this.enabled ? brake : 0;
    st.handbrake = this.enabled ? hand : 0; st.nitro = this.enabled ? nitro : 0;
    return st;
  }
}
