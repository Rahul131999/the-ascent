// ============================================================================
//  characters.js — the low-poly cast: the hatted leader, the crew (same rig
//  with different colours/hats), a German Shepherd, and a seated figure for the
//  summit campfire. Limbs live in pivot groups so a walk cycle can swing them.
// ============================================================================

import * as THREE from "three";
import { makeDotTexture } from "./textures.js";

const mat = (color, rough = 1) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: rough });

let _steamTex = null;
const steamTex = () => (_steamTex || (_steamTex = makeDotTexture()));

/**
 * A wisp of rising steam / smoke: soft camera-facing sprites that fade in as
 * they rise and dissipate as they climb, looping. Returns `{ group, puffs }`;
 * pass `puffs` to `updateSteam(puffs, time)` every frame to animate it.
 */
export function buildSteam({ count = 4, spread = 0.05, rise = 0.5, size = 0.16, color = 0xffffff, opacity = 0.4, wind = 0 } = {}) {
  const group = new THREE.Group();
  const puffs = [];
  for (let i = 0; i < count; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex(), color, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    sprite.scale.setScalar(size);
    group.add(sprite);
    puffs.push({
      sprite, rise, size, opacity, wind,
      phase: (i / count) * Math.PI * 2,
      x: (Math.random() - 0.5) * spread,
      z: (Math.random() - 0.5) * spread,
      speed: 0.4 + Math.random() * 0.3,
    });
  }
  return { group, puffs };
}

/** Advance a set of steam puffs built by `buildSteam`. */
export function updateSteam(puffs, time) {
  for (const p of puffs) {
    const f = (((time * p.speed + p.phase) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2); // 0→1 loop
    p.sprite.position.set(p.x * (1 + f) + p.wind * f, f * p.rise, p.z * (1 + f));
    p.sprite.material.opacity = p.opacity * Math.sin(f * Math.PI);         // fade in then out
    p.sprite.scale.setScalar(p.size * (0.6 + f * 1.6));                    // billow as it rises
  }
}

/**
 * A walking climber. `opts` varies the look so each crew member differs.
 * @returns {{ group, legL, legR, armL, armR }}
 */
export function buildHiker(opts = {}) {
  const o = { jacket: "#e8503f", pants: "#2f3a4a", pack: "#f4a24c", hat: "brim", hatColor: "#7a5a34", ...opts };
  const group = new THREE.Group();
  const skin = mat("#e8b98f");
  const jacket = mat(o.jacket, 0.9);
  const pants = mat(o.pants);
  const dark = mat("#2a2620");

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.85, 0.44), jacket);
  torso.position.y = 1.35;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), skin);
  head.position.y = 2.0;
  group.add(head);

  addHat(group, o.hat, mat(o.hatColor));

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.72, 0.34), mat(o.pack, 0.9));
  pack.position.set(0, 1.42, -0.38);
  group.add(pack);

  const limb = (xOff, yTop, geo, m) => {
    const g = new THREE.Group();
    g.position.set(xOff, yTop, 0);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.y = -geo.parameters.height / 2;
    g.add(mesh);
    group.add(g);
    return g;
  };
  const legL = limb(-0.18, 0.9, new THREE.BoxGeometry(0.26, 0.9, 0.28), pants);
  const legR = limb(0.18, 0.9, new THREE.BoxGeometry(0.26, 0.9, 0.28), pants);
  const armL = limb(-0.42, 1.7, new THREE.BoxGeometry(0.2, 0.72, 0.22), jacket);
  const armR = limb(0.42, 1.7, new THREE.BoxGeometry(0.2, 0.72, 0.22), jacket);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), dark);
  pole.position.set(0.62, 1.0, 0.24);
  pole.rotation.z = 0.16;
  group.add(pole);

  return { group, legL, legR, armL, armR };
}

/** Add a hat variant to a standing figure at head height. */
function addHat(group, kind, hatMat) {
  if (kind === "brim") {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 12), hatMat);
    brim.position.y = 2.16;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.28, 10), hatMat);
    crown.position.y = 2.32;
    group.add(brim, crown);
  } else if (kind === "beanie") {
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.33, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), hatMat);
    beanie.position.y = 2.06;
    group.add(beanie);
  } else if (kind === "cap") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), hatMat);
    cap.position.y = 2.05;
    const peak = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.3), hatMat);
    peak.position.set(0, 2.02, 0.32);
    group.add(cap, peak);
  }
}

