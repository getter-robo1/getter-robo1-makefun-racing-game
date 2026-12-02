// The circuit: a closed Catmull-Rom spline through the control points, sampled
// into a centreline the cars, the renderer and the lap logic all share.

import { ROAD_HALF_WIDTH, TRACK_POINTS } from './config.js';

// Sample count: dense enough that the nearest-sample lookup is smooth.
const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildCentreline() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      samples.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  // Cumulative distance along the loop, for progress and lap timing.
  const dist = [0];
  for (let i = 1; i <= samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i % samples.length];
    dist.push(dist[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const totalLength = dist[samples.length];
  // Tangent angle at every sample, from the next sample.
  const angle = samples.map((_, i) => {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  });
  // Curvature ahead: how sharply the road bends in the next stretch.
  // Summed over 28 samples (~4.5% of the loop) so a real corner registers.
  const bend = samples.map((_, i) => {
    let turn = 0;
    for (let k = 1; k <= 28; k++) {
      let d = angle[(i + k) % samples.length] - angle[(i + k - 1) % samples.length];
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      turn += d;
    }
    return turn;
  });
  return { samples, dist, totalLength, angle, bend };
}

const line = buildCentreline();
export const TRACK_SAMPLES = line.samples;
export const TRACK_DIST = line.dist;
export const TRACK_LENGTH = line.totalLength;
export const TRACK_ANGLE = line.angle;
export const TRACK_BEND = line.bend;
export const SAMPLE_COUNT = line.samples.length;

// Brute-force nearest sample is fine: a few hundred samples, five cars.
export function nearestSample(x, y, hint = 0) {
  let best = hint;
  let bestD = Infinity;
  // Search a window around the hint first (cars move a little per frame),
  // then fall back to the whole loop if the window misses.
  for (let k = -40; k <= 40; k++) {
    const i = (hint + k + SAMPLE_COUNT) % SAMPLE_COUNT;
    const s = TRACK_SAMPLES[i];
    const d = (s[0] - x) * (s[0] - x) + (s[1] - y) * (s[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 400 * 400) {
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const s = TRACK_SAMPLES[i];
      const d = (s[0] - x) * (s[0] - x) + (s[1] - y) * (s[1] - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return best;
}

// Distance from the centreline, in pixels; beyond the road edge the car is off-track.
export function distanceFromCentre(x, y, sampleIndex) {
  const s = TRACK_SAMPLES[sampleIndex];
  return Math.hypot(s[0] - x, s[1] - y);
}

export function isOffTrack(x, y, sampleIndex) {
  return distanceFromCentre(x, y, sampleIndex) > ROAD_HALF_WIDTH;
}

// Progress along the loop in pixels, for ranking and lap checkpoints.
export function progressAt(sampleIndex) {
  return TRACK_DIST[sampleIndex];
}

// The start/finish line sits at sample 0, on the west straight. Grid slots
// sit BEHIND the line so every car crosses it once the lights go out.
export function startPose(slot) {
  const i = (SAMPLE_COUNT - 20 - slot * 14) % SAMPLE_COUNT;
  const s = TRACK_SAMPLES[i];
  const a = TRACK_ANGLE[i];
  // Grid slots stagger two abreast, a car-length apart.
  const back = 26 * Math.floor(slot / 2);
  const side = (slot % 2 === 0 ? -1 : 1) * 30;
  const nx = Math.cos(a + Math.PI / 2);
  const ny = Math.sin(a + Math.PI / 2);
  return {
    x: s[0] - Math.cos(a) * back + nx * side,
    y: s[1] - Math.sin(a) * back + ny * side,
    angle: a,
    sample: i,
  };
}
