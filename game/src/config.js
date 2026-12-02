// Ember Tide — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. The lagoon is sunlit at wave 1 and slides toward deep night as the waves
// climb, so the lantern glow matters more the further you get.
export const FIELD = { width: 1280, height: 720, hudHeight: 64 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 330,
  lives: 3,
  dashSpeed: 980,
  dashTime: 0.16,
  dashCooldown: 1.1,
  dashKillRadius: 34,
  fireInterval: 0.34,
  boltSpeed: 640,
  boltDamage: 1,
  invulnerable: 1.6,
  grazeRadius: 52,
};

export const CHAIN = {
  max: 8,
  window: 4.0,
  perPickup: 1,
};

/** Waves: 15 hand-tuned waves, then the pattern repeats harder forever. */
export const WAVES = 15;
export const WAVE_CLEAR_BONUS = 150;

export const EMBER = {
  gold: { points: 10, radius: 9, weight: 62 },
  ruby: { points: 25, radius: 10, weight: 24 },
  sapphire: { points: 50, radius: 11, weight: 11 },
  star: { points: 100, radius: 12, weight: 3 },
};

export const ENEMY = {
  drifter: { hp: 1, radius: 18, speed: 62, points: 20, color: '#8a7bff' },
  darter: { hp: 1, radius: 13, speed: 185, points: 30, color: '#ff5d8f' },
  splitter: { hp: 2, radius: 24, speed: 78, points: 40, color: '#3fd2c0' },
  mini: { hp: 1, radius: 11, speed: 150, points: 15, color: '#3fd2c0' },
  spitter: { hp: 2, radius: 19, speed: 70, points: 50, color: '#b388ff' },
};

export const BOSS = {
  hp: 60,
  radius: 64,
  speed: 46,
  points: 1000,
  spawnEvery: 5,
  minionInterval: 2.6,
};

export const POWERUP = {
  magnet: { seconds: 10, weight: 26 },
  shield: { seconds: 0, weight: 22 },
  star: { seconds: 10, weight: 24 },
  freeze: { seconds: 5, weight: 18 },
  heart: { seconds: 0, weight: 10 },
};

export const POOL = { enemies: 48, bullets: 96, pickups: 96, particles: 320, floats: 48 };

export const PALETTE = {
  skyDay: '#ffd98a',
  skyDusk: '#ff9e6d',
  skyNight: '#131a3a',
  waterDay: '#2ec4b6',
  waterDusk: '#1e7f9e',
  waterNight: '#0d2b4d',
  sand: '#ffe3a3',
  reef: '#1b6f5c',
  player: '#ffd166',
  playerCore: '#fff3c4',
  bolt: '#ffe66d',
  ink: '#2b2d42',
  text: '#fff8e7',
  muted: '#ffe9b0',
  panel: 'rgba(16, 24, 64, 0.82)',
  panelEdge: '#ffd166',
  danger: '#ff5d5d',
  heart: '#ff5d8f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-tide.best';
