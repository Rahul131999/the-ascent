// ============================================================================
//  math.js — small, dependency-free math helpers used across the scene.
// ============================================================================

/** Clamp a value to the [0, 1] range. */
export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Smooth Hermite interpolation between edges `a` and `b`. */
export function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** Ease-in-out curve for a normalized 0..1 input. */
export function easeInOut(x) {
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}
