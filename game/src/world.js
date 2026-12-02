// World: game state machine, wave spawning, collisions, scoring, combo.
// States: 'title' | 'playing' | 'paused' | 'over'
import { BEST_KEY, COMBO, ENEMY, PALETTE, PLAYER, SCORE, VIEW, waveBudget, waveIsGuardian } from './config.js';
import { clamp, dist2, mulberry32, pick, range } from './random.js';
import { explodeAt, makeBullet, makeEnemy, makeFloatText, makePlayer, makePowerUp, makeShard, nearMissCheck, updateEnemy, updatePlayer, firePlayerBullet } from './entities.js';

export class World {
  constructor(audio) {
    this.audio = audio;
    this.rng = mulberry32((Date.now() % 2147483647) | 1);
    this.state = 'title';
    this.score = 0;
    this.best = 0;
    try {
      this.best = Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch {
      this.best = 0;
    }
    this.wave = 1;
    this.lives = PLAYER.lives;
    this.combo = 1;
    this.comboTimer = 0;
    this.shield = false;
    this.shake = 0;
    this.time = 0;
    this.waveBanner = 0;
    this.waveBannerText = '';
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.musicBeat = 0;
    this.musicTimer = 0;
    this.flashRed = 0;
    this.player = makePlayer();
    this.bullets = [];
    this.enemies = [];
    this.shards = [];
    this.powerups = [];
    this.parts = [];
    this.texts = [];
    this.stars = [];
    for (let i = 0; i < 130; i++) {
      this.stars.push({
        x: this.rng() * VIEW.w, y: this.rng() * VIEW.h,
        z: 0.2 + this.rng() * 0.8, tw: this.rng() * Math.PI * 2,
      });
    }
  }

  startGame() {
    this.audio.ensure();
    this.state = 'playing';
    this.score = 0;
    this.wave = 1;
    this.lives = PLAYER.lives;
    this.combo = 1;
    this.comboTimer = 0;
    this.shield = false;
    this.player = makePlayer();
    this.bullets = [];
    this.enemies = [];
    this.shards = [];
    this.powerups = [];
    this.parts = [];
    this.texts = [];
    this.beginWave(1);
  }

  beginWave(n) {
    this.wave = n;
    this.spawnQueue = [];
    const budget = waveBudget(n);
    let left = budget;
    const kinds = ['drifter', 'weaver', 'gunner'];
    while (left > 0) {
      const k = pick(this.rng, kinds);
      const cost = k === 'drifter' ? 1 : k === 'weaver' ? 2 : 3;
      if (cost > left && left < 3) {
        this.spawnQueue.push('drifter');
        left -= 1;
      } else {
        this.spawnQueue.push(k);
        left -= cost;
      }
    }
    if (waveIsGuardian(n)) this.spawnQueue.push('guardian');
    // Shuffle the queue a little so waves don't arrive in sorted order.
    for (let i = this.spawnQueue.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [this.spawnQueue[i], this.spawnQueue[j]] = [this.spawnQueue[j], this.spawnQueue[i]];
    }
    this.spawnTimer = 0.4;
    this.waveBanner = 2.2;
    this.waveBannerText = waveIsGuardian(n) ? `WAVE ${n} — FLARE GUARDIAN` : `WAVE ${n}`;
    if (waveIsGuardian(n)) this.audio.guardian();
  }

  spawnOne() {
    const kind = this.spawnQueue.shift();
    if (!kind) return;
    // Spawn at a screen edge away from the player.
    let x;
    let y;
    for (let tries = 0; tries < 12; tries++) {
      const edge = Math.floor(this.rng() * 4);
      if (edge === 0) { x = range(this.rng, 60, 1220); y = 110; }
      else if (edge === 1) { x = range(this.rng, 60, 1220); y = 690; }
      else if (edge === 2) { x = 50; y = range(this.rng, 130, 680); }
      else { x = 1230; y = range(this.rng, 130, 680); }
      if (dist2(x, y, this.player.x, this.player.y) > 300 * 300) break;
    }
    const e = makeEnemy(kind, x, y, this.rng, this.wave);
    if (kind === 'drifter') {
      const a = Math.atan2(this.player.y - y, this.player.x - x) + range(this.rng, -0.6, 0.6);
      e.vx = Math.cos(a) * e.speed;
      e.vy = Math.sin(a) * e.speed;
    }
    this.enemies.push(e);
  }

  addScore(base, x, y, label) {
    const gained = base * this.combo;
    this.score += gained;
    if (label || gained !== base) {
      this.texts.push(makeFloatText(x, y, `+${gained}`, this.combo > 1 ? PALETTE.goldHot : PALETTE.hud));
    }
    return gained;
  }

  bumpCombo() {
    this.combo = Math.min(COMBO.max, this.combo + 1);
    this.comboTimer = COMBO.windowSec;
  }

  killEnemy(e) {
    e.dead = true;
    const spec = ENEMY[e.kind];
    this.addScore(spec.score, e.x, e.y - 10);
    this.bumpCombo();
    explodeAt(this.parts, e.x, e.y, e.kind === 'guardian' ? PALETTE.magenta : PALETTE.orange, e.kind === 'guardian' ? 60 : 18, 320, this.rng);
    this.audio.explode(e.kind === 'guardian');
    this.shake = Math.max(this.shake, e.kind === 'guardian' ? 14 : 6);
    // Shards fly out; drifters sometimes split into two fast pieces.
    const nShards = e.kind === 'guardian' ? 8 : e.kind === 'drifter' ? 2 : 1;
    for (let i = 0; i < nShards; i++) {
      const a = this.rng() * Math.PI * 2;
      this.shards.push(makeShard(e.x, e.y, Math.cos(a) * range(this.rng, 40, 140), Math.sin(a) * range(this.rng, 40, 140)));
    }
    if (e.kind === 'drifter' && this.rng() < 0.45) {
      for (let i = 0; i < 2; i++) {
        const s = makeEnemy('shard', e.x, e.y, this.rng, this.wave);
        const a = this.rng() * Math.PI * 2;
        s.vx = Math.cos(a) * 170;
        s.vy = Math.sin(a) * 170;
        this.enemies.push(s);
      }
    }
    if (e.kind === 'guardian') {
      this.texts.push(makeFloatText(e.x, e.y - 40, 'GUARDIAN DOWN!', PALETTE.goldHot));
      if (this.rng() < 0.8) this.powerups.push(makePowerUp(e.x, e.y, 'shield'));
    } else if (this.rng() < 0.06) {
      this.powerups.push(makePowerUp(e.x, e.y, this.rng() < 0.5 ? 'shield' : 'life'));
    }
  }

  hurtPlayer() {
    if (this.player.invuln > 0 || this.player.dashT > 0 || !this.player.alive) return;
    if (this.shield) {
      this.shield = false;
      this.player.invuln = 1.2;
      this.audio.hurt();
      this.texts.push(makeFloatText(this.player.x, this.player.y - 30, 'SHIELD DOWN', PALETTE.cyan));
      explodeAt(this.parts, this.player.x, this.player.y, PALETTE.cyan, 24, 300, this.rng);
      return;
    }
    this.lives -= 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.shake = 16;
    this.flashRed = 0.45;
    this.audio.hurt();
    explodeAt(this.parts, this.player.x, this.player.y, PALETTE.ship, 30, 380, this.rng);
    if (this.lives <= 0) {
      this.player.alive = false;
      this.state = 'over';
      this.audio.gameOver();
      if (this.score > this.best) {
        this.best = this.score;
        try { window.localStorage.setItem(BEST_KEY, String(this.best)); } catch { /* storage unavailable */ }
      }
    } else {
      this.player.invuln = PLAYER.invulnTime;
      this.player.x = 640;
      this.player.y = 520;
      this.player.vx = 0;
      this.player.vy = 0;
    }
  }

  update(input, dt) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 30);
    this.flashRed = Math.max(0, this.flashRed - dt);
    this.waveBanner = Math.max(0, this.waveBanner - dt);
    for (const s of this.stars) s.tw += dt * 2;
    // Particles and floating text always animate, even on title/over screens.
    for (const p of this.parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.life -= dt;
      if (p.life <= 0) p.dead = true;
    }
    for (const t of this.texts) {
      t.y -= 34 * dt;
      t.life -= dt;
      if (t.life <= 0) t.dead = true;
    }
    this.parts = this.parts.filter((p) => !p.dead);
    this.texts = this.texts.filter((t) => !t.dead);

