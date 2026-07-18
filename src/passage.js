// ============================================================================
//  passage.js — the narrow cliff-side stretch near the top of the climb: the
//  trail pinches to a rocky bluff above a steep drop, with a fixed rope strung
//  on posts as a handline. The team steadies themselves on the rope as they
//  move through (the pose is driven from scene.js while they pass).
//
//  buildPassage(curve, tR) → { group }: the rocky bluff, rubble, rope handline
//  and a warning cairn. It's static scenery — no animation of its own.
// ============================================================================

import * as THREE from "three";
import { clamp01 } from "./math.js";
import { terrainHeight } from "./heightfield.js";

const mat = (c, r = 1) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: r });

export function buildPassage(curve, tR = 0.77) {
  const group = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);

  const stretch = 0.05;
  const rockDark = mat("#4a4d51");
  const rockLite = mat("#5c5f63");

  // A rim of big rocks right at the edge (a broken lip you inch along).
  for (let i = 0; i <= 9; i++) {
    const tt = clamp01(tR - stretch + 2 * stretch * (i / 9));
    const p = curve.getPointAt(tt);
    const o = new THREE.Vector3(p.x, 0, p.z).normalize();
    const rx = p.x + o.x * (1.9 + Math.random() * 0.4);
    const rz = p.z + o.z * (1.9 + Math.random() * 0.4);
    const s = 0.9 + Math.random() * 1.3;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), i % 2 ? rockDark : rockLite);
    rock.position.set(rx, terrainHeight(rx, rz) + s * 0.2, rz);
    rock.rotation.set(i, i * 1.3, i * 0.7);
    rock.castShadow = true; rock.receiveShadow = true;
    group.add(rock);
  }
  // Rubble scattered down the steep edge, so it reads as a rocky drop-off.
  for (let i = 0; i < 16; i++) {
    const tt = clamp01(tR - stretch + 2 * stretch * Math.random());
    const p = curve.getPointAt(tt);
    const o = new THREE.Vector3(p.x, 0, p.z).normalize();
    const d = 3 + Math.random() * 9;
    const rx = p.x + o.x * d, rz = p.z + o.z * d;
    const s = 0.5 + Math.random() * 1.4;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockDark);
    rock.position.set(rx, terrainHeight(rx, rz) + s * 0.15, rz);
    rock.rotation.set(i, i * 1.7, i * 0.5);
    rock.castShadow = true; rock.receiveShadow = true;
    group.add(rock);
  }

  // ---- Rope handline on posts along the ledge ----
  const postMat = mat("#4a3220"), ropeMat = mat("#2a241c");
  const rope = (p0, p1) => {
    const d = new THREE.Vector3().subVectors(p1, p0);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, d.length(), 5), ropeMat);
    seg.position.copy(p0).addScaledVector(d, 0.5);
    seg.quaternion.setFromUnitVectors(up, d.clone().normalize());
    return seg;
  };
  const railPts = [];
  for (let i = 0; i <= 6; i++) {
    const tt = clamp01(tR - stretch + 2 * stretch * (i / 6));
    const p = curve.getPointAt(tt);
    const o = new THREE.Vector3(p.x, 0, p.z).normalize();
    const px = p.x + o.x * 1.5, pz = p.z + o.z * 1.5, py = terrainHeight(px, pz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.0, 5), postMat);
    post.position.set(px, py + 0.5, pz);
    post.castShadow = true;
    group.add(post);
    railPts.push(new THREE.Vector3(px, py + 0.95, pz));
  }
  for (let i = 0; i < railPts.length - 1; i++) {
    const mid = railPts[i].clone().lerp(railPts[i + 1], 0.5);
    mid.y -= 0.12;
    group.add(rope(railPts[i], mid), rope(mid, railPts[i + 1]));
  }

  // A warning cairn at the near end of the ledge.
  const cp = curve.getPointAt(clamp01(tR - stretch));
  const co = new THREE.Vector3(cp.x, 0, cp.z).normalize();
  for (let s = 0; s < 3; s++) {
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 - s * 0.08, 0), mat("#7c746a"));
    const cx = cp.x - co.x * 1.5, cz = cp.z - co.z * 1.5;
    stone.position.set(cx, terrainHeight(cx, cz) + 0.26 + s * 0.4, cz);
    stone.castShadow = true;
    group.add(stone);
  }

  return { group };
}
