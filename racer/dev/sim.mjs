import { TRACKS } from '../src/tracks.js';
import { Track } from '../src/track.js';
import { Race } from '../src/race.js';
import { AIDriver } from '../src/ai.js';
const which = process.argv[2] || 'all';
for (const def of TRACKS) {
  if (which !== 'all' && def.id !== which) continue;
  const track = new Track(def);
  const race = new Race(track, { laps: 2, opponents: 5, difficulty: process.argv[3] || 'normal' });
  const pd = new AIDriver(race.player, track, { skill: 0.95, name: 'P' });
  race.startCountdown();
  const dt = 1 / 60; let t = 0; let respawns = 0, impacts = 0, bumps = 0, vmax = 0, maxDrift = 0;
  const origRespawn = race.respawn.bind(race); race.respawn = (k) => { respawns++; origRespawn(k); };
  while (t < 400) {
    pd.update(dt, race.cars, race.state === 'racing');
    race.update(dt, pd.input, 0.6);
    for (const c of race.cars) { for (const e of c.events) { if (e.type === 'impact') impacts++; if (e.type === 'bump') bumps++; } c.events.length = 0; vmax = Math.max(vmax, c.speed); maxDrift = Math.max(maxDrift, Math.abs(c.beta)); }
    t += dt;
    if (race.info.every(i => i.finished)) break;
  }
  console.log(`\n== ${def.id}  L=${track.L.toFixed(0)}m  simT=${t.toFixed(1)}s  respawns=${respawns} wallImpacts=${impacts} bumps=${bumps} vmax=${(vmax*3.6).toFixed(0)}km/h maxBeta=${maxDrift.toFixed(2)}`);
  for (const k of race.order) { const I = race.info[k]; console.log(`  ${I.place}. ${I.name.padEnd(6)} fin=${I.finished} time=${I.finishTime.toFixed(1)} laps=[${I.lapTimes.map(x => x.toFixed(1)).join(', ')}] p=${I.p.toFixed(0)}`); }
}
