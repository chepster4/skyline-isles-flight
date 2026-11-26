// main.js — Skyline Isles: Coral Run. Boots the renderer, owns the camera,
// runs the loop and the title → flying → landed / crashed state machine.
// The game is Three.js (vendored) over a procedural island chain: chase and
// cockpit cameras, a ring course, a runway landing, fuel and damage.

import { buildWorld, heightAt } from './world.js';
import { buildAircraft, createFlightState, updateFlight, updateRollout, poseAircraft } from './aircraft.js';
import { buildRings, checkRingPass, animateRings, createScore, scoreLanding, missionText, missionSubtext, ringsPassed } from './missions.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { shotFromUrl, autopilotControls } from './shots.js';

const container = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 9000);
camera.position.set(0, 170, -820);

const world = buildWorld(scene);
const aircraft = buildAircraft();
scene.add(aircraft.group);
const rings = buildRings(scene);

const input = createInput();
const hud = createHud();
const audio = createAudio();

let state = createFlightState();
let score = createScore();
let view = 'chase';       // 'chase' | 'cockpit'
let phase = 'title';      // 'title' | 'flying' | 'landed' | 'crashed' | 'paused'
let elapsed = 0;
let warnedFuel = false;
let shot = null;

const chasePos = new THREE.Vector3(0, 170, -820);
const chaseLook = new THREE.Vector3();

function resetRun() {
  state = createFlightState();
  score = createScore();
  elapsed = 0;
  warnedFuel = false;
  for (const ring of rings.rings) {
    ring.userData.passed = false;
    ring.userData.torus.material.color.set(0xffc93c);
    ring.userData.disc.material.color.set(0xffc93c);
    ring.userData.beacon.material.color.set(0xffffff);
  }
  poseAircraft(aircraft, state, 0);
  chasePos.set(state.position.x, state.position.y + 8, state.position.z - 26);
}

function startFlying() {
  audio.start();
  hud.hideOverlay();
  phase = 'flying';
  hud.showBanner('CORAL RUN', 'Thread the rings — then land on runway 09');
}

function endOverlay(title, lines, buttonLabel) {
  hud.showOverlay(`
    <h1>${title}</h1>
    <h2>KESTREL-9 &middot; KARANG AIRFIELD</h2>
    ${lines.map((l) => `<p>${l}</p>`).join('')}
    <button id="again-button">${buttonLabel}</button>`);
  document.getElementById('again-button').addEventListener('click', () => {
    resetRun();
    startFlying();
  });
}

function onLanded() {
  const bonus = scoreLanding(state, score);
  audio.landThud();
  phase = 'landed';
  hud.showBanner('TOUCHDOWN!', `Landing bonus +${bonus} — total ${score.points}`);
  endOverlay('LANDED!', [
    `You brought the Kestrel-9 home to runway 09.`,
    `Rings: <b>${ringsPassed(rings.rings)} / ${rings.rings.length}</b> &nbsp;·&nbsp; Landing bonus: <b>+${bonus}</b>`,
    `Final score: <b>${score.points}</b> &nbsp;·&nbsp; Time: <b>${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, '0')}</b>`,
  ], 'FLY AGAIN &#9654;');
}

function onCrashed() {
  audio.crashSound();
  phase = 'crashed';
  hud.showBanner('CRASHED', state.crashReason);
  endOverlay('CRASHED', [
    `${state.crashReason}`,
    `Rings cleared: <b>${ringsPassed(rings.rings)} / ${rings.rings.length}</b> &nbsp;·&nbsp; Score: <b>${score.points}</b>`,
    `Tip: keep speed above 50 kt on approach, and flare gently over the runway.`,
  ], 'TRY AGAIN &#9654;');
}

// --- camera: chase follows behind the tail; cockpit sits in the seat --------
function updateCamera(dt, time) {
  const look = input.look();
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
  if (view === 'cockpit') {
    // The pilot's seat: high enough to see over the nose (the fuselage top
    // is at +1.05, the canopy top at +1.56), looking forward past the prop.
    // The prop is hidden in this view: this close it would fill the frame.
    const px = state.position.x, py = state.position.y, pz = state.position.z;
    camera.position.set(
      px + fx * 1.2,
      py + 1.6,
      pz + fz * 1.2,
    );
    const yawOff = look.yaw * 0.5;
    const dir = new THREE.Vector3(
      Math.sin(state.heading + yawOff) * Math.cos(state.pitch + look.pitch * 0.4),
      Math.sin(state.pitch + look.pitch * 0.4) + 0.03,
      Math.cos(state.heading + yawOff) * Math.cos(state.pitch + look.pitch * 0.4),
    );
    camera.lookAt(px + dir.x * 100, py + dir.y * 100, pz + dir.z * 100);
    // Roll about the view axis: rotateZ, not a rotation.z assignment, which
    // recomposes the Euler angles and tilts the frame at large headings.
    camera.rotateZ(state.roll * 0.25);
    aircraft.prop.visible = false;
  } else {
    const dist = 17 + look.zoom;
    const height = 5.5 + look.pitch * 6;
    const yawOff = look.yaw;
    const bx = -fx * Math.cos(yawOff) - fz * Math.sin(yawOff);
    const bz = -fz * Math.cos(yawOff) + fx * Math.sin(yawOff);
    const desired = new THREE.Vector3(
      state.position.x + bx * dist,
      state.position.y + height,
      state.position.z + bz * dist,
    );
    // Stay above the terrain: never let the camera clip a hillside.
    const ground = heightAt(desired.x, desired.z);
    desired.y = Math.max(desired.y, ground + 3);
    chasePos.lerp(desired, Math.min(1, 5.5 * dt));
    camera.position.copy(chasePos);
    chaseLook.set(
      state.position.x + fx * 24,
      state.position.y + 1.5 + look.pitch * 4,
      state.position.z + fz * 24,
    );
    camera.lookAt(chaseLook);
    camera.rotateZ(state.roll * 0.12);
    aircraft.prop.visible = true;
  }
}

