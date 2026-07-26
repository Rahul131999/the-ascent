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
  { t: 0.00, top: "#15254f", bot: "#ff9152", sun: "#ffdca0", light: "#ffd6ac", amb: "#455680", star: 0.30 }, // sunrise
  { t: 0.14, top: "#2f4f8f", bot: "#ffc794", sun: "#fff0d8", light: "#fff0dc", amb: "#7a89ab", star: 0.05 }, // early morning
  { t: 0.40, top: "#1c54ad", bot: "#7fbfe8", sun: "#fff6e6", light: "#fff4df", amb: "#9fb6d6", star: 0.00 }, // clear day
  { t: 0.68, top: "#365291", bot: "#ffc582", sun: "#ffb86b", light: "#ffd3a1", amb: "#7e88b0", star: 0.14 }, // golden hour
  { t: 0.85, top: "#1b2450", bot: "#c96b74", sun: "#ff7a52", light: "#ffa27a", amb: "#3a4570", star: 0.55 }, // dusk
  { t: 1.00, top: "#05070f", bot: "#0e1734", sun: "#222c48", light: "#6274b4", amb: "#141f42", star: 1.00 }, // starry night summit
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
