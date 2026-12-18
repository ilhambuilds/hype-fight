// In-stage HUD: HP bars, portraits, timer, round pips and announcer banners.
// Drawn in stage coordinates, so it scales with the arena and can never overflow.

import { STAGE } from '../core/config.js';
import { COMBO_WINDOW_FRAMES, comboRank, timerSeconds } from '../core/match.js';
import { METER_MAX, SKILL_COST } from '../core/combat.js';
import { portraitUrl } from '../core/roster.js';

const portraitCache = new Map();
function portraitImage(id) {
  if (!portraitCache.has(id)) {
    const img = new Image();
    img.src = portraitUrl(id);
    portraitCache.set(id, img);
  }
  return portraitCache.get(id);
}

const FONT = '"Press Start 2P", "Courier New", monospace';
const BAR = { y: 30, h: 26, w: 340, inner: 80 };
const COLORS = { p1: '#ff3ea5', p2: '#28dcff', hp: '#ffe14a', hpLow: '#ff5a3c', trail: '#ff3ea5' };

export class Hud {
  constructor({ colorblindHp = false, reduceMotion = false } = {}) {
    this.colorblindHp = colorblindHp;
    this.reduceMotion = reduceMotion;
    this.trail = [100, 100];
    this.banner = null;
    this.labels = ['P1', 'CPU'];
  }

  reset(match, labels) {
    this.trail = match.fighters.map((f) => f.hp);
    this.banner = null;
    if (labels) this.labels = labels;
  }

  announce({ text, style, frames }) {
    this.banner = { text, style, frames, life: frames, age: 0 };
  }

  update(match) {
    match.fighters.forEach((f, i) => {
      if (this.trail[i] < f.hp) this.trail[i] = f.hp;
      else if (match.hitstop === 0) this.trail[i] = Math.max(f.hp, this.trail[i] - 0.6);
    });
    if (this.banner) {
      this.banner.age += 1;
      if (this.banner.age >= this.banner.life) this.banner = null;
    }
  }

  draw(ctx, match, time) {
    const [a, b] = match.fighters;
    this.drawBar(ctx, a, 0, time);
    this.drawBar(ctx, b, 1, time);
    this.drawTimer(ctx, match);
    this.drawPips(ctx, match);
    this.drawMeter(ctx, a, 0, time, match);
    this.drawMeter(ctx, b, 1, time, match);
    this.drawCombo(ctx, match, 0, time);
    this.drawCombo(ctx, match, 1, time);
    if (this.banner) this.drawBanner(ctx, this.banner);
  }

