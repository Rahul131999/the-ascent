// ============================================================================
//  water.js — rivers that flow down the mountain beside the trail, and a
//  waterfall cascading down a steep face into a plunge pool with drifting mist.
//
//  For a believable look each body of water is layered: rivers get wet rocky
//  banks + boulders breaking the surface; the waterfall gets a deep-blue back
//  sheet, a bright foamy front sheet, a spill lip, a foam ring and splash mist.
// ============================================================================

import * as THREE from "three";
import { terrainHeight } from "./heightfield.js";
import { drapedRibbonGeometry } from "./ribbon.js";
import { makeWaterTexture, makeFoamTexture, makeDotTexture } from "./textures.js";

/**
 * Rivers snaking down the slopes with rocky banks and boulders. Returns an
 * `update(time)` that scrolls the current downstream.
 */
export function buildRivers() {
  const group = new THREE.Group();
  const tex = makeWaterTexture();
  tex.repeat.set(1, 2);
  const water = new THREE.MeshStandardMaterial({
    map: tex, color: "#78bce6", transparent: true, opacity: 0.85,
    roughness: 0.15, metalness: 0.2, side: THREE.DoubleSide,
  });
  const bankMat = new THREE.MeshStandardMaterial({ color: "#54514b", roughness: 1, side: THREE.DoubleSide });
  const rockMat = new THREE.MeshStandardMaterial({ color: "#5c5b57", flatShading: true, roughness: 1 });

  // Each river descends from mid-slope outward, meandering gently as it falls.
  const rivers = [
    { angle: -0.7, bend: 1 },
    { angle: 2.3, bend: -1 },
  ];
  let bridgeSpot = null;

  rivers.forEach(({ angle, bend }, ri) => {
    const dir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const perp = new THREE.Vector3(dir.z, 0, -dir.x);
    const pts = [];
    const STEPS = 60;                                // dense, so no land pokes through lengthwise
    for (let k = 0; k <= STEPS; k++) {
      const f = k / STEPS;
      const r = 22 + f * 126;                        // flows outward (downhill)
      const meander = Math.sin(f * Math.PI * 1.7) * 5.5 * bend * f;   // smoother bends
      const x = dir.x * r + perp.x * meander;
      const z = dir.z * r + perp.z * meander;
      pts.push(new THREE.Vector3(x, 0, z));
    }
    const width = 2.0;

    // A source tarn where the river emerges near the snowline (floated above the
    // highest ground under it so it reads as water sitting on the land).
    const src = pts[0];
    let tarnY = terrainHeight(src.x, src.z);
    for (let a = 0; a < 6; a++) {
      const ang = (a / 6) * Math.PI * 2;
      tarnY = Math.max(tarnY, terrainHeight(src.x + Math.cos(ang) * 3.0, src.z + Math.sin(ang) * 3.0));
    }
    const tarn = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 20),
      new THREE.MeshStandardMaterial({ color: "#6fb0e0", transparent: true, opacity: 0.85, roughness: 0.15, metalness: 0.2 })
    );
    tarn.rotation.x = -Math.PI / 2;
    tarn.position.set(src.x, tarnY + 0.22, src.z);
    group.add(tarn);

    // Wet rocky banks drape to the ground; the water surface floats just above
    // the land across its full width so it never sinks below it.
    const bank = new THREE.Mesh(drapedRibbonGeometry(pts, width + 1.1, 0.1), bankMat);
    bank.receiveShadow = true;
    group.add(bank);

    const stream = new THREE.Mesh(drapedRibbonGeometry(pts, width, 0.3, 0.09, true), water);
    stream.receiveShadow = true;
    group.add(stream);

    // A few boulders breaking the surface.
    for (let k = 4; k < pts.length - 2; k += 5) {
      const p = pts[k];
      const off = (Math.random() - 0.5) * width * 1.2;
      const rx = p.x + perp.x * off;
      const rz = p.z + perp.z * off;
      const s = 0.4 + Math.random() * 0.5;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
      rock.position.set(rx, terrainHeight(rx, rz) + s * 0.35, rz);
      rock.rotation.set(k, k * 1.3, k * 0.7);
      rock.castShadow = true;
      rock.receiveShadow = true;
      group.add(rock);
    }

    // Offer a mid-slope crossing point on the first river for a footbridge.
    if (ri === 0) {
      const k = Math.round((pts.length - 1) * 0.22); // ~mid-slope, in view on the climb
      const c = pts[k];
      const flow = new THREE.Vector3().subVectors(pts[k + 1], pts[k - 1]);
      flow.y = 0; flow.normalize();
      bridgeSpot = { x: c.x, z: c.z, fx: flow.x, fz: flow.z, width };
    }
  });

  return {
    group,
    bridgeSpot,
    update(time) {
      tex.offset.y = -time * 0.25; // current runs downstream
    },
  };
}

