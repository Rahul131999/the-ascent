// ============================================================================
//  textures.js — small procedurally-drawn canvas textures (no image assets),
//  keeping the site self-contained and lightweight.
// ============================================================================

import * as THREE from "three";

/** Soft round dot — used for drifting snow/dust motes. */
export function makeDotTexture() {
  const size = 64;
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.5, "rgba(255,255,255,0.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(cv);
}

/** Warm radial glow — used for the sun's halo sprite. */
export function makeGlowTexture() {
  const size = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,240,210,0.8)");
  g.addColorStop(1, "rgba(255,240,210,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(cv);
}

/** Fluffy cloud made of overlapping feathered blobs. */
export function makeCloudTexture() {
  const w = 256, h = 128;
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d");
  const blob = (cx, cy, rad) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.55, "rgba(255,255,255,0.5)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = 0; i < 16; i++) {
    blob(w * (0.2 + Math.random() * 0.6), h * (0.45 + Math.random() * 0.3), 22 + Math.random() * 34);
  }
  return new THREE.CanvasTexture(cv);
}

/**
 * Flowing water: a teal base with soft, wavy ripple streaks (sine curves) that
 * read as moving current rather than flat bars. Scroll `offset.y` to animate.
 */
export function makeWaterTexture() {
  const w = 128, h = 256;
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d");
  const bg = ctx.createLinearGradient(0, 0, w, 0);
  bg.addColorStop(0, "#3d7cad");
  bg.addColorStop(0.5, "#5aa0d4");
  bg.addColorStop(1, "#3d7cad");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const streak = (y, amp, thick, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = thick;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 4) {
      const yy = y + Math.sin((x / w) * Math.PI * 2 + y * 0.3) * amp;
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  };
  for (let i = 0; i < 46; i++) {
    const y = Math.random() * h;
    const amp = 2 + Math.random() * 5;
    streak(y, amp, 1 + Math.random() * 1.8, `rgba(255,255,255,${(0.14 + Math.random() * 0.32).toFixed(2)})`);
    streak(y + 3, amp, 1 + Math.random() * 2, `rgba(38,88,128,${(0.12 + Math.random() * 0.22).toFixed(2)})`);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Whitewater foam: translucent vertical streaks for a waterfall's falling sheet.
 * Scroll `offset.y` fast to make the foam pour downward.
 */
export function makeFoamTexture() {
  const w = 64, h = 128;
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "rgba(255,255,255,0.32)";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * w;
    ctx.fillStyle = `rgba(255,255,255,${(0.4 + Math.random() * 0.5).toFixed(2)})`;
    ctx.fillRect(x, 0, 1 + Math.random() * 4, h);
  }
  for (let i = 0; i < 12; i++) {
    ctx.clearRect(Math.random() * w, 0, 1 + Math.random() * 2, h); // gaps → translucency
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
