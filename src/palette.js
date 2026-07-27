// ============================================================================
//  palette.js — the time-of-day colour arc for the climb, and a sampler that
//  smoothly interpolates between the keyframes as scroll progress advances.
//  Progress 0 = sunrise at the trailhead → 1 = a starry night at the summit.
// ============================================================================

import * as THREE from "three";

/**
 * Sky / lighting keyframes along the ascent. Each stop defines the sky's
 * zenith (`top`) and horizon (`bot`) colours, the `sun` disc colour, the
 * directional `light` colour, ambient tint (`amb`) and star visibility.
 */
export const STOPS = [
  { t: 0.00, top: "#1a2a5c", bot: "#ff8a5c", sun: "#ffd9a0", light: "#ffc7a0", amb: "#3f4f7a", star: 0.28 }, // first light
  { t: 0.11, top: "#2c4a8f", bot: "#ffb583", sun: "#fff0d2", light: "#ffe6c8", amb: "#6b7ca6", star: 0.06 }, // sunrise
  { t: 0.26, top: "#2360b8", bot: "#c6e4f4", sun: "#fff7ea", light: "#fff4e2", amb: "#9cb6d8", star: 0.00 }, // bright morning
  { t: 0.42, top: "#1470d0", bot: "#a9d8f0", sun: "#fffaf0", light: "#fff6e8", amb: "#a9c2df", star: 0.00 }, // clear midday
  { t: 0.58, top: "#2f62ac", bot: "#eeddb8", sun: "#fff1d6", light: "#ffeccf", amb: "#93a6c4", star: 0.02 }, // warm afternoon
  { t: 0.72, top: "#34509a", bot: "#ffb063", sun: "#ffb15e", light: "#ffcf95", amb: "#7e86ac", star: 0.14 }, // golden hour
  { t: 0.84, top: "#22285e", bot: "#ff6a45", sun: "#ff6a3c", light: "#ff9a6a", amb: "#38406a", star: 0.52 }, // fiery sunset
  { t: 0.93, top: "#101638", bot: "#5c3f6e", sun: "#7a4a6a", light: "#8a7ab0", amb: "#262f56", star: 0.80 }, // blue hour
  { t: 1.00, top: "#04060e", bot: "#0c1430", sun: "#1e2846", light: "#6274b4", amb: "#101a3c", star: 1.00 }, // starry night summit
];

const _a = new THREE.Color();
const _b = new THREE.Color();

/**
 * Interpolate the palette at progress `t` (0..1).
 * Returns fresh THREE.Color instances plus the star intensity.
 */
export function sampleStops(t) {
  let lo = STOPS[0];
  let hi = STOPS[STOPS.length - 1];
  for (let i = 0; i < STOPS.length - 1; i++) {
    if (t >= STOPS[i].t && t <= STOPS[i + 1].t) {
      lo = STOPS[i];
      hi = STOPS[i + 1];
      break;
    }
  }
  const k = (t - lo.t) / (hi.t - lo.t || 1);
  const mix = (ca, cb) => _a.set(ca).lerp(_b.set(cb), k).clone();
  return {
    top: mix(lo.top, hi.top),
    bot: mix(lo.bot, hi.bot),
    sun: mix(lo.sun, hi.sun),
    light: mix(lo.light, hi.light),
    amb: mix(lo.amb, hi.amb),
    star: lo.star + (hi.star - lo.star) * k,
  };
}
