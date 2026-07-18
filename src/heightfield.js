// ============================================================================
//  heightfield.js — the single source of truth for the mountain's shape.
//  Every element that must sit on the ground (terrain, trail, trees, rocks,
//  rivers, camp…) samples `terrainHeight()` so they always agree.
// ============================================================================

/** Height of the central peak, in world units. */
export const PEAK = 48;
/** Horizontal spread of the mountain's bell curve. */
export const SPREAD = 62;

/**
 * Cheap deterministic "noise" from layered sines — no external noise library.
 * Good enough for a stylized, low-poly mountain.
 */
export function ridged(x, y) {
  return (
    Math.sin(x * 0.15) * Math.cos(y * 0.13) * 1.0 +
    Math.sin(x * 0.31 + 1.7) * Math.cos(y * 0.27 + 0.5) * 0.5 +
    Math.sin(x * 0.07 - 0.4) * Math.cos(y * 0.09 + 2.1) * 1.6
  );
}

/**
 * World-space terrain height at (x, z): a central bell (the peak) plus rocky
 * ridges mid-slope and gentle rolling foothills further out.
 */
export function terrainHeight(x, z) {
  const r = Math.sqrt(x * x + z * z);
  const bell = Math.exp(-(r * r) / (SPREAD * SPREAD)); // 1 at centre → 0 far out
  let h = PEAK * bell;
  h += ridged(x, z) * 3.2 * bell; // rocky ridges mid-slope
  h += ridged(x * 0.5 + 10, z * 0.5 - 5) * 1.4 * (1 - bell); // rolling foothills
  return h;
}

/** Approximate ground steepness (0 = flat, ~1 = steep) via the height gradient. */
export function terrainSlope(x, z, d = 1.2) {
  const dhx = (terrainHeight(x + d, z) - terrainHeight(x - d, z)) / (2 * d);
  const dhz = (terrainHeight(x, z + d) - terrainHeight(x, z - d)) / (2 * d);
  return Math.min(1, Math.sqrt(dhx * dhx + dhz * dhz) * 0.75);
}
