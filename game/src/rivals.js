// The four AI rivals: each one steers at a point ahead on the centreline,
// brakes for bends it can see coming, and rubber-bands to the player so the
// field stays close for a whole race.

import { CAR, RUBBER_BAND } from './config.js';
import { TRACK_ANGLE, TRACK_BEND, TRACK_SAMPLES, SAMPLE_COUNT } from './track.js';
import { stepCar } from './car.js';

export function makeRival(def, slot, start, skill) {
  return {
    car: null, // filled by game.js with makeCar
    def,
    slot,
    start,
    skill,              // 0.86 .. 1.0, a touch of spread between rivals
    targetSpeed: 0,
  };
}

// Where a rival aims: a centreline sample ahead, further ahead the faster it goes.
function aimPoint(rival, lookAhead) {
  const idx = (rival.car.sample + lookAhead) % SAMPLE_COUNT;
  return TRACK_SAMPLES[idx];
}

// How fast the road ahead allows: a bend in the next stretch caps the speed.
export function cornerSpeedAt(sampleIndex) {
  const bend = Math.abs(TRACK_BEND[sampleIndex]);
  // bend is the total turn over the next 28 samples; a hairpin is ~2.4 rad.
  if (bend > 2.2) return CAR.maxSpeed * 0.42;
  if (bend > 1.6) return CAR.maxSpeed * 0.58;
  if (bend > 0.9) return CAR.maxSpeed * 0.76;
  return CAR.maxSpeed;
}

// How fast the road ahead allows is cornerSpeedAt, above.

export function stepRival(rival, player, dt) {
  const car = rival.car;
  const speed = Math.abs(car.speed);

  // Rubber-banding: faster when behind the player, slower when ahead.
  let band = 1;
  if (player && !player.finished) {
    const gap = player.progress - car.progress;
    if (gap > 60) band = RUBBER_BAND.behindBoost;
    else if (gap < -60) band = RUBBER_BAND.aheadSlow;
  }
  const want = cornerSpeedAt((car.sample + 24) % SAMPLE_COUNT) * rival.skill * band;
  rival.targetSpeed = want;

  // A lookahead that tracks the centreline without overcorrecting: too
  // short a look makes the car fishtail and stall in the bends.
  const look = 10 + Math.floor(speed / 22);
  const aim = aimPoint(rival, look);
  const dx = aim[0] - car.x;
  const dy = aim[1] - car.y;
  const wantAngle = Math.atan2(dy, dx);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;

  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const throttle = speed < want ? 1 : 0;
  // Brake early for a bend, or when the nose points far off the road.
  const brake = (speed > want * 1.08 || Math.abs(diff) > 0.9) ? 1 : 0;
  // Showboat (demo attract mode only): a handbrake flick into the sharp
  // bends of the opening seconds, so the car slides and leaves skid marks.
  const bend = Math.abs(TRACK_BEND[car.sample]);
  const handbrake = !!rival.showboat && bend > 1.2 && speed > 170 && car.raceTime < 3.5;
  stepCar(car, { steer, throttle, brake, handbrake }, dt);
}

// A finished rival cruises the last stretch at parade speed.
export function cruiseRival(rival, dt) {
  const car = rival.car;
  const look = 12;
  const aim = aimPoint(rival, look);
  const wantAngle = Math.atan2(aim[1] - car.y, aim[0] - car.x);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const speed = Math.abs(car.speed);
  stepCar(car, {
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    throttle: speed < CAR.maxSpeed * 0.35 ? 0.6 : 0,
    brake: speed > CAR.maxSpeed * 0.4 ? 1 : 0,
    handbrake: false,
  }, dt);
}
