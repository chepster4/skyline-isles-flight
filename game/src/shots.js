// shots.js — screenshot poses, driven by real gameplay state. A pose is not
// a picture: it places the Kestrel-9 in a genuine in-flight state (position,
// heading, speed, throttle, view) and lets the simulation run, so the frame
// the browser captures is the game itself, a few seconds into a real flight.
// ?shot=chase | cockpit | rings | landing — anything else plays normally.

import { createFlightState } from './aircraft.js';
import { nextRing } from './missions.js';

function baseState() {
  const s = createFlightState();
  s.speed = 62;
  s.throttle = 0.68;
  s.fuel = 100;
  return s;
}

export const SHOT_POSES = {
  // Cover: chase view, the plane in frame, runway 09 and the next rings ahead.
  // Late in the course so the runway threshold reads clearly in frame, and
  // lined up dead behind ring 4 so the autopilot flies straight through it.
  chase: {
    view: 'chase',
    readyMs: 2600,
    state() {
      const s = baseState();
      s.position.set(-110, 150, -60);
      s.heading = 0;
      s.pitch = 0.02;
      return s;
    },
  },
  // Cockpit view: instruments lit, ring dead ahead over the lagoon.
  // Heading aims straight at ring 3 so the autopilot holds her level.
  cockpit: {
    view: 'cockpit',
    readyMs: 2600,
    state() {
      const s = baseState();
      s.position.set(-60, 170, -300);
      s.heading = 0.78;
      s.pitch = 0.0;
      return s;
    },
  },
  // Mid-mission: threading a ring, the next one glowing beyond it.
  rings: {
    view: 'chase',
    readyMs: 1800,
    state() {
      const s = baseState();
      s.position.set(-40, 165, -670);
      s.heading = 0;
      s.pitch = 0.03;
      s.speed = 68;
      return s;
    },
  },
  // Final approach: low over the threshold, runway lights ahead. The pose
  // flies the approach corridor (flattened in world.js), not the hills.
  landing: {
    view: 'chase',
    readyMs: 2200,
    approach: true,
    state() {
      const s = baseState();
      s.position.set(0, 26, 120);
      s.heading = 0;
      s.pitch = -0.05;
      s.speed = 48;
      s.throttle = 0.42;
      return s;
    },
  },
};

export function shotFromUrl() {
  const name = new URLSearchParams(window.location.search).get('shot');
  if (!name || !SHOT_POSES[name]) return null;
  return { name, ...SHOT_POSES[name] };
}

// In a screenshot pose the autopilot holds the plane level on course, so the
// frame stays composed while the simulation still flies it for real. It aims
// for the first unpassed ring that is still ahead of the nose; a ring already
// behind is ignored, and with no ring ahead it holds course for the runway.
// An approach pose instead holds the runway heading and a low altitude.
export function autopilotControls(state, rings, shot) {
  if (shot && shot.approach) {
    const altErr = 25 - state.position.y;
    return {
      pitch: Math.max(-0.5, Math.min(0.5, altErr * 0.004)),
      roll: Math.max(-0.6, Math.min(0.6, -state.heading * 1.1)),
      yaw: 0,
      throttleUp: state.speed < 46,
      throttleDown: state.speed > 52,
    };
  }
  let targetHeading = null;
  let targetAlt = 40;
  const next = nextRing(rings, state);
  if (next) {
    const dx = next.position.x - state.position.x;
    const dz = next.position.z - state.position.z;
    targetHeading = Math.atan2(dx, dz);
    targetAlt = next.position.y;
  } else {
    targetHeading = Math.atan2(0 - state.position.x, 390 - state.position.z);
    targetAlt = 40;
  }
  let dh = targetHeading - state.heading;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  const altErr = targetAlt - state.position.y;
  return {
    pitch: Math.max(-0.5, Math.min(0.5, altErr * 0.004)),
    // Firm enough to close a lateral error before the ring, gentle enough
    // that the screenshots do not catch her in a steep bank after each pass.
    roll: Math.max(-0.6, Math.min(0.6, dh * 1.4)),
    yaw: 0,
    throttleUp: state.speed < 55,
    throttleDown: state.speed > 70,
  };
}
