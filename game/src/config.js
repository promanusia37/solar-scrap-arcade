// SOLAR SCRAP — tuning and palette. One place for every number the game balances on.
export const VIEW = { w: 1280, h: 720 };

export const PALETTE = {
  bgTop: '#0a0d26',
  bgMid: '#070818',
  bgBot: '#03040a',
  star: '#cdd6ff',
  hud: '#eaf2ff',
  hudDim: '#8fa3d9',
  gold: '#ffc53d',
  goldHot: '#ffe9a8',
  cyan: '#37e6ff',
  magenta: '#ff4fd8',
  green: '#5cff8f',
  red: '#ff4d5e',
  orange: '#ff8a3d',
  ship: '#7fe7ff',
  shipDark: '#1b6f8f',
};

export const PLAYER = {
  radius: 16,
  accel: 2600,
  maxSpeed: 430,
  damping: 0.86, // per-frame velocity retention at 60fps, scaled by dt
  fireInterval: 0.14,
  bulletSpeed: 760,
  bulletRadius: 4,
  lives: 3,
  dashSpeed: 980,
  dashTime: 0.16,
  dashCooldown: 1.1,
  invulnTime: 2.0,
  magnetRadius: 130,
  collectRadius: 26,
};

export const ENEMY = {
  drifter: { hp: 1, radius: 22, score: 50, speed: 90 },
  shard: { hp: 1, radius: 12, score: 75, speed: 150 }, // small fast splitter piece
  weaver: { hp: 2, radius: 18, score: 100, speed: 130 },
  gunner: { hp: 3, radius: 20, score: 150, speed: 80 },
  guardian: { hp: 60, radius: 64, score: 1000, speed: 46 },
};

export const SCORE = {
  shardPickup: 25,
  nearMiss: 10,
  waveClear: 250,
};

export const COMBO = {
  max: 8,
  windowSec: 4.0, // combo survives this long without a kill/pickup
};

// Wave N spawns this many "points" of enemies; drifter=1, weaver=2, gunner=3.
export function waveBudget(wave) {
  return 6 + wave * 3;
}

export function waveIsGuardian(wave) {
  return wave % 5 === 0;
}

export const BEST_KEY = 'solar-scrap-best';
