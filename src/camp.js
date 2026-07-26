// ============================================================================
//  camp.js — the summit camp: a trampled clearing with a stone-ringed campfire
//  the team gathers around (each cupping a steaming mug), a cooking tripod with
//  a pot over the flames, a rising smoke column, log seats, a firewood stack,
//  gear packs, bedrolls, a warm lantern, tents, and the dog by the fire.
//
//  Returns { group, update }: call `update(time)` each frame to flicker the
//  flame + light, pulse the embers, and animate the smoke / steam wisps.
// ============================================================================

import * as THREE from "three";
import { buildSeatedPerson, buildTent, buildDog, buildSteam, updateSteam } from "./characters.js";

const mat = (color, rough = 1) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: rough });

export function buildCamp(center) {
  const group = new THREE.Group();
  group.position.copy(center);
  const stone = mat("#6d6a63");
  const wood = mat("#4a3626");
  const darkWood = mat("#33251a");
  const steamSets = [];   // every set of animated puffs, updated each frame

  // --- Trampled dirt clearing the camp sits on ---
  const clearing = new THREE.Mesh(new THREE.CircleGeometry(4.8, 28), mat("#6b5942"));
  clearing.rotation.x = -Math.PI / 2;
  clearing.receiveShadow = true;
  group.add(clearing);

  // --- Fire ring ---
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 + Math.random() * 0.06, 0), stone);
    s.position.set(Math.sin(a) * 1.0, 0.12, Math.cos(a) * 1.0);
    s.rotation.set(i, i * 1.3, i * 0.7);
    s.castShadow = true; s.receiveShadow = true;
    group.add(s);
  }

  // Glowing coals under the flames (emissive intensity pulses in update()).
  const emberMat = new THREE.MeshStandardMaterial({ color: "#7a2410", emissive: "#ff5a12", emissiveIntensity: 1.4, flatShading: true, fog: false });
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.55;
    const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13 + Math.random() * 0.1, 0), emberMat);
    c.position.set(Math.cos(a) * r, 0.1, Math.sin(a) * r);
    group.add(c);
  }

  // Crossed logs in the fire.
  for (let k = 0; k < 3; k++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.5, 6), wood);
    log.position.y = 0.2;
    log.rotation.z = Math.PI / 2;
    log.rotation.y = (k / 3) * Math.PI;
    log.castShadow = true;
    group.add(log);
  }

  // Flame (emissive → glows with bloom) + a warm point light.
  const flame = new THREE.Group();
  flame.position.y = 0.3;
  const flameMesh = (radius, height, color, emissive, intensity, y) => {
    const m = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 6),
      new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, flatShading: true, fog: false })
    );
    m.position.y = y;
    return m;
  };
  flame.add(flameMesh(0.5, 1.5, "#ff7a1a", "#ff5200", 2.4, 0.75));
  flame.add(flameMesh(0.32, 1.1, "#ffd23a", "#ffb000", 2.8, 0.66));
  flame.add(flameMesh(0.16, 0.6, "#fff3b0", "#fff0a0", 3.0, 0.5));
  group.add(flame);

  const light = new THREE.PointLight(0xff7b2e, 3.0, 28, 2);
  light.position.set(0, 1.5, 0);
  group.add(light);

  // Rising smoke column above the fire.
  const smoke = buildSteam({ count: 12, spread: 0.5, rise: 6.5, size: 0.9, color: 0x8b8478, opacity: 0.16, wind: 1.6 });
  smoke.group.position.y = 1.4;
  group.add(smoke.group);
  steamSets.push(smoke.puffs);

  // --- Cooking tripod with a steaming pot hanging over the fire ---
  const tripod = new THREE.Group();
  const apex = new THREE.Vector3(0, 2.7, 0);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const foot = new THREE.Vector3(Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25);
    const dir = new THREE.Vector3().subVectors(apex, foot);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, dir.length(), 5), darkWood);
    leg.position.copy(foot).addScaledVector(dir, 0.5);
    leg.quaternion.setFromUnitVectors(up, dir.clone().normalize());
    tripod.add(leg);
  }
  const potMat = mat("#26262b", 0.7);
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 4), darkWood);
  hook.position.y = 2.2;
  tripod.add(hook);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.55, 12), potMat);
  pot.position.y = 1.7;
  tripod.add(pot);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 12), potMat);
  rim.position.y = 1.97;
  rim.rotation.x = Math.PI / 2;
  tripod.add(rim);
  tripod.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  group.add(tripod);

  const potSteam = buildSteam({ count: 6, spread: 0.25, rise: 1.4, size: 0.34, opacity: 0.28, wind: 0.4 });
  potSteam.group.position.set(0, 2.0, 0);
  group.add(potSteam.group);
  steamSets.push(potSteam.puffs);

  // --- Log seats + the seated team (steaming mugs), +z side open to the camera ---
  const seatCols = ["#e8503f", "#3f7cc2", "#4bb054", "#c765b0", "#e0a24c"];
  const seatHats = ["#7a5a34", "#2a3a5a", "#b5482f", "#2f5d6a", "#333333"];
  const mugCols = ["#efe9df", "#d9534f", "#5a8fb8", "#e8c46a", "#e2ded6"];
  const R = 2.6;
  // Three seated around the fire; the leader (below) makes four at the summit.
  [70, 150, 300].forEach((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const px = Math.sin(a) * R;
    const pz = Math.cos(a) * R;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.1, 6), wood);
    seat.position.set(px, 0.2, pz);
    seat.rotation.z = Math.PI / 2;
    seat.rotation.y = a;
    seat.castShadow = true; seat.receiveShadow = true;
    group.add(seat);
    const person = buildSeatedPerson({
      jacket: seatCols[i % seatCols.length],
      hatColor: seatHats[i % seatHats.length],
      mug: mugCols[i % mugCols.length],
    });
    person.position.set(px, 0.22, pz);
    person.rotation.y = a + Math.PI; // face the fire
    person.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    group.add(person);
    if (person.userData.steamPuffs) steamSets.push(person.userData.steamPuffs);
  });

  // The leader, resting across the fire facing the camera — drawing on a pipe.
  const leaderA = (200 * Math.PI) / 180;
  const lpx = Math.sin(leaderA) * R, lpz = Math.cos(leaderA) * R;
  const lseat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.1, 6), wood);
  lseat.position.set(lpx, 0.2, lpz);
  lseat.rotation.z = Math.PI / 2;
  lseat.rotation.y = leaderA;
  lseat.castShadow = true; lseat.receiveShadow = true;
  group.add(lseat);
  const leader = buildSeatedPerson({ jacket: "#e8503f", pants: "#2f3a4a", hatColor: "#7a5a34", hat: "brim", pipe: true });
  leader.position.set(lpx, 0.22, lpz);
  leader.rotation.y = leaderA + Math.PI; // face the fire (and the camera)
  leader.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  group.add(leader);
  if (leader.userData.steamPuffs) steamSets.push(leader.userData.steamPuffs);

  // The dog, sitting in the open on the camera side of the fire.
  const dog = buildDog();
  dog.group.position.set(2.6, 0, 3.8);
  dog.group.rotation.y = -2.3;
  dog.group.scale.multiplyScalar(1.15);
  dog.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  group.add(dog.group);

  // --- Firewood stack ---
  const woodpile = new THREE.Group();
  woodpile.position.set(-3.3, 0, 2.4);
  woodpile.rotation.y = 0.5;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 6), wood);
      log.rotation.z = Math.PI / 2;
      log.position.set(0, 0.14 + r * 0.24, -0.34 + c * 0.28 + r * 0.14);
      log.castShadow = true; log.receiveShadow = true;
      woodpile.add(log);
    }
  }
  group.add(woodpile);

  // --- Gear packs left near the tents ---
  [{ x: -2.9, z: -2.2, c: "#c76b3f", r: 0.4 }, { x: 3.1, z: -1.9, c: "#4bb054", r: -0.5 }].forEach((p) => {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.42), mat(p.c, 0.9));
    pack.position.set(p.x, 0.35, p.z);
    pack.rotation.y = p.r;
    pack.castShadow = true; pack.receiveShadow = true;
    group.add(pack);
  });

  // --- Rolled bedrolls by the tents ---
  [{ x: -3.7, z: -2.7, c: "#4a6b8a", r: 0.5 }, { x: 3.8, z: -2.4, c: "#8a5a4a", r: -0.6 }].forEach((b) => {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.3, 8), mat(b.c, 0.95));
    roll.rotation.z = Math.PI / 2;
    roll.rotation.y = b.r;
    roll.position.set(b.x, 0.2, b.z);
    roll.castShadow = true; roll.receiveShadow = true;
    group.add(roll);
  });

  // --- Warm lantern on a short stake beside a tent ---
  const lantern = new THREE.Group();
  lantern.position.set(-2.2, 0, 1.2);
  const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 5), darkWood);
  stake.position.y = 0.7;
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.34, 6), mat("#2b2b2f", 0.6));
  cage.position.y = 1.4;
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 6),
    new THREE.MeshStandardMaterial({ color: "#ffd98a", emissive: "#ffb347", emissiveIntensity: 2.2, flatShading: true, fog: false })
  );
  glow.position.y = 1.4;
  lantern.add(stake, cage, glow);
  lantern.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  group.add(lantern);
  const lanternLight = new THREE.PointLight(0xffb347, 0.9, 9, 2);
  lanternLight.position.set(-2.2, 1.4, 1.2);
  group.add(lanternLight);

  // --- Tents pitched behind the fire ---
  [{ x: -4.2, z: -3.6, r: 0.5 }, { x: 4.4, z: -3.2, r: -0.6 }].forEach((t) => {
    const tent = buildTent("#c9553f");
    tent.position.set(t.x, 0, t.z);
    tent.rotation.y = t.r;
    tent.castShadow = true; tent.receiveShadow = true;
    group.add(tent);
  });

  function update(time) {
    // Flame flicker.
    flame.scale.set(1, 1 + Math.sin(time * 12) * 0.14 + Math.sin(time * 7.3) * 0.07, 1);
    flame.rotation.y = time * 3.0;
    light.intensity = 3.0 + Math.sin(time * 16) * 0.7 + Math.sin(time * 9.5) * 0.4;
    emberMat.emissiveIntensity = 1.3 + Math.sin(time * 8 + 1) * 0.4 + Math.sin(time * 21) * 0.2;
    lanternLight.intensity = 0.85 + Math.sin(time * 5.5) * 0.12;
    // Smoke, pot steam, and every mug's coffee steam.
    for (const puffs of steamSets) updateSteam(puffs, time);
  }

  return { group, update };
}