  drawBar(ctx, f, side, time) {
    const left = side === 0;
    const x = left ? STAGE.width / 2 - BAR.inner / 2 - BAR.w - 6 : STAGE.width / 2 + BAR.inner / 2 + 6;
    const color = this.colorblindHp ? (left ? '#2f7bff' : '#ff9f1c') : (left ? COLORS.p1 : COLORS.p2);

    // frame
    ctx.save();
    ctx.fillStyle = '#0a0d2c';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.rect(x, BAR.y, BAR.w, BAR.h);
    ctx.fill();
    ctx.stroke();

    const pad = 4;
    const innerW = BAR.w - pad * 2;
    const hpFrac = Math.max(0, f.hp / f.maxHp);
    const trailFrac = Math.max(0, this.trail[side] / f.maxHp);
    const drawFill = (frac, fill) => {
      const w = innerW * frac;
      const fx = left ? x + pad + innerW - w : x + pad;
      ctx.fillStyle = fill;
      ctx.fillRect(fx, BAR.y + pad, w, BAR.h - pad * 2);
    };
    drawFill(trailFrac, this.colorblindHp ? '#7a4a12' : COLORS.trail);
    const low = hpFrac < 0.3;
    const pulse = low && !this.reduceMotion ? 0.75 + Math.sin(time * 0.3) * 0.25 : 1;
    ctx.globalAlpha = pulse;
    drawFill(hpFrac, this.colorblindHp ? (low ? '#ffffff' : color) : (low ? COLORS.hpLow : COLORS.hp));
    ctx.globalAlpha = 1;
    if (this.colorblindHp) {
      // Shape cue, not colour alone: P1 bar gets diagonal stripes, P2 dots.
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + pad, BAR.y + pad, innerW, BAR.h - pad * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(10,13,44,0.55)';
      if (left) {
        for (let sx = x - BAR.h; sx < x + BAR.w; sx += 14) {
          ctx.beginPath();
          ctx.moveTo(sx, BAR.y + BAR.h);
          ctx.lineTo(sx + 6, BAR.y + BAR.h);
          ctx.lineTo(sx + 6 + BAR.h, BAR.y);
          ctx.lineTo(sx + BAR.h, BAR.y);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        for (let dx = x + 10; dx < x + BAR.w - 4; dx += 16) {
          ctx.beginPath();
          ctx.arc(dx, BAR.y + BAR.h / 2, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    // shine
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x + pad, BAR.y + pad, innerW, 4);
    ctx.restore();

    // portrait
    const px = left ? x - 4 : x + BAR.w + 4;
    const py = BAR.y + 20;
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, 27, 0, Math.PI * 2);
    ctx.fillStyle = '#16205a';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.clip();
    const img = portraitImage(f.def.id);
    if (img.complete && img.naturalWidth) {
      const { x: fx, y: fy, r } = f.def.face;
      const R = 27;
      ctx.save();
      ctx.translate(px, py);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, fx - r, fy - r, r * 2, r * 2, -R, -R, R * 2, R * 2);
      ctx.restore();
      if (f.state === 'hit' || f.state === 'ko') {
        ctx.fillStyle = f.state === 'ko' ? 'rgba(10,13,44,0.55)' : 'rgba(255,62,165,0.35)';
        ctx.fillRect(px - 30, py - 30, 60, 60);
      }
    }
    ctx.restore();

    // name + tag
    ctx.save();
    ctx.font = `14px ${FONT}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = left ? 'left' : 'right';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0a0d2c';
    const nx = left ? x + 30 : x + BAR.w - 30;
    const ny = BAR.y + BAR.h + 6;
    ctx.strokeText(f.def.name, nx, ny);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(f.def.name, nx, ny);
    ctx.font = `10px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = left ? 'left' : 'right';
    ctx.fillText(this.labels[side], left ? x + 30 : x + BAR.w - 30, BAR.y - 16);
    ctx.restore();
  }

  /** HYPE meter under the HP bar: two segments, one skill costs one segment. */
  drawMeter(ctx, f, side, time, match) {
    const left = side === 0;
    const w = match.training ? 172 : 300;
    const x = left ? STAGE.width / 2 - BAR.inner / 2 - BAR.w - 6 : STAGE.width / 2 + BAR.inner / 2 + BAR.w + 6 - w;
    const y = BAR.y + BAR.h + 26;
    const h = 13;
    const ready = (f.meter ?? 0) >= SKILL_COST;
    const skill = f.def.skill;
    ctx.save();
    ctx.fillStyle = '#0a0d2c';
    ctx.strokeStyle = ready ? skill.color : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = ready ? 3 : 2;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
    const pad = 3;
    const innerW = w - pad * 2;
    const fillW = innerW * Math.max(0, Math.min(1, (f.meter ?? 0) / METER_MAX));
    const pulse = ready && !this.reduceMotion ? 0.78 + Math.sin(time * 0.3) * 0.22 : 1;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = skill.color;
    ctx.fillRect(left ? x + pad + innerW - fillW : x + pad, y + pad, fillW, h - pad * 2);
    ctx.globalAlpha = 1;
    // segment notch at the skill cost + quarter ticks
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + w / 2 - 1, y + 1, 3, h - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x + w / 4, y + 2, 2, h - 4);
    ctx.fillRect(x + (w * 3) / 4, y + 2, 2, h - 4);
    ctx.font = `9px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = left ? 'left' : 'right';
    const label = ready ? `${skill.name} READY!` : 'SKILL';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0a0d2c';
    const lx = left ? x + 2 : x + w - 2;
    ctx.strokeText(label, lx, y + h + 9);
    ctx.fillStyle = ready ? skill.core : 'rgba(255,255,255,0.75)';
    ctx.fillText(label, lx, y + h + 9);
    ctx.restore();
  }

  /** Big spectator combo counter on the attacker's side of the stage. */
  drawCombo(ctx, match, side, time) {
    const combo = match.combos?.[side];
    if (!combo || combo.count < 2 || match.phase !== 'fighting') return;
    const left = side === 0;
    const color = this.colorblindHp ? (left ? '#2f7bff' : '#ff9f1c') : (left ? COLORS.p1 : COLORS.p2);
    const x = left ? 104 : STAGE.width - 104;
    const y = 258;
    const fresh = combo.timer > COMBO_WINDOW_FRAMES - 10;
    const scale = this.reduceMotion || !fresh ? 1 : 1.18;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(10,13,44,0.88)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.rect(-86, -52, 172, 104); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `25px ${FONT}`; ctx.fillStyle = '#ffffff';
    ctx.fillText(`${combo.count} HITS`, 0, -24);
    ctx.font = `11px ${FONT}`; ctx.fillStyle = '#ffe14a';
    ctx.fillText(`${comboRank(combo.count)} COMBO`, 0, 8);
    ctx.font = `10px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(`${Math.round(combo.damage)} DMG`, 0, 30);
    // shrinking window bar so spectators see the string about to drop
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-62, 42, 124, 5);
    ctx.fillStyle = color; ctx.fillRect(-62, 42, 124 * Math.max(0, combo.timer / COMBO_WINDOW_FRAMES), 5);
    ctx.restore();
  }

