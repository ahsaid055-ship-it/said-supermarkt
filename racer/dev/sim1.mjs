import { TRACKS } from '../src/tracks.js';
import { Track } from '../src/track.js';
import { Vehicle } from '../src/vehicle.js';
import { AIDriver } from '../src/ai.js';
const def = TRACKS.find(t => t.id === (process.argv[2] || 'downtown'));
const track = new Track(def);
const car = new Vehicle(track, {});
car.reset(5, 0);
const ai = new AIDriver(car, track, { skill: +(process.argv[3] || 0.95) });
const dt = 1 / 120; let t = 0, impacts = 0, p = 0, lastS = car.loc.s, lapT = 0;
const log = [];
while (t < 200) {
  ai.update(dt, [car], true);
  car.step(dt, ai.input, 0.5);
  for (const e of car.events) if (e.type === 'impact') { impacts++; if (impacts < 15) log.push(`  IMPACT t=${t.toFixed(1)} s=${car.loc.s.toFixed(0)} v=${car.speed.toFixed(1)} pow=${e.power.toFixed(1)} beta=${car.beta.toFixed(2)} vt=${track.vt[car.loc.i].toFixed(1)} k=${track.kappa[car.loc.i].toFixed(4)}`); }
  car.events.length = 0;
  let ds = car.loc.s - lastS; if (ds < -track.L / 2) ds += track.L; lastS = car.loc.s; p += ds;
  t += dt;
  if (Math.round(t * 120) % 240 === 0 && t < 80) log.push(`t=${t.toFixed(0)} s=${car.loc.s.toFixed(0)} v=${(car.speed * 3.6).toFixed(0)} vt=${(track.vt[car.loc.i] * 3.6).toFixed(0)} g=${car.gear} rpm=${car.rpm.toFixed(0)} d=${car.loc.d.toFixed(1)} rl=${track.rl[car.loc.i].toFixed(1)} beta=${car.beta.toFixed(2)} r=${car.r.toFixed(2)} st=${ai.input.steer.toFixed(2)} thr=${ai.input.throttle.toFixed(2)} brk=${ai.input.brake.toFixed(2)}`);
  if (p >= track.L) { log.push(`LAP ${t.toFixed(1)}s (ideal ${track.vt.reduce((a, v) => a + track.ds / v, 0).toFixed(1)}s) impacts=${impacts}`); break; }
}
console.log(log.join('\n'));
