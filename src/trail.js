// ============================================================================
//  trail.js — the route up the mountain. The main path is a ribbon draped over
//  the terrain so it looks cut into the slope (not floating). Around it sit
//  edge stones, side-branches to lookouts, rest stops, and waypoint markers.
//
//  buildTrail() returns { curve, group }:
//    • curve — the centre-line (used to place the hikers and camera)
//    • group — every visual trail element, ready to add to the scene
// ============================================================================

import * as THREE from "three";
import { clamp01, easeInOut } from "./math.js";
import { ridged, terrainHeight } from "./heightfield.js";
import { drapedRibbonGeometry, sampleCurve } from "./ribbon.js";

const mat = (color, rough = 1) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: rough });

/** The centre-line curve: a switch-backing spiral that crests at the summit,
 *  sitting just above the ground so the path hugs the mountain. */
export function buildTrailCurve() {
  const pts = [];
  const turns = 2.6;
  const R0 = 82;
  const Rtop = 6;
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const ang = f * turns * Math.PI * 2;
    const r = R0 + (Rtop - R0) * easeInOut(f);
    const wobble = ridged(f * 30, f * 17) * 3 * (1 - f);
    const x = Math.cos(ang) * (r + wobble);
    const z = Math.sin(ang) * (r + wobble);
    pts.push(new THREE.Vector3(x, terrainHeight(x, z) + 0.15, z));
  }
  pts.push(new THREE.Vector3(0, terrainHeight(0, 0) + 0.15, 0)); // crest at the summit
  return new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.4);
}

/**
 * Returns `distanceToTrail(x, z)` — the horizontal distance from a point to the
 * nearest point on the trail centre-line. Scenery builders use it to keep rocks,
 * trees and flowers out of the walkable corridor, so the team never clips
 * through anything and the path visibly threads between obstacles.
 */
export function makeTrailClearance(curve, samples = 220) {
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const p = curve.getPointAt(i / samples);
    pts.push(p.x, p.z);
  }
  return function distanceToTrail(x, z) {
    let min = Infinity;
    for (let i = 0; i < pts.length; i += 2) {
      const dx = x - pts[i], dz = z - pts[i + 1];
      const d = dx * dx + dz * dz;
      if (d < min) min = d;
    }
    return Math.sqrt(min);
  };
}

export function buildTrail(waypointCount) {
  const curve = buildTrailCurve();
  const group = new THREE.Group();

  // --- Main path: a flat ribbon draped onto the terrain surface ---
  const pathGeo = drapedRibbonGeometry(sampleCurve(curve, 300), 1.7, 0.12);
  const path = new THREE.Mesh(pathGeo, new THREE.MeshStandardMaterial({ color: "#c2a067", roughness: 0.97, side: THREE.DoubleSide }));
  path.receiveShadow = true;
  group.add(path);

  group.add(buildTrailEdges(curve));
  group.add(buildBranches(curve));
  group.add(buildRestStops(curve, waypointCount));
  buildWaypointMarkers(curve, waypointCount).forEach((m) => group.add(m));

  return { curve, group };
}

/**
 * A wooden plank-and-rope footbridge spanning a river. `spot` (from
 * buildRivers) gives the crossing point and flow direction; the deck meets the
 * banks at both ends and arches gently over the water, with posts and sagging
 * rope rails.
 */
export function buildBridge(spot) {
  if (!spot) return new THREE.Group();
  const group = new THREE.Group();
  const plankMat = mat("#6b4a2f", 0.95);
  const postMat = mat("#4a3220", 1);
  const ropeMat = mat("#2a241c", 1);
  const up = new THREE.Vector3(0, 1, 0);

  const across = new THREE.Vector3(-spot.fz, 0, spot.fx); // perpendicular to the flow
  const flow = new THREE.Vector3(spot.fx, 0, spot.fz);
  const span = 9;
  const half = span / 2;
  const ax = spot.x - across.x * half, az = spot.z - across.z * half;
  const bx = spot.x + across.x * half, bz = spot.z + across.z * half;
  const ya = terrainHeight(ax, az), yb = terrainHeight(bx, bz);
  const clearance = 1.2;

  // Deck point at span parameter u∈[0,1]: linear between banks + an arch that
  // lifts the middle clear of the water and settles back onto each bank.
  const deckPt = (u) => new THREE.Vector3(
    ax + (bx - ax) * u,
    ya + (yb - ya) * u + Math.sin(u * Math.PI) * clearance + 0.12,
    az + (bz - az) * u,
  );

  const yaw = Math.atan2(across.x, across.z);

  // Planks across the walkway.
  const nPlanks = 24;
  for (let i = 0; i < nPlanks; i++) {
    const u = (i + 0.5) / nPlanks;
    const p = deckPt(u);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 1.8), plankMat);
    plank.position.copy(p);
    plank.rotation.y = yaw;
    plank.castShadow = true;
    plank.receiveShadow = true;
    group.add(plank);
  }

  // A thin rope segment between two points.
  const rope = (p0, p1) => {
    const d = new THREE.Vector3().subVectors(p1, p0);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, d.length(), 5), ropeMat);
    seg.position.copy(p0).addScaledVector(d, 0.5);
    seg.quaternion.setFromUnitVectors(up, d.clone().normalize());
    return seg;
  };

  // Posts + sagging rope handrails on both sides.
  const railH = 0.95;
  const posts = 6;
  const rails = [[], []];
  for (let i = 0; i <= posts; i++) {
    const u = i / posts;
    const p = deckPt(u);
    [-1, 1].forEach((side, si) => {
      const px = p.x + flow.x * side * 0.9;
      const pz = p.z + flow.z * side * 0.9;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, railH, 5), postMat);
      post.position.set(px, p.y + railH / 2, pz);
      post.castShadow = true;
      group.add(post);
      rails[si].push(new THREE.Vector3(px, p.y + railH, pz));
    });
  }
  rails.forEach((pts) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const mid = pts[i].clone().lerp(pts[i + 1], 0.5);
      mid.y -= 0.16; // sag
      group.add(rope(pts[i], mid), rope(mid, pts[i + 1]));
    }
  });

  return group;
}