/**
 * A German Shepherd — tan body, black saddle & muzzle, pricked ears.
 * Faces +z (same as the hiker) so it points along the travel direction.
 * @returns {{ group, legs, tail }}
 */
export function buildDog() {
  const group = new THREE.Group();
  const tan = mat("#b6772f");
  const black = mat("#2a241d");

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 1.02), tan);
  body.position.y = 0.62;
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.72), black);
  saddle.position.set(0, 0.82, -0.05);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.4, 0.34), tan);
  chest.position.set(0, 0.74, 0.52);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.4), tan);
  head.position.set(0, 0.98, 0.74);
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.3), black);
  muzzle.position.set(0, 0.9, 1.0);
  group.add(body, saddle, chest, head, muzzle);

  [-0.12, 0.12].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 4), black);
    ear.position.set(x, 1.24, 0.66);
    group.add(ear);
  });

  const tail = new THREE.Group();
  tail.position.set(0, 0.78, -0.5);
  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.62, 5), black);
  tailMesh.position.y = -0.2;
  tailMesh.rotation.x = -0.9;
  tail.add(tailMesh);
  group.add(tail);

  const legGeo = new THREE.BoxGeometry(0.12, 0.5, 0.14);
  const mkLeg = (x, z) => {
    const g = new THREE.Group();
    g.position.set(x, 0.5, z);
    const m = new THREE.Mesh(legGeo, tan);
    m.position.y = -0.25;
    g.add(m);
    group.add(g);
    return g;
  };
  // front-left, front-right, back-left, back-right
  const legs = [mkLeg(-0.14, 0.34), mkLeg(0.14, 0.34), mkLeg(-0.14, -0.34), mkLeg(0.14, -0.34)];

  // Wrap in an outer group and drop the rig so the paws rest exactly at the
  // outer group's origin (y = 0) — matching the hiker, so placement code can
  // treat every figure the same and nothing floats or sinks.
  const outer = new THREE.Group();
  group.position.y = -0.25;
  outer.add(group);
  outer.scale.setScalar(0.82);
  return { group: outer, legs, tail };
}

/** A steaming coffee mug (ceramic cup, dark brew, handle, live rising steam).
 *  The animated steam puffs are stored on `group.userData.steamPuffs`. */
export function buildMug(color = "#efe9df") {
  const mug = new THREE.Group();
  const ceramic = mat(color, 0.55);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.17, 12), ceramic);
  cup.position.y = 0.085;
  const brew = new THREE.Mesh(new THREE.CircleGeometry(0.08, 12), mat("#3a2416", 0.4));
  brew.rotation.x = -Math.PI / 2;
  brew.position.y = 0.16;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.019, 6, 12), ceramic);
  handle.position.set(0.1, 0.085, 0);
  handle.rotation.y = Math.PI / 2;
  mug.add(cup, brew, handle);

  const steam = buildSteam({ count: 5, spread: 0.05, rise: 0.6, size: 0.12, opacity: 0.3, wind: 0.05 });
  steam.group.position.y = 0.17;
  mug.add(steam.group);
  mug.userData.steamPuffs = steam.puffs;
  return mug;
}

/** A stubby beer bottle — amber/green glass body, tapered neck, gold cap and a
 *  little paper label. No steam (it's a cold one), so nothing to animate. */
export function buildBeer(color = "#8a4a12") {
  const bottle = new THREE.Group();
  const glass = mat(color, 0.35);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.19, 10), glass);
  body.position.y = 0.095;
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.052, 0.06, 10), glass);
  shoulder.position.y = 0.22;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.1, 8), glass);
  neck.position.y = 0.3;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.022, 8), mat("#d8c24a", 0.5));
  cap.position.y = 0.362;
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.08, 10, 1, true), mat("#efe7d2", 0.7));
  label.position.y = 0.085;
  bottle.add(body, shoulder, neck, cap, label);
  return bottle;
}

/**
 * A person sitting with knees up, facing +z (the fire). By default they cup a
 * steaming mug; `opts.drink: 'beer'` hands them a bottle instead, and
 * `opts.pipe` instead raises a hand to draw on a briar tobacco pipe (a wooden
 * bowl with a smouldering ember + a wisp of smoke). `opts.hat` picks 'beanie'
 * or 'brim'. Any live smoke/steam puffs are exposed on `group.userData.steamPuffs`.
 */
