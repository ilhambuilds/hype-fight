// The fight arena. Each theme (src/render/arena/theme-*.js) paints its own scenery,
// lights and crowd at half resolution for a crisp pixel look; this class layers them,
// adds the shared arena screen and the sponsor banners. The official Cloud9 and
// JetBrains logo files (assets/logos/*.svg) are drawn at full resolution on top,
// never redrawn, recolored, warped or pixelated, in every theme.

import { PHASE_FRAMES } from '../core/config.js';
import { getFighterDef, portraitUrl } from '../core/roster.js';
import { BANNERS, FLOOR, H, LH, LW, PAL, PIXEL_FONT, SCREEN, W, makeCanvas, paintConfetti } from './arena/common.js';
import { crowdDensityFor, makeCrowd, paintCrowd } from './arena/crowd.js';
import { ARENA_THEMES, DEFAULT_THEME, THEME_LIST, getTheme } from './arena/themes.js';

export { ARENA_THEMES, DEFAULT_THEME, THEME_LIST, getTheme };

/** Official logo files, aspect ratio taken from their viewBox (171.69x40 and 298x64). */
export const LOGOS = Object.freeze({
  cloud9: { file: 'cloud9.svg', aspect: 171.69 / 40 },
  jetbrains: { file: 'jetbrains.svg', aspect: 298 / 64 },
});

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const faceImages = new Map();
function faceImage(id) {
  if (typeof Image === 'undefined') return null;
  if (!faceImages.has(id)) {
    const img = new Image();
    img.src = portraitUrl(id);
    faceImages.set(id, img);
  }
  return faceImages.get(id);
}

/**
 * Stadium flag wave: cloth offset grows away from the pole (k = 0 at the pole,
 * 1 at the flying edge). Reduce motion freezes the cloth in a gentle wave.
 */
export function flagWaveOffset(time, k, side = 0, reduceMotion = false) {
  const phase = reduceMotion ? 0 : time * 0.09;
  return Math.sin(phase + k * 4.2 + side * 1.7) * 7 * k;
}

const logoImages = new Map();
function logoImage(id) {
  if (typeof Image === 'undefined') return null;
  if (!logoImages.has(id)) {
    const img = new Image();
    img.src = new URL(`../../assets/logos/${LOGOS[id].file}`, import.meta.url).href;
    logoImages.set(id, img);
  }
  return logoImages.get(id);
}

export class Arena {
  constructor(themeId = DEFAULT_THEME, settings = null) {
    this.pop = 0;
    this.setSettings(settings);
    this.setTheme(themeId);
  }

  /** Accessibility/performance settings for the stands (reduce motion, LOW). */
  setSettings(settings) {
    this.reduceMotion = Boolean(settings?.reduceMotion);
    this.performance = settings?.performance ?? 'auto';
  }

  setTheme(themeId) {
    this.theme = getTheme(themeId);
    if (typeof document === 'undefined') return;
    for (const b of BANNERS) logoImage(b.logo);
    const t = this.theme;
    if (!t.ready) {
      t.init?.();
      t.backCanvas = makeCanvas(LW, LH);
      t.paintBack(t.backCanvas.getContext('2d'));
      if (t.paintFront) {
        t.frontCanvas = makeCanvas(LW, LH);
        t.paintFront(t.frontCanvas.getContext('2d'));
      }
      t.people = makeCrowd(t.crowd);
      t.ready = true;
      // pixel text in some scenery needs the font; repaint once it is loaded
      document.fonts?.load(`8px ${PIXEL_FONT}`).then(() => {
        const g = t.backCanvas.getContext('2d');
        g.clearRect(0, 0, LW, LH);
        t.paintBack(g);
      }).catch(() => {});
    }
    this.live ??= makeCanvas(LW, LH);
  }

