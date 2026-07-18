// ============================================================================
//  scenery.js — everything that dresses the world: distant ranges, the pine
//  forest, boulders, meadow flowers, the sea of clouds, flying birds, and the
//  drifting motes / summit stars. Repeated elements use InstancedMesh so the
//  whole set costs only a draw call or two.
// ============================================================================

import * as THREE from "three";
import { PEAK, ridged, terrainHeight } from "./heightfield.js";
import { makeCloudTexture, makeDotTexture } from "./textures.js";

const mat = (color) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 1 });

// ---------------------------------------------------------------------------
//  Distant mountain ranges (two tinted, snow-capped rings for depth)
// ---------------------------------------------------------------------------
export function buildRanges() {
  const group = new THREE.Group();
  const rings = [
    { radius: 210, count: 9, minH: 34, maxH: 78, base: 26, color: "#40567f" },
    { radius: 300, count: 12, minH: 46, maxH: 104, base: 36, color: "#5a6f93" },
  ];
  rings.forEach((ring, ri) => {
    const bodyMat = mat(ring.color);
    const snowMat = mat("#dfe8f5");
    for (let i = 0; i < ring.count; i++) {
      const a = (i / ring.count) * Math.PI * 2 + ri * 0.3;
      const jitter = ridged(a * 40, ri * 13);
      const r = ring.radius + jitter * 12;
      const h = ring.minH + ((jitter + 2) / 4) * (ring.maxH - ring.minH);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(ring.base, h, 6), bodyMat);
      cone.position.set(Math.cos(a) * r, h / 2 - 6, Math.sin(a) * r);
      cone.rotation.y = a;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(ring.base * 0.34, h * 0.28, 6), snowMat);
      cap.position.set(Math.cos(a) * r, h - 6 - h * 0.14, Math.sin(a) * r);
      cap.rotation.y = a;
      group.add(cone, cap);
    }
  });
  return group;
}

// ---------------------------------------------------------------------------
//  Pine forest on the lower slopes, thinning out toward the tree line
// ---------------------------------------------------------------------------
export function buildTrees(clearOfTrail) {
  const group = new THREE.Group();
  const spots = [];
  let attempts = 0;
  while (spots.length < 46 && attempts < 600) {
    attempts++;
    const ang = Math.random() * Math.PI * 2;
    const r = 38 + Math.random() * 74;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const e = terrainHeight(x, z) / PEAK;
    if (e < 0.04 || e > 0.42) continue;
    if (Math.random() < (e / 0.42) * 0.8) continue;
    if (clearOfTrail && clearOfTrail(x, z) < 2.4) continue;   // keep off the path
    spots.push({ x, y: terrainHeight(x, z), z, s: 0.8 + Math.random() * 0.9, rot: Math.random() * Math.PI });
  }
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 1.2, 5), mat("#4a3626"), spots.length);
  const foliage = new THREE.InstancedMesh(new THREE.ConeGeometry(1.0, 2.0, 6), mat("#2f5d3a"), spots.length * 2);
  const d = new THREE.Object3D();
  spots.forEach((p, i) => {
    d.rotation.set(0, p.rot, 0);
    d.position.set(p.x, p.y + 0.6 * p.s, p.z);
    d.scale.setScalar(p.s);
    d.updateMatrix();
    trunks.setMatrixAt(i, d.matrix);
    d.position.set(p.x, p.y + 1.3 * p.s, p.z);
    d.scale.set(p.s, p.s, p.s);
    d.updateMatrix();
    foliage.setMatrixAt(i * 2, d.matrix);
    d.position.set(p.x, p.y + 2.1 * p.s, p.z);
    d.scale.set(p.s * 0.7, p.s * 0.85, p.s * 0.7);
    d.updateMatrix();
    foliage.setMatrixAt(i * 2 + 1, d.matrix);
  });
  [trunks, foliage].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
  group.add(trunks, foliage);
  return group;
}

