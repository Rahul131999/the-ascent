// ============================================================================
//  terrain.js — the low-poly mountain mesh. Vertices are displaced by the
//  shared heightfield and vertex-coloured by elevation and steepness so cliffs
//  read as rock, gentle ground as grass, and the peak as snow.
// ============================================================================

import * as THREE from "three";
import { PEAK, ridged, terrainHeight, terrainSlope } from "./heightfield.js";

const COLORS = {
  forest: new THREE.Color("#2f5f38"),
  grass: new THREE.Color("#5aa04e"),
  grassDry: new THREE.Color("#8a9648"),
  rock: new THREE.Color("#8a8073"),
  rockDark: new THREE.Color("#4a443c"),
  snow: new THREE.Color("#f6faff"),
  snowShade: new THREE.Color("#c3d2e6"),
};

/** Pick a vertex colour from elevation `e` (0..1 of PEAK) and `slope` (0..1). */
function colorFor(e, slope, tmp) {
  let c;
  if (e < 0.16) c = COLORS.forest.clone().lerp(COLORS.grass, e / 0.16);
  else if (e < 0.4) c = COLORS.grass.clone().lerp(COLORS.grassDry, ((e - 0.16) / 0.24) * 0.7);
  else if (e < 0.62) c = COLORS.grassDry.clone().lerp(COLORS.rock, (e - 0.4) / 0.22);
  else if (e < 0.82) c = COLORS.rock.clone().lerp(COLORS.snowShade, Math.max(0, (e - 0.66) / 0.16));
  else c = COLORS.rock.clone().lerp(COLORS.snow.clone().lerp(COLORS.snowShade, slope), Math.min(1, (e - 0.78) / 0.12));

  // Exposed rock on steep faces at mid elevations.
  if (e > 0.2 && e < 0.85) {
    const rockMix = tmp.copy(COLORS.rock).lerp(COLORS.rockDark, 0.5);
    c.lerp(rockMix, slope * Math.min(1, Math.max(0, (e - 0.2) / 0.3)) * 0.85);
  }
  return c;
}

export function buildTerrain() {
  const size = 300;
  const seg = 128;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  const pos = geo.attributes.position;
  const colors = [];
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // becomes world -Z after the rotation below
    const z = -y;
    const h = terrainHeight(x, z);
    pos.setZ(i, h); // becomes world +Y (up) after rotation

    const jitter = ridged(x * 0.4, y * 0.4) * 0.04;
    const e = h / PEAK + jitter;
    const c = colorFor(e, terrainSlope(x, z), tmp);
    colors.push(c.r, c.g, c.b);
  }

  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 })
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
