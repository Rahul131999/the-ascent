// ============================================================================
//  scene.js — the 3D orchestrator.
//
//  This file wires the modules in ./src together and owns the runtime: the
//  renderer, camera, the follow-rig that walks the team up the trail, the
//  time-of-day + weather updates, and the render loop. Each piece of the world
//  lives in its own focused module:
//
//    src/heightfield.js  the mountain's shape (shared ground-height function)
//    src/sky.js          sky dome, fog, sun + shadows, day→dusk arc
//    src/terrain.js      the mountain mesh
//    src/trail.js        the path (draped into the slope), branches, rest stops
//    src/water.js        rivers + waterfall
//    src/scenery.js      ranges, forest, rocks, meadows, clouds, birds, stars
//    src/characters.js   the leader, crew and dog
//    src/camp.js         the summit campfire
//    src/postfx.js       optional bloom
//
//  Public API (used by app.js): createScene(canvas, opts) → { setProgress,
//  start, stop, onResize }, and hasWebGL().
// ============================================================================

import * as THREE from "three";
import { clamp01, smoothstep, easeInOut } from "./src/math.js";
import { terrainHeight } from "./src/heightfield.js";
import { createSky } from "./src/sky.js";
import { buildTerrain } from "./src/terrain.js";
import { buildTrail, makeTrailClearance, buildBridge } from "./src/trail.js";
import { buildHiker, buildDog } from "./src/characters.js";
import { buildCamp } from "./src/camp.js";
import { buildPassage } from "./src/passage.js";
import { buildRivers, buildWaterfall } from "./src/water.js";
import {
  buildRanges, buildTrees, buildRocks, buildMeadows,
  buildClouds, buildBirds, buildMotes, buildStars,
} from "./src/scenery.js";
import { setupBloom } from "./src/postfx.js";

/** Set castShadow + receiveShadow on every mesh under an object. */
function enableShadows(obj) {
  obj.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
}

// The crew that climbs with the leader — each offset ahead on the trail with a
// side offset and its own stride phase so they don't move in lockstep.
const CREW = [
  { tOff: 0.018, side: 0.9, phase: 1.1, opts: { jacket: "#3f7cc2", pack: "#d8dee4", pants: "#33384a", hat: "cap", hatColor: "#2a3a5a" } },
  { tOff: 0.033, side: -0.8, phase: 2.4, opts: { jacket: "#4bb054", pack: "#caa04c", pants: "#3a3320", hat: "beanie", hatColor: "#b5482f" } },
  { tOff: 0.05, side: 0.6, phase: 0.6, opts: { jacket: "#c765b0", pack: "#8a9096", pants: "#33384a", hat: "beanie", hatColor: "#2f5d6a" } },
];

// Feet rest just on top of the draped path (which sits ~0.12 above the ground),
// so every figure always stands *on* the trail instead of sinking into the slope.
const TRAIL_SURFACE = 0.14;

// The narrow cliff-side rope passage near the top of the climb. Through this
// window the team steady themselves on the handline as they move across.
const PASS_T0 = 0.70, PASS_T1 = 0.84, PASS_TR = (PASS_T0 + PASS_T1) / 2;