/**
 * A whitewater cascade tumbling down the fall-line of the slope (there's no
 * vertical cliff on this smooth mountain, so a grounded cascade reads far more
 * realistically than a floating sheet). Layered as a dark wet chute, a blue
 * body and a bright foam surface, ending in a plunge pool with a foam ring,
 * flanking rocks and drifting mist. Returns `update(time)`.
 */
export function buildWaterfall() {
  const group = new THREE.Group();

  // Route the cascade straight down a prominent front slope, with a slight S.
  const angle = 0.6;
  const rTop = 30, rBot = 62;
  const dir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
  const perp = new THREE.Vector3(dir.z, 0, -dir.x);
  const pts = [];
  const steps = 34;                                  // dense, so no rock pokes through the water
  for (let k = 0; k <= steps; k++) {
    const f = k / steps;
    const r = rTop + (rBot - rTop) * f;
    const wob = Math.sin(f * Math.PI * 1.6) * 2.2;   // gentle meander
    pts.push(new THREE.Vector3(dir.x * r + perp.x * wob, 0, dir.z * r + perp.z * wob));
  }

  // Dark wet rock chute the water races over (draped to the ground).
  const chute = new THREE.Mesh(
    drapedRibbonGeometry(pts, 2.6, 0.05),
    new THREE.MeshStandardMaterial({ color: "#474c52", roughness: 1, side: THREE.DoubleSide })
  );
  chute.receiveShadow = true;
  group.add(chute);

  // Blue body of water for depth — floated above the land across its width.
  const waterTex = makeWaterTexture();
  waterTex.repeat.set(1, 4);
  const blue = new THREE.Mesh(
    drapedRibbonGeometry(pts, 2.0, 0.18, 0.12, true),
    new THREE.MeshStandardMaterial({ map: waterTex, color: "#6fb0e0", transparent: true, opacity: 0.72, roughness: 0.25, side: THREE.DoubleSide })
  );
  group.add(blue);

  // Bright foamy whitewater on top, pouring fast.
  const foamTex = makeFoamTexture();
  foamTex.repeat.set(1, 7);
  const white = new THREE.Mesh(
    drapedRibbonGeometry(pts, 1.5, 0.26, 0.22, true),
    new THREE.MeshStandardMaterial({ map: foamTex, color: "#eef6ff", transparent: true, opacity: 0.95, roughness: 0.5, emissive: "#22405a", emissiveIntensity: 0.12, side: THREE.DoubleSide, depthWrite: false })
  );
  group.add(white);

  // Plunge pool at the foot of the cascade.
  const foot = pts[pts.length - 1];
  const footY = terrainHeight(foot.x, foot.z);
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 24),
    new THREE.MeshStandardMaterial({ color: "#5aa0d0", transparent: true, opacity: 0.9, roughness: 0.12, metalness: 0.25 })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(foot.x, footY + 0.18, foot.z);
  group.add(pool);

  // Turbulent foam ring where the water hits the pool.
  const foamRing = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 2.2, 22),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
  );
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.position.set(foot.x, footY + 0.24, foot.z);
  group.add(foamRing);

  // Wet rocks along the chute and around the pool.
  const rockMat = new THREE.MeshStandardMaterial({ color: "#565550", flatShading: true, roughness: 1 });
  for (let k = 3; k < pts.length; k += 4) {
    const p = pts[k];
    const off = (k % 2 ? 1 : -1) * (2.0 + Math.random());
    const rx = p.x + perp.x * off;
    const rz = p.z + perp.z * off;
    const s = 0.5 + Math.random() * 0.7;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    rock.position.set(rx, terrainHeight(rx, rz) + s * 0.3, rz);
    rock.rotation.set(k, k * 1.3, k * 0.7);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // Drifting splash mist rising from the pool.
  const N = 70;
  const arr = new Float32Array(N * 3);
  const base = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = Math.random() * 4;
    const px = foot.x + Math.cos(a) * rr;
    const py = footY + Math.random() * 5;
    const pz = foot.z + Math.sin(a) * rr;
    arr[i * 3] = base[i * 3] = px;
    arr[i * 3 + 1] = base[i * 3 + 1] = py;
    arr[i * 3 + 2] = base[i * 3 + 2] = pz;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  const mist = new THREE.Points(
    mistGeo,
    new THREE.PointsMaterial({ map: makeDotTexture(), color: 0xffffff, size: 2.6, transparent: true, opacity: 0.4, depthWrite: false })
  );
  group.add(mist);

  return {
    group,
    update(time) {
      waterTex.offset.y = -time * 0.7;
      foamTex.offset.y = -time * 1.4;                 // fast downhill rush
      foamRing.material.opacity = 0.45 + Math.sin(time * 6) * 0.12;
      const p = mistGeo.attributes.position;
      for (let i = 0; i < N; i++) {
        p.array[i * 3 + 1] = base[i * 3 + 1] + ((time * 1.4 + i) % 5);
        p.array[i * 3] = base[i * 3] + Math.sin(time * 0.6 + i) * 0.6;
      }
      p.needsUpdate = true;
    },
  };
}
