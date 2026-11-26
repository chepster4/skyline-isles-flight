// input.js — keyboard and mouse, and nothing else. One job: turn what the
// pilot's hands do into a small control object the flight model reads every
// frame, plus the camera-look offsets and the one-shot key presses (camera
// toggle, restart, pause, mute) the main loop asks about.

export function createInput() {
  const keys = new Set();
  const pressed = new Set(); // keys hit since the last frame was consumed
  let lookYaw = 0;           // mouse drag: look left/right around the plane
  let lookPitch = 0;         // mouse drag: look up/down
  let zoom = 0;              // mouse wheel: chase distance offset
  let dragging = false;
  let lastX = 0, lastY = 0;

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(e.key.toLowerCase());
    keys.add(e.key.toLowerCase());
  }
  function onKeyUp(e) { keys.delete(e.key.toLowerCase()); }
  function onMouseDown(e) {
    dragging = true; lastX = e.clientX; lastY = e.clientY;
  }
  function onMouseMove(e) {
    if (!dragging) return;
    lookYaw = clamp(lookYaw - (e.clientX - lastX) * 0.004, -1.1, 1.1);
    lookPitch = clamp(lookPitch + (e.clientY - lastY) * 0.003, -0.5, 0.6);
    lastX = e.clientX; lastY = e.clientY;
  }
  function onMouseUp() { dragging = false; }
  function onWheel(e) {
    e.preventDefault();
    zoom = clamp(zoom + Math.sign(e.deltaY) * 1.5, -6, 14);
  }
  function onBlur() { keys.clear(); dragging = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('blur', onBlur);

  return {
    // Continuous controls, read every frame by the flight model.
    readControls() {
      // Arcade convention: Up climbs, Down descends (a casual pilot's
      // expectation, not the flight-sim stick-forward convention).
      return {
        pitch: (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0),
        roll: (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0),
        yaw: (keys.has('a') ? 1 : 0) - (keys.has('d') ? 1 : 0),
        throttleUp: keys.has('w'),
        throttleDown: keys.has('s'),
      };
    },
    // One-shot presses, consumed by the main loop each frame.
    wasPressed(key) {
      const hit = pressed.has(key.toLowerCase());
      if (hit) pressed.delete(key.toLowerCase());
      return hit;
    },
    consumePresses() { pressed.clear(); },
    look() { return { yaw: lookYaw, pitch: lookPitch, zoom }; },
    resetLook() { lookYaw = 0; lookPitch = 0; },
  };
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