  drawTimer(ctx, match) {
    const cx = STAGE.width / 2;
    const secs = timerSeconds(match);
    ctx.save();
    ctx.fillStyle = '#0a0d2c';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.rect(cx - BAR.inner / 2 + 4, BAR.y - 10, BAR.inner - 8, 68);
    ctx.fill();
    ctx.stroke();
    ctx.font = `26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = secs <= 10 && match.phase === 'fighting' ? '#ff3ea5' : '#ffffff';
    ctx.fillText(match.training ? '∞' : String(secs).padStart(2, '0'), cx + 2, BAR.y + 18);
    // the timer doubles as the pause button
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(cx - 7, BAR.y + 40, 4, 12);
    ctx.fillRect(cx + 3, BAR.y + 40, 4, 12);
    ctx.restore();
  }

  drawPips(ctx, match) {
    if (match.training) return; // training has trials, not rounds
    const need = match.config.roundsToWin;
    ctx.save();
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < need; i++) {
        const offset = BAR.inner / 2 + 18 + i * 22;
        const x = side === 0 ? STAGE.width / 2 - offset : STAGE.width / 2 + offset;
        const y = BAR.y + BAR.h + 16;
        const won = match.wins[side] > i;
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fillStyle = won ? (this.colorblindHp ? (side === 0 ? '#2f7bff' : '#ff9f1c') : (side === 0 ? COLORS.p1 : COLORS.p2)) : '#0a0d2c';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        if (won) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(x - 2, y - 2, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  /**
   * Portrait touch HUD in screen pixels. The arena camera zooms below this
   * full-width plate, so HP, timer, skill meters and combo never crop with
   * the world and stay readable on a 360px-wide phone.
   */
  drawPortrait(ctx, match, time, layout) {
    const [a, b] = match.fighters;
    const x0 = layout.x;
    const y0 = layout.y;
    const w = layout.w;
    const cx = x0 + w / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(6,10,42,0.92)';
    ctx.fillRect(x0, y0, w, 96);
    ctx.fillStyle = this.colorblindHp ? '#2f7bff' : COLORS.p1;
    ctx.fillRect(x0, y0 + 94, w / 2, 2);
    ctx.fillStyle = this.colorblindHp ? '#ff9f1c' : COLORS.p2;
    ctx.fillRect(cx, y0 + 94, w / 2, 2);

    this.drawPortraitSide(ctx, a, 0, time, layout);
    this.drawPortraitSide(ctx, b, 1, time, layout);

    // Timer doubles as the pause target; App places the invisible button here.
    const secs = timerSeconds(match);
    ctx.fillStyle = '#0a0d2c';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.rect(cx - 27, y0 + 4, 54, 54); ctx.fill(); ctx.stroke();
    ctx.font = `20px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = secs <= 10 && match.phase === 'fighting' ? '#ff3ea5' : '#ffffff';
    ctx.fillText(match.training ? '∞' : String(secs).padStart(2, '0'), cx, y0 + 25);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(cx - 6, y0 + 41, 4, 10);
    ctx.fillRect(cx + 2, y0 + 41, 4, 10);

    if (!match.training) {
      for (let side = 0; side < 2; side++) {
        for (let i = 0; i < match.config.roundsToWin; i++) {
          const x = cx + (side === 0 ? -1 : 1) * (12 + i * 16);
          ctx.beginPath(); ctx.arc(x, y0 + 72, 5, 0, Math.PI * 2);
          ctx.fillStyle = match.wins[side] > i
            ? (this.colorblindHp ? (side === 0 ? '#2f7bff' : '#ff9f1c') : (side === 0 ? COLORS.p1 : COLORS.p2))
            : '#0a0d2c';
          ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
        }
      }
    }

    if (!match.training) this.drawPortraitCombo(ctx, match, layout);
    if (this.banner) this.drawPortraitBanner(ctx, this.banner, layout);
    ctx.restore();
  }

