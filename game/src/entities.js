// Entities: the player ship, bullets, enemies, shards, power-ups, particles,
// floating score text. Pure data + update/draw helpers; the world owns the lists.
import { PALETTE, PLAYER, ENEMY } from './config.js';
import { clamp, dist2, range } from './random.js';

export function makePlayer() {
  return {
    x: 640, y: 520, vx: 0, vy: 0, angle: -Math.PI / 2,
    radius: PLAYER.radius, fireCd: 0, dashCd: 0, dashT: 0,
    invuln: 0, alive: true, thrust: 0,
  };
}

export function makeBullet(x, y, vx, vy, friendly, radius = 4) {
  return { x, y, vx, vy, friendly, radius, dead: false, life: 1.6 };
}

export function makeShard(x, y, vx, vy) {
  return { x, y, vx, vy, radius: 9, value: 25, dead: false, spin: Math.random() * Math.PI * 2, bob: Math.random() * Math.PI * 2 };
}

export function makePowerUp(x, y, kind) {
  return { x, y, vx: 0, vy: 34, radius: 13, kind, dead: false, bob: 0 };
}

export function makeParticle(x, y, vx, vy, life, color, size) {
  return { x, y, vx, vy, life, maxLife: life, color, size, dead: false };
}

export function makeFloatText(x, y, text, color) {
  return { x, y, text, color, life: 0.9, maxLife: 0.9, dead: false };
}

// kind: 'drifter' | 'shard' (splitter piece) | 'weaver' | 'gunner' | 'guardian'
export function makeEnemy(kind, x, y, rng, wave) {
  const spec = ENEMY[kind];
  const hpBoost = kind === 'guardian' ? 0 : Math.floor(wave / 6);
  return {
    kind, x, y, vx: 0, vy: 0, angle: rng() * Math.PI * 2,
    radius: spec.radius, hp: spec.hp + hpBoost, maxHp: spec.hp + hpBoost,
    speed: spec.speed * (1 + wave * 0.02),
    t: rng() * 10, fireCd: range(rng, 0.8, 2.0), dead: false,
    spin: range(rng, -1.4, 1.4), flash: 0, seed: rng() * 100,
  };
}

export function updatePlayer(p, input, dt, audio) {
  if (!p.alive) return;
  let ax = 0;
  let ay = 0;
  if (input.down('w', 'arrowup')) ay -= 1;
  if (input.down('s', 'arrowdown')) ay += 1;
  if (input.down('a', 'arrowleft')) ax -= 1;
  if (input.down('d', 'arrowright')) ax += 1;
  const len = Math.hypot(ax, ay);
  if (len > 0) {
    ax /= len;
    ay /= len;
    p.thrust = 1;
  } else {
    p.thrust = 0;
  }
  p.vx += ax * PLAYER.accel * dt;
  p.vy += ay * PLAYER.accel * dt;
  // Damping scaled to dt so 30fps and 60fps feel the same.
  const damp = Math.pow(PLAYER.damping, dt * 60);
  p.vx *= damp;
  p.vy *= damp;
  const sp = Math.hypot(p.vx, p.vy);
  const max = p.dashT > 0 ? PLAYER.dashSpeed : PLAYER.maxSpeed;
  if (sp > max) {
    p.vx = (p.vx / sp) * max;
    p.vy = (p.vy / sp) * max;
  }
  p.x = clamp(p.x + p.vx * dt, 24, 1256);
  p.y = clamp(p.y + p.vy * dt, 96, 696);
  p.angle = Math.atan2(input.mouse.y - p.y, input.mouse.x - p.x);
  p.fireCd -= dt;
  p.dashCd -= dt;
  p.invuln -= dt;
  if (p.dashT > 0) p.dashT -= dt;
  if (input.hit(' ') && p.dashCd <= 0 && sp > 40) {
    p.dashT = PLAYER.dashTime;
    p.dashCd = PLAYER.dashCooldown;
    p.vx = (p.vx / sp) * PLAYER.dashSpeed;
    p.vy = (p.vy / sp) * PLAYER.dashSpeed;
    audio.dash();
  }
}

