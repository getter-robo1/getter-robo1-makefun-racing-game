// Lantern Bay Grand Prix — the loop: menu, countdown lights, racing, results.
// Owns the race clock, the camera, skid marks and particles, and the standings.

import { CAR, COUNTDOWN, RACERS, SKID, TOTAL_LAPS } from './config.js';
import { TRACK_LENGTH, startPose } from './track.js';
import { makeCar, stepCar, updateLap } from './car.js';
import { cruiseRival, makeRival, stepRival } from './rivals.js';
import { makeInput } from './input.js';
import { drawWorld } from './render.js';
import { drawCountdown, drawHud, drawMenu, drawResults } from './hud.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const VW = canvas.width;
const VH = canvas.height;

const params = new URLSearchParams(location.search);
const DEMO = params.get('demo') === '1';
const ZOOM = Math.min(1, Math.max(0.3, Number(params.get('zoom')) || 0.62));

const input = makeInput(canvas);
const audio = makeAudio();

let phase = 'menu';           // menu | countdown | racing | finished
let cars = [];
let rivals = [];
let player = null;
let raceTime = 0;
let countdownT = 0;
let lastLight = -1;
let goShownUntil = 0;
let skidMarks = [];
let particles = [];
let standings = [];
let position = 5;
let menuButton = null;
let lastSkid = new Map();

function resetRace() {
  cars = [];
  rivals = [];
  const skills = [0.90, 0.94, 0.97, 0.99];
  let rivalIdx = 0;
  RACERS.forEach((def, i) => {
    const slot = def.player ? RACERS.length - 1 : rivalIdx;
    const car = makeCar(def, slot, startPose(slot));
    cars.push(car);
    if (def.player) {
      player = car;
    } else {
      const rival = makeRival(def, slot, startPose(slot), skills[rivalIdx]);
      rival.car = car;
      rivals.push(rival);
      rivalIdx++;
    }
  });
  raceTime = 0;
  countdownT = 0;
  lastLight = -1;
  skidMarks = [];
  particles = [];
  lastSkid = new Map();
  updateStandings();
}

function updateStandings() {
  standings = [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  position = standings.indexOf(player) + 1;
}

function startCountdown() {
  phase = 'countdown';
  countdownT = 0;
  lastLight = -1;
  audio.unlock();
}

function restart() {
  resetRace();
  startCountdown();
}

function playerInput() {
  return {
    steer: input.steerValue(),
    throttle: input.up ? 1 : 0,
    brake: input.down ? 1 : 0,
    handbrake: input.handbrake,
  };
}

// The demo driver steers the player car with the same brain as a rival,
// showboating a handbrake flick in the opening seconds (see rivals.js).
function driveDemo(dt) {
  const ghost = { car: player, skill: 1.0, targetSpeed: 0, showboat: true };
  stepRival(ghost, player, dt);
}

function addSkid(car) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const nx = -fy;
  const ny = fx;
  const prev = lastSkid.get(car);
  const wheels = [
    [car.x - fx * 14 + nx * 11, car.y - fy * 14 + ny * 11],
    [car.x - fx * 14 - nx * 11, car.y - fy * 14 - ny * 11],
  ];
  if (prev) {
    for (let w = 0; w < 2; w++) {
      skidMarks.push({ x1: prev[w][0], y1: prev[w][1], x2: wheels[w][0], y2: wheels[w][1], life: 0.85 });
    }
    if (skidMarks.length > SKID.maxMarks) skidMarks.splice(0, skidMarks.length - SKID.maxMarks);
  }
  lastSkid.set(car, wheels);
}

function spawnSpeedLines(car, dt) {
  if (Math.abs(car.speed) < CAR.maxSpeed * 0.75) return;
  if (Math.random() > 0.5) return;
  const a = Math.random() * Math.PI * 2;
  const r = 120 + Math.random() * 160;
  particles.push({
    x: car.x + Math.cos(a) * r,
    y: car.y + Math.sin(a) * r,
    vx: -car.vx * 0.8,
    vy: -car.vy * 0.8,
    life: 0.35,
  });
}

