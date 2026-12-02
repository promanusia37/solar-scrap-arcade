// Screenshot presets: deterministic staged states for ?shot=<name>.
// Each preset builds a fixed world with a seeded RNG, runs it a fixed number
// of steps, then freezes it — so a screenshot is a real render of the game's
// own code, reproducible shot after shot.
import { ENEMY, PLAYER } from './config.js';
import { mulberry32, range } from './random.js';
import { explodeAt, makeBullet, makeEnemy, makeFloatText, makeShard } from './entities.js';

function seedWorld(world, seed) {
  world.rng = mulberry32(seed);
}

function sprinkleStars(world) {
  // Keep the ambient drifters from the title screen out of action shots.
  world.enemies = [];
}

function fakeBullets(world, n, friendly) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const r = range(world.rng, 120, 420);
    const x = world.player.x + Math.cos(a) * r;
    const y = world.player.y + Math.sin(a) * r;
    world.bullets.push(makeBullet(x, y, Math.cos(a + 1.2) * 300, Math.sin(a + 1.2) * 300, friendly, friendly ? 4 : 6));
  }
}

function scatterShards(world, n) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const r = range(world.rng, 60, 320);
    world.shards.push(makeShard(world.player.x + Math.cos(a) * r, world.player.y + Math.sin(a) * r, 0, 0));
  }
}

function stageEnemies(world, kinds, centerX, centerY) {
  for (const kind of kinds) {
    const a = world.rng() * Math.PI * 2;
    const r = kind === 'guardian' ? 380 : range(world.rng, 180, 420);
    const e = makeEnemy(kind, centerX + Math.cos(a) * r, centerY + Math.sin(a) * r, world.rng, world.wave);
    e.angle = Math.atan2(world.player.y - e.y, world.player.x - e.x);
    world.enemies.push(e);
  }
}

export const SHOTS = {
  cover(world) {
    seedWorld(world, 7);
    world.state = 'title';
    world.score = 0;
    world.wave = 1;
    world.lives = 3;
    world.best = 18400;
    for (let i = 0; i < 5; i++) {
      const e = makeEnemy('drifter', range(world.rng, 100, 1180), range(world.rng, 140, 660), world.rng, 1);
      e.vx = range(world.rng, -30, 30);
      e.vy = range(world.rng, -20, 20);
      world.enemies.push(e);
    }
    explodeAt(world.parts, 980, 200, '#ffc53d', 14, 220, world.rng);
    return 0; // no simulation steps: title screen as-is
  },

  play(world) {
    seedWorld(world, 11);
    sprinkleStars(world);
    world.state = 'playing';
    world.score = 2450;
    world.wave = 2;
    world.lives = 3;
    world.combo = 3;
    world.comboTimer = 3.1;
    world.player.x = 560;
    world.player.y = 470;
    world.player.angle = -0.7;
    world.player.thrust = 1;
    world.player.vx = 120;
    world.player.vy = -60;
    stageEnemies(world, ['drifter', 'drifter', 'weaver', 'gunner', 'drifter'], 640, 360);
    scatterShards(world, 7);
    fakeBullets(world, 5, true);
    fakeBullets(world, 3, false);
    world.texts.push(makeFloatText(700, 300, '+150', '#ffe9a8'));
    explodeAt(world.parts, 820, 300, '#ff8a3d', 12, 260, world.rng);
    return 26; // steps of 1/60s to let particles/bullets spread
  },

  frenzy(world) {
    seedWorld(world, 23);
    sprinkleStars(world);
    world.state = 'playing';
    world.score = 12850;
    world.wave = 5;
    world.lives = 2;
    world.combo = 5;
    world.comboTimer = 2.6;
    world.shield = true;
    world.player.x = 480;
    world.player.y = 500;
    world.player.angle = 0.4;
    world.player.vx = -80;
    world.player.vy = 40;
    world.player.thrust = 1;
    stageEnemies(world, ['guardian', 'weaver', 'weaver', 'gunner', 'drifter', 'drifter', 'shard', 'shard'], 640, 330);
    scatterShards(world, 10);
    fakeBullets(world, 9, true);
    fakeBullets(world, 12, false);
    world.texts.push(makeFloatText(640, 260, '+1000', '#ffe9a8'));
    explodeAt(world.parts, 760, 330, '#ff4fd8', 26, 340, world.rng);
    explodeAt(world.parts, 420, 250, '#ffc53d', 16, 280, world.rng);
    return 30;
  },

  over(world) {
    seedWorld(world, 31);
    sprinkleStars(world);
    world.state = 'over';
    world.score = 18400;
    world.wave = 6;
    world.lives = 0;
    world.best = 18400;
    world.player.alive = false;
    explodeAt(world.parts, 640, 520, '#7fe7ff', 30, 380, world.rng);
    explodeAt(world.parts, 700, 480, '#ff8a3d', 18, 300, world.rng);
    return 20;
  },
};

export function applyShot(world, name) {
  const preset = SHOTS[name];
  if (!preset) return null;
  const steps = preset(world);
  // Advance the frozen frame count so particles, bullets and drifters spread.
  const dt = 1 / 60;
  for (let i = 0; i < steps; i++) {
    for (const b of world.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    for (const p of world.parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    for (const e of world.enemies) {
      e.t += dt;
      e.angle += (e.spin || 0) * dt;
    }
    world.time += dt;
  }
  world.parts = world.parts.filter((p) => p.life > 0);
  return name;
}
