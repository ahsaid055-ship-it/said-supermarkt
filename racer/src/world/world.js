// Assembles one Los Santos district around a track: road, barriers, terrain, city, lights, sky, ocean, weather flashes.
import * as THREE from 'three';
import { THEMES, makeSky, makeHeightFn, buildTerrain, buildOcean, buildPier, buildHillSign, buildCityLights, makeEnvironment } from './environment.js';
import { buildRoad, buildBarriers, buildGantry } from './road.js';
import { Streaks, Pools, Cones, Glows, syncFog } from './lights.js';
import { buildBuildings, facadeMaterials, buildSigns, buildStreetLights, buildPalms, buildSkyline, buildBillboards, makeRoofLights } from './city.js';
import { makeFacades, makeNeonAtlas, makeBillboards, makeGlowTexture, makeFrondTexture } from '../textures.js';
import { mulberry32 } from '../util.js';

const RAIN_FOG = { light: 0.8, heavy: 1.0, storm: 1.15 };

function palmSpots(track, heightAt, rnd, { spacing = 26, offset = 3.5, maxKappa = 1, chance = 0.75, minH = 9, varH = 6, sides = [1, -1], filter } = {}) {
  const out = []; const step = Math.max(1, Math.round(spacing / track.ds));
  for (let i = 0; i < track.N; i += step) {
    if (Math.abs(track.kappa[i]) > maxKappa) continue;
    for (const side of sides) {
      if (rnd() > chance) continue;
      const d = side * (track.hw[i] + track.shoulder + offset + rnd() * 1.5);
      const x = track.px[i] + track.nx[i] * d, z = track.pz[i] + track.nz[i] * d;
      const r = heightAt.road(x, z); if (r.dist < r.hw + track.shoulder + 2.5) continue;   // too close to another part of the track
      if (filter && !filter(x, z)) continue;
      out.push({ x, y: heightAt(x, z) - 0.2, z, h: minH + rnd() * varH, yaw: rnd() * Math.PI * 2 });
    }
  }
  return out;
}

