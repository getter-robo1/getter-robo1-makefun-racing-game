// One racing car: arcade physics with a velocity vector, so a car can slide
// sideways through a corner and leave skid marks while it does.

import { CAR, SKID } from './config.js';
import { isOffTrack, nearestSample, progressAt } from './track.js';

export function makeCar(def, slot, start) {
  return {
    def,
    name: def.name,
    color: def.color,
    accent: def.accent,
    x: start.x,
    y: start.y,
    angle: start.angle,
    vx: 0,
    vy: 0,
    speed: 0,          // forward speed along the nose, px/s
    sample: start.sample,
    lap: 1,
    progress: 0,       // total distance raced, px (lap * length + along)
    raceTime: 0,       // seconds since the lights went out
    lapStart: null,    // raceTime when the current lap began (null before GO)
    lapTimes: [],
    bestLap: null,
    finished: false,
    finishTime: null,
    checkpoints: 0,    // quarter marks passed this lap, guards the lap count
    offTrack: false,
    drifting: false,
    slip: 0,
  };
}

// steer: -1 (left) .. 1 (right); throttle 0..1; brake 0..1; handbrake bool.
export function stepCar(car, input, dt) {
  const off = isOffTrack(car.x, car.y, car.sample);
  car.offTrack = off;

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const speedNow = car.vx * fx + car.vy * fy;

  // Steering bites less the faster the car goes, and nothing at a standstill.
  const steerAuthority = Math.min(1, Math.abs(speedNow) / 90) * (speedNow < 0 ? -1 : 1);
  const steer = input.steer * CAR.steerRate * steerAuthority * (1 - Math.min(0.45, Math.abs(speedNow) / CAR.maxSpeed * 0.45));
  car.angle += steer * dt;

  // Split the (unchanged) velocity into the NEW frame: rotating the nose
  // while the velocity points the old way is what makes the tail step out.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const forwardSpeed = car.vx * nfx + car.vy * nfy;
  const lateralSpeed = -car.vx * nfy + car.vy * nfx;

  // Engine and brakes work along the nose.
  let accel = 0;
  if (input.throttle > 0) accel += CAR.engineAccel * input.throttle;
  if (input.brake > 0) {
    accel += forwardSpeed > 20 ? -CAR.brakeAccel * input.brake : -CAR.reverseAccel * input.brake;
  }
  // Rolling drag, much stronger on the grass and sand outside the road:
  // on asphalt the engine balances drag just at top speed; off-track the
  // same engine only reaches about a third of it.
  const dragCoef = off ? 3.0 : CAR.engineAccel / CAR.maxSpeed;
  accel -= forwardSpeed * dragCoef;

  let newForward = forwardSpeed + accel * dt;
  if (newForward > CAR.maxSpeed) newForward = CAR.maxSpeed;
  if (newForward < -CAR.maxReverse) newForward = -CAR.maxReverse;
  if (input.throttle <= 0 && input.brake <= 0 && Math.abs(newForward) < 8) newForward = 0;

  // Grip scrubs sideways slide; a hard steer at speed (or the handbrake)
  // drops the grip so the tail steps out — that is the drift.
  const hardSteer = Math.abs(input.steer) > 0.75 && Math.abs(forwardSpeed) > SKID.minSpeed;
  const grip = (input.handbrake || hardSteer)
    ? CAR.driftGrip
    : (off ? CAR.offTrackGrip : CAR.grip);
  const newLateral = lateralSpeed * Math.exp(-grip * dt);

  car.drifting = Math.abs(newLateral) > 90 && Math.abs(newForward) > 150;
  car.slip = Math.abs(newLateral) / Math.max(1, Math.abs(newForward));

  car.vx = nfx * newForward - nfy * newLateral;
  car.vy = nfy * newForward + nfx * newLateral;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = newForward;
  car.sample = nearestSample(car.x, car.y, car.sample);
}

// Lap counting: a lap only counts after the car passed the three quarter
// marks of the loop, so cutting across the infield earns nothing.
export function updateLap(car, trackLength) {
  const p = progressAt(car.sample);
  car.progress = (car.lap - 1) * trackLength + p;
  const quarter = Math.floor(p / (trackLength / 4));
  if (quarter === (car.checkpoints + 1) % 4) car.checkpoints++;
  // Crossed the line with all quarters seen: lap done.
  if (car.checkpoints >= 3 && p < trackLength * 0.06 && car.lapStart !== null) {
    const lapTime = car.raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap++;
    car.checkpoints = 0;
    car.lapStart = car.raceTime;
    return true;
  }
  return false;
}