// ---------------------------------------------------------------------------
//  Scattered boulders on the mid-slopes
// ---------------------------------------------------------------------------
export function buildRocks(clearOfTrail) {
  const spots = [];
  let attempts = 0;
  while (spots.length < 40 && attempts < 600) {
    attempts++;
    const ang = Math.random() * Math.PI * 2;
    const r = 20 + Math.random() * 70;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const e = terrainHeight(x, z) / PEAK;
    if (e < 0.25 || e > 0.8) continue;
    const s = 0.6 + Math.random() * 1.6;
    // Keep the whole boulder clear of the walkable path (edge ≥ ~1.9 from centre),
    // so rocks sit *beside* the trail and the route threads between them.
    if (clearOfTrail && clearOfTrail(x, z) < 1.9 + s) continue;
    spots.push({ x, y: terrainHeight(x, z), z, s, rot: Math.random() * Math.PI });
  }
  const mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat("#797067"), spots.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const d = new THREE.Object3D();
  spots.forEach((p, i) => {
    d.position.set(p.x, p.y + p.s * 0.3, p.z);
    d.scale.set(p.s, p.s * 0.7, p.s);
    d.rotation.set(p.rot, p.rot * 1.7, p.rot * 0.6);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

// ---------------------------------------------------------------------------
//  Meadow wildflowers across the low grassy band (denser near base). Each is a
//  slim green stem topped with a soft rounded bloom, so it reads as a flower —
//  not a scattered coloured pebble.
// ---------------------------------------------------------------------------
export function buildMeadows(clearOfTrail) {
  const group = new THREE.Group();
  const colors = ["#f26d7d", "#ffcf5c", "#f4f1ea", "#b98cff"];
  const buckets = colors.map(() => []);
  const stemSpots = [];
  const count = () => buckets.reduce((a, b) => a + b.length, 0);
  let attempts = 0;
  while (count() < 200 && attempts < 3600) {
    attempts++;
    const ang = Math.random() * Math.PI * 2;
    const r = 26 + Math.random() * 80;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const e = terrainHeight(x, z) / PEAK;
    if (e < 0.04 || e > 0.28) continue;              // grassy meadow band only
    if (Math.random() < e / 0.28) continue;          // thicker near the base
    if (clearOfTrail && clearOfTrail(x, z) < 1.9) continue;   // not on the trodden path
    const spot = { x, y: terrainHeight(x, z), z, s: 0.8 + Math.random() * 0.5, rot: Math.random() * Math.PI };
    stemSpots.push(spot);
    buckets[Math.floor(Math.random() * colors.length)].push(spot);
  }

  const d = new THREE.Object3D();

  // Slim green stems — all one draw call.
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.022, 0.42, 4), mat("#3f7d43"), stemSpots.length);
  stemSpots.forEach((p, i) => {
    d.position.set(p.x, p.y + 0.21 * p.s, p.z);
    d.scale.set(p.s, p.s, p.s);
    d.rotation.set(0, p.rot, 0);
    d.updateMatrix();
    stems.setMatrixAt(i, d.matrix);
  });
  stems.instanceMatrix.needsUpdate = true;
  group.add(stems);

  // Soft blooms on top — smooth-shaded and flattened, one draw call per colour.
  const bloomGeo = new THREE.SphereGeometry(0.1, 7, 5);
  colors.forEach((c, ci) => {
    const spots = buckets[ci];
    if (!spots.length) return;
    const bloomMat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
    const bloom = new THREE.InstancedMesh(bloomGeo, bloomMat, spots.length);
    spots.forEach((p, i) => {
      d.position.set(p.x, p.y + 0.42 * p.s, p.z);
      d.scale.set(p.s, p.s * 0.62, p.s);
      d.rotation.set(0, p.rot, 0);
      d.updateMatrix();
      bloom.setMatrixAt(i, d.matrix);
    });
    bloom.instanceMatrix.needsUpdate = true;
    group.add(bloom);
  });
  return group;
}

// ---------------------------------------------------------------------------
//  A slow "sea of clouds" of soft camera-facing sprites
// ---------------------------------------------------------------------------
export function buildClouds() {
  const group = new THREE.Group();
  const tex = makeCloudTexture();
  const base = new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false, fog: true });
  for (let i = 0; i < 44; i++) {
    const ang = Math.random() * Math.PI * 2;
    const r = 120 + Math.random() * 95;
    const s = 22 + Math.random() * 26;
    const sprite = new THREE.Sprite(base);
    sprite.position.set(Math.cos(ang) * r, 22 + Math.random() * 9, Math.sin(ang) * r);
    sprite.scale.set(s, s * (0.42 + Math.random() * 0.18), 1);
    group.add(sprite);
  }
  for (let i = 0; i < 8; i++) {
    const ang = Math.random() * Math.PI * 2;
    const r = 90 + Math.random() * 160;
    const sprite = new THREE.Sprite(base.clone());
    sprite.material.opacity = 0.5;
    const s = 34 + Math.random() * 30;
    sprite.position.set(Math.cos(ang) * r, 60 + Math.random() * 40, Math.sin(ang) * r);
    sprite.scale.set(s, s * 0.3, 1);
    group.add(sprite);
  }
  return group;
}

