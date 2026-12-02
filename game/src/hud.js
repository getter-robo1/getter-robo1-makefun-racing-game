// The interface painted over the race: lap and speed readouts big enough to
// read when the screenshot is shrunk, plus the menu, countdown and results.

import { TOTAL_LAPS } from './config.js';
import { TRACK_SAMPLES, SAMPLE_COUNT } from './track.js';

const FONT = '700 20px system-ui, sans-serif';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6, 10, 24, 0.72)';
  ctx.strokeStyle = 'rgba(255, 184, 77, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function fmtTime(t) {
  if (t === null || t === undefined) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function formatTime(t) { return fmtTime(t); }

// Speed in km/h: the world runs at ~2.1 px per metre.
export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 2.1 * 3.6 / 10);
}

export function drawHud(ctx, vw, vh, race) {
  const { player, position, totalRacers } = race;
  ctx.save();
  ctx.textBaseline = 'middle';

  // Top-left: lap counter.
  panel(ctx, 16, 14, 190, 64);
  ctx.fillStyle = '#ffb84d';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 34, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(`${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 34, 58);

  // Top-right: speed readout, the biggest number on screen.
  panel(ctx, vw - 216, 14, 200, 64);
  ctx.fillStyle = '#ffb84d';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('SPEED', vw - 34, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(`${speedKmh(player)} km/h`, vw - 34, 58);

  // Top-centre: position, best lap and total time.
  panel(ctx, vw / 2 - 150, 14, 300, 64);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`P${position} / ${totalRacers}`, vw / 2, 40);
  ctx.fillStyle = '#bcd0ff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`BEST ${fmtTime(player.bestLap)}   TIME ${fmtTime(race.time)}`, vw / 2, 64);

  // Bottom-left: race order, so the field reads at a glance.
  const order = race.standings;
  panel(ctx, 16, vh - 30 - order.length * 26, 210, 22 + order.length * 26);
  ctx.textAlign = 'left';
  ctx.font = FONT;
  order.forEach((car, i) => {
    const y = vh - 18 - (order.length - 1 - i) * 26;
    ctx.fillStyle = car.color;
    ctx.fillRect(30, y - 7, 14, 14);
    ctx.fillStyle = i === 0 ? '#ffd76a' : '#ffffff';
    ctx.fillText(`P${i + 1}  ${car.name}`, 52, y);
    if (car === player) {
      ctx.fillStyle = '#ffb84d';
      ctx.fillText('YOU', 168, y);
    }
  });

  // Minimap, bottom-right: the whole loop with every car as a dot.
  drawMinimap(ctx, vw - 216, vh - 150, 200, 134, race);

  // Off-track warning.
  if (player.offTrack && race.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b5e';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('OFF TRACK — SLOWING DOWN', vw / 2, vh - 178);
  }
  ctx.restore();
}

function drawMinimap(ctx, x, y, w, h, race) {
  panel(ctx, x, y, w, h);
  const sx = w / 2000;
  const sy = h / 1400;
  const s = Math.min(sx, sy) * 0.92;
  const ox = x + (w - 2000 * s) / 2;
  const oy = y + (h - 1400 * s) / 2;
  ctx.strokeStyle = '#5a6b94';
  ctx.lineWidth = 5;
  ctx.beginPath();
  TRACK_SAMPLES.forEach(([px, py], i) => {
    const mx = ox + px * s;
    const my = oy + py * s;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();
  // Finish line tick on the minimap.
  const f = TRACK_SAMPLES[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + f[0] * s - 4, oy + f[1] * s - 4, 8, 8);
  for (const car of race.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car === race.player ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#060a18';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export function drawCountdown(ctx, vw, vh, lightsOn, go) {
  ctx.save();
  ctx.textAlign = 'center';
  // Three lamps above the count.
  for (let i = 0; i < 3; i++) {
    const cx = vw / 2 + (i - 1) * 64;
    const lit = go ? true : i < lightsOn;
    ctx.fillStyle = lit ? '#ff3b30' : '#3a2a2a';
    ctx.beginPath();
    ctx.arc(cx, vh / 2 - 96, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (lit) {
      ctx.fillStyle = 'rgba(255, 59, 48, 0.25)';
      ctx.beginPath();
      ctx.arc(cx, vh / 2 - 96, 32, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = go ? '#7dff6a' : '#ffffff';
  ctx.font = '800 92px system-ui, sans-serif';
  ctx.fillText(go ? 'GO!' : String(Math.max(1, 3 - lightsOn)), vw / 2, vh / 2 + 10);
  ctx.fillStyle = '#bcd0ff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(go ? 'Hold UP to launch — mind the first corner' : 'Get ready…', vw / 2, vh / 2 + 84);
  ctx.restore();
}

export function drawMenu(ctx, vw, vh, hoverStart) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 20, 0.55)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb84d';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText('LANTERN BAY', vw / 2, vh / 2 - 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText('GRAND PRIX', vw / 2, vh / 2 - 68);
  ctx.fillStyle = '#bcd0ff';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText('Night racing on the lantern-lit coastal circuit  •  3 laps  •  5 racers', vw / 2, vh / 2 - 26);

  // Start button.
  const bw = 300, bh = 64;
  const bx = vw / 2 - bw / 2, by = vh / 2 + 6;
  ctx.fillStyle = hoverStart ? '#ff8a3c' : '#ff5a2a';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText('START RACE', vw / 2, by + bh / 2 + 1);

  ctx.fillStyle = '#dfe8ff';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText('↑ / W accelerate    ↓ / S brake & reverse    ← → / A D steer', vw / 2, by + bh + 44);
  ctx.fillText('SPACE handbrake drift    R restart    Click START or press Enter', vw / 2, by + bh + 74);
  ctx.fillStyle = '#8fa3cc';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Brake early for the hairpin. Stay on the asphalt — the sand is slow.', vw / 2, by + bh + 108);
  ctx.restore();
  return { x: bx, y: by, w: bw, h: bh };
}

export function drawResults(ctx, vw, vh, race) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 20, 0.62)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  const won = race.position === 1;
  ctx.fillStyle = won ? '#ffd76a' : '#ffffff';
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.fillText(won ? 'YOU WIN THE LANTERN BAY GP!' : `FINISHED P${race.position} OF ${race.totalRacers}`, vw / 2, vh / 2 - 150);
  ctx.fillStyle = '#bcd0ff';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText(`Total time ${fmtTime(race.player.finishTime)}   •   Best lap ${fmtTime(race.player.bestLap)}`, vw / 2, vh / 2 - 104);

  const rows = race.standings;
  const rh = 40;
  const top = vh / 2 - 66;
  panel(ctx, vw / 2 - 260, top, 520, rows.length * rh + 24);
  ctx.font = '700 21px system-ui, sans-serif';
  rows.forEach((car, i) => {
    const y = top + 34 + i * rh;
    ctx.fillStyle = car.color;
    ctx.fillRect(vw / 2 - 238, y - 8, 16, 16);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`P${i + 1}  ${car.name}`, vw / 2 - 212, y);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? fmtTime(car.finishTime) : 'racing…', vw / 2 + 238, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb84d';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('Press R or click to race again', vw / 2, top + rows.length * rh + 62);
  ctx.restore();
}