// --- screenshot poses: real flight, autopilot holding the course ------------
// --- screenshot poses: real flight, autopilot holding the course ------------
// An approach pose is staged late in a run: the rings are already cleared,
// so the mission reads "land on runway 09" instead of "ring 1 of 5".
function stageShotPose() {
  state = shot.state();
  view = shot.view;
  if (shot.approach) {
    for (const ring of rings.rings) {
      ring.userData.passed = true;
      ring.userData.torus.material.color.set(0x37d67a);
      ring.userData.disc.material.color.set(0x37d67a);
      ring.userData.beacon.material.color.set(0x37d67a);
    }
    score.points = 500;
    score.rings = 5;
  }
}

shot = shotFromUrl();
if (shot) {
  stageShotPose();
  phase = 'flying';
  hud.hideOverlay();
  document.getElementById('help').classList.add('hidden');
  hud.setPanelSize(view === 'cockpit' ? 680 : 560, view === 'cockpit' ? 132 : 118);
  window.__shotReady = false;
  setTimeout(() => { window.__shotReady = true; }, shot.readyMs || 2600);
} else {
  document.getElementById('fly-button').addEventListener('click', startFlying);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- the loop ----------------------------------------------------------------
const clock = new THREE.Clock();
let frames = 0;

function tick() {
  requestAnimationFrame(tick);
  // dt is clamped at 0.1 s so a slow machine (software rendering) still
  // flies in near-real time instead of slow motion; at 60 fps dt is 0.016.
  const dt = Math.min(clock.getDelta(), 0.1);
  const time = clock.elapsedTime;
  frames++;

  // One-shot keys.
  if (input.wasPressed('c') && phase !== 'title') {
    view = view === 'chase' ? 'cockpit' : 'chase';
    hud.setPanelSize(view === 'cockpit' ? 680 : 560, view === 'cockpit' ? 132 : 118);
    input.resetLook();
    hud.showToast(view === 'cockpit' ? 'COCKPIT CAM' : 'CHASE CAM');
  }
  if (input.wasPressed('m')) {
    hud.showToast(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON');
  }
  if (input.wasPressed('p') && (phase === 'flying' || phase === 'paused')) {
    phase = phase === 'flying' ? 'paused' : 'flying';
    hud.showToast(phase === 'paused' ? 'PAUSED — P TO RESUME' : 'FLYING');
  }
  if (input.wasPressed('r') && phase !== 'title') {
    resetRun();
    if (shot) stageShotPose();
    startFlying();
  }
  input.consumePresses();

  if (phase === 'flying') {
    elapsed += dt;
    const controls = shot
      ? autopilotControls(state, rings.rings, shot)
      : input.readControls();
    const event = updateFlight(state, controls, dt, world);
    if (event === 'turned-back') hud.showToast('EDGE OF THE CHART — TURNING BACK');
    if (event === 'landed') onLanded();
    if (event === 'crashed') onCrashed();
    if (phase === 'flying') {
      const ringIndex = checkRingPass(rings.rings, state);
      if (ringIndex >= 0) {
        score.points += 100;
        score.rings += 1;
        audio.ringChime();
        const left = rings.rings.length - score.rings;
        hud.showBanner(`RING ${ringIndex + 1} CLEAR! +100`,
          left > 0 ? `${left} ring${left > 1 ? 's' : ''} to go` : 'All rings clear — land on runway 09!');
      }
      if (state.fuel < 20 && !warnedFuel) {
        warnedFuel = true;
        hud.showToast('LOW FUEL — HEAD FOR THE RUNWAY');
      }
      if (state.fuel <= 0 && state.speed < 30) {
        hud.showToast('OUT OF FUEL — GLIDING, FIND THE RUNWAY');
      }
    }
    audio.update(state.throttle, Math.min(1, state.speed / 92), true);
  } else if (phase === 'landed') {
    updateRollout(state, dt);
    audio.update(0, Math.min(1, state.speed / 92), state.speed > 2);
  } else {
    audio.update(0, 0, false);
  }

  world.updateClouds(dt);
  animateRings(rings.rings, time, state);
  poseAircraft(aircraft, state, time);
  updateCamera(dt, time);

  hud.update(state, score, rings.rings, elapsed, view);
  hud.setMission(missionText(rings.rings, state), missionSubtext(rings.rings, state));

  renderer.render(scene, camera);
}

poseAircraft(aircraft, state, 0);
tick();