export function firePlayerBullet(p, input) {
  if (!p.alive || p.fireCd > 0) return null;
  if (!input.mouse.down && !input.down('j', 'z')) return null;
  p.fireCd = PLAYER.fireInterval;
  const a = p.angle;
  return makeBullet(
    p.x + Math.cos(a) * 22,
    p.y + Math.sin(a) * 22,
    Math.cos(a) * PLAYER.bulletSpeed + p.vx * 0.3,
    Math.sin(a) * PLAYER.bulletSpeed + p.vy * 0.3,
    true,
  );
}

export function updateEnemy(e, player, dt, rng, out) {
  e.t += dt;
  e.flash = Math.max(0, e.flash - dt * 6);
  const dx = player.x - e.x;
  const dy = player.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  if (e.kind === 'drifter' || e.kind === 'shard') {
    e.angle += e.spin * dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.vx *= 0.995;
    e.vy *= 0.995;
    if (e.x < 20 || e.x > 1260) e.vx *= -1;
    if (e.y < 100 || e.y > 700) e.vy *= -1;
  } else if (e.kind === 'weaver') {
    const base = Math.atan2(dy, dx);
    const wob = Math.sin(e.t * 3 + e.seed) * 0.9;
    e.x += Math.cos(base + wob) * e.speed * dt;
    e.y += Math.sin(base + wob) * e.speed * dt;
    e.angle = base;
    e.fireCd -= dt;
    if (e.fireCd <= 0 && d < 560 && player.alive) {
      e.fireCd = 2.4;
      out.push(makeBullet(e.x, e.y, (dx / d) * 240, (dy / d) * 240, false, 6));
    }
  } else if (e.kind === 'gunner') {
    const want = 320;
    const radial = d > want + 40 ? 1 : d < want - 40 ? -1 : 0;
    e.x += (dx / d) * radial * e.speed * dt + Math.cos(e.t * 1.7 + e.seed) * 30 * dt;
    e.y += (dy / d) * radial * e.speed * dt + Math.sin(e.t * 1.3 + e.seed) * 30 * dt;
    e.angle = Math.atan2(dy, dx);
    e.fireCd -= dt;
    if (e.fireCd <= 0 && player.alive) {
      e.fireCd = 1.7;
      const spread = 0.16;
      for (const off of [-spread, 0, spread]) {
        const a = e.angle + off;
        out.push(makeBullet(e.x + Math.cos(a) * 24, e.y + Math.sin(a) * 24, Math.cos(a) * 300, Math.sin(a) * 300, false, 5));
      }
    }
  } else if (e.kind === 'guardian') {
    e.x += (dx / d) * e.speed * dt;
    e.y += (dy / d) * e.speed * dt * 0.6 + Math.sin(e.t * 0.9) * 26 * dt;
    e.angle = Math.atan2(dy, dx);
    e.fireCd -= dt;
    if (e.fireCd <= 0 && player.alive) {
      e.fireCd = e.hp < e.maxHp / 2 ? 1.1 : 1.6;
      const n = 10;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + e.t;
        out.push(makeBullet(e.x, e.y, Math.cos(a) * 210, Math.sin(a) * 210, false, 6));
      }
    }
  }
  e.x = clamp(e.x, 16, 1264);
  e.y = clamp(e.y, 88, 704);
}

export function explodeAt(parts, x, y, color, n, speed, rng) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const s = range(rng, speed * 0.3, speed);
    parts.push(makeParticle(x, y, Math.cos(a) * s, Math.sin(a) * s, range(rng, 0.35, 0.8), color, range(rng, 2, 5)));
  }
}

export function nearMissCheck(bullets, player) {
  // Returns how many enemy bullets just grazed the ship (once each).
  let count = 0;
  for (const b of bullets) {
    if (b.friendly || b.dead || b.grazed) continue;
    const d2 = dist2(b.x, b.y, player.x, player.y);
    const grazeR = player.radius + 26;
    if (d2 < grazeR * grazeR && d2 > (player.radius + b.radius) * (player.radius + b.radius)) {
      b.grazed = true;
      count++;
    }
  }
  return count;
}

export { PALETTE };
