// ============================================================================
//  ribbon.js — builds a flat ribbon that is *draped over the terrain surface*
//  (each edge vertex is snapped to the ground height). Used for the trail so it
//  reads as a path cut into the mountain, and for rivers flowing down it.
// ============================================================================

import * as THREE from "three";
import { terrainHeight } from "./heightfield.js";

const _up = new THREE.Vector3(0, 1, 0);
const _tan = new THREE.Vector3();
const _perp = new THREE.Vector3();

/**
 * @param {THREE.Vector3[]} points  Centre-line points (only x/z are used).
 * @param {number} halfWidth        Half the ribbon width.
 * @param {number} yOffset          Lift above the ground (avoids z-fighting).
 * @param {number} uvTiling         V-coordinate repeats per world unit (for flow).
 * @param {boolean} flatWidth       If true, hold each cross-section flat at the
 *   highest ground under its width (+ yOffset) instead of draping each edge to
 *   its own height. Used for water so the surface always sits *above* the land
 *   and no terrain patches poke through it.
 * @returns {THREE.BufferGeometry}
 */
export function drapedRibbonGeometry(points, halfWidth, yOffset = 0.12, uvTiling = 0.15, flatWidth = false) {
  const n = points.length;
  const positions = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices = [];
  let along = 0;

  for (let i = 0; i < n; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(n - 1, i + 1)];
    _tan.set(b.x - a.x, 0, b.z - a.z);
    if (_tan.lengthSq() < 1e-6) _tan.set(0, 0, 1);
    _tan.normalize();
    _perp.crossVectors(_tan, _up).normalize();

    const c = points[i];
    if (i > 0) along += Math.hypot(c.x - points[i - 1].x, c.z - points[i - 1].z);

    // Water mode: sample the ground across the width and float the whole
    // cross-section above the highest point, so land never shows through.
    let coverY = 0;
    if (flatWidth) {
      let maxT = -Infinity;
      for (let s = -1; s <= 1.0001; s += 0.5) {
        const sx = c.x + _perp.x * s * halfWidth;
        const sz = c.z + _perp.z * s * halfWidth;
        const th = terrainHeight(sx, sz);
        if (th > maxT) maxT = th;
      }
      coverY = maxT + yOffset;
    }

    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1;
      const vx = c.x + _perp.x * side * halfWidth;
      const vz = c.z + _perp.z * side * halfWidth;
      const vy = flatWidth ? coverY : terrainHeight(vx, vz) + yOffset;
      const vi = (i * 2 + s) * 3;
      positions[vi] = vx;
      positions[vi + 1] = vy;
      positions[vi + 2] = vz;
      const ui = (i * 2 + s) * 2;
      uvs[ui] = s;
      uvs[ui + 1] = along * uvTiling;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Sample a curve into `n + 1` points (x/z on the ground) for a ribbon. */
export function sampleCurve(curve, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(curve.getPointAt(i / n));
  return pts;
}
