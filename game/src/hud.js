// hud.js — everything the pilot reads: the DOM readouts (ALT / SPD / HDG,
// throttle and fuel bars, mission, score) and the lit instrument panel drawn
// on a canvas (attitude ball, airspeed dial, altimeter, compass tape). One
// job: make the instruments look flown, and keep them truthful to the state.

import { headingDegrees } from './aircraft.js';

const $ = (id) => document.getElementById(id);

const FT_PER_M = 3.28084;
const KT_PER_MS = 1.94384;

function pad3(n) { return String(Math.round(n)).padStart(3, '0'); }
function mmss(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// --- the instrument panel ----------------------------------------------------
function drawAttitude(ctx, x, y, r, pitch, roll) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-roll);
  const pitchPx = Math.max(-r, Math.min(r, pitch * r * 1.4));
  ctx.fillStyle = '#2f7fc4';
  ctx.fillRect(-r - 2, -r - 2 + pitchPx, r * 2 + 4, r + 2 - pitchPx);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-r - 2, pitchPx, r * 2 + 4, r + 2 - pitchPx + r);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx);
  ctx.stroke();
  ctx.rotate(roll);
  // Fixed wings marker: the aircraft symbol never moves.
  ctx.strokeStyle = '#ffe14d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, 0); ctx.lineTo(-r * 0.18, 0);
  ctx.moveTo(r * 0.18, 0); ctx.lineTo(r * 0.55, 0);
  ctx.moveTo(0, 0); ctx.lineTo(0, 3);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#dfe9f2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

function drawDial(ctx, x, y, r, value, max, label, unit) {
  ctx.save();
  ctx.fillStyle = '#0d1a29';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#dfe9f2'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#8fb8d8'; ctx.lineWidth = 1.5;
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r - 10 : r - 6;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.stroke();
  }
  const frac = Math.max(0, Math.min(1, value / max));
  const a = -Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = '#ff5a3c'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cfe9ff';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.52);
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillText(unit, x, y + r * 0.72);
  ctx.restore();
}

function drawCompass(ctx, x, y, w, heading) {
  ctx.save();
  ctx.fillStyle = '#0d1a29';
  ctx.fillRect(x - w / 2, y - 13, w, 26);
  ctx.strokeStyle = '#dfe9f2'; ctx.lineWidth = 1.5;
  ctx.strokeRect(x - w / 2, y - 13, w, 26);
  ctx.fillStyle = '#cfe9ff';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  // One label every 30 degrees: 15-degree steps crowd and overlap at this width.
  for (let d = -60; d <= 60; d += 30) {
    const hdg = Math.round((heading + d + 360) % 360);
    const px = x + (d / 60) * (w / 2 - 8);
    const label = hdg === 0 ? 'N' : hdg === 90 ? 'E' : hdg === 180 ? 'S' : hdg === 270 ? 'W'
      : String(hdg).padStart(3, '0');
    ctx.fillText(label, px, y + 4);
  }
  ctx.fillStyle = '#ffe14d';
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 13); ctx.lineTo(x + 6, y - 13); ctx.lineTo(x, y - 5);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function createHud() {
  const panel = $('panel');
  const pctx = panel.getContext('2d');
  let lastTextUpdate = 0;

  function drawPanel(state) {
    const W = panel.width, H = panel.height;
    pctx.clearRect(0, 0, W, H);
    pctx.fillStyle = '#101c2c';
    pctx.fillRect(0, 0, W, H);
    drawAttitude(pctx, 62, 59, 46, state.pitch, state.roll);
    drawDial(pctx, 185, 59, 46, state.speed * KT_PER_MS, 200, 'AIRSPEED', 'KT');
    drawDial(pctx, 308, 59, 46, state.position.y * FT_PER_M, 12000, 'ALTITUDE', 'FT');
    drawCompass(pctx, 445, 26, 190, headingDegrees(state));
    pctx.fillStyle = '#ffe9a8';
    pctx.font = 'bold 15px Verdana, sans-serif';
    pctx.textAlign = 'center';
    pctx.fillText(`HDG ${pad3(headingDegrees(state))}°`, 445, 62);
    pctx.fillStyle = state.fuel < 20 ? '#ff5a3c' : '#cfe9ff';
    pctx.font = '12px Verdana, sans-serif';
    pctx.fillText(state.fuel < 20 ? 'LOW FUEL' : `FUEL ${Math.round(state.fuel)}%`, 445, 84);
    pctx.fillStyle = '#8fb8d8';
    pctx.fillText(state.crashed ? 'CRASHED' : state.landed ? 'LANDED' : 'KESTREL-9', 445, 104);
  }

  return {
    // Text readouts at ~10 Hz; the panel canvas every frame (it is cheap).
    update(state, score, rings, elapsed, view) {
      drawPanel(state);
      const now = performance.now();
      if (now - lastTextUpdate < 100) return;
      lastTextUpdate = now;
      $('hud-alt').textContent = Math.round(state.position.y * FT_PER_M).toLocaleString('en-US');
      $('hud-spd').textContent = Math.round(state.speed * KT_PER_MS);
      $('hud-hdg').textContent = pad3(headingDegrees(state));
      $('hud-vs').textContent = (state.verticalSpeed >= 0 ? '+' : '')
        + Math.round(state.verticalSpeed * FT_PER_M * 60).toLocaleString('en-US');
      $('hud-thr').textContent = `${Math.round(state.throttle * 100)}%`;
      $('throttle-fill').style.width = `${state.throttle * 100}%`;
      $('hud-fuel').textContent = `${Math.round(state.fuel)}%`;
      const fuelFill = $('fuel-fill');
      fuelFill.style.width = `${state.fuel}%`;
      fuelFill.classList.toggle('low', state.fuel < 20);
      $('hud-rings').textContent = `${rings.filter((r) => r.userData.passed).length} / ${rings.length}`;
      $('hud-time').textContent = mmss(elapsed);
      $('hud-score-val').textContent = score.points.toLocaleString('en-US');
      $('hud-status').textContent = state.crashed ? 'CRASHED'
        : state.landed ? `LANDED · +${score.landingBonus}`
        : state.fuel <= 0 ? 'OUT OF FUEL — GLIDING'
        : state.speed < 26 ? 'STALL WARNING'
        : 'AIRBORNE';
      $('hud-view').textContent = view === 'cockpit' ? 'COCKPIT CAM' : 'CHASE CAM';
    },
    setMission(title, sub) {
      $('hud-mission-title').textContent = title;
      $('hud-mission-sub').textContent = sub;
    },
    showBanner(text, sub = '') {
      const b = $('banner');
      b.innerHTML = '';
      b.appendChild(document.createTextNode(text));
      if (sub) {
        const s = document.createElement('small');
        s.textContent = sub;
        b.appendChild(s);
      }
      b.style.display = 'block';
      clearTimeout(b._t);
      b._t = setTimeout(() => { b.style.display = 'none'; }, 3200);
    },
    showToast(text) {
      const t = $('toast');
      t.textContent = text;
      t.style.display = 'block';
      clearTimeout(t._t);
      t._t = setTimeout(() => { t.style.display = 'none'; }, 2600);
    },
    showOverlay(html) {
      const o = $('overlay');
      o.querySelector('.card').innerHTML = html;
      o.classList.remove('hidden');
    },
    hideOverlay() { $('overlay').classList.add('hidden'); },
    setPanelSize(w, h) {
      panel.width = w;
      panel.height = h;
    },
  };
}
