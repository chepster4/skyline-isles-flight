// aircraft.js — the Kestrel-9 island-hopper: built from primitives, and the
// arcade flight model that flies it. One job: look like a built aeroplane
// (fuselage, wings, tail, glass canopy, spinning prop, lit nav lights) and
// turn throttle / pitch / roll / rudder input into motion that feels like
// flying: speed follows throttle, bank turns the nose, slow flight sinks.

import { heightAt, RUNWAY, RUNWAY_Y, SEA_LEVEL } from './world.js';

export const MAX_SPEED = 92;      // m/s at full throttle (~179 kt)
export const STALL_SPEED = 26;    // m/s — below this she stops flying
export const MAX_PITCH = 0.55;    // rad the pilot can command
export const MAX_ROLL = 1.1;      // rad of bank

// --- the aeroplane, built from primitives -----------------------------------
export function buildAircraft() {
  const plane = new THREE.Group();
  plane.name = 'kestrel9';

  const paint = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.45, metalness: 0.15 });
  const red = new THREE.MeshStandardMaterial({ color: 0xd23b2e, roughness: 0.5, metalness: 0.1 });
  const glass = new THREE.MeshPhongMaterial({
    color: 0x14324a, shininess: 140, specular: 0xbfe3ff, transparent: true, opacity: 0.92,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.8 });

  // Fuselage: a tapered cylinder pointing forward (-Z is forward here).
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.72, 7.6, 12), paint);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.z = 0.4;
  plane.add(fuselage);

  // Nose cone + spinner.
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.6, 12), red);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -4.2;
  plane.add(nose);

  // Glass canopy over the cockpit.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), glass);
  canopy.scale.set(0.85, 0.75, 1.7);
  canopy.position.set(0, 0.85, -0.9);
  plane.add(canopy);

  // Main wing (low wing) with red tips, and a tailplane + fin.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.28, 2.3), paint);
  wing.position.set(0, -0.25, -0.4);
  plane.add(wing);
  for (const sx of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 2.3), red);
    tip.position.set(sx * 6.15, -0.25, -0.4);
    plane.add(tip);
  }
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 1.5), paint);
  tailplane.position.set(0, 0.35, 3.9);
  plane.add(tailplane);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.1, 1.7), red);
  fin.position.set(0, 1.25, 3.9);
  plane.add(fin);

  // Propeller: hub + two blades, spins with throttle.
  const prop = new THREE.Group();
  prop.position.set(0, 0, -5.05);
  const hub = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.9, 10), dark);
  hub.rotation.x = -Math.PI / 2;
  prop.add(hub);
  const bladeGeo = new THREE.BoxGeometry(0.34, 4.6, 0.12);
  for (const a of [0, Math.PI / 2]) {
    const blade = new THREE.Mesh(bladeGeo, dark);
    blade.rotation.z = a;
    prop.add(blade);
  }
  plane.add(prop);

  // Fixed landing gear: struts + wheels.
  for (const sx of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 6), dark);
    strut.position.set(sx * 1.1, -1.15, -0.6);
    plane.add(strut);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.34, 12), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx * 1.1, -1.85, -0.6);
    plane.add(wheel);
  }

  // Navigation lights: red left, green right, white strobe on the tail.
  const navLights = {};
  const lightDefs = [
    ['left', 0xff2a1e, [-6.7, -0.25, -0.4]],
    ['right', 0x2aff5a, [6.7, -0.25, -0.4]],
    ['tail', 0xffffff, [0, 0.6, 4.6]],
  ];
  for (const [name, color, p] of lightDefs) {
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color }),
    );
    lamp.position.set(...p);
    plane.add(lamp);
    navLights[name] = lamp;
  }

  return { group: plane, prop, navLights };
}