export function createScene(canvas, opts = {}) {
  const reduced = !!opts.reducedMotion;
  const waypointCount = opts.waypointCount || 6;

  // ---- Renderer (filmic tone mapping + soft shadows) ---------------------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x0b1020, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.5, 1400);

  // ---- World -------------------------------------------------------------
  const sky = createSky(scene);
  scene.add(buildTerrain());
  scene.add(buildRanges());

  // Build the trail first so scenery can keep clear of the walkable corridor.
  const { curve: trail, group: trailGroup } = buildTrail(waypointCount);
  scene.add(trailGroup);
  const clearOfTrail = makeTrailClearance(trail);

  scene.add(buildTrees(clearOfTrail));
  scene.add(buildRocks(clearOfTrail));
  scene.add(buildMeadows(clearOfTrail));

  const clouds = buildClouds();
  scene.add(clouds);
  const rivers = buildRivers();
  scene.add(rivers.group);
  const bridge = buildBridge(rivers.bridgeSpot);
  enableShadows(bridge);
  scene.add(bridge);
  const waterfall = buildWaterfall();
  scene.add(waterfall.group);
  const birds = buildBirds();
  scene.add(birds.group);

  // ---- The team ----------------------------------------------------------
  const hiker = buildHiker();
  scene.add(hiker.group);
  const dog = buildDog();
  scene.add(dog.group);
  const crew = CREW.map((c) => {
    const rig = buildHiker(c.opts);
    scene.add(rig.group);
    return { rig, ...c };
  });

  // ---- Cliff-side rope passage near the top ------------------------------
  const passage = buildPassage(trail, PASS_TR);
  enableShadows(passage.group);
  scene.add(passage.group);

  // ---- Summit camp -------------------------------------------------------
  const campCenter = new THREE.Vector3(10, terrainHeight(10, -6) + 0.2, -6);
  const camp = buildCamp(campCenter);
  scene.add(camp.group);

  // ---- Atmosphere --------------------------------------------------------
  const motes = buildMotes();
  scene.add(motes.points);
  const stars = buildStars();
  scene.add(stars.points);

  // Shadows for the characters, crew and camp.
  enableShadows(hiker.group);
  enableShadows(dog.group);
  crew.forEach((c) => enableShadows(c.rig.group));
  enableShadows(camp.group);

  // ------------------------------------------------------------------------
  //  Follow rig: walk the team up the trail and trail the camera behind them.
  //  At the summit the camera settles into the campfire scene.
  // ------------------------------------------------------------------------
  const UP = new THREE.Vector3(0, 1, 0);
  const _p = new THREE.Vector3(), _look = new THREE.Vector3(), _out = new THREE.Vector3();
  const _ahead = new THREE.Vector3(), _behind = new THREE.Vector3(), _dir = new THREE.Vector3();
  const _dp = new THREE.Vector3();
  const _cp = new THREE.Vector3(), _ca = new THREE.Vector3(), _cb = new THREE.Vector3();
  const _cdir = new THREE.Vector3(), _cout = new THREE.Vector3();
  const _campPos = new THREE.Vector3(), _campLook = new THREE.Vector3();

  /** Reach the rope-side (outward) arm out to steady on the handline, blended
   *  in by `mix`. Picks the arm on the cliff side from the figure's heading. */
  function holdRope(rig, yaw, mix) {
    const sideDot = -_out.x * Math.cos(yaw) + _out.z * Math.sin(yaw);
    const arm = sideDot >= 0 ? rig.armR : rig.armL;
    arm.rotation.z = (sideDot >= 0 ? -1 : 1) * 1.15 * mix;
    arm.rotation.x = arm.rotation.x * (1 - mix) + 0.25 * mix;
  }

  /** Position a walking figure `rig` at trail parameter `ct` with side offset. */
  function placeWalker(rig, ct, side, ph) {
    trail.getPointAt(ct, _cp);
    trail.getPointAt(clamp01(ct + 0.012), _ca);
    trail.getPointAt(clamp01(ct - 0.012), _cb);
    _cdir.subVectors(_ca, _cb); _cdir.y = 0;
    if (_cdir.lengthSq() < 1e-4) _cdir.copy(_dir);
    _cdir.normalize();
    _cout.set(_cp.x, 0, _cp.z);
    if (_cout.lengthSq() < 1e-3) _cout.copy(_cdir);
    _cout.normalize();
    // Stand on the ground under this walker's *own* footfall (sampling the
    // terrain at their offset x/z, not the trail centre) so side-steppers and
    // the smoothed curve's dips never leave anyone sunk into the slope.
    const gx = _cp.x + _cout.x * side;
    const gz = _cp.z + _cout.z * side;
    const bob = Math.abs(Math.sin(ph)) * 0.07;
    rig.group.position.set(gx, terrainHeight(gx, gz) + TRAIL_SURFACE + bob, gz);
    rig.group.rotation.y = Math.atan2(_cdir.x, _cdir.z);
    const sw = Math.sin(ph) * 0.32;
    rig.legL.rotation.x = sw;
    rig.legR.rotation.x = -sw;
    rig.armL.rotation.x = -sw * 0.5;
    rig.armR.rotation.x = sw * 0.5;
  }

  function placeRig(t, phase) {
    const tt = clamp01(t);
    trail.getPointAt(tt, _p);
    trail.getPointAt(clamp01(tt + 0.012), _ahead);
    trail.getPointAt(clamp01(tt - 0.012), _behind);
    _dir.subVectors(_ahead, _behind); _dir.y = 0;
    if (_dir.lengthSq() < 1e-4) _dir.set(0, 0, 1);
    _dir.normalize();
    _out.set(_p.x, 0, _p.z);
    if (_out.lengthSq() < 1e-3) _out.copy(_dir);
    _out.normalize();

    const summit = smoothstep(0.85, 1.0, t);

    // How much the team steady themselves on the rope through the cliff passage
    // (0 at the window edges, 1 across the middle).
    let passMix = 0;
    if (t > PASS_T0 && t < PASS_T1) {
      const u = (t - PASS_T0) / (PASS_T1 - PASS_T0);
      passMix = smoothstep(0, 0.2, u) * (1 - smoothstep(0.8, 1, u));
    }

    // Leader (walks the path flush with the ground — grounded on the terrain
    // directly beneath, not the smoothed curve height, so he never sinks in).
    const bob = Math.abs(Math.sin(phase)) * 0.07;
    hiker.group.position.set(_p.x, terrainHeight(_p.x, _p.z) + TRAIL_SURFACE + bob, _p.z);
    hiker.group.rotation.y = Math.atan2(_dir.x, _dir.z);
    const sw = Math.sin(phase) * 0.32;
    hiker.legL.rotation.x = sw;
    hiker.legR.rotation.x = -sw;
    hiker.armL.rotation.x = -sw * 0.5;
    hiker.armR.rotation.x = sw * 0.5;
    if (passMix > 0) holdRope(hiker, hiker.group.rotation.y, passMix);
    hiker.group.visible = summit < 0.6;

    // Dog, trotting a little ahead and to the side (grounded on its own footfall).
    trail.getPointAt(clamp01(tt + 0.014), _dp);
    const dgx = _dp.x + _out.x * 0.9;
    const dgz = _dp.z + _out.z * 0.9;
    const dogBob = Math.abs(Math.sin(phase * 1.6)) * 0.06;
    dog.group.position.set(dgx, terrainHeight(dgx, dgz) + TRAIL_SURFACE + dogBob, dgz);
    dog.group.rotation.y = Math.atan2(_dir.x, _dir.z);
    const trot = Math.sin(phase * 1.6) * 0.5;
    dog.legs[0].rotation.x = trot;
    dog.legs[3].rotation.x = trot;
    dog.legs[1].rotation.x = -trot;
    dog.legs[2].rotation.x = -trot;
    dog.tail.rotation.z = Math.sin(phase * 2.2) * 0.28;
    dog.group.visible = summit < 0.6;

    // Crew, staggered ahead of the leader (they steady on the rope too).
    for (const c of crew) {
      placeWalker(c.rig, clamp01(tt + c.tOff), c.side, phase + c.phase);
      c.rig.group.visible = summit < 0.5;
      if (passMix > 0) holdRope(c.rig, c.rig.group.rotation.y, passMix);
    }

    // Follow camera → blends into a fixed campfire view at the summit.
    const intro = 1 - smoothstep(0.0, 0.12, t);
    const back = 8 + intro * 30;
    const side = 6 + intro * 12;
    const up = 5.5 + intro * 20;
    camera.position.copy(_p).addScaledVector(_dir, -back).addScaledVector(_out, side).addScaledVector(UP, up);
    _look.copy(_p).addScaledVector(_dir, 3).addScaledVector(UP, 2.4);
    if (summit > 0) {
      _campPos.set(campCenter.x + 2, campCenter.y + 6.5, campCenter.z + 13.5);
      _campLook.set(campCenter.x, campCenter.y + 1.3, campCenter.z);
      camera.position.lerp(_campPos, summit);
      _look.lerp(_campLook, summit);
    }
    camera.lookAt(_look);
  }

  // ------------------------------------------------------------------------
  //  Runtime state + loop
  // ------------------------------------------------------------------------
  let targetT = 0, currentT = 0, prevT = 0, walkPhase = 0, time = 0;
  let running = false, raf = 0;
  let composer = null, bloomPass = null;

  // Cinematic opening: a crane-down summit reveal. The camera starts as a high
  // aerial gazing up at the distant peak, then arcs down and forward — through
  // clearing mist (a DOM overlay) — to settle behind the team at the trailhead.
  const INTRO_DUR = 4.4;                    // seconds (wall-clock, framerate-independent)
  let introActive = false, introStart = 0, introPosed = false;
  let onIntroProgress = null, onIntroEnd = null;
  const _introStartPos = new THREE.Vector3(), _introStartLook = new THREE.Vector3();
  const _introEndPos = new THREE.Vector3(), _introEndLook = new THREE.Vector3();

  function playIntro(onProgress, onEnd) {
    onIntroProgress = onProgress || null;
    onIntroEnd = onEnd || null;
    if (reduced) { introActive = false; if (onIntroEnd) { const cb = onIntroEnd; onIntroEnd = null; cb(); } return; }
    introActive = true;
    introPosed = false;
    introStart = performance.now();
  }
  function endIntro() {
    if (!introActive) return;
    introActive = false;
    camera.fov = 55;
    camera.updateProjectionMatrix();
    const cb = onIntroEnd; onIntroEnd = null;
    if (cb) cb();
  }
  /** Crane the camera from a high aerial (gazing at the peak) down to the normal
   *  follow framing over the intro. The follow pose that `placeRig` just wrote
   *  into `camera`/`_look` is the landing target; the aerial start is captured
   *  once so the descent never jumps. `k` runs 0→1 across INTRO_DUR. */
  function applyIntroCamera(k) {
    // Landing target = the follow pose placeRig produced this frame.
    _introEndPos.copy(camera.position);
    _introEndLook.copy(_look);
    if (!introPosed) {
      // High, pulled back over the trailhead, gazing at the distant summit.
      _introStartPos.set(_introEndPos.x - 12, _introEndPos.y + 96, _introEndPos.z + 58);
      _introStartLook.set(campCenter.x, campCenter.y + 12, campCenter.z);
      introPosed = true;
    }
    const e = easeInOut(k);
    camera.position.lerpVectors(_introStartPos, _introEndPos, e);
    _look.lerpVectors(_introStartLook, _introEndLook, e);
    camera.fov = 62 - 7 * e;               // a touch wide up high → normal on landing
    camera.updateProjectionMatrix();
    camera.lookAt(_look);
  }

  // Load bloom lazily; render plainly until (and unless) it's ready.
  if (!reduced) {
    setupBloom(renderer, scene, camera).then((fx) => {
      if (fx) { composer = fx.composer; bloomPass = fx.bloomPass; }
    });
  }
  const renderFrame = () => (composer ? composer.render() : renderer.render(scene, camera));

  function applyLook(t) {
    const s = sky.update(t, camera);
    stars.points.material.opacity = s.star;
    motes.points.material.opacity = 0.1 + t * 0.25;
  }

  function frame() {
    if (!running) return;
    raf = requestAnimationFrame(frame);

    currentT += (targetT - currentT) * (reduced ? 1 : 0.08);
    if (Math.abs(targetT - currentT) < 0.0002) currentT = targetT;

    time += 0.016;
    const move = Math.abs(currentT - prevT);
    prevT = currentT;
    walkPhase += reduced ? 0 : Math.min(move * 240, 0.4);

    placeRig(currentT, walkPhase);
    if (introActive) {
      const k = clamp01((performance.now() - introStart) / (INTRO_DUR * 1000));
      applyIntroCamera(k);                   // crane down from the peak → trailhead
      if (onIntroProgress) onIntroProgress(k);
      if (k >= 1) endIntro();
    }
    applyLook(currentT);

    if (!reduced) {
      motes.update(time);
      stars.points.rotation.y = time * 0.005;
      clouds.rotation.y = time * 0.006;
      birds.update(time);
      rivers.update(time);
      waterfall.update(time);
      camp.update(time); // flame flicker, embers, lantern, smoke + all the steam
    }

    renderFrame();
  }

  // ------------------------------------------------------------------------
  //  Public API
  // ------------------------------------------------------------------------
  function setProgress(t) {
    targetT = clamp01(t);
    if (introActive && targetT > 0.01) endIntro(); // scrolling cuts the intro
  }

  function start() {
    if (running) return;
    running = true;
    placeRig(currentT, walkPhase);
    applyLook(currentT);
    frame();
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    if (composer) composer.setSize(window.innerWidth, window.innerHeight);
    if (bloomPass) bloomPass.setSize(window.innerWidth, window.innerHeight);
    if (!running) { placeRig(currentT, walkPhase); renderFrame(); }
  }
  window.addEventListener("resize", onResize);

  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));

  return { setProgress, start, stop, onResize, playIntro };
}

/** Feature-detect WebGL before importing the (heavier) 3D pipeline. */
export function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
  } catch (e) {
    return false;
  }
}