export class World {
  /** q: quality preset object (settings.QUALITY[x]); rain: 'off' | 'light' | 'heavy' */
  constructor(renderer, track, q, rain = 'heavy') {
    const theme = this.theme = track.def.theme;
    const T = this.T = THEMES[theme];
    const b = track.bounds;
    let seed = 0; for (const ch of track.def.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = mulberry32(seed);
    this.track = track; this.q = q; this.rain = rain;
    const group = this.group = new THREE.Group(); group.name = 'world';
    this.fog = new THREE.FogExp2(T.fog, T.density * (RAIN_FOG[rain] ?? 1));
    this.time = 0; this.flash = 0; this.pulses = []; this.nextBolt = 5 + rnd() * 6; this.onThunder = null;
    this.materialsWithFog = [];

    // sky + lights
    this.sky = makeSky(theme); group.add(this.sky);
    this.hemi = new THREE.HemisphereLight(T.hemiSky, T.hemiGround, T.hemi); group.add(this.hemi);
    this.boltLight = new THREE.DirectionalLight(0xbfd0ff, 0); this.boltLight.position.set(-300, 600, 200); group.add(this.boltLight);

    this.glowTex = makeGlowTexture(128);
    const streaks = this.streaks = new Streaks(1100);
    const pools = this.pools = new Pools(500);
    const glows = this.glows = new Glows(2000, this.glowTex);
    const cones = this.cones = q.volumetrics ? new Cones(260) : null;
    const sys = { streaks, pools, glows, cones };

    // ground + road
    const heightAt = this.heightAt = makeHeightFn(track, theme);
    this.road = buildRoad(track, theme); group.add(this.road);
    this.barriers = buildBarriers(track, theme); group.add(this.barriers);
    this.gantry = buildGantry(track, T.accent); group.add(this.gantry.group);
    this.terrain = buildTerrain(track, theme, heightAt, q.terrainCell || 10, theme === 'hills' ? 700 : 650); group.add(this.terrain);
    group.add(buildStreetLights(track, theme, sys, rnd));
    for (const r of this.barriers.userData.reflectors || []) if (rnd() < 0.35) glows.add(r.x, r.y + 0.62, r.z, 0.14, new THREE.Color(1, 0.55, 0.1), 1.4);

    // gantry glow + accent reflection
    const acc = new THREE.Color(T.accent);
    const gp = this.gantry.pos;
    streaks.add(gp.x, gp.y - 0.8, gp.z, track.py[0], acc, 1.2, 2.5);
    glows.add(gp.x, gp.y - 0.8, gp.z, 3.5, acc, 0.5, 1);

    // city
    const facades = this.facades = makeFacades(seed % 97 + 3);
    const fmats = facadeMaterials(facades, theme === 'downtown' ? 1.15 : 1.0);
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.8, metalness: 0.1 });
    const neon = makeNeonAtlas();
    let bOpts;
    if (theme === 'downtown') bOpts = { margin: 380, block: 64, street: 20, density: 0.95, minH: 14, varH: 30, coreBoost: 120, coreRadius: 380, maxH: 280, clearance: 6, signChance: 0.85 };
    else if (theme === 'coast') bOpts = { margin: 420, block: 60, street: 28, density: 0.75, minH: 8, varH: 20, coreBoost: 55, coreRadius: 320, coreOffset: [180, 280], maxH: 150, clearance: 9, signChance: 0.6, filter: (x) => x > b.minX + 45 };
    else bOpts = { margin: 170, block: 34, street: 26, density: 0.42, minH: 5, varH: 5, coreBoost: 0, coreRadius: 1, maxH: 12, clearance: 10, maxClear: 110, signChance: 0 };
    const B = buildBuildings(track, heightAt, facades, bOpts, rnd);
    for (const m of B.meshes) group.add(new THREE.Mesh(m.geometry, fmats[m.style]));
    if (B.roof) group.add(new THREE.Mesh(B.roof, roofMat));
    if (B.signSpots.length) group.add(buildSigns(B.signSpots, neon, streaks, rnd, glows));
    if (theme === 'downtown') makeRoofLights(B.roofLights, glows);
    this.buildingCount = B.meshes.reduce((a, m) => a + m.geometry.index.count / 24, 0) | 0;

    // billboards
    group.add(buildBillboards(track, heightAt, makeBillboards(), sys, rnd, theme === 'hills' ? 2 : 4));

    // palms
    let palms = [];
    if (theme === 'coast') palms = palmSpots(track, heightAt, rnd, { spacing: 22, maxKappa: 0.006, chance: 0.8, minH: 10, varH: 7 });
    else if (theme === 'downtown') palms = palmSpots(track, heightAt, rnd, { spacing: 30, maxKappa: 0.0015, chance: 0.7, minH: 9, varH: 5 });
    else palms = palmSpots(track, heightAt, rnd, { spacing: 60, maxKappa: 0.01, chance: 0.35, minH: 8, varH: 5, offset: 5 });
    if (palms.length) group.add(buildPalms(palms, makeFrondTexture()));

    // far scenery
    if (theme === 'downtown') {
      this.skyline = buildSkyline(b.cx, b.cz, 900, 1700, 240, facades, rnd, T.fog, 0, [0, Math.PI * 2], 1.15);
    } else if (theme === 'coast') {
      this.skyline = buildSkyline(b.cx + 150, b.cz, 950, 1650, 170, facades, rnd, T.fog, 4, [-1.3, 1.3], 0.95);
      this.ocean = buildOcean(); group.add(this.ocean);
      const coastX = b.minX - 55;
      this.pier = buildPier(coastX + 12, b.minZ + (b.maxZ - b.minZ) * 0.3, 3.4, glows, streaks, pools); group.add(this.pier);
    } else {
      this.skyline = buildSkyline(b.cx, b.minZ - 1150, 0, 430, 80, facades, rnd, T.fog, -95, [0, Math.PI * 2], 1.6, 0.0008);
      group.add(buildCityLights(b.cx, b.minZ - 1000, 2800, 1300, -88, seed, 1));
      const sx = b.cx + 60, sz = b.maxZ + 270;
      group.add(buildHillSign(sx, heightAt(sx, sz) + 2, sz, Math.PI, glows));
    }
    if (this.skyline) group.add(this.skyline);
    if (this.skyline?.userData.tops) for (const p of this.skyline.userData.tops) glows.add(p[0], p[1], p[2], 4, new THREE.Color(1, 0.1, 0.05), 1.2);

