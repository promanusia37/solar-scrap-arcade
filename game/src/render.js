// Renderer: everything the player sees, drawn on one canvas.
// HUD contract (also what the screenshots must prove): score big at the top,
// lives as ship icons in the top-right corner, wave number top-left,
// game over screen with the final score.
import { PALETTE, PLAYER, VIEW } from './config.js';
import { clamp } from './random.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawShip(ctx, x, y, angle, scale, color, dark, blink) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  if (blink && Math.floor(performance.now() / 90) % 2 === 0) ctx.globalAlpha = 0.35;
  // Hull: a swept dart with twin wings.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -13);
  ctx.lineTo(-7, -4);
  ctx.lineTo(-7, 4);
  ctx.lineTo(-12, 13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-10, -8);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  // Cockpit.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRock(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.angle);
  const r = e.radius;
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#5a4a6b';
  ctx.strokeStyle = '#b08cff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = r * (0.78 + 0.22 * Math.sin(e.seed + i * 2.7));
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8f7bb8';
  ctx.beginPath();
  ctx.arc(-r * 0.25, -r * 0.2, r * 0.22, 0, Math.PI * 2);
  ctx.arc(r * 0.3, r * 0.25, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWeaver(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.angle);
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : PALETTE.magenta;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, e.radius, a - 0.5, a + 0.5);
    ctx.closePath();
  }
  ctx.fill();
  ctx.fillStyle = '#2a0a24';
  ctx.beginPath();
  ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, e.radius * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGunner(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.angle);
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : PALETTE.orange;
  ctx.beginPath();
  ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd9a8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, e.radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#3a1503';
  ctx.fillRect(e.radius * 0.5, -4, e.radius * 0.7, 8);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGuardian(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.angle * 0.4);
  const pulse = 1 + Math.sin(e.t * 4) * 0.05;
  ctx.scale(pulse, pulse);
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#7a1030';
  ctx.strokeStyle = PALETTE.magenta;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rad = e.radius * (i % 2 === 0 ? 1 : 0.72);
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff9ecf';
  ctx.beginPath();
  ctx.arc(0, 0, e.radius * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c0210';
  ctx.beginPath();
  ctx.arc(0, 0, e.radius * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // HP bar above the guardian.
  const w = 130;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(e.x - w / 2, e.y - e.radius - 22, w, 9);
  ctx.fillStyle = PALETTE.magenta;
  ctx.fillRect(e.x - w / 2 + 1, e.y - e.radius - 21, (w - 2) * clamp(e.hp / e.maxHp, 0, 1), 7);
}

export function render(ctx, world, input) {
  const w = world;
  ctx.save();
  if (w.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * w.shake, (Math.random() - 0.5) * w.shake);
  }
  // Background: vertical gradient + parallax starfield + a dying sun.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, PALETTE.bgTop);
  g.addColorStop(0.55, PALETTE.bgMid);
  g.addColorStop(1, PALETTE.bgBot);
  ctx.fillStyle = g;
  ctx.fillRect(-20, -20, VIEW.w + 40, VIEW.h + 40);
  // The dying sun, low on the horizon of the playfield.
  const sun = ctx.createRadialGradient(1080, 640, 10, 1080, 640, 260);
  sun.addColorStop(0, 'rgba(255, 150, 60, 0.5)');
  sun.addColorStop(0.4, 'rgba(255, 90, 60, 0.16)');
  sun.addColorStop(1, 'rgba(255, 90, 60, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(780, 340, 520, 380);
  for (const s of w.stars) {
    const a = 0.25 + 0.6 * s.z * (0.6 + 0.4 * Math.sin(s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.star;
    ctx.fillRect(s.x, s.y, s.z * 2.2, s.z * 2.2);
  }
  ctx.globalAlpha = 1;

  if (w.state === 'title') {
    for (const e of w.enemies) drawRock(ctx, e);
    drawTitle(ctx, w);
    drawParticles(ctx, w);
    ctx.restore();
    return;
  }

  // Shards (gold diamonds).
  for (const s of w.shards) {
    ctx.save();
    ctx.translate(s.x, s.y + Math.sin(s.bob) * 2);
    ctx.rotate(s.spin);
    ctx.fillStyle = PALETTE.gold;
    ctx.shadowColor = PALETTE.gold;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 9);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Power-ups.
  for (const u of w.powerups) {
    const bobY = u.y + Math.sin(u.bob) * 3;
    ctx.save();
    ctx.translate(u.x, bobY);
    ctx.fillStyle = u.kind === 'shield' ? PALETTE.cyan : PALETTE.green;
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#04121a';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(u.kind === 'shield' ? 'S' : '+', 0, 1);
    ctx.restore();
  }
  // Enemies.
  for (const e of w.enemies) {
    if (e.kind === 'drifter' || e.kind === 'shard') drawRock(ctx, e);
    else if (e.kind === 'weaver') drawWeaver(ctx, e);
    else if (e.kind === 'gunner') drawGunner(ctx, e);
    else if (e.kind === 'guardian') drawGuardian(ctx, e);
  }
  // Bullets.
  for (const b of w.bullets) {
    ctx.save();
    ctx.fillStyle = b.friendly ? PALETTE.cyan : PALETTE.red;
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Player.
  const p = w.player;
  if (p.alive && w.state !== 'over') {
    if (p.thrust > 0) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      const fl = 14 + Math.random() * 10;
      ctx.fillStyle = PALETTE.orange;
      ctx.beginPath();
      ctx.moveTo(-14, -5);
      ctx.lineTo(-14 - fl, 0);
      ctx.lineTo(-14, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (w.shield) {
      ctx.save();
      ctx.strokeStyle = PALETTE.cyan;
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(w.time * 5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    drawShip(ctx, p.x, p.y, p.angle, 1, PALETTE.ship, PALETTE.shipDark, p.invuln > 0);
    // Dash cooldown pip under the ship.
    if (p.dashCd > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(p.x - 14, p.y + 26, 28, 3);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(p.x - 14, p.y + 26, 28 * (1 - p.dashCd / PLAYER.dashCooldown), 3);
    }
  }
  drawParticles(ctx, w);
  // Floating score text.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const t of w.texts) {
    ctx.globalAlpha = clamp(t.life / t.maxLife, 0, 1);
    ctx.font = 'bold 19px sans-serif';
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;

  drawHud(ctx, w);

  if (w.waveBanner > 0 && w.state === 'playing') {
    const a = clamp(w.waveBanner / 0.5, 0, 1) * clamp((2.2 - w.waveBanner) / 0.3, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.goldHot;
    ctx.fillText(w.waveBannerText, 640, 240);
    ctx.globalAlpha = 1;
  }

  if (w.state === 'paused') {
    ctx.fillStyle = 'rgba(3,4,12,0.72)';
    ctx.fillRect(-20, -20, VIEW.w + 40, VIEW.h + 40);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hud;
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText('PAUSED', 640, 320);
    ctx.font = '22px sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('P or Esc to resume  ·  M to mute', 640, 372);
  }

  if (w.state === 'over') drawGameOver(ctx, w);

  if (w.flashRed > 0) {
    ctx.fillStyle = `rgba(255, 40, 60, ${w.flashRed * 0.5})`;
    ctx.fillRect(-20, -20, VIEW.w + 40, VIEW.h + 40);
  }
  ctx.restore();
}

function drawParticles(ctx, w) {
  for (const p of w.parts) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, w) {
  // Top bar backing so the HUD stays readable over the action.
  const g = ctx.createLinearGradient(0, 0, 0, 84);
  g.addColorStop(0, 'rgba(3,4,12,0.85)');
  g.addColorStop(1, 'rgba(3,4,12,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, 84);
  ctx.textBaseline = 'middle';
  // Wave, top-left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = PALETTE.hud;
  ctx.fillText(`WAVE ${w.wave}`, 28, 34);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(waveIsGuardianText(w), 28, 62);
  // Score, top-center, biggest number on screen.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('SCORE', 640, 20);
  ctx.font = 'bold 40px monospace';
  ctx.fillStyle = PALETTE.hud;
  ctx.fillText(String(w.score).padStart(6, '0'), 640, 50);
  // Combo under the score.
  if (w.combo > 1) {
    ctx.font = 'bold 17px sans-serif';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`COMBO x${w.combo}`, 640, 82);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(590, 92, 100, 4);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(590, 92, 100 * clamp(w.comboTimer / 4, 0, 1), 4);
  }
  // Lives, top-right corner, as little ships.
  ctx.textAlign = 'right';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('LIVES', 1252, 20);
  for (let i = 0; i < Math.max(0, w.lives); i++) {
    drawShip(ctx, 1236 - i * 30, 48, -Math.PI / 2, 0.85, PALETTE.ship, PALETTE.shipDark, false);
  }
  if (w.shield) {
    ctx.textAlign = 'right';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillText('SHIELD', 1252, 76);
  }
  // Best, small, bottom-left during play.
  ctx.textAlign = 'left';
  ctx.font = '15px sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(`BEST ${String(Math.max(w.best, w.score)).padStart(6, '0')}`, 28, 700);
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · mouse aim · hold click fire · SPACE dash · P pause', 1252, 700);
}

function waveIsGuardianText(w) {
  if (w.wave % 5 === 0) return 'FLARE GUARDIAN';
  return `NEXT WAVE ${w.wave + 1}`;
}

function drawTitle(ctx, w) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(3,4,12,0.55)';
  ctx.fillRect(0, 150, VIEW.w, 420);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 92px sans-serif';
  ctx.fillText('SOLAR SCRAP', 640, 262);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('SALVAGE THE DYING STAR — DODGE THE FLARE', 640, 312);
  const pulse = 0.65 + 0.35 * Math.sin(w.time * 3.2);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', 640, 396);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '19px sans-serif';
  ctx.fillText('WASD / arrows — fly    ·    mouse — aim    ·    hold click — fire    ·    SPACE — dash', 640, 448);
  ctx.fillText('Grab sun-shards, chain combos, graze bullets for bonus. Every 5th wave: the Flare Guardian.', 640, 480);
  if (w.best > 0) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`BEST  ${String(w.best).padStart(6, '0')}`, 640, 524);
  }
}

function drawGameOver(ctx, w) {
  ctx.fillStyle = 'rgba(3,4,12,0.78)';
  ctx.fillRect(-20, -20, VIEW.w + 40, VIEW.h + 40);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.red;
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('GAME OVER', 640, 252);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('THE STAR KEEPS YOUR SCRAP', 640, 300);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('FINAL SCORE', 640, 372);
  ctx.fillStyle = PALETTE.goldHot;
  ctx.font = 'bold 72px monospace';
  ctx.fillText(String(w.score).padStart(6, '0'), 640, 436);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(`WAVE ${w.wave}  ·  BEST ${String(w.best).padStart(6, '0')}`, 640, 500);
  if (w.score >= w.best && w.score > 0) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('★ NEW BEST ★', 640, 540);
  }
  const pulse = 0.65 + 0.35 * Math.sin(w.time * 3.2);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', 640, 592);
  ctx.globalAlpha = 1;
}
