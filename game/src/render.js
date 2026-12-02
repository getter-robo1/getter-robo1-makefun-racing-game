// Everything drawn in world space: the coast, the lantern-lit circuit, the
// cars and the marks they leave on the road.

import { ROAD_HALF_WIDTH, TRACK_POINTS, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { TRACK_ANGLE, TRACK_SAMPLES, SAMPLE_COUNT } from './track.js';

// Lantern posts stand along both edges of the road, every few samples.
const LANTERNS = [];
for (let i = 0; i < SAMPLE_COUNT; i += 9) {
  const s = TRACK_SAMPLES[i];
  const a = TRACK_ANGLE[i];
  const nx = Math.cos(a + Math.PI / 2);
  const ny = Math.sin(a + Math.PI / 2);
  LANTERNS.push([s[0] + nx * (ROAD_HALF_WIDTH + 16), s[1] + ny * (ROAD_HALF_WIDTH + 16)]);
  LANTERNS.push([s[0] - nx * (ROAD_HALF_WIDTH + 16), s[1] - ny * (ROAD_HALF_WIDTH + 16)]);
}

// Palm silhouettes and rocks scattered off the road, seeded once.
function mulberry(seed) {
  let t = seed;
  return () => {
    t = (t * 1664525 + 1013904223) >>> 0;
    return t / 4294967296;
  };
}
const rnd = mulberry(20261203);
const DECOR = [];
for (let i = 0; i < 90; i++) {
  const x = 40 + rnd() * (WORLD_WIDTH - 80);
  const y = 40 + rnd() * (WORLD_HEIGHT - 80);
  // Keep decoration off the asphalt: skip anything near the centreline.
  let nearRoad = false;
  for (let s = 0; s < SAMPLE_COUNT; s += 4) {
    const dx = TRACK_SAMPLES[s][0] - x;
    const dy = TRACK_SAMPLES[s][1] - y;
    if (dx * dx + dy * dy < (ROAD_HALF_WIDTH + 46) * (ROAD_HALF_WIDTH + 46)) { nearRoad = true; break; }
  }
  if (nearRoad) continue;
  DECOR.push({
    x, y,
    palm: rnd() > 0.45,
    size: 14 + rnd() * 18,
  });
}

function trackPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(TRACK_SAMPLES[0][0], TRACK_SAMPLES[0][1]);
  for (let i = 1; i < SAMPLE_COUNT; i++) ctx.lineTo(TRACK_SAMPLES[i][0], TRACK_SAMPLES[i][1]);
  ctx.closePath();
}