// ---------------------------------------------------------------------------
//  A small flock of birds gliding in slow circles, wings flapping
// ---------------------------------------------------------------------------
export function buildBirds() {
  const group = new THREE.Group();
  const birdMat = mat("#2a2b33");
  const birds = [];
  const wingGeo = new THREE.BoxGeometry(1.2, 0.06, 0.4);

  for (let i = 0; i < 7; i++) {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, 0.7), birdMat);
    b.add(body);
    const wingL = new THREE.Group();
    const wingR = new THREE.Group();
    const wlMesh = new THREE.Mesh(wingGeo, birdMat);
    wlMesh.position.x = -0.6;
    const wrMesh = new THREE.Mesh(wingGeo, birdMat);
    wrMesh.position.x = 0.6;
    wingL.add(wlMesh);
    wingR.add(wrMesh);
    b.add(wingL, wingR);
    b.scale.setScalar(1.8);
    group.add(b);
    birds.push({
      node: b, wingL, wingR,
      radius: 45 + Math.random() * 95,
      height: 28 + Math.random() * 34,   // glide over the slopes, in view during the climb
      speed: 0.06 + Math.random() * 0.05,
      phase: Math.random() * Math.PI * 2,
      flap: 3 + Math.random() * 2,
    });
  }

  return {
    group,
    update(time) {
      for (const bird of birds) {
        const a = bird.phase + time * bird.speed;
        const x = Math.cos(a) * bird.radius;
        const z = Math.sin(a) * bird.radius;
        bird.node.position.set(x, bird.height, z);
        bird.node.rotation.y = -a + Math.PI / 2;       // face the direction of travel
        const f = Math.sin(time * bird.flap + bird.phase) * 0.6;
        bird.wingL.rotation.z = f;
        bird.wingR.rotation.z = -f;
      }
    },
  };
}

// ---------------------------------------------------------------------------
//  Atmosphere: drifting motes (thicken with altitude) + summit stars
// ---------------------------------------------------------------------------
export function buildMotes() {
  const N = 320;
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(N * 3);
  const seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    arr[i * 3] = (Math.random() - 0.5) * 240;
    arr[i * 3 + 1] = Math.random() * 90;
    arr[i * 3 + 2] = (Math.random() - 0.5) * 240;
    seeds[i] = Math.random() * Math.PI * 2;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xffffff, map: makeDotTexture(), size: 0.7, transparent: true, opacity: 0.16, depthWrite: false, fog: true })
  );
  const base = arr.slice();
  return {
    points,
    update(time) {
      const p = geo.attributes.position;
      for (let i = 0; i < N; i++) {
        const s = seeds[i];
        p.array[i * 3] = base[i * 3] + Math.sin(time * 0.3 + s) * 3;
        p.array[i * 3 + 1] = base[i * 3 + 1] + ((time * 2 + s * 10) % 90) * 0.15 - 6.75;
        p.array[i * 3 + 2] = base[i * 3 + 2] + Math.cos(time * 0.25 + s) * 3;
      }
      p.needsUpdate = true;
    },
  };
}

export function buildStars() {
  const N = 400;
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = 480;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random());
    arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    arr[i * 3 + 1] = r * Math.cos(phi) + 40;
    arr[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, transparent: true, opacity: 0, depthWrite: false, fog: false })
  );
  return { points };
}