  drawPortraitSide(ctx, f, side, time, layout) {
    const left = side === 0;
    const barW = (layout.w - 16 - 54 - 16) / 2;
    const x = left ? layout.x + 8 : layout.x + layout.w / 2 + 35;
    const y0 = layout.y;
    const color = this.colorblindHp ? (left ? '#2f7bff' : '#ff9f1c') : (left ? COLORS.p1 : COLORS.p2);

    ctx.save();
    ctx.font = `8px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = left ? 'left' : 'right';
    ctx.fillStyle = color;
    ctx.fillText(this.labels[side], left ? x : x + barW, y0 + 9);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(f.def.name, left ? x + 46 : x + barW - 46, y0 + 9);

    // HP bar with a small portrait medallion on the outer edge.
    ctx.fillStyle = '#0a0d2c';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.rect(x, y0 + 18, barW, 18); ctx.fill(); ctx.stroke();
    const pad = 3;
    const innerW = barW - pad * 2;
    const fill = (frac, style) => {
      const fw = innerW * Math.max(0, Math.min(1, frac));
      ctx.fillStyle = style;
      ctx.fillRect(left ? x + pad + innerW - fw : x + pad, y0 + 18 + pad, fw, 18 - pad * 2);
    };
    fill(this.trail[side] / f.maxHp, this.colorblindHp ? '#7a4a12' : COLORS.trail);
    const low = f.hp / f.maxHp < 0.3;
    ctx.globalAlpha = low && !this.reduceMotion ? 0.75 + Math.sin(time * 0.3) * 0.25 : 1;
    fill(f.hp / f.maxHp, this.colorblindHp ? (low ? '#ffffff' : color) : (low ? COLORS.hpLow : COLORS.hp));
    ctx.globalAlpha = 1;
    if (this.colorblindHp) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x + pad, y0 + 18 + pad, innerW, 18 - pad * 2); ctx.clip();
      ctx.fillStyle = 'rgba(10,13,44,0.55)';
      if (left) {
        for (let sx = x - 18; sx < x + barW; sx += 10) {
          ctx.beginPath();
          ctx.moveTo(sx, y0 + 36); ctx.lineTo(sx + 4, y0 + 36);
          ctx.lineTo(sx + 4 + 18, y0 + 18); ctx.lineTo(sx + 18, y0 + 18);
          ctx.closePath(); ctx.fill();
        }
      } else {
        for (let dx = x + 8; dx < x + barW - 3; dx += 12) {
          ctx.beginPath(); ctx.arc(dx, y0 + 27, 2.4, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }
    const px = left ? x + 13 : x + barW - 13;
    const py = y0 + 27;
    ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#16205a'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = color; ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.clip();
    const img = portraitImage(f.def.id);
    if (img.complete && img.naturalWidth) {
      const face = f.def.face;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, face.x - face.r, face.y - face.r, face.r * 2, face.r * 2, px - 11, py - 11, 22, 22);
      if (f.state === 'hit' || f.state === 'ko') {
        ctx.fillStyle = f.state === 'ko' ? 'rgba(10,13,44,0.55)' : 'rgba(255,62,165,0.35)';
        ctx.fillRect(px - 12, py - 12, 24, 24);
      }
    }
    ctx.restore();

    // Skill meter: one notch = one cast, label stays at phone-readable size.
    const meterY = y0 + 44;
    const ready = (f.meter ?? 0) >= SKILL_COST;
    ctx.fillStyle = '#0a0d2c';
    ctx.strokeStyle = ready ? f.def.skill.color : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = ready ? 2 : 1.5;
    ctx.beginPath(); ctx.rect(x, meterY, barW, 11); ctx.fill(); ctx.stroke();
    const meterInner = barW - 4;
    const meterFill = meterInner * Math.max(0, Math.min(1, (f.meter ?? 0) / METER_MAX));
    ctx.globalAlpha = ready && !this.reduceMotion ? 0.78 + Math.sin(time * 0.3) * 0.22 : 1;
    ctx.fillStyle = f.def.skill.color;
    ctx.fillRect(left ? x + 2 + meterInner - meterFill : x + 2, meterY + 2, meterFill, 7);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + barW / 2 - 1, meterY + 1, 2, 9);
    ctx.font = `8px ${FONT}`;
    ctx.textAlign = left ? 'left' : 'right';
    ctx.fillStyle = ready ? f.def.skill.core : 'rgba(255,255,255,0.78)';
    ctx.fillText(ready ? `${f.def.skill.name} READY!` : 'SKILL', left ? x : x + barW, y0 + 66);
    ctx.restore();
  }

  drawPortraitCombo(ctx, match, layout) {
    const combos = (match.combos ?? [])
      .map((combo, side) => ({ combo, side }))
      .filter(({ combo }) => combo && combo.count >= 2 && match.phase === 'fighting')
      .sort((p, q) => q.combo.count - p.combo.count);
    if (!combos.length) return;
    const { combo, side } = combos[0];
    const color = this.colorblindHp ? (side === 0 ? '#2f7bff' : '#ff9f1c') : (side === 0 ? COLORS.p1 : COLORS.p2);
    const w = 196;
    const h = 38;
    const x = layout.x + layout.w / 2 - w / 2;
    const y = layout.y + 104;
    ctx.save();
    ctx.fillStyle = 'rgba(10,13,44,0.9)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${combo.count} HITS`, x + 10, y + 14);
    ctx.font = `8px ${FONT}`;
    ctx.fillStyle = '#ffe14a';
    ctx.fillText(`${comboRank(combo.count)} · ${Math.round(combo.damage)} DMG`, x + 10, y + 29);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x + w - 58, y + 24, 48, 5);
    ctx.fillStyle = color;
    ctx.fillRect(x + w - 58, y + 24, 48 * Math.max(0, combo.timer / COMBO_WINDOW_FRAMES), 5);
    ctx.restore();
  }

  drawPortraitBanner(ctx, banner, layout) {
    const { text, style, age, life } = banner;
    const inT = Math.min(1, age / 8);
    const outT = Math.min(1, (life - age) / 10);
    const pop = this.reduceMotion ? 1 : (inT < 1 ? 1.35 - 0.35 * inT : 1);
    const cx = layout.x + layout.w / 2;
    const cy = layout.y + layout.viewportH * 0.42;
    const fill = { round: '#ffffff', fight: '#ff3ea5', ko: '#ff3ea5', time: '#ffffff', win: '#ffffff' }[style];
    const glow = { round: '#28dcff', fight: '#ffffff', ko: '#ffe14a', time: '#ff3ea5', win: '#ff3ea5' }[style];
    ctx.save();
    ctx.globalAlpha = Math.min(inT * 1.5, outT, 1);
    ctx.fillStyle = 'rgba(10,13,44,0.82)';
    ctx.fillRect(layout.x, cy - 42, layout.w, 84);
    ctx.fillStyle = '#28dcff'; ctx.fillRect(layout.x, cy - 42, layout.w, 3);
    ctx.fillStyle = '#ff3ea5'; ctx.fillRect(layout.x, cy + 39, layout.w, 3);
    ctx.translate(cx, cy);
    ctx.scale(pop, pop);
    let size = style === 'ko' ? 52 : style === 'fight' ? 44 : 34;
    ctx.font = `${size}px ${FONT}`;
    const measured = ctx.measureText(text).width;
    if (measured > layout.w - 24) {
      size = Math.floor(size * (layout.w - 24) / measured);
      ctx.font = `${size}px ${FONT}`;
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'miter';
    ctx.fillStyle = '#0a0d2c'; ctx.fillText(text, 4, 4);
    ctx.lineWidth = 7; ctx.strokeStyle = '#0a0d2c'; ctx.strokeText(text, 0, 0);
    ctx.shadowColor = glow; ctx.shadowBlur = 14;
    ctx.lineWidth = 2.5; ctx.strokeStyle = glow; ctx.strokeText(text, 0, 0);
    ctx.shadowBlur = 0;
    ctx.fillStyle = fill; ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  drawBanner(ctx, banner) {
    const { text, style, age, life } = banner;
    const inT = Math.min(1, age / 8);
    const outT = Math.min(1, (life - age) / 10);
    const pop = this.reduceMotion ? 1 : (inT < 1 ? 1.6 - 0.6 * inT : 1 + Math.sin(age * 0.25) * 0.015);
    const cy = 205;
    const cx = STAGE.width / 2;
    const size = { round: 64, fight: 96, ko: 110, time: 76, win: 64 }[style] ?? 64;
    const fill = { round: '#ffffff', fight: '#ff3ea5', ko: '#ff3ea5', time: '#ffffff', win: '#ffffff' }[style];
    const glow = { round: '#28dcff', fight: '#ffffff', ko: '#ffe14a', time: '#ff3ea5', win: '#ff3ea5' }[style];

    ctx.save();
    ctx.globalAlpha = Math.min(inT * 1.5, outT, 1);
    // band behind the text
    const bandH = size * 1.25;
    const band = ctx.createLinearGradient(0, 0, STAGE.width, 0);
    band.addColorStop(0, 'rgba(10,13,44,0)');
    band.addColorStop(0.2, 'rgba(10,13,44,0.82)');
    band.addColorStop(0.8, 'rgba(10,13,44,0.82)');
    band.addColorStop(1, 'rgba(10,13,44,0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, cy - bandH / 2, STAGE.width, bandH * Math.min(1, inT * 1.4));
    ctx.fillStyle = '#28dcff';
    ctx.fillRect(STAGE.width * 0.15, cy - bandH / 2, STAGE.width * 0.7 * inT, 3);
    ctx.fillStyle = '#ff3ea5';
    ctx.fillRect(STAGE.width * 0.85 - STAGE.width * 0.7 * inT, cy + bandH / 2 - 3, STAGE.width * 0.7 * inT, 3);

    ctx.translate(cx, cy);
    ctx.scale(pop, pop);
    ctx.font = `${Math.round(size * 0.8)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxW = STAGE.width * 0.86;
    const measured = ctx.measureText(text).width;
    if (measured > maxW) ctx.scale(maxW / measured, maxW / measured);
    ctx.lineJoin = 'miter';
    ctx.fillStyle = '#0a0d2c';
    ctx.fillText(text, 6, 6); // hard pixel drop shadow
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#0a0d2c';
    ctx.strokeText(text, 0, 0);
    ctx.shadowColor = glow;
    ctx.shadowBlur = 20;
    ctx.lineWidth = 4;
    ctx.strokeStyle = glow;
    ctx.strokeText(text, 0, 0);
    ctx.shadowBlur = 0;
    ctx.fillStyle = fill;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
}