export function drawWorld(ctx, camera, cars, skidMarks, particles, time) {
  // Night coast: deep sea on the east, dark grass inland.
  ctx.fillStyle = '#0a1430';
  ctx.fillRect(camera.x, camera.y, camera.w, camera.h);
  const sea = ctx.createLinearGradient(camera.x, 0, camera.x + camera.w, 0);
  sea.addColorStop(0, '#0a1430');
  sea.addColorStop(1, '#0d2350');
  ctx.fillStyle = sea;
  ctx.fillRect(camera.x + WORLD_WIDTH * 0.72, camera.y, camera.w, camera.h);
  ctx.fillStyle = '#0b1f14';
  ctx.fillRect(camera.x, camera.y, WORLD_WIDTH * 0.72, camera.h);

  // Moonlit sand strip along the east shore.
  ctx.fillStyle = '#233a55';
  ctx.fillRect(1720, camera.y, 60, camera.h);

  // Off-road decoration, skipped where it would sit on the asphalt.
  for (const d of DECOR) {
    if (d.x < camera.x - 40 || d.x > camera.x + camera.w + 40) continue;
    if (d.y < camera.y - 40 || d.y > camera.y + camera.h + 40) continue;
    if (d.palm) drawPalm(ctx, d.x, d.y, d.size);
    else {
      ctx.fillStyle = '#16283a';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The road: wide dark asphalt, lighter edge lines, dashed centre line.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trackPath(ctx);
  ctx.strokeStyle = '#232a3a';
  ctx.lineWidth = ROAD_HALF_WIDTH * 2 + 14;
  ctx.stroke();
  trackPath(ctx);
  ctx.strokeStyle = '#39415a';
  ctx.lineWidth = ROAD_HALF_WIDTH * 2;
  ctx.stroke();
  trackPath(ctx);
  ctx.strokeStyle = '#4a5878';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish: a checkered band across the road at sample 0.
  drawFinishLine(ctx);

  // Skid marks left by drifting cars.
  for (const m of skidMarks) {
    ctx.strokeStyle = `rgba(12, 12, 18, ${m.life})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }

  // Speed-line particles streaking past fast cars.
  for (const p of particles) {
    ctx.strokeStyle = `rgba(190, 220, 255, ${p.life * 0.7})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
    ctx.stroke();
  }

  // Lanterns: warm glow, then the post.
  for (const [lx, ly] of LANTERNS) {
    if (lx < camera.x - 60 || lx > camera.x + camera.w + 60) continue;
    if (ly < camera.y - 60 || ly > camera.y + camera.h + 60) continue;
    const flicker = 0.75 + 0.25 * Math.sin(time * 2.4 + lx * 0.05 + ly * 0.03);
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 34);
    glow.addColorStop(0, `rgba(255, 190, 90, ${0.5 * flicker})`);
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a2118';
    ctx.fillRect(lx - 2, ly - 2, 4, 12);
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath();
    ctx.arc(lx, ly - 4, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cars, slowest first so the leader paints on top.
  const ordered = [...cars].sort((a, b) => a.progress - b.progress);
  for (const car of ordered) drawCar(ctx, car);
}

function drawFinishLine(ctx) {
  const s = TRACK_SAMPLES[0];
  const a = TRACK_ANGLE[0];
  const nx = Math.cos(a + Math.PI / 2);
  const ny = Math.sin(a + Math.PI / 2);
  const fx = Math.cos(a);
  const fy = Math.sin(a);
  const cols = 8;
  const rows = 2;
  const cell = (ROAD_HALF_WIDTH * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = s[0] - nx * ROAD_HALF_WIDTH + nx * (c + 0.5) * cell + fx * (r - 0.5) * 14;
      const cy = s[1] - ny * ROAD_HALF_WIDTH + ny * (c + 0.5) * cell + fy * (r - 0.5) * 14;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f2f2f2' : '#111111';
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillRect(-7, -cell / 2, 14, cell);
      ctx.restore();
    }
  }
}

function drawPalm(ctx, x, y, size) {
  ctx.strokeStyle = '#0e2a1c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 4, y - size * 0.6, x + 10, y - size);
  ctx.stroke();
  ctx.fillStyle = '#123524';
  for (let k = 0; k < 5; k++) {
    const ang = -Math.PI / 2 + (k - 2) * 0.55;
    ctx.beginPath();
    ctx.moveTo(x + 10, y - size);
    ctx.quadraticCurveTo(
      x + 10 + Math.cos(ang) * size * 0.7, y - size + Math.sin(ang) * size * 0.7,
      x + 10 + Math.cos(ang) * size * 1.1, y - size + Math.sin(ang) * size * 1.1 + 6,
    );
    ctx.quadraticCurveTo(
      x + 10 + Math.cos(ang) * size * 0.5, y - size + Math.sin(ang) * size * 0.5 + 4,
      x + 10, y - size,
    );
    ctx.fill();
  }
}

// One car: body, nose shape, spoiler, roof stripe and headlight beams.
// Silhouettes differ by the racer's definition so the field reads apart.
export function drawCar(ctx, car) {
  const { def } = car;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);

  // Headlight beams ahead of the car.
  const beam = ctx.createLinearGradient(20, 0, 130, 0);
  beam.addColorStop(0, 'rgba(255, 240, 180, 0.20)');
  beam.addColorStop(1, 'rgba(255, 240, 180, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(20, -8);
  ctx.lineTo(130, -26);
  ctx.lineTo(130, 26);
  ctx.lineTo(20, 8);
  ctx.closePath();
  ctx.fill();

  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 25, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body.
  ctx.fillStyle = def.color;
  ctx.beginPath();
  if (def.nose === 'sharp') {
    ctx.moveTo(24, 0);
    ctx.lineTo(12, -11);
    ctx.lineTo(-18, -12);
    ctx.lineTo(-23, -8);
    ctx.lineTo(-23, 8);
    ctx.lineTo(-18, 12);
    ctx.lineTo(12, 11);
  } else if (def.nose === 'flat') {
    ctx.moveTo(22, -10);
    ctx.lineTo(22, 10);
    ctx.lineTo(-20, 12);
    ctx.lineTo(-23, 8);
    ctx.lineTo(-23, -8);
    ctx.lineTo(-20, -12);
  } else {
    ctx.moveTo(20, 0);
    ctx.quadraticCurveTo(22, -12, 8, -12);
    ctx.lineTo(-16, -12);
    ctx.quadraticCurveTo(-23, -8, -23, 0);
    ctx.quadraticCurveTo(-23, 8, -16, 12);
    ctx.lineTo(8, 12);
    ctx.quadraticCurveTo(22, 12, 20, 0);
  }
  ctx.closePath();
  ctx.fill();

  // Roof stripe and cockpit.
  ctx.fillStyle = def.accent;
  ctx.fillRect(-6, -3, 16, 6);
  ctx.fillStyle = '#101826';
  ctx.fillRect(-8, -7, 10, 14);

  // Spoiler, where the silhouette has one.
  if (def.spoiler) {
    ctx.fillStyle = '#101826';
    ctx.fillRect(-26, -13, 5, 26);
  }

  // Wheels.
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(12, -13, 9, 4);
  ctx.fillRect(12, 9, 9, 4);
  ctx.fillRect(-14, -13, 9, 4);
  ctx.fillRect(-14, 9, 9, 4);

  // Headlights.
  ctx.fillStyle = '#fff6c8';
  ctx.fillRect(21, -8, 3, 4);
  ctx.fillRect(21, 4, 3, 4);

  // Player marker: a small white chevron above the player's car.
  if (def.player) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(-7, -34);
    ctx.lineTo(0, -30);
    ctx.lineTo(7, -34);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