/** Small stones lining both sides of the trail so it reads as a worn path. */
function buildTrailEdges(curve) {
  const spots = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tan = new THREE.Vector3();
  const perp = new THREE.Vector3();
  const N = 80;
  for (let i = 0; i < N; i++) {
    const t = i / N;
    const p = curve.getPointAt(t);
    curve.getTangentAt(t, tan);
    perp.crossVectors(tan, up);
    perp.y = 0;
    if (perp.lengthSq() < 1e-4) continue;
    perp.normalize();
    [-1, 1].forEach((side) => {
      if (Math.random() < 0.45) return;
      const off = 1.7 + Math.random() * 0.4;
      const x = p.x + perp.x * side * off;
      const z = p.z + perp.z * side * off;
      spots.push({ x, y: terrainHeight(x, z) + 0.05, z, s: 0.18 + Math.random() * 0.32, rot: Math.random() * Math.PI });
    });
  }
  const mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat("#8a8073"), spots.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const d = new THREE.Object3D();
  spots.forEach((p, i) => {
    d.position.set(p.x, p.y, p.z);
    d.scale.set(p.s, p.s * 0.7, p.s);
    d.rotation.set(p.rot, p.rot * 1.6, p.rot * 0.5);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

/** A rest stop at each interior waypoint: flagstones + a log bench to pause at. */
function buildRestStops(curve, count) {
  const group = new THREE.Group();
  const stoneMat = mat("#9a9187");
  const wood = mat("#5a4632");
  for (let i = 1; i < count - 1; i++) {
    const t = 0.06 + (i / (count - 1)) * 0.9;
    const p = curve.getPointAt(clamp01(t));
    const out = new THREE.Vector3(p.x, 0, p.z).normalize();
    const cx = p.x + out.x * 2.8;
    const cz = p.z + out.z * 2.8;

    for (let j = 0; j < 6; j++) {
      const ja = (j / 6) * Math.PI * 2;
      const jr = Math.random() * 1.5;
      const sx = cx + Math.cos(ja) * jr;
      const sz = cz + Math.sin(ja) * jr;
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.55 + Math.random() * 0.3, 0.6, 0.16, 6), stoneMat);
      stone.position.set(sx, terrainHeight(sx, sz) + 0.06, sz);
      stone.rotation.y = Math.random() * Math.PI;
      stone.receiveShadow = true;
      group.add(stone);
    }

    const bench = new THREE.Group();
    bench.position.set(cx, terrainHeight(cx, cz), cz);
    bench.rotation.y = Math.atan2(out.x, out.z);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.4), wood);
    plank.position.y = 0.5;
    bench.add(plank);
    [-0.6, 0.6].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 5), wood);
      leg.position.set(lx, 0.25, 0);
      bench.add(leg);
    });
    bench.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    group.add(bench);
  }
  return group;
}