    if (this.state === 'title') {
      if (input.hit('enter') || input.mouse.pressed || input.anyKey) this.startGame();
      this.updateAmbient(dt);
      return;
    }
    if (this.state === 'over') {
      if (input.hit('r') || input.hit('enter') || input.mouse.pressed) this.startGame();
      this.updateAmbient(dt);
      return;
    }
    if (this.state === 'paused') {
      if (input.hit('p') || input.hit('escape')) this.state = 'playing';
      return;
    }
    // playing
    if (input.hit('p') || input.hit('escape')) {
      this.state = 'paused';
      return;
    }
    if (input.hit('m')) this.audio.toggleMute();

    this.musicTimer += dt;
    if (this.musicTimer > 0.42) {
      this.musicTimer = 0;
      this.audio.musicBeat();
    }

    updatePlayer(this.player, input, dt, this.audio);
    const b = firePlayerBullet(this.player, input);
    if (b) {
      this.bullets.push(b);
      this.audio.shoot();
    }

    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnOne();
        this.spawnTimer = Math.max(0.25, 0.9 - this.wave * 0.05);
      }
    }

    const enemyBullets = [];
    for (const e of this.enemies) updateEnemy(e, this.player, dt, this.rng, enemyBullets);
    this.bullets.push(...enemyBullets);

    for (const bl of this.bullets) {
      bl.x += bl.vx * dt;
      bl.y += bl.vy * dt;
      bl.life -= dt;
      if (bl.life <= 0 || bl.x < -20 || bl.x > 1300 || bl.y < 60 || bl.y > 740) bl.dead = true;
    }

    // Player bullets vs enemies.
    for (const bl of this.bullets) {
      if (!bl.friendly || bl.dead) continue;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const rr = e.radius + bl.radius;
        if (dist2(bl.x, bl.y, e.x, e.y) < rr * rr) {
          bl.dead = true;
          e.hp -= 1;
          e.flash = 1;
          explodeAt(this.parts, bl.x, bl.y, PALETTE.gold, 4, 160, this.rng);
          if (e.hp <= 0) this.killEnemy(e);
          break;
        }
      }
    }
    // Enemy bullets / bodies vs player.
    if (this.player.alive) {
      for (const bl of this.bullets) {
        if (bl.friendly || bl.dead) continue;
        const rr = this.player.radius + bl.radius;
        if (dist2(bl.x, bl.y, this.player.x, this.player.y) < rr * rr) {
          bl.dead = true;
          this.hurtPlayer();
          break;
        }
      }
      if (this.player.alive) {
        for (const e of this.enemies) {
          if (e.dead) continue;
          const rr = this.player.radius + e.radius - 4;
          if (dist2(this.player.x, this.player.y, e.x, e.y) < rr * rr) {
            if (e.kind !== 'guardian') {
              e.hp -= 1;
              if (e.hp <= 0) this.killEnemy(e);
              else e.flash = 1;
            }
            this.hurtPlayer();
            break;
          }
        }
      }
      // Near-miss bonus: grazing an enemy bullet pays for risk.
      const grazes = nearMissCheck(this.bullets, this.player);
      if (grazes > 0) {
        this.addScore(SCORE.nearMiss * grazes, this.player.x, this.player.y - 34, true);
        this.texts.push(makeFloatText(this.player.x, this.player.y - 52, 'GRAZE!', PALETTE.cyan));
      }
    }

    // Shards: drift, magnet in, collect.
    for (const s of this.shards) {
      s.bob += dt * 6;
      s.spin += dt * 3;
      const d2p = dist2(s.x, s.y, this.player.x, this.player.y);
      if (this.player.alive && d2p < PLAYER.magnetRadius * PLAYER.magnetRadius) {
        const d = Math.sqrt(d2p) || 1;
        const pull = 900 * (1 - d / PLAYER.magnetRadius) + 200;
        s.vx += ((this.player.x - s.x) / d) * pull * dt;
        s.vy += ((this.player.y - s.y) / d) * pull * dt;
      }
      s.vx *= 0.985;
      s.vy *= 0.985;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (this.player.alive && d2p < PLAYER.collectRadius * PLAYER.collectRadius) {
        s.dead = true;
        this.addScore(SCORE.shardPickup, s.x, s.y - 8);
        this.bumpCombo();
        this.audio.pickup(this.combo);
      }
    }
    // Power-ups drift down and get collected.
    for (const u of this.powerups) {
      u.bob += dt * 4;
      u.y += u.vy * dt;
      if (u.y > 710) u.dead = true;
      if (this.player.alive && dist2(u.x, u.y, this.player.x, this.player.y) < (PLAYER.radius + u.radius) * (PLAYER.radius + u.radius)) {
        u.dead = true;
        if (u.kind === 'shield') {
          this.shield = true;
          this.texts.push(makeFloatText(this.player.x, this.player.y - 30, 'SHIELD UP', PALETTE.cyan));
        } else {
          this.lives = Math.min(5, this.lives + 1);
          this.texts.push(makeFloatText(this.player.x, this.player.y - 30, '+1 LIFE', PALETTE.green));
        }
        this.audio.waveClear();
      }
    }

    this.bullets = this.bullets.filter((b) => !b.dead);
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.shards = this.shards.filter((s) => !s.dead);
    this.powerups = this.powerups.filter((u) => !u.dead);

    // Combo decay.
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    // Wave cleared: bonus, then the next wave.
    if (this.spawnQueue.length === 0 && this.enemies.length === 0 && this.state === 'playing') {
      const bonus = SCORE.waveClear * this.wave;
      this.score += bonus;
      this.texts.push(makeFloatText(640, 300, `WAVE ${this.wave} CLEAR  +${bonus}`, PALETTE.goldHot));
      this.audio.waveClear();
      this.beginWave(this.wave + 1);
    }
  }

  updateAmbient(dt) {
    // Title / game-over backdrop: a few drifters tumble across the starfield.
    if (this.enemies.length < 6 && Math.random() < dt * 0.7) {
      const e = makeEnemy('drifter', range(this.rng, 80, 1200), range(this.rng, 120, 680), this.rng, 1);
      e.vx = range(this.rng, -40, 40);
      e.vy = range(this.rng, -30, 30);
      this.enemies.push(e);
    }
    for (const e of this.enemies) {
      e.t += dt;
      e.angle += e.spin * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.x < -40) e.x = 1320;
      if (e.x > 1320) e.x = -40;
      if (e.y < 80) e.y = 700;
      if (e.y > 720) e.y = 100;
    }
  }
}