    group.add(streaks.mesh, pools.mesh, glows.mesh); if (cones) group.add(cones.mesh);
    for (const u of [streaks.uniforms, pools.uniforms, glows.uniforms, cones?.uniforms]) if (u) this.materialsWithFog.push(u);
    this.syncFog();

    // the reflection probe camera (layer 1) sees the world but not the cars
    group.traverse(o => o.layers.enable(1));
    this.envTex = makeEnvironment(renderer, theme);
    this.stats = { buildings: this.buildingCount, palms: palms.length, streaks: streaks.count, glows: glows.count, pools: pools.count, cones: cones ? cones.count : 0 };
  }

  attach(scene) { scene.add(this.group); scene.fog = this.fog; scene.environment = this.envTex; scene.background = null; }

  setRain(rain) { this.rain = rain; this.fog.density = this.T.density * (RAIN_FOG[rain] ?? 1); this.syncFog(); }

  syncFog() { for (const u of this.materialsWithFog) syncFog(u, this.fog); }

  strike() {
    const s = 0.6 + Math.random() * 0.5;
    const t0 = this.time;
    this.pulses.push({ t: t0, a: s }, { t: t0 + 0.09, a: s * 0.5 }, { t: t0 + 0.2 + Math.random() * 0.1, a: s * 0.9 });
    if (Math.random() < 0.5) this.pulses.push({ t: t0 + 0.45, a: s * 0.6 });
    this.boltLight.position.set((Math.random() - 0.5) * 1200, 700, (Math.random() - 0.5) * 1200);
    if (this.onThunder) this.onThunder(0.6 + Math.random() * 2.2, s);
  }

  update(dt, camera) {
    this.time += dt; const t = this.time;
    if (this.rain !== 'light') { this.nextBolt -= dt; if (this.nextBolt <= 0) { this.strike(); this.nextBolt = this.rain === 'storm' ? 6 + Math.random() * 9 : 14 + Math.random() * 22; } }
    this.flash = Math.max(0, this.flash - dt * 7);
    for (let i = this.pulses.length - 1; i >= 0; i--) if (this.pulses[i].t <= t) { this.flash = Math.max(this.flash, this.pulses[i].a); this.pulses.splice(i, 1); }
    const f = this.flash;
    this.sky.position.copy(camera.position);
    const su = this.sky.userData.uniforms; su.uTime.value = t; su.uFlash.value = f;
    this.hemi.intensity = this.T.hemi + f * 2.2; this.boltLight.intensity = f * 5;
    const ru = this.road.userData.uniforms; ru.uTime.value = t; ru.uRain.value = this.rain === 'light' ? 0.7 : 1;
    this.streaks.uniforms.uTime.value = t;
    if (this.cones) { this.cones.uniforms.uTime.value = t; this.cones.uniforms.uRain.value = this.rain === 'light' ? 0.6 : 1; }
    if (this.ocean) this.ocean.userData.uniforms.uTime.value = t;
    if (this.pier) this.pier.userData.wheel.rotation.z = t * 0.06;
    if (this.skyline) for (const m of this.skyline.userData.materials) m.uniforms.uFlash.value = f * 0.25;
  }

  dispose() {
    const seen = new Set();
    this.group.traverse(o => {
      if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        if (seen.has(m)) continue; seen.add(m);
        for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); }
        if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value && u.value.isTexture && !seen.has(u.value)) { seen.add(u.value); u.value.dispose(); }
        m.dispose();
      }
    });
    this.envTex?.dispose();
    this.group.removeFromParent();
  }
}
