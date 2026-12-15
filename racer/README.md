# LS Nights

A 3D street racer set in a rainy, night-time take on Los Santos. You drive a Porsche 911 Carrera 4S against up to 7 AI rivals on three tracks:

- **Downtown Rush**: neon canyons, 90° corners and a long boulevard straight.
- **Vinewood Hills**: a twisting canyon road with hairpins, with the city glowing below.
- **Del Perro Coast**: a fast coastal highway past the pier and the ferris wheel.

It's built with three.js and runs in any WebGL2 browser. For Android it ships as a small WebView APK.

## Features

- **Driving**
  - Drift-capable car physics: tyre model, load transfer, AWD, 7-speed gearbox, launch control, nitro and handbrake drifts.
  - Optional drift and stability assist.
- **Rivals**: AI drivers that follow a racing line, overtake, use nitro, and stay close through rubber-banding.
- **Wet night look (fake ray tracing)**
  - Mirror streaks on the wet asphalt for every light.
  - Light pools on the road, volumetric lamp cones with rain falling through them.
  - A live reflection probe on the player's car.
  - Bloom, lightning storms, rain on the lens.
- **Speed sensation**: FOV and camera pull that grow with speed, radial speed blur, chromatic aberration, camera buzz, rain streaks stretched by speed, and wind noise.
- **Audio**, all synthesized live with no samples:
  - A physically modelled cross-plane V8 that follows rpm and throttle, with crackles and pops on lift-off and shift cuts.
  - Doppler fly-bys from the AI cars.
  - A procedural soundtrack: trap, darksynth, drum & bass and lo-fi.
- **Interface**: settings for graphics, audio, controls and gameplay. Touch buttons, tilt or slider steering, keyboard and gamepad all work.

## Build

```sh
npm install
npm run build              # -> dist/www (static web build)
tools/setup-android-sdk.sh # once: downloads build-tools + platform into ~/android-sdk
tools/build-apk.sh 1 1.0   # -> dist/LS-Nights.apk (debug-signed)
```

The APK build doesn't use Gradle. It runs `aapt2` → `javac` → `d8` → `zipalign` → `apksigner`.

The first build creates a signing key at `android/debug.keystore`, which is kept out of git. Keep it if you want later builds to install over an existing one.

### Dev helpers

- `dev/play.mjs`: headless smoke test of the built game. It walks through the menus, runs a race and saves screenshots.
- `dev/diag.mjs`: freezes a race moment and screenshots it with single effects toggled.
- `dev/sim.mjs`: headless AI race on every track, for checking physics and AI.
- `dev/func.mjs`: functional checks: touch driving, the Android back button in every screen, pause and resume, settings changes, restart and quit.
- `dev/bridge.mjs`: checks the app-only paths (Exit button, vibration) against a stand-in for the Android bridge.

A ready-built APK is in `release/LS-Nights.apk`.

## Credits

- **Car model**: "(FREE) Porsche 911 Carrera 4S" by Karol Miklas, licensed CC BY-SA 4.0. It was optimised and re-materialed for real-time use; the adapted model in `assets/` is shared under the same licence.
- **Engine sound**: the waveguide engine model is ported from [enginesound](https://github.com/DasEtwas/enginesound) by DasEtwas (MIT) and extended to a V8 with two exhaust banks.
- **Rendering**: [three.js](https://threejs.org) (MIT).
