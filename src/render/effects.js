// Hit sparks, block flashes, damage numbers, dust, screen shake and skill effects.
// Every fighter's skill projectile has its own shape: wave, bolt, paw, shock, moon.
import { STAGE } from '../core/config.js';

export class Effects {
  constructor({ reduceMotion = false, particleScale = 1 } = {}) {
    this.reduceMotion = reduceMotion;
    this.particleScale = Math.max(0, Math.min(1, particleScale));
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.shakePower = 0;
    this.shakeFrames = 0;
  }

  clear() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.popups.length = 0;
    this.shakeFrames = 0;
  }

  /**
   * Layered impact particles on the defender's body.
   * x/y in stage coords (y already flipped to screen space).
   * Clean hits get directional streaks, tumbling shards and impact stars;
   * heavier moves and longer combos burst bigger. Blocked hits only shed
   * cyan shield shards, so a clean hit always reads louder than a block.
   */
  hitSpark(x, y, { blocked, heavy, direction, damage, skill = null, move = null, combo = 0 }, popupY = y - 26) {
    const skillHit = move === 'skill' && skill && !blocked;
    const comboBonus = blocked ? 0 : Math.min(Math.max(combo - 1, 0), 7) * 2;
    const colors = blocked
      ? ['#28dcff', '#ffffff', '#7df3ff']
      : skillHit
        ? [skill.color, skill.core, '#ffffff']
        : heavy
          ? ['#ffffff', '#ff3ea5', '#ffd23e', '#ff8a3c']
          : ['#ffffff', '#ffd23e', '#28dcff'];
    const scaled = (n) => Math.max(2, Math.round(n * this.particleScale));

    // 1) directional impact streaks flying away from the attacker
    const streaks = scaled((blocked ? 10 : skillHit ? 34 : heavy ? 26 : 18) + comboBonus);
    for (let i = 0; i < streaks; i++) {
      const a = (Math.random() - 0.5) * Math.PI * 1.5 + (direction > 0 ? 0 : Math.PI);
      const speed = (heavy || skillHit ? 5 : 3.5) + Math.random() * (heavy || skillHit ? 8 : 5);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 22,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 1,
        life: 14 + Math.random() * 12,
        max: 26,
        size: heavy || skillHit ? 5 : 4,
        color: colors[i % colors.length],
        shape: 'streak',
      });
    }

    // 2) tumbling shards bursting off the defender's body in every direction
    const shards = scaled((blocked ? 12 : skillHit ? 30 : heavy ? 24 : 16) + comboBonus);
    for (let i = 0; i < shards; i++) {
      const a = (i / shards) * Math.PI * 2 + Math.random() * 0.5;
      const speed = 1.6 + Math.random() * (heavy || skillHit ? 4.6 : 3.2);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 44,
        vx: Math.cos(a) * speed + direction * 1.2,
        vy: Math.sin(a) * speed - 1.6,
        life: 20 + Math.random() * 16,
        max: 36,
        size: 4.5 + Math.random() * (heavy || skillHit ? 6 : 4.5),
        color: colors[(i + 1) % colors.length],
        shape: 'shard',
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.45,
      });
    }

    // 3) four-point impact stars that pop and shrink on the body
    if (!blocked) {
      const stars = scaled((skillHit ? 16 : heavy ? 12 : 8) + Math.floor(comboBonus / 2));
      for (let i = 0; i < stars; i++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 54,
          y: y + (Math.random() - 0.5) * 72,
          vx: direction * (0.4 + Math.random() * 1.4),
          vy: -0.6 - Math.random() * 1.6,
          life: 16 + Math.random() * 12,
          max: 28,
          size: 8 + Math.random() * (heavy || skillHit ? 10 : 7),
          color: colors[i % colors.length],
          shape: 'star',
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.22,
        });
      }
    }

    this.rings.push({ x, y, r: 6, max: blocked ? 34 : skillHit ? 92 : heavy ? 64 : 44, life: skillHit ? 18 : 12, color: blocked ? '#28dcff' : skillHit ? skill.color : '#ffffff', blocked });
    if (!blocked) {
      this.rings.push({ x, y, r: 2, max: skillHit ? 58 : heavy ? 42 : 28, life: 10, color: skillHit ? skill.core : '#ffd23e', blocked: false });
    }
    if (skillHit) {
      this.popups.push({ x, y: popupY - 30, text: skill.name, life: 46, heavy: true, color: skill.color, size: 15, plate: true, rise: 0.35 });
    }
    if (!blocked) {
      this.popups.push({ x: x + direction * 10, y: popupY, text: `${damage}`, life: 40, heavy });
    } else {
      this.popups.push({ x, y: popupY, text: 'BLOCK', life: 28, heavy: false, block: true });
    }
  }

  /** Cast burst + skill name popup. x/y in stage coords, y above the floor. */
  skillCast(x, y, skill, direction, popupY) {
    const count = Math.max(4, Math.round(44 * this.particleScale));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const speed = 2 + (i % 5);
      this.particles.push({
        x, y: STAGE.floorY - y,
        vx: Math.cos(a) * speed + direction * 1.5,
        vy: Math.sin(a) * speed * 0.7,
        life: 18 + (i % 9), max: 27, size: 4,
        color: i % 3 ? skill.color : skill.core,
        shape: 'streak',
      });
    }
    this.rings.push({ x, y: STAGE.floorY - y, r: 8, max: 92, life: 18, color: skill.color, blocked: false });
    this.rings.push({ x, y: STAGE.floorY - y, r: 2, max: 58, life: 14, color: skill.core, blocked: false });
    this.popups.push({ x, y: popupY, text: skill.name, life: 64, heavy: true, color: skill.color, size: 20, plate: true, rise: 0.18 });
  }

  skillClash(x, y) {
    this.rings.push({ x, y: STAGE.floorY - y, r: 6, max: 96, life: 18, color: '#ffffff', blocked: false });
    this.rings.push({ x, y: STAGE.floorY - y, r: 2, max: 62, life: 14, color: '#ffe14a', blocked: false });
    this.popups.push({ x, y: STAGE.floorY - y - 44, text: 'CLASH!', life: 36, heavy: true, color: '#ffe14a', size: 15 });
  }

  /** Draw live skill projectiles, each fighter with a different shape. */
  drawProjectiles(ctx, projectiles, time) {
    for (const proj of projectiles) drawSkillProjectile(ctx, proj, time, this.reduceMotion, this.particleScale);
  }

  dust(x, y, dir = 0) {
    for (let i = 0; i < Math.max(1, Math.round(6 * this.particleScale)); i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y,
        vx: (Math.random() - 0.5) * 2 + dir,
        vy: -Math.random() * 1.6,
        life: 18 + Math.random() * 8,
        max: 26,
        size: 5,
        color: 'rgba(170,200,255,0.6)',
        shape: 'dot',
      });
    }
  }

  shake(power) {
    if (this.reduceMotion) return; // accessibility: no screen shake
    this.shakePower = Math.max(this.shakePower * (this.shakeFrames > 0 ? 1 : 0), power);
    this.shakeFrames = 14;
  }

  shakeOffset() {
    if (this.shakeFrames <= 0) return { x: 0, y: 0 };
    const k = this.shakeFrames / 14;
    return {
      x: (Math.random() * 2 - 1) * this.shakePower * k,
      y: (Math.random() * 2 - 1) * this.shakePower * k * 0.6,
    };
  }

  update() {
    if (this.shakeFrames > 0) this.shakeFrames -= 1;
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.9;
      p.vy = p.vy * 0.9 + 0.25;
      if (p.vr) p.rot += p.vr;
      p.life -= 1;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const r of this.rings) {
      r.life -= 1;
      r.r += (r.max - r.r) * 0.35;
    }
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const p of this.popups) {
      p.life -= 1;
      p.y -= p.rise ?? 0.8;
    }
    this.popups = this.popups.filter((p) => p.life > 0);
  }

  draw(ctx) {
    ctx.save();
    for (const r of this.rings) {
      ctx.globalAlpha = r.life / 12;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.blocked ? 4 : 5;
      ctx.beginPath();
      if (r.blocked) {
        // hexagon shield flash
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.lineTo(r.x + Math.cos(a) * r.r, r.y + Math.sin(a) * r.r);
        }
        ctx.closePath();
      } else {
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
    for (const p of this.particles) {
      ctx.globalAlpha = Math.min(1, p.life / (p.max * 0.5));
      if (p.shape === 'streak') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2);
        ctx.stroke();
      } else if (p.shape === 'shard') {
        if (!this.reduceMotion && this.particleScale > 0.4) { ctx.shadowColor = p.color; ctx.shadowBlur = 12; }
        // tumbling diamond shard shed off the defender's body
        const s = p.size * Math.min(1, p.life / (p.max * 0.6));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot ?? 0);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.5);
        ctx.lineTo(s * 0.7, 0);
        ctx.lineTo(0, s * 1.5);
        ctx.lineTo(-s * 0.7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.restore();
      } else if (p.shape === 'star') {
        if (!this.reduceMotion && this.particleScale > 0.4) { ctx.shadowColor = p.color; ctx.shadowBlur = 16; }
        // four-point impact star, pops big then shrinks away
        const t = 1 - p.life / p.max;
        const s = p.size * (t < 0.25 ? 0.5 + t * 2 : 1 - (t - 0.25) * 1.1);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot ?? 0);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 ? s * 0.32 : s;
          const a = (i / 8) * Math.PI * 2;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.restore();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.life / p.max), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of this.popups) {
      ctx.globalAlpha = Math.min(1, p.life / 15);
      const size = p.size ?? (p.block ? 12 : p.heavy ? 24 : 18);
      ctx.font = `${size}px "Press Start 2P", "Courier New", monospace`;
      if (p.plate) {
        const w = ctx.measureText(p.text).width + 28;
        ctx.fillStyle = 'rgba(10,13,44,0.9)';
        ctx.strokeStyle = p.color ?? '#ffffff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.rect(p.x - w / 2, p.y - size * 0.85, w, size * 1.7); ctx.fill(); ctx.stroke();
      }
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#0a0d2c';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color ?? (p.block ? '#28dcff' : p.heavy ? '#ff3ea5' : '#ffffff');
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();
  }
}