/** Side-trails that branch off to a lookout cairn, so the route feels real. */
function buildBranches(curve) {
  const group = new THREE.Group();
  const stoneMat = mat("#7c746a");
  [0.3, 0.62].forEach((t, idx) => {
    const p = curve.getPointAt(t);
    const out = new THREE.Vector3(p.x, 0, p.z).normalize();
    const perp = new THREE.Vector3(out.z, 0, -out.x);
    const dirSign = idx % 2 === 0 ? 1 : -1;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const d = k * 3.4;
      const bend = Math.sin((k / 8) * Math.PI) * 5 * dirSign;
      const bx = p.x + out.x * d + perp.x * bend;
      const bz = p.z + out.z * d + perp.z * bend;
      pts.push(new THREE.Vector3(bx, 0, bz));
    }
    const geo = drapedRibbonGeometry(pts, 0.9, 0.1);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#c2a067", roughness: 0.97, side: THREE.DoubleSide }));
    mesh.receiveShadow = true;
    group.add(mesh);

    const end = pts[pts.length - 1];
    for (let s = 0; s < 4; s++) {
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 - s * 0.09, 0), stoneMat);
      stone.position.set(end.x, terrainHeight(end.x, end.z) + 0.3 + s * 0.42, end.z);
      stone.rotation.set(s, s * 1.3, s * 0.7);
      stone.castShadow = true;
      stone.receiveShadow = true;
      group.add(stone);
    }
  });
  return group;
}

// ---------------------------------------------------------------------------
//  Distinct props at each waypoint (signpost, tents, prayer flags, cairns…)
// ---------------------------------------------------------------------------
function buildWaypointMarkers(curve, count) {
  const groups = [];
  const palette = ["#ff6b57", "#ffd166", "#4cc9a4", "#5aa9e6", "#c77dff", "#ff9e6d", "#f78fb3"];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : 0.06 + (i / (count - 1)) * 0.9;
    const p = curve.getPointAt(clamp01(t));
    const out = new THREE.Vector3(p.x, 0, p.z).normalize();
    const bx = p.x + out.x * 2.4;
    const bz = p.z + out.z * 2.4;
    const group = new THREE.Group();
    group.position.set(bx, terrainHeight(bx, bz), bz);
    group.rotation.y = Math.atan2(out.x, out.z);
    const kind = i === 0 ? "signpost" : i === count - 1 ? "summit" : ["tent", "cairnflag", "prayer"][(i - 1) % 3];
    buildProp(group, kind, palette[i % palette.length]);
    group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    groups.push(group);
  }
  return groups;
}

function buildProp(group, kind, color) {
  const wood = mat("#3b3228");
  const stoneMat = mat("#6d6a63");
  const accent = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, flatShading: true, roughness: 0.75 });

  const cairn = (x, z, scale = 1) => {
    for (let s = 0; s < 3; s++) {
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry((0.5 - s * 0.12) * scale, 0), stoneMat);
      stone.position.set(x, (0.3 + s * 0.5) * scale, z);
      stone.rotation.set(s, s * 1.3, s * 0.7);
      group.add(stone);
    }
  };
  const flagPole = (h, flagY, flagScale = 1) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, h, 6), wood);
    pole.position.y = h / 2;
    group.add(pole);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(3 * flagScale, -0.8 * flagScale);
    shape.lineTo(0, -1.6 * flagScale);
    shape.lineTo(0, 0);
    const flag = new THREE.Mesh(new THREE.ShapeGeometry(shape), accent);
    flag.position.set(0.1, flagY, 0);
    group.add(flag);
  };

  if (kind === "signpost") {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 3.4, 6), wood);
    post.position.y = 1.7;
    group.add(post);
    for (let k = 0; k < 2; k++) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 0.12), accent);
      board.position.set(0.9 * (k ? -1 : 1), 2.6 - k * 0.72, 0);
      group.add(board);
    }
    cairn(1.0, 0.4, 0.8);
  } else if (kind === "tent") {
    const tentMat = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, side: THREE.DoubleSide });
    const tent = new THREE.Mesh(new THREE.CylinderGeometry(0, 1.15, 1.9, 3), tentMat);
    tent.scale.set(1, 1, 1.7);
    tent.position.y = 0.95;
    tent.rotation.y = Math.PI / 6;
    group.add(tent);
    flagPole(3.2, 2.9, 0.7);
  } else if (kind === "prayer") {
    const cols = ["#ff6b57", "#ffd166", "#4cc9a4", "#5aa9e6", "#c77dff"];
    const span = 4.2;
    [-span / 2, span / 2].forEach((x) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.6, 6), wood);
      pole.position.set(x, 1.8, 0);
      group.add(pole);
    });
    for (let k = 0; k < 9; k++) {
      const fx = -span / 2 + (k / 8) * span;
      const sag = Math.sin((k / 8) * Math.PI) * 0.5;
      const quad = new THREE.Mesh(
        new THREE.PlaneGeometry(0.36, 0.5),
        new THREE.MeshStandardMaterial({ color: cols[k % cols.length], side: THREE.DoubleSide, flatShading: true, roughness: 0.8 })
      );
      quad.position.set(fx, 3.2 - sag - 0.25, 0);
      group.add(quad);
    }
  } else if (kind === "summit") {
    flagPole(6, 5.4, 1.3);
    cairn(1.0, 0.5, 1.2);
  } else {
    flagPole(5, 4.6, 1);
    cairn(0.8, 0.3, 1);
  }
}