function stepRace(dt) {
  raceTime += dt;
  for (const car of cars) car.raceTime = raceTime;

  // Player.
  if (!player.finished) {
    if (DEMO) driveDemo(dt);
    else stepCar(player, playerInput(), dt);
    if (updateLap(player, TRACK_LENGTH) && player.lap > TOTAL_LAPS) {
      player.finished = true;
      player.finishTime = raceTime;
      audio.finishChime();
      phase = 'finished';
    }
  } else {
    cruiseRival({ car: player, skill: 0.8, targetSpeed: 0 }, dt);
  }

  // Rivals.
  for (const rival of rivals) {
    const car = rival.car;
    if (car.finished) { cruiseRival(rival, dt); continue; }
    stepRival(rival, player, dt);
    if (updateLap(car, TRACK_LENGTH) && car.lap > TOTAL_LAPS) {
      car.finished = true;
      car.finishTime = raceTime;
    }
  }

  // Skid marks and speed lines.
  for (const car of cars) {
    if (car.drifting) addSkid(car);
    else lastSkid.delete(car);
    spawnSpeedLines(car, dt);
  }
  for (const m of skidMarks) m.life -= dt * 0.05;
  skidMarks = skidMarks.filter((m) => m.life > 0);
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 2.2;
  }
  particles = particles.filter((p) => p.life > 0);

  audio.setEngine(Math.abs(player.speed) / CAR.maxSpeed, phase === 'racing');
  updateStandings();
}

function cameraFor() {
  const focus = phase === 'menu' ? { x: 360, y: 620 } : player;
  const w = VW / ZOOM;
  const h = VH / ZOOM;
  return {
    x: focus.x - w / 2,
    y: focus.y - h / 2,
    w, h,
  };
}

function render() {
  const cam = cameraFor();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#060a18';
  ctx.fillRect(0, 0, VW, VH);
  // Centre the world view: offset so the camera rect maps to the canvas.
  ctx.setTransform(ZOOM, 0, 0, ZOOM, -cam.x * ZOOM, -cam.y * ZOOM);
  drawWorld(ctx, cam, cars, skidMarks, particles, raceTime);

  // Screen-space overlays.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (phase === 'menu') {
    const hover = input.mouseX >= (menuButton?.x ?? -1) && input.mouseX <= (menuButton?.x ?? -1) + (menuButton?.w ?? 0)
      && input.mouseY >= (menuButton?.y ?? -1) && input.mouseY <= (menuButton?.y ?? -1) + (menuButton?.h ?? 0);
    menuButton = drawMenu(ctx, VW, VH, hover);
  } else if (phase === 'countdown') {
    drawHud(ctx, VW, VH, { player, position, totalRacers: cars.length, standings, cars, time: 0 });
    const lights = Math.min(3, Math.floor(countdownT / COUNTDOWN.lightInterval) + 1);
    const go = raceTime > 0 && countdownT >= COUNTDOWN.lights * COUNTDOWN.lightInterval;
    drawCountdown(ctx, VW, VH, go ? 3 : lights, go);
  } else {
    drawHud(ctx, VW, VH, { player, position, totalRacers: cars.length, standings, cars, time: raceTime });
    if (phase === 'racing' && raceTime < goShownUntil) {
      drawCountdown(ctx, VW, VH, 3, true);
    }
    if (phase === 'finished') drawResults(ctx, VW, VH, { player, position, totalRacers: cars.length, standings });
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (phase === 'menu') {
    const startClicked = input.clicked && menuButton
      && input.clickX >= menuButton.x && input.clickX <= menuButton.x + menuButton.w
      && input.clickY >= menuButton.y && input.clickY <= menuButton.y + menuButton.h;
    if (startClicked || input.wasPressed('Enter') || input.wasPressed(' ')) {
      audio.unlock();
      startCountdown();
    }
  } else if (phase === 'countdown') {
    countdownT += dt;
    const lights = Math.min(3, Math.floor(countdownT / COUNTDOWN.lightInterval) + 1);
    if (lights !== lastLight) {
      lastLight = lights;
      audio.countdownBeep(false);
    }
    if (countdownT >= COUNTDOWN.lights * COUNTDOWN.lightInterval) {
      phase = 'racing';
      goShownUntil = raceTime + COUNTDOWN.goHold;
      audio.countdownBeep(true);
      for (const car of cars) car.lapStart = 0;
    }
  } else if (phase === 'racing' || phase === 'finished') {
    stepRace(dt);
    if (input.wasPressed('r') || input.wasPressed('R')) restart();
    if (phase === 'finished' && input.clicked) restart();
  }

  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

// A small read-only handle for playtesting and screenshots.
window.LANTERN_BAY = {
  get phase() { return phase; },
  get lap() { return player?.lap; },
  get position() { return position; },
  get speedKmh() { return player ? Math.round(Math.abs(player.speed) * 0.756) : 0; },
  get raceTime() { return raceTime; },
  get standings() { return standings.map((c) => c.name); },
  get progressFrac() { return player ? (player.progress % TRACK_LENGTH) / TRACK_LENGTH : 0; },
  get drifting() { return !!player?.drifting; },
  get offTrack() { return !!player?.offTrack; },
  start: () => { if (phase === 'menu') startCountdown(); },
  restart: () => restart(),
};

resetRace();
if (DEMO) startCountdown();
requestAnimationFrame(frame);