// --- flight state ------------------------------------------------------------
export function createFlightState() {
  return {
    position: new THREE.Vector3(0, 150, -760),
    heading: 0,          // rad, 0 = due north (+Z, towards the runway)
    pitch: 0,
    roll: 0,
    speed: 55,
    verticalSpeed: 0,
    throttle: 0.62,
    fuel: 100,
    damage: 0,
    landed: false,
    crashed: false,
    crashReason: '',
    onGround: false,
  };
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// One simulation step. input: { pitch, roll, yaw, throttleUp, throttleDown }.
// Returns an event string when something notable happens, else ''.
export function updateFlight(state, input, dt, world) {
  if (state.crashed || state.landed) return '';

  // Throttle: W/S move it, fuel burn follows it.
  if (input.throttleUp) state.throttle = clamp(state.throttle + 0.45 * dt, 0, 1);
  if (input.throttleDown) state.throttle = clamp(state.throttle - 0.45 * dt, 0, 1);
  if (state.fuel <= 0) state.throttle = 0;
  state.fuel = Math.max(0, state.fuel - state.throttle * 0.55 * dt);

  // Speed chases the throttle setting; drag keeps it honest.
  const targetSpeed = state.throttle * MAX_SPEED;
  state.speed += (targetSpeed - state.speed) * Math.min(1, 0.35 * dt);

  // Attitude: pitch and bank ease towards the pilot's command.
  const targetPitch = clamp(input.pitch * MAX_PITCH, -MAX_PITCH, MAX_PITCH);
  const targetRoll = clamp(input.roll * MAX_ROLL, -MAX_ROLL, MAX_ROLL);
  state.pitch += (targetPitch - state.pitch) * Math.min(1, 2.6 * dt);
  state.roll += (targetRoll - state.roll) * Math.min(1, 2.6 * dt);

  // Bank turns the nose; rudder helps a little at low speed.
  const turnRate = -Math.tan(state.roll) * 9.81 / Math.max(18, state.speed)
    + input.yaw * 0.22;
  state.heading += turnRate * dt;

  // Lift: enough speed and she climbs with the nose; too slow and she sinks.
  // At cruise speed level flight (pitch 0) holds altitude: the +3.5 term
  // cancels the surplus lift above stall speed, so the pilot trims with the
  // nose, not by fighting a permanent climb.
  const lift = clamp(state.speed / STALL_SPEED, 0, 1.25);
  const climb = Math.sin(state.pitch) * state.speed * lift;
  const sink = (1 - lift) * 14 + 3.5;
  state.verticalSpeed = climb - sink;
  state.position.y += state.verticalSpeed * dt;

  // Forward motion along the heading.
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
  state.position.x += fx * state.speed * Math.cos(state.pitch) * dt;
  state.position.z += fz * state.speed * Math.cos(state.pitch) * dt;

  // Keep her inside the playable sky.
  const r = Math.hypot(state.position.x, state.position.z);
  if (r > 1500) {
    state.heading = Math.atan2(-state.position.x, -state.position.z);
    state.position.x = Math.sin(state.heading) * 1490;
    state.position.z = Math.cos(state.heading) * 1490;
    return 'turned-back';
  }
  if (state.position.y > 420) {
    state.position.y = 420;
    state.verticalSpeed = Math.min(0, state.verticalSpeed);
  }

  // Ground contact: runway landing, or a crash. Over open water the "ground"
  // is the sea surface, not the sea floor 14 m below it — ditching must read
  // as ditching the moment the floats touch the lagoon.
  const ground = Math.max(heightAt(state.position.x, state.position.z), SEA_LEVEL + 0.4);
  const overRunway = Math.abs(state.position.x - RUNWAY.x) < RUNWAY.halfWidth
    && state.position.z > RUNWAY.zMin && state.position.z < RUNWAY.zMax;
  if (state.position.y <= ground + 1.6) {
    if (overRunway && state.speed < 58 && state.verticalSpeed > -7 && Math.abs(state.roll) < 0.35) {
      state.position.y = RUNWAY_Y + 1.6;
      state.landed = true;
      state.onGround = true;
      return 'landed';
    }
    state.crashed = true;
    state.onGround = true;
    if (ground <= 1.5 && !overRunway) {
      state.crashReason = 'Ditched in the lagoon — the sea is not a runway.';
    } else if (state.speed > 60) {
      state.crashReason = 'Flew into the island at speed. The Kestrel-9 is built light.';
    } else {
      state.crashReason = 'Clipped the terrain. Mind the mountains on approach.';
    }
    return 'crashed';
  }
  return '';
}

// After a landing, roll her out along the runway until she stops.
export function updateRollout(state, dt) {
  if (!state.landed) return;
  state.speed = Math.max(0, state.speed - 14 * dt);
  state.throttle = 0;
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
  state.position.x += fx * state.speed * dt;
  state.position.z += fz * state.speed * dt;
  state.position.y = RUNWAY_Y + 1.6;
  state.pitch *= 0.9;
  state.roll *= 0.9;
}

// Pose the 3D model from the flight state; blink the nav lights.
export function poseAircraft(model, state, time) {
  const g = model.group;
  g.position.copy(state.position);
  g.rotation.order = 'YXZ';
  g.rotation.y = state.heading + Math.PI; // model faces -Z; heading 0 is +Z
  g.rotation.x = -state.pitch;
  g.rotation.z = state.roll;
  model.prop.rotation.z += state.throttle * 28 * 0.016 + 0.15;
  const strobe = (time % 1.4) < 0.12;
  model.navLights.tail.visible = strobe;
  const glow = 0.75 + 0.25 * Math.sin(time * 6);
  model.navLights.left.scale.setScalar(glow);
  model.navLights.right.scale.setScalar(glow);
}

// Compass heading in degrees, 0 = north (+Z), clockwise.
export function headingDegrees(state) {
  let d = (-state.heading * 180) / Math.PI;
  d = ((d % 360) + 360) % 360;
  return d;
}
