// ============================================================================
//  sky.js — the sky dome, fog and all lighting (sun + shadows, hemisphere,
//  ambient) plus the visible sun disc & halo. `update(t)` drives the whole
//  time-of-day arc from scroll progress and returns the sampled palette so the
//  caller can fade stars/atmosphere to match.
// ============================================================================

import * as THREE from "three";
import { smoothstep } from "./math.js";
import { sampleStops, STOPS } from "./palette.js";
import { makeGlowTexture } from "./textures.js";

const SKY_VERT = /* glsl */ `
  varying vec3 vPos;
  void main() {
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 topColor;
  uniform vec3 midColor;
  uniform vec3 botColor;
  uniform vec3 sunColor;
  uniform vec3 sunDir;
  varying vec3 vPos;
  void main() {
    vec3 dir = normalize(vPos);
    float h = dir.y;
    vec3 col = mix(botColor, midColor, smoothstep(-0.02, 0.28, h));
    col = mix(col, topColor, smoothstep(0.22, 0.85, h));
    float d = max(dot(dir, normalize(sunDir)), 0.0);      // warm halo around the sun
    col += sunColor * (pow(d, 40.0) * 0.9 + pow(d, 6.0) * 0.18);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const _white = new THREE.Color(0xe2e9f4);

/**
 * Build the sky dome, fog and lights and add them to `scene`.
 * @returns {{ update(t:number): object, sun: THREE.DirectionalLight }}
 */
export function createSky(scene) {
  const fog = new THREE.Fog(0xdff1fb, 70, 330);
  scene.fog = fog;

  // ---- Gradient sky dome -------------------------------------------------
  const uniforms = {
    topColor: { value: new THREE.Color(STOPS[0].top) },
    midColor: { value: new THREE.Color(STOPS[0].bot).lerp(new THREE.Color(STOPS[0].top), 0.4) },
    botColor: { value: new THREE.Color(STOPS[0].bot) },
    sunColor: { value: new THREE.Color(STOPS[0].sun) },
    sunDir: { value: new THREE.Vector3(0, 0.1, -1) },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(600, 32, 16),
    new THREE.ShaderMaterial({
      uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
      side: THREE.BackSide, depthWrite: false, fog: false,
    })
  );
  scene.add(dome);

  // ---- Lights ------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x3a3226, 0.75);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffdfc4, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(3072, 3072);   // crisper contact shadows
  sun.shadow.camera.near = 40;
  sun.shadow.camera.far = 640;
  sun.shadow.camera.left = -140;
  sun.shadow.camera.right = 140;
  sun.shadow.camera.top = 140;
  sun.shadow.camera.bottom = -140;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.6;
  scene.add(sun);
  const sunTarget = new THREE.Object3D();
  sunTarget.position.set(0, 24, 0);
  scene.add(sunTarget);
  sun.target = sunTarget;

  const ambient = new THREE.AmbientLight(0x6a7aa0, 0.5);
  scene.add(ambient);

  // ---- Visible sun disc + soft glow -------------------------------------
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(18, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe9c2, fog: false, transparent: true })
  );
  scene.add(disc);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowTexture(), color: 0xffe9c2, transparent: true, opacity: 0.6,
      depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    })
  );
  scene.add(glow);

  // ---- Moon: fades in for the starry summit at the top of the climb --------
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(13, 40),
    new THREE.MeshBasicMaterial({ color: 0xe8edfb, fog: false, transparent: true, opacity: 0 })
  );
  scene.add(moon);
  const moonGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowTexture(), color: 0xccd6f2, transparent: true, opacity: 0,
      depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    })
  );
  moonGlow.scale.set(78, 78, 1);
  scene.add(moonGlow);
  const _moonPos = new THREE.Vector3(-210, 250, -230);

  const _sunPos = new THREE.Vector3();

  function update(t, camera) {
    const s = sampleStops(t);
    uniforms.topColor.value.copy(s.top);
    uniforms.midColor.value.copy(s.bot).lerp(s.top, 0.42);
    uniforms.botColor.value.copy(s.bot);
    uniforms.sunColor.value.copy(s.sun);
    fog.color.copy(s.bot);
    fog.near = 60 + t * 80;   // misty morning air low down, crisp up high
    fog.far = 365 + t * 150;
    sun.color.copy(s.light);
    hemi.color.copy(s.top).lerp(_white, 0.4);
    ambient.color.copy(s.amb);
    disc.material.color.copy(s.sun);
    glow.material.color.copy(s.sun);

    // Sun arc: low & warm at the ends, high at midday (elevation floor keeps
    // some directional light on the terrain at dawn/dusk).
    const az = Math.PI * (0.15 + t * 0.7);
    const el = 0.16 + Math.sin(t * Math.PI) * 0.84;
    const sx = Math.cos(az) * 320;
    const sy = 8 + el * 190;
    const sz = -90 - (1 - el) * 70;
    _sunPos.set(sx, sy, sz);
    sun.position.copy(_sunPos);
    disc.position.copy(_sunPos);
    glow.position.copy(_sunPos);
    uniforms.sunDir.value.copy(_sunPos).normalize();
    if (camera) disc.lookAt(camera.position);

    // A low sun (sunrise/sunset) reads bigger and warmer on the horizon.
    const horizon = 1 - el;
    const gs = 150 * (1 + horizon * 0.7);
    glow.scale.set(gs, gs, 1);
    disc.scale.setScalar(1 + horizon * 0.45);

    // Night at the summit: the sun sets away, its disc fades out, the light
    // cools to a dim moonlight, and the moon rises.
    const night = smoothstep(0.9, 1.0, t);
    sun.intensity = 2.4 * (1 - 0.82 * night);
    disc.material.opacity = 1 - night;
    glow.material.opacity = 0.6 * (1 - night);
    moon.position.copy(_moonPos);
    if (camera) moon.lookAt(camera.position);
    moon.material.opacity = night;
    moonGlow.position.copy(_moonPos);
    moonGlow.material.opacity = night * 0.5;

    return s;
  }

  return { update, sun };
}