/** One skill projectile in stage coords. Shape comes from the fighter's skill. */
export function drawSkillProjectile(ctx, proj, time = 0, reduceMotion = false, particleScale = 1) {
  const { skill, direction: dir, radius: r } = proj;
  const x = proj.x;
  const y = STAGE.floorY - proj.y;
  const pulse = reduceMotion ? 1 : 1 + Math.sin(time * 0.55 + proj.frame * 0.4) * 0.12;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * pulse * 1.55, pulse * 1.55); // visual only, hit radius unchanged
  if (!reduceMotion && particleScale > 0.4) {
    ctx.shadowColor = skill.color;
    ctx.shadowBlur = 28;
  }
  // spectator aura + ghost afterimages, visual only
  if (!reduceMotion) {
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = skill.color;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = skill.core; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.18, proj.frame * 0.12, proj.frame * 0.12 + Math.PI * 1.25); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // trailing streaks behind the projectile
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = skill.color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const o of [-0.45, 0, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, o * r);
    ctx.lineTo(-r * (2.8 - Math.abs(o)), o * r * 0.7);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  if (skill.shape === 'bolt') {
    // jagged lightning bolt, core white-yellow
    const pts = [[r * 0.9, 0], [r * 0.1, -r * 0.35], [r * 0.35, -r * 0.05], [-r * 0.15, -r], [-r * 0.75, r * 0.25], [-r * 0.25, r * 0.25], [-r * 0.45, r * 0.9]];
    ctx.fillStyle = skill.color;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = skill.core;
    ctx.beginPath();
    ctx.arc(r * 0.15, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (skill.shape === 'paw') {
    // cat paw: big pad plus four toes, spinning slowly
    ctx.rotate(reduceMotion ? 0 : proj.frame * 0.14);
    ctx.fillStyle = skill.color;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.22, r * 0.62, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [tx, ty, tr] of [[-0.62, -0.38, 0.26], [-0.22, -0.62, 0.3], [0.22, -0.62, 0.3], [0.62, -0.38, 0.26]]) {
      ctx.beginPath();
      ctx.arc(tx * r, ty * r, tr * r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = skill.core;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.22, r * 0.3, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (skill.shape === 'shock') {
    // ground shockwave: rock spikes riding a dust mound (proj.y is low)
    ctx.fillStyle = 'rgba(255,210,160,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.55, r * 1.25, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skill.color;
    for (const [sx, sh, sw] of [[-0.75, 1.05, 0.46], [-0.25, 1.65, 0.6], [0.3, 1.35, 0.54], [0.8, 0.9, 0.4]]) {
      ctx.beginPath();
      ctx.moveTo(sx * r - sw * r * 0.5, r * 0.7);
      ctx.lineTo(sx * r, r * 0.7 - sh * r);
      ctx.lineTo(sx * r + sw * r * 0.5, r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = skill.core;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.fillStyle = skill.core;
    ctx.beginPath();
    ctx.arc(r * 0.1, -r * 0.35, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (skill.shape === 'moon') {
    // crescent blade, horns pointing forward
    ctx.rotate(reduceMotion ? 0 : proj.frame * 0.2);
    ctx.fillStyle = skill.color;
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI * 0.32, Math.PI * 1.68);
    ctx.arc(r * 0.42, 0, r * 0.78, Math.PI * 1.55, Math.PI * 0.45, true);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = skill.core;
    ctx.beginPath();
    ctx.arc(-r * 0.35, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // wave (FOXY): layered hype flame / sound wave teardrop
    for (const [scale, color, alpha] of [[1, skill.color, 0.85], [0.68, '#ff8ccb', 0.95], [0.4, skill.core, 1]]) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(r * scale, 0);
      ctx.quadraticCurveTo(r * 0.1 * scale, -r * scale, -r * 0.85 * scale, -r * 0.35 * scale);
      ctx.quadraticCurveTo(-r * 0.45 * scale, 0, -r * 0.85 * scale, r * 0.35 * scale);
      ctx.quadraticCurveTo(r * 0.1 * scale, r * scale, r * scale, 0);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // fox-ear notch on top
    ctx.fillStyle = skill.color;
    ctx.beginPath();
    ctx.moveTo(-r * 0.25, -r * 0.72);
    ctx.lineTo(-r * 0.05, -r * 1.18);
    ctx.lineTo(r * 0.22, -r * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