  /** Fill the whole screen (outside the stage too) with matching colors. */
  drawSurround(ctx, width, height, layout) {
    const portraitCamera = layout.portrait && layout.touch;
    const floorScreenY = portraitCamera ? layout.controlsTop - 6 : layout.y + (FLOOR + 20) * layout.scale;
    const gradient = ctx.createLinearGradient(0, 0, 0, Math.max(1, height));
    gradient.addColorStop(0, this.theme.surround.top);
    gradient.addColorStop(clamp01(floorScreenY / Math.max(1, height)), this.theme.surround.top);
    gradient.addColorStop(1, this.theme.surround.bottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = 'rgba(40, 220, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(layout.x + 1, layout.y + 1, Math.max(0, layout.w - 2), Math.max(0, (layout.viewportH ?? layout.h) - 2));

    // Portrait touch fights zoom the arena camera into the viewport above
    // the control deck. Ilham chose clean space around it: keep only the
    // dark stadium surround gradient, with no extra crowd panel, ribbon,
    // icons or decoration competing with the fighters.
    ctx.restore();
  }

  /** Make the crowd jump (hits, KOs). power ~ 0.5 .. 1.5 */
  cheer(power = 1) {
    this.pop = Math.min(1.6, Math.max(this.pop, power));
  }

  /** Draw in stage coordinates. */
  draw(ctx, time, hype = 0, match = null) {
    const t = this.theme;
    const g = this.live.getContext('2d');
    g.clearRect(0, 0, LW, LH);
    g.drawImage(t.backCanvas, 0, 0);
    this.pop = Math.max(0, this.pop - 0.015);
    const opts = { reduceMotion: this.reduceMotion, density: crowdDensityFor(this), pop: this.pop };
    t.liveBack?.(g, time, hype, opts);
    paintCrowd(g, t.people, t.crowd, time, hype, this.pop, opts);
    // confetti over the stands on big moments, always behind the fighters
    paintConfetti(g, time, { ...opts, colors: t.confetti });
    t.liveFront?.(g, time, hype, opts);
    if (t.frontCanvas) g.drawImage(t.frontCanvas, 0, 0);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.live, 0, 0, W, H);
    ctx.restore();
    t.hires?.(ctx, time, { reduceMotion: this.reduceMotion });
    this.drawScreen(ctx, time, match);
    this.drawBanners(ctx, time);
  }

