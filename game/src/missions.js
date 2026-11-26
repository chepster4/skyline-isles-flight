// missions.js — the Coral Run course: five glowing rings over the lagoon,
// then a landing on runway 09. One job: know where the next goal is, notice
// when the pilot flies through it, and keep the score that the HUD shows.

import { heightAt, RUNWAY } from './world.js';

// The course: a gentle S-curve down the island chain towards the runway.
// Ring heights sit well above the terrain beneath them.
const RING_DEFS = [
  { x: -40, y: 165, z: -560, r: 17 },
  { x: -190, y: 185, z: -330, r: 17 },
  { x: 130, y: 175, z: -110, r: 17 },
  { x: -110, y: 150, z: 60, r: 17 },
  { x: 30, y: 90, z: 165, r: 18 },
];

export function buildRings(scene) {
  const group = new THREE.Group();
  group.name = 'coralRings';
  const rings = RING_DEFS.map((def, i) => {
    const ring = new THREE.Group();
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(def.r, 1.6, 12, 40),
      new THREE.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: 0.95 }),
    );
    ring.add(torus);
    // A soft disc inside the ring so it reads at a distance.
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(def.r - 1, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffc93c, transparent: true, opacity: 0.10, side: THREE.DoubleSide,
      }),
    );
    ring.add(disc);
    // A small beacon light on top of each ring.
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    beacon.position.y = def.r + 3;
    ring.add(beacon);
    ring.position.set(def.x, def.y, def.z);
    ring.userData = { index: i, def, torus, disc, beacon, passed: false };
    group.add(ring);
    return ring;
  });
  scene.add(group);
  return { group, rings };
}

// The next goal: the nearest unpassed ring still ahead of the nose; if none
// is ahead (the pilot overshot one), the nearest unpassed ring overall.
export function nextRing(rings, state) {
  const unpassed = rings.filter((r) => !r.userData.passed);
  if (unpassed.length === 0) return null;
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
  const ahead = unpassed.filter((r) => {
    const dx = r.position.x - state.position.x;
    const dz = r.position.z - state.position.z;
    return dx * fx + dz * fz > 0;
  });
  const pool = ahead.length > 0 ? ahead : unpassed;
  let best = pool[0], bestD = Infinity;
  for (const r of pool) {
    const d = r.position.distanceTo(state.position);
    if (d < bestD) { best = r; bestD = d; }
  }
  return best;
}

// Distance from the plane to the next ring's centre, for the HUD hint.
export function nextRingDistance(rings, state) {
  const next = nextRing(rings, state);
  if (!next) return 0;
  return next.position.distanceTo(state.position);
}

// Check every unpassed ring: pass when the plane is inside any hoop.
// (In order on a normal run; a ring flown around is not a dead end.)
export function checkRingPass(rings, state) {
  let best = -1, bestD = Infinity;
  for (const ring of rings) {
    if (ring.userData.passed) continue;
    const d = ring.position.distanceTo(state.position);
    if (d < ring.userData.def.r - 1 && d < bestD) {
      best = ring.userData.index;
      bestD = d;
    }
  }
  if (best < 0) return -1;
  const ring = rings[best];
  ring.userData.passed = true;
  ring.userData.torus.material.color.set(0x37d67a);
  ring.userData.disc.material.color.set(0x37d67a);
  ring.userData.beacon.material.color.set(0x37d67a);
  return best;
}

export function ringsPassed(rings) {
  return rings.filter((r) => r.userData.passed).length;
}

export function allRingsPassed(rings) {
  return ringsPassed(rings) === rings.length;
}

// Pulse the next ring so the pilot can always spot the goal.
export function animateRings(rings, time, state) {
  const next = state ? nextRing(rings, state) : rings.find((r) => !r.userData.passed);
  if (!next) return;
  const pulse = 0.75 + 0.25 * Math.sin(time * 4);
  next.userData.torus.material.opacity = pulse;
  next.userData.beacon.scale.setScalar(1 + 0.35 * Math.sin(time * 4));
}

// --- scoring -----------------------------------------------------------------
export function createScore() {
  return { points: 0, rings: 0, landingBonus: 0, smoothBonus: 0 };
}

// Landing quality: soft touchdown, slow speed, near the centreline scores best.
export function scoreLanding(state, score) {
  const centreError = Math.abs(state.position.x - RUNWAY.x);
  const soft = Math.max(0, 1 + state.verticalSpeed / 7); // vs <= -7 is hard
  const slow = Math.max(0, 1 - state.speed / 58);
  const centred = Math.max(0, 1 - centreError / RUNWAY.halfWidth);
  const bonus = Math.round(500 * (0.4 + 0.25 * soft + 0.2 * slow + 0.15 * centred));
  score.landingBonus = bonus;
  score.points += bonus;
  return bonus;
}

export function missionText(rings, state) {
  const done = ringsPassed(rings);
  if (state.landed) return 'LANDED — RUNWAY 09';
  if (state.crashed) return 'CRASHED — PRESS R';
  if (allRingsPassed(rings)) return 'LAND ON RUNWAY 09';
  return `RINGS ${done} / ${rings.length}`;
}

export function missionSubtext(rings, state) {
  if (state.landed) return 'Smooth flying scores best — press R for another run.';
  if (state.crashed) return state.crashReason;
  if (allRingsPassed(rings)) {
    const dist = Math.hypot(state.position.x - 0, state.position.z - 390);
    return `Runway 09 ahead — ${Math.round(dist)} m, keep her slow and level.`;
  }
  const next = nextRing(rings, state);
  const dist = next.position.distanceTo(state.position);
  return `Next ring ${Math.round(dist)} m ahead — watch your speed.`;
}
