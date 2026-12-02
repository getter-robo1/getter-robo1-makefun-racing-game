// Lantern Bay Grand Prix — tuning, track layout and the starting field.
// One job: every number the rest of the game reads, in one place.

export const GAME_TITLE = 'LANTERN BAY GRAND PRIX';
export const GAME_SUBTITLE = 'Night racing on the lantern-lit coastal circuit';

// World: the circuit lives in a 2000 x 1400 rectangle. The camera shows a
// window of it, so the track must read as a shape at a glance.
export const WORLD_WIDTH = 2000;
export const WORLD_HEIGHT = 1400;

// Catmull-Rom control points of the centreline, in driving order.
// The loop opens with the long start straight on the west side, sweeps
// along the north coast, dives into the south hairpin, then snakes home
// through the lantern grove. Start/finish sits on the west straight.
export const TRACK_POINTS = [
  [360, 700],
  [360, 340],
  [640, 220],
  [1080, 200],
  [1480, 280],
  [1700, 500],
  [1580, 760],
  [1700, 980],
  [1560, 1180],
  [1260, 1080],
  [1150, 880],
  [880, 1040],
  [600, 1160],
  [380, 1020],
  [260, 880],
];

export const ROAD_HALF_WIDTH = 64;
export const TOTAL_LAPS = 3;

// Car physics, shared by the player and the rivals.
export const CAR = {
  length: 46,
  width: 24,
  engineAccel: 520,      // px/s^2 along the nose
  brakeAccel: 780,
  reverseAccel: 300,
  maxSpeed: 430,         // px/s, about 205 km/h on the HUD
  maxReverse: 140,
  steerRate: 2.9,        // rad/s at full lock, scaled down with speed
  grip: 7.5,             // how fast sideways slide is scrubbed off
  driftGrip: 2.6,        // grip while the handbrake / hard steer is held
  offTrackDrag: 1.9,     // extra drag multiplier off the asphalt
  offTrackGrip: 3.2,
};

// The starting field: name, body colour, accent colour and silhouette.
// Silhouettes differ (spoiler, nose, roof stripe) so cars read apart.
export const RACERS = [
  { name: 'KOMET',   color: '#ff5a2a', accent: '#ffe9d6', spoiler: true,  nose: 'sharp', player: true },
  { name: 'SEROJA',  color: '#ff7ad9', accent: '#ffd6f2', spoiler: true,  nose: 'round', player: false },
  { name: 'BAYU',    color: '#2ad4c4', accent: '#d6fff8', spoiler: false, nose: 'sharp', player: false },
  { name: 'KIRANA',  color: '#ffc93c', accent: '#fff3c4', spoiler: true,  nose: 'flat',  player: false },
  { name: 'SAMUDRA', color: '#4a8cff', accent: '#d6e6ff', spoiler: false, nose: 'round', player: false },
];

// Rubber-banding keeps the field close for a whole race: a rival behind the
// player drives a touch faster, one ahead a touch slower.
export const RUBBER_BAND = { behindBoost: 1.07, aheadSlow: 0.94, maxGap: 900 };

// Countdown timing, seconds.
export const COUNTDOWN = { lights: 3, lightInterval: 0.8, goHold: 0.9 };

// Speed lines and skid marks.
export const SKID = { minSpeed: 200, minSlip: 0.35, maxMarks: 900 };
