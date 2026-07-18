// ============================================================================
//  postfx.js — optional bloom post-processing. The Three.js post-processing
//  passes are loaded lazily; if anything fails we resolve to `null` and the
//  caller falls back to plain rendering.
// ============================================================================

import * as THREE from "three";

/**
 * @returns {Promise<{composer, bloomPass}|null>}
 */
export async function setupBloom(renderer, scene, camera) {
  try {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
      import("../vendor/jsm/postprocessing/EffectComposer.js"),
      import("../vendor/jsm/postprocessing/RenderPass.js"),
      import("../vendor/jsm/postprocessing/UnrealBloomPass.js"),
      import("../vendor/jsm/postprocessing/OutputPass.js"),
    ]);
    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    composer.setSize(window.innerWidth, window.innerHeight);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.5,  // strength
      0.6,  // radius
      0.9   // threshold — only the brightest things (sun, snow, fire) bloom
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    return { composer, bloomPass };
  } catch (e) {
    return null;
  }
}