export function buildSeatedPerson(opts = {}) {
  const o = { jacket: "#e8503f", pants: "#2f3a4a", hatColor: "#7a5a34", mug: "#efe9df", beer: "#8a4a12", drink: "mug", hat: "beanie", pipe: false, ...opts };
  const g = new THREE.Group();
  const jacket = mat(o.jacket, 0.9);
  const pants = mat(o.pants);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.66, 0.4), jacket);
  torso.position.set(0, 0.86, -0.02);
  torso.rotation.x = -0.1;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.27, 0), mat("#e8b98f"));
  head.position.set(0, 1.32, 0.04);
  g.add(torso, head);

  if (o.hat === "brim") {
    const hatMat = mat(o.hatColor);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 12), hatMat);
    brim.position.set(0, 1.48, 0.04);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.22, 10), hatMat);
    crown.position.set(0, 1.6, 0.04);
    g.add(brim, crown);
  } else {
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.29, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(o.hatColor));
    beanie.position.set(0, 1.37, 0.04);
    g.add(beanie);
  }

  [-0.16, 0.16].forEach((x) => {
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.62), pants);
    thigh.position.set(x, 0.5, 0.3);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), pants);
    shin.position.set(x, 0.28, 0.6);
    g.add(thigh, shin);
  });

  if (o.pipe) {
    // Right hand raised to the mouth holding a briar pipe; left rests on a knee.
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.17), jacket);
    armR.position.set(0.18, 0.82, 0.26);
    armR.rotation.set(-1.95, 0, 0.35);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.17), jacket);
    armL.position.set(-0.24, 0.72, 0.36);
    armL.rotation.set(0.98, 0, 0.12);
    g.add(armR, armL);

    // A briar pipe: a slim stem from the lips angling down-forward to a small
    // wooden bowl, whose smouldering tobacco glows and trails smoke.
    const briar = mat("#5a3720", 0.5);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.28, 6), briar);
    stem.position.set(0.12, 1.18, 0.35);
    stem.rotation.set(1.12, 0, -0.32);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.042, 0.13, 9), briar);
    bowl.position.set(0.14, 1.12, 0.49);
    bowl.rotation.set(0.16, 0, -0.1);
    g.add(stem, bowl);

    const ember = new THREE.Mesh(
      new THREE.CircleGeometry(0.05, 9),
      new THREE.MeshStandardMaterial({ color: "#ff6a2a", emissive: "#ff4d0f", emissiveIntensity: 2.2, flatShading: true, fog: false, side: THREE.DoubleSide })
    );
    ember.position.set(0.14, 1.185, 0.495);
    ember.rotation.set(-Math.PI / 2 + 0.16, 0, 0);
    g.add(ember);

    const smoke = buildSteam({ count: 6, spread: 0.06, rise: 0.95, size: 0.15, color: 0xd0d1d0, opacity: 0.22, wind: 0.2 });
    smoke.group.position.set(0.14, 1.21, 0.49);
    g.add(smoke.group);
    g.userData.steamPuffs = smoke.puffs;
  } else {
    [-0.24, 0.24].forEach((x) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.17), jacket);
      arm.position.set(x, 0.72, 0.36);
      arm.rotation.x = 0.98;
      arm.rotation.z = x > 0 ? -0.12 : 0.12;   // draw the hands inward to hold the drink
      g.add(arm);
    });
    if (o.drink === "beer") {
      const beer = buildBeer(o.beer);
      beer.position.set(0, 0.66, 0.55);
      g.add(beer);
    } else {
      const mug = buildMug(o.mug);
      mug.position.set(0, 0.64, 0.55);
      g.add(mug);
      g.userData.steamPuffs = mug.userData.steamPuffs;
    }
  }

  return g;
}

/** A single ridge tent (a low triangular prism) in the given colour. */
export function buildTent(color) {
  const tent = new THREE.Mesh(
    new THREE.CylinderGeometry(0, 1.15, 1.9, 3),
    new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, side: THREE.DoubleSide })
  );
  tent.scale.set(1, 1, 1.7);
  tent.position.y = 0.95;
  tent.rotation.y = Math.PI / 6;
  return tent;
}