  /**
   * Glossy floors: draw each fighter mirrored under the floor line, then fade it.
   * drawFighter(ctx) draws the fighters normally; this flips them.
   */
  drawReflections(ctx, drawFighters) {
    const r = this.theme.reflect;
    if (!r) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, FLOOR, W, H - FLOOR);
    ctx.clip();
    ctx.globalAlpha = r.alpha;
    ctx.translate(0, FLOOR * 2);
    ctx.scale(1, -1);
    drawFighters(ctx);
    ctx.restore();
    const fade = ctx.createLinearGradient(0, FLOOR, 0, FLOOR + 60);
    fade.addColorStop(0, `rgba(${r.fade},0)`);
    fade.addColorStop(1, `rgba(${r.fade},1)`);
    ctx.fillStyle = fade;
    ctx.fillRect(0, FLOOR + 1, W, 60);
  }

  /** Arena screen: "A VS B" intro, live faces + HP, KO and winner calls. Stage pixels. */
  drawScreen(ctx, time, match) {
    const { x, y, w, h } = SCREEN;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0b1650';
    ctx.fillRect(x, y, w, h);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    const phase = match?.phase;
    const f = match?.phaseFrame ?? 0;
    const vsFrames = match && match.round === 1 ? PHASE_FRAMES.introVs : 0;
    if (!match) this.screenIdle(ctx, time);
    else if (phase === 'intro' && f < vsFrames) this.screenVs(ctx, match, f, time);
    else if (phase === 'intro') this.screenRound(ctx, match, time);
    else if (phase === 'roundOver') this.screenKo(ctx, match, f, time);
    else if (phase === 'matchOver' || phase === 'done') this.screenWinner(ctx, match, time);
    else this.screenLive(ctx, match, time);

    // scanlines + glass glare
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let yy = y; yy < y + h; yy += 3) ctx.fillRect(x, yy, w, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, y, w, h / 3);
    ctx.restore();
  }

  text(ctx, str, x, y, size, color, shadow = PAL.ink) {
    ctx.font = `${size}px ${PIXEL_FONT}`;
    ctx.fillStyle = shadow;
    ctx.fillText(str, x + 2, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  face(ctx, id, cx, cy, size, border) {
    const img = faceImage(id);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(cx - size / 2 - 3, cy - size / 2 - 3, size + 6, size + 6);
    ctx.fillStyle = border;
    ctx.fillRect(cx - size / 2 - 2, cy - size / 2 - 2, size + 4, size + 4);
    ctx.fillStyle = '#16205a';
    ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
    if (img?.complete && img.naturalWidth) {
      const { x, y, r } = getFighterDef(id).face;
      ctx.drawImage(img, x - r, y - r, r * 2, r * 2, cx - size / 2, cy - size / 2, size, size);
    }
  }

  screenIdle(ctx, time) {
    const { x, y, w, h } = SCREEN;
    this.text(ctx, 'HYPE', x + w / 2 - 44, y + 30, 16, PAL.pink);
    this.text(ctx, 'FIGHT', x + w / 2 + 40, y + 30, 16, PAL.cyan);
    if (Math.floor(time / 20) % 2) ctx.fillStyle = '#ff2a4a', ctx.fillRect(x + w / 2 - 34, y + 52, 8, 8);
    this.text(ctx, 'LIVE', x + w / 2 + 6, y + 57, 8, PAL.white);
  }

  screenVs(ctx, match, f, time) {
    const { x, y, w, h } = SCREEN;
    const [a, b] = match.fighters.map((fi) => fi.def);
    // split background with moving stripes
    ctx.fillStyle = '#5a1040';
    ctx.fillRect(x, y, w / 2, h);
    ctx.fillStyle = '#0b3a66';
    ctx.fillRect(x + w / 2, y, w / 2, h);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = -4; i < 14; i++) {
      const sx = x + i * 24 + ((time * 2) % 24);
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(sx + 10, y + h);
      ctx.lineTo(sx + 30, y);
      ctx.lineTo(sx + 20, y);
      ctx.fill();
    }
    // static noise as the signal comes in
    if (f < 10) {
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = (i * 7 + f) % 3 ? PAL.ink : '#9aa4ff';
        ctx.fillRect(x + ((i * 53 + f * 31) % w), y + ((i * 29 + f * 17) % h), 6, 3);
      }
      return;
    }
    const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
    const k = ease((f - 10) / 14);
    const size = 56;
    const lx = x - 40 + (34 + size / 2 + 40) * k;
    const rx = x + w + 40 - (34 + size / 2 + 40) * k;
    this.face(ctx, a.id, lx, y + 34, size, PAL.pink);
    this.face(ctx, b.id, rx, y + 34, size, PAL.cyan);
    if (f > 24) {
      this.text(ctx, a.name, lx, y + 71, 8, PAL.white);
      this.text(ctx, b.name, rx, y + 71, 8, PAL.white);
    }
    if (f > 20) {
      const s = 1 + Math.max(0, 1 - (f - 20) / 8) * 1.4;
      ctx.save();
      ctx.translate(x + w / 2, y + 38);
      ctx.scale(s, s);
      this.text(ctx, 'VS', 0, 0, 24, Math.floor(f / 6) % 2 ? PAL.yellow : PAL.white);
      ctx.restore();
    }
    if (f > PHASE_FRAMES.introVs - 10) {
      ctx.fillStyle = `rgba(255,255,255,${(f - (PHASE_FRAMES.introVs - 10)) / 10})`;
      ctx.fillRect(x, y, w, h);
    }
  }

  liveFaces(ctx, match, size, cy) {
    const { x, w } = SCREEN;
    const [a, b] = match.fighters;
    this.face(ctx, a.def.id, x + 10 + size / 2, cy, size, PAL.pink);
    this.face(ctx, b.def.id, x + w - 10 - size / 2, cy, size, PAL.cyan);
  }

  screenRound(ctx, match, time) {
    const { x, y, w } = SCREEN;
    this.liveFaces(ctx, match, 40, y + 40);
    const label = match.round > 1 && match.wins[0] === match.config.roundsToWin - 1 && match.wins[1] === match.config.roundsToWin - 1 ? 'FINAL' : `ROUND ${match.round}`;
    this.text(ctx, label, x + w / 2, y + 32, label === 'FINAL' ? 16 : 12, Math.floor(time / 8) % 2 ? PAL.yellow : PAL.white);
    this.text(ctx, 'GET READY', x + w / 2, y + 56, 8, PAL.cyan);
  }

  screenLive(ctx, match, time) {
    const { x, y, w } = SCREEN;
    this.liveFaces(ctx, match, 40, y + 34);
    const [a, b] = match.fighters;
    const barW = 52;
    for (const [i, fi] of [a, b].entries()) {
      const bx = i === 0 ? x + 6 : x + w - 6 - barW;
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(bx, y + 62, barW, 8);
      ctx.fillStyle = fi.hp / fi.maxHp < 0.3 ? '#ff5a3c' : PAL.yellow;
      const hw = Math.round((barW - 2) * Math.max(0, fi.hp / fi.maxHp));
      ctx.fillRect(i === 0 ? bx + 1 : bx + barW - 1 - hw, y + 63, hw, 6);
    }
    if (Math.floor(time / 20) % 2) {
      ctx.fillStyle = '#ff2a4a';
      ctx.fillRect(x + w / 2 - 30, y + 18, 8, 8);
    }
    this.text(ctx, 'LIVE', x + w / 2 + 6, y + 23, 8, PAL.white);
    this.text(ctx, 'VS', x + w / 2, y + 46, 16, PAL.yellow);
    // ticker
    for (let i = 0; i < 16; i++) {
      const tx = x + 70 + ((i * 8 + Math.floor(time / 2)) % 116);
      ctx.fillStyle = i % 2 ? PAL.pink : PAL.cyan;
      ctx.fillRect(tx, y + 66, 4, 3);
    }
  }

  screenKo(ctx, match, f, time) {
    const { x, y, w, h } = SCREEN;
    const r = match.roundResult;
    const flash = Math.floor(f / 5) % 2;
    ctx.fillStyle = flash ? '#5a1040' : '#0b1650';
    ctx.fillRect(x, y, w, h);
    const label = r?.reason === 'time' ? 'TIME!' : 'K.O.!';
    this.text(ctx, label, x + w / 2, y + 36, 24, flash ? PAL.white : PAL.pink);
    if (r && r.winner !== -1) this.text(ctx, r.perfect ? 'PERFECT!' : `${match.fighters[r.winner].def.name} +1`, x + w / 2, y + 64, 8, PAL.yellow);
  }

  screenWinner(ctx, match, time) {
    const { x, y, w } = SCREEN;
    const win = match.winner;
    if (win === -1 || win === null) {
      this.text(ctx, 'DRAW', x + w / 2, y + 40, 24, PAL.white);
      return;
    }
    const fi = match.fighters[win];
    this.face(ctx, fi.def.id, x + 44, y + 40, 56, win === 0 ? PAL.pink : PAL.cyan);
    this.text(ctx, 'WINNER', x + 160, y + 28, 12, Math.floor(time / 8) % 2 ? PAL.yellow : PAL.white);
    this.text(ctx, fi.def.name, x + 160, y + 54, 16, win === 0 ? PAL.pink : PAL.cyan);
    // confetti (frozen in place under reduce motion)
    const ct = this.reduceMotion ? 0 : time;
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = [PAL.pink, PAL.cyan, PAL.yellow][i % 3];
      ctx.fillRect(x + ((i * 41) % w), y + ((ct * 1.5 + i * 23) % 80), 4, 4);
    }
  }

  /**
   * Stadium flags over the stands: Cloud9 flies on the left pole, JetBrains on
   * the right. The cloth waves and folds, but the official logo file itself is
   * drawn unmodified, unwarped and whole on the white cloth in every theme.
   */
  drawBanners(ctx, time = 0) {
    for (const [i, b] of BANNERS.entries()) {
      const trim = this.theme.trims[i];
      const dir = i === 0 ? 1 : -1; // cloth flies inward from each pole
      const poleX = dir > 0 ? b.x - 10 : b.x + b.w + 10;
      const clothX = (k) => poleX + dir * (10 + k * b.w);
      const wave = (k) => flagWaveOffset(time, k, i, this.reduceMotion);

      ctx.save();
      // pole rising from the stands, gold finial ball on top
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(poleX - 4, b.y - 36, 8, b.h + 82);
      ctx.fillStyle = '#c8ccec';
      ctx.fillRect(poleX - 2, b.y - 36, 4, b.h + 82);
      ctx.fillStyle = '#8c92c8';
      ctx.fillRect(poleX + 1, b.y - 36, 2, b.h + 82);
      ctx.beginPath();
      ctx.arc(poleX, b.y - 42, 7, 0, Math.PI * 2);
      ctx.fillStyle = PAL.yellow;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = PAL.ink;
      ctx.stroke();

      // waving cloth outline, sampled along the flying edge
      const clothPath = () => {
        ctx.beginPath();
        for (let s = 0; s <= 12; s++) {
          const k = s / 12;
          const x = clothX(k);
          const y = b.y + wave(k);
          if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        for (let s = 12; s >= 0; s--) {
          const k = s / 12;
          ctx.lineTo(clothX(k), b.y + b.h + wave(k) * 0.85);
        }
        ctx.closePath();
      };
      clothPath();
      ctx.fillStyle = PAL.white;
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = PAL.ink;
      ctx.stroke();
      clothPath();
      ctx.lineWidth = 3;
      ctx.strokeStyle = trim;
      ctx.stroke();

      // fold shading moving with the wave, clipped to the cloth
      ctx.save();
      clothPath();
      ctx.clip();
      for (let s = 0; s < 6; s++) {
        const k = s / 6;
        const x = clothX(k + 0.04);
        ctx.fillStyle = s % 2 ? 'rgba(20,30,90,0.10)' : 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.moveTo(x, b.y - 10);
        ctx.lineTo(x + dir * 22, b.y - 10 + wave(k + 0.1));
        ctx.lineTo(x + dir * 22, b.y + b.h + 10 + wave(k + 0.1));
        ctx.lineTo(x, b.y + b.h + 10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();

      const img = logoImage(b.logo);
      if (img?.complete && img.naturalWidth > 0) {
        const h = b.logoH;
        const w = h * LOGOS[b.logo].aspect; // keep the official proportions exactly
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, b.x + (b.w - w) / 2, b.y + (b.h - h) / 2, w, h);
        ctx.restore();
      }
    }
  }
}
